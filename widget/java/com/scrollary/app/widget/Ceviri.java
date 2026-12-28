package com.scrollary.app.widget;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

/** Yabancı haber başlıklarını Türkçeye çevirir (Scrollary'nin kullandığı ücretsiz yol). Kaynak dil, seçilen ülkeden bildirilir. Çeviriler saklanır. */
final class Ceviri {
    private static final ExecutorService HAVUZ = Executors.newFixedThreadPool(6);

    static boolean acik(Context c, String ulke) { return !"TR".equals(ulke) && !"orijinal".equals(Ayar.al(c, "haberdili", "turkce")); }
    static String anahtar(String s) { return Integer.toString(s.hashCode(), 36) + s.length(); }
    static JSONObject bellek(Context c, String ulke) { return Ayar.json(c, "ceviri_" + ulke + ".json"); }

    /** Henüz çevrilmemiş metinleri çevirir; süre dolarsa gelen kadarı saklanır. */
    static void yap(Context c, final String ulke, List<String> metin, long sureMs) {
        JSONObject b = bellek(c, ulke);
        List<String> yok = new ArrayList<>();
        for (String s : new LinkedHashSet<>(metin)) if (!s.isEmpty() && !b.has(anahtar(s))) yok.add(s.replaceAll("\\s+", " "));
        if (yok.isEmpty()) return;
        List<List<String>> paket = new ArrayList<>();
        int uz = 0;
        for (String s : yok) {
            if (paket.isEmpty() || uz + s.length() > 900 || paket.get(paket.size() - 1).size() >= 10) { paket.add(new ArrayList<>()); uz = 0; }
            paket.get(paket.size() - 1).add(s);
            uz += s.length();
        }
        List<Future<List<String>>> f = new ArrayList<>();
        for (final List<String> p : paket) f.add(HAVUZ.submit(() -> paketCevir(p, ulke.toLowerCase(java.util.Locale.ROOT))));
        long son = System.currentTimeMillis() + sureMs;
        try {
            JSONObject yeni = new JSONObject();
            for (int i = 0; i < f.size(); i++) try {
                List<String> r = f.get(i).get(Math.max(1, son - System.currentTimeMillis()), TimeUnit.MILLISECONDS);
                for (int k = 0; k < r.size(); k++) if (!r.get(k).isEmpty()) yeni.put(anahtar(paket.get(i).get(k)), r.get(k));
            } catch (Exception e) { android.util.Log.w("PanelWidget", "çeviri " + e); }
            synchronized (Ceviri.class) {
                b = bellek(c, ulke);
                List<String> eski = new ArrayList<>();
                for (Iterator<String> it = b.keys(); it.hasNext(); ) eski.add(it.next());
                for (int i = 0; i < eski.size() - 700; i++) b.remove(eski.get(i));
                for (Iterator<String> it = yeni.keys(); it.hasNext(); ) { String k = it.next(); b.put(k, yeni.get(k)); }
                Ayar.yaz(c, "ceviri_" + ulke + ".json", b.toString());
            }
        } catch (Exception ignored) { }
    }
    private static List<String> paketCevir(List<String> p, String dil) throws Exception {
        String[] r = cevir(android.text.TextUtils.join("\n", p), dil).split("\n");
        List<String> out = new ArrayList<>();
        if (r.length == p.size()) { for (String s : r) out.add(s.trim()); return out; }
        for (String s : p) try { out.add(cevir(s, dil).replace("\n", " ").trim()); } catch (Exception e) { out.add(""); }   // satır sayısı tutmadıysa tek tek
        return out;
    }
    private static String cevir(String s, String dil) throws Exception {
        String q = URLEncoder.encode(s, "UTF-8");
        try {
            JSONArray a = new JSONArray(Net.text("https://translate.googleapis.com/translate_a/single?client=gtx&sl=" + dil + "&tl=tr&dt=t&q=" + q, 400000, 5000)).getJSONArray(0);
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < a.length(); i++) b.append(a.getJSONArray(i).optString(0));
            if (b.length() > 0) return b.toString();
        } catch (Exception ignored) { }
        String j = Net.text("https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=" + dil + "&tl=tr&q=" + q, 400000, 5000);
        Object o = new JSONArray(j).get(0);
        return o instanceof JSONArray ? ((JSONArray) o).getString(0) : o.toString();
    }
    private Ceviri() { }
}

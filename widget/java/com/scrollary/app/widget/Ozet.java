package com.scrollary.app.widget;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Haber sayfasındaki metinden en önemli cümleleri seçer. Yapay zeka kullanmaz, kota harcamaz; yalnızca habere dokununca çalışır. */
final class Ozet {
    private static final int F = Pattern.CASE_INSENSITIVE | Pattern.DOTALL;
    private static final Pattern GOVDE = Pattern.compile("\"articleBody\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.){200,})\"", F), PAR = Pattern.compile("<p\\b[^>]*>(.*?)</p>", F),
        AT = Pattern.compile("<(script|style|nav|footer|header|aside|form|figure|noscript)\\b.*?</\\1>", F), META = Pattern.compile("<meta[^>]+(?:property|name)=[\"'](?:og:)?description[\"'][^>]*>", F), ICERIK = Pattern.compile("content=\"([^\"]*)\"|content='([^']*)'", F),
        CUMLE = Pattern.compile("(?<=[.!?…][\"”’»]?)\\s+(?=[\\p{Lu}\\d\"“«‘¿¡]|[\\u0600-\\u06FF\\u0900-\\u097F])");
    private static final Pattern COP = Pattern.compile("abone ol|tıklayın|tıklayınız|çerez|reklam|bizi takip|uygulamayı indir|yorum yap|tüm hakları|©|fotoğraf:|kaynak:|haberin devamı|ilgili haber|bildirimleri aç|whatsapp kanal|cookie|newsletter|subscribe|sign up|all rights|anzeige|abonnieren|datenschutz|s'abonner|suscr[íi]b", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    static List<String> sakli(Context c, String adres) {
        JSONArray a = Ayar.json(c, "ozetler.json").optJSONArray(adres);
        List<String> l = new ArrayList<>();
        for (int i = 0; a != null && i < a.length(); i++) l.add(a.optString(i));
        return a == null ? null : l;
    }
    /** Cümleleri bulup saklar; metin alınamazsa akışın kendi özeti kalır. */
    static void hazirla(Context c, Haber h, String ulke) {
        List<String> l = new ArrayList<>();
        try { l = sec(metin(Net.text(h.adres, 2500000, 7000)), h.baslik); } catch (Exception e) { android.util.Log.w("PanelWidget", "özet " + e); }
        int uz = 0;
        for (String s : l) uz += s.length();
        if (uz < 250) try {   // sayfasını kapatan siteler: Scrollary'nin de kullandığı okuyucu servis
            StringBuilder b = new StringBuilder();
            for (String p : Net.text("https://r.jina.ai/" + h.adres, 1500000, 12000).split("\n+")) {
                p = p.replaceAll("!\\[[^\\]]*\\]\\([^)]*\\)", " ").replaceAll("\\[([^\\]]*)\\]\\([^)]*\\)", "$1").replaceAll("[*_`]{1,3}", "").trim();
                if (p.length() > 70 && !p.matches("^(#|>|\\||Title:|URL Source:|Published Time:|Markdown Content:).*") && !COP.matcher(p).find()) b.append(p).append(' ');
            }
            List<String> y = sec(b.toString(), h.baslik);
            int n = 0;
            for (String s : y) n += s.length();
            if (n > uz) { l = y; uz = n; }
        } catch (Exception e) { android.util.Log.w("PanelWidget", "özet yedeği " + e); }
        if (uz < h.ozet.length() || uz < 120) { l = new ArrayList<>(); if (h.ozet.length() > 20) for (String s : CUMLE.split(h.ozet)) l.add(s); }
        if (!l.isEmpty() && Ceviri.acik(c, ulke)) {
            Ceviri.yap(c, ulke, l, 6000);
            JSONObject b = Ceviri.bellek(c, ulke);
            for (int i = 0; i < l.size(); i++) { String t = b.optString(Ceviri.anahtar(l.get(i))); if (!t.isEmpty()) l.set(i, t); }
        }
        synchronized (Ozet.class) {
            try {
                JSONObject o = Ayar.json(c, "ozetler.json"), y = new JSONObject();
                List<String> k = new ArrayList<>();
                for (Iterator<String> it = o.keys(); it.hasNext(); ) k.add(it.next());
                for (String s : k.subList(Math.max(0, k.size() - 40), k.size())) y.put(s, o.get(s));
                y.put(h.adres, new JSONArray(l));
                Ayar.yaz(c, "ozetler.json", y.toString());
            } catch (Exception ignored) { }
        }
    }
    static String metin(String html) {
        StringBuilder b = new StringBuilder();
        Matcher m = GOVDE.matcher(html);
        if (m.find()) try { b.append(Akis.duz(new JSONArray("[\"" + m.group(1).replaceAll("[\\n\\r\\t]", " ") + "\"]").getString(0))); } catch (Exception ignored) { }
        if (b.length() < 300) {
            StringBuilder p = new StringBuilder();
            m = PAR.matcher(AT.matcher(html).replaceAll(" "));
            while (m.find() && p.length() < 12000) { String s = Akis.duz(m.group(1)); if (s.length() > 45 && !COP.matcher(s).find()) p.append(s).append(' '); }
            if (p.length() > b.length()) b = p;
        }
        if (b.length() < 200) {
            m = META.matcher(html);
            if (m.find()) { Matcher i = ICERIK.matcher(m.group()); if (i.find()) { String s = Akis.duz(i.group(1) != null ? i.group(1) : i.group(2)); if (s.length() > b.length()) return s; } }
        }
        return b.toString().trim();
    }
    static List<String> sec(String metin, String baslik) {
        List<String> c = new ArrayList<>();
        Set<String> var = new HashSet<>();
        for (String s : CUMLE.split(metin)) { s = s.trim(); if (s.length() >= 35 && s.length() <= 420 && !COP.matcher(s).find() && var.add(s)) c.add(s); if (c.size() >= 60) break; }
        if (c.size() <= 4) return c;
        Map<String, Integer> say = new HashMap<>();
        List<Set<String>> kok = new ArrayList<>();
        for (String s : c) { Set<String> k = kokler(s); kok.add(k); for (String w : k) say.put(w, say.containsKey(w) ? say.get(w) + 1 : 1); }
        Set<String> bas = kokler(baslik);
        final double[] puan = new double[c.size()];
        List<Integer> sira = new ArrayList<>();
        for (int i = 0; i < c.size(); i++) {
            double t = 0;
            for (String w : kok.get(i)) t += Math.min(4, say.get(w) - 1) + (bas.contains(w) ? 2.5 : 0);
            puan[i] = t / Math.sqrt(Math.max(6, kok.get(i).size())) + (i == 0 ? 4 : i == 1 ? 2 : i < 5 ? 1 : 0);
            sira.add(i);
        }
        Collections.sort(sira, (a, b) -> Double.compare(puan[b], puan[a]));
        TreeSet<Integer> al = new TreeSet<>();
        int uz = 0;
        for (int i : sira) {
            if (al.size() >= 6 || uz + c.get(i).length() > 1000) continue;
            boolean ayni = false;
            for (int j : al) { int n = 0; for (String w : kok.get(i)) if (kok.get(j).contains(w)) n++; if (n > 0.65 * Math.min(kok.get(i).size(), kok.get(j).size())) ayni = true; }
            if (ayni) continue;
            al.add(i);
            uz += c.get(i).length();
        }
        List<String> out = new ArrayList<>();
        for (int i : al) out.add(c.get(i));
        return out;
    }
    private static Set<String> kokler(String s) {
        Set<String> k = new HashSet<>();
        for (String w : s.toLowerCase(new Locale("tr")).split("[^\\p{L}\\p{N}]+")) if (w.length() >= 4) k.add(w.substring(0, Math.min(5, w.length())));
        return k;
    }
    private Ozet() { }
}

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
    private static final Pattern KAPAK = Pattern.compile("(?i)<meta[^>]{0,200}?[\"']og:image[\"'][^>]{0,200}?content=[\"']([^\"'>]+)|<meta[^>]{0,60}?content=[\"']([^\"'>]+)[\"'][^>]{0,200}?[\"']og:image[\"']");
    private static final Pattern COP = Pattern.compile("abone ol|tıklayın|tıklayınız|çerez|reklam|bizi takip|uygulamayı indir|yorum yap|tüm hakları|©|fotoğraf:|kaynak:|haberin devamı|ilgili haber|bildirimleri aç|whatsapp kanal|cookie|javascript|crawl|unbefugt|automatisierten zugriff|automated access|robots|newsletter|subscribe|sign up|all rights|anzeige|abonnieren|datenschutz|s'abonner|suscr[íi]b", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    static List<String> sakli(Context c, String adres) { return sakli(c, "ozetler.json", adres); }
    /** Haberin paragrafları; Türkçe seçiliyse çevrilmiş olanları. null = henüz alınmadı. */
    static List<String> tam(Context c, String adres, String ulke) {
        List<String> l = sakli(c, "metinler.json", adres);
        if (l == null || !Ceviri.acik(c, ulke)) return l;
        JSONObject b = Ceviri.bellek(c, ulke);
        List<String> o = new ArrayList<>();
        for (String s : l) { String x = b.optString(Ceviri.anahtar(s)); if (x.isEmpty() && s.length() > 60) return null; o.add(x.isEmpty() ? s : x); }
        return o;
    }
    // ---- yapay zeka özeti: kullanıcının Groq/Gemini anahtarıyla; anahtar yoksa ya da kota dolduysa haberin kendi cümleleri ----
    private static String zk(Context c, String adres, String ulke) { return (Ceviri.acik(c, ulke) || "TR".equals(ulke) ? "tr " : "or ") + adres; }
    static List<String> zeka(Context c, String adres, String ulke) { return sakli(c, "zeka.json", zk(c, adres, ulke)); }
    private static volatile String neden = "";
    static String neden() { return neden; }
    static boolean zekaHazir(Context c, String adres, String ulke) { return zeka(c, adres, ulke) != null || (Zeka.anahtarlar(c).isEmpty() && sakli(c, adres) != null); }
    static void zekaYap(Context c, Haber h, String ulke) {
        if (zeka(c, h.adres, ulke) != null) return;
        List<String> par = sakli(c, "metinler.json", h.adres);
        String m = par == null || par.isEmpty() ? h.ozet : android.text.TextUtils.join("\n", par);
        if (m.length() < 250) { neden = "metin çok kısa"; return; }
        try { sakla(c, "zeka.json", zk(c, h.adres, ulke), Zeka.ozetle(c, h.baslik, m, Ceviri.acik(c, ulke) || "TR".equals(ulke)), 60); neden = ""; }
        catch (Exception e) { neden = String.valueOf(e.getMessage()); android.util.Log.w("PanelWidget", "zeka: " + neden); }
    }
    static void tamCevir(Context c, String adres, String ulke) {
        List<String> l = sakli(c, "metinler.json", adres);
        if (l != null && Ceviri.acik(c, ulke)) Ceviri.yap(c, ulke, l, 14000);
    }
    private static void sakla(Context c, String dosya, String adres, List<String> l, int en) {
        synchronized (Ozet.class) {
            try {
                JSONObject o = Ayar.json(c, dosya), y = new JSONObject();
                List<String> k = new ArrayList<>();
                for (Iterator<String> it = o.keys(); it.hasNext(); ) { String s = it.next(); if (!s.equals(adres)) k.add(s); }
                for (String s : k.subList(Math.max(0, k.size() - en), k.size())) y.put(s, o.get(s));
                Ayar.yaz(c, dosya, y.put(adres, new JSONArray(l)).toString());
            } catch (Exception ignored) { }
        }
    }
    static List<String> sakli(Context c, String dosya, String adres) {
        JSONArray a = Ayar.json(c, dosya).optJSONArray(adres);
        List<String> l = new ArrayList<>();
        for (int i = 0; a != null && i < a.length(); i++) l.add(a.optString(i));
        return a == null ? null : l;
    }
    /** Cümleleri bulup saklar; metin alınamazsa akışın kendi özeti kalır. */
    static void hazirla(Context c, Haber h, String ulke) {
        List<String> l = new ArrayList<>();
        List<String> par = new ArrayList<>();
        try {
            String html = Net.text(h.adres, 2500000, 7000);
            if (h.foto.isEmpty()) {
                Matcher k = KAPAK.matcher(html);
                String u = k.find() ? Akis.coz(k.group(1) != null ? k.group(1) : k.group(2)).trim() : "";
                if (u.startsWith("//")) u = "https:" + u;
                if (u.startsWith("http") && u.length() < 700 && !u.matches("(?i).*(logo|default|placeholder).*")) sakla(c, "kapak.json", h.adres, java.util.Collections.singletonList(u.replaceFirst("^http:", "https:")), 60);
            }
            par = paragraflar(html);
            l = sec(android.text.TextUtils.join(" ", par), h.baslik);
        } catch (Exception e) { android.util.Log.w("PanelWidget", "özet " + e); }
        int uz = 0;
        for (String s : l) uz += s.length();
        if (uz < h.ozet.length() || uz < 120) { l = new ArrayList<>(); if (h.ozet.length() > 20) for (String s : CUMLE.split(h.ozet)) l.add(s); }
        if (!l.isEmpty() && Ceviri.acik(c, ulke)) {
            Ceviri.yap(c, ulke, l, 6000);
            JSONObject b = Ceviri.bellek(c, ulke);
            for (int i = 0; i < l.size(); i++) { String t = b.optString(Ceviri.anahtar(l.get(i))); if (!t.isEmpty()) l.set(i, t); }
        }
        int tu = 0;
        for (String s : par) tu += s.length();
        sakla(c, "metinler.json", h.adres, tu < 250 ? new ArrayList<>() : par, 15);
        sakla(c, "ozetler.json", h.adres, l, 40);
    }
    static List<String> paragraflar(String html) {
        List<String> g = new ArrayList<>(), p = new ArrayList<>();
        Matcher m = GOVDE.matcher(html);
        if (m.find()) try { for (String s : new JSONArray("[\"" + m.group(1).replaceAll("[\\n\\r\\t]", " ") + "\"]").getString(0).replaceAll("(?i)</p>|<br ?/?>", "\n").split("\\s*\\n\\s*")) ekle(g, Akis.duz(s)); } catch (Exception ignored) { }
        m = PAR.matcher(AT.matcher(html).replaceAll(" "));
        while (m.find()) { String s = Akis.duz(m.group(1)); if (s.length() > 45) ekle(p, s); }
        int a = 0, b = 0;
        for (String s : g) a += s.length();
        for (String s : p) b += s.length();
        if (a >= 300 || a >= b) p = g;
        if (Math.max(a, b) < 200) {
            m = META.matcher(html);
            if (m.find()) { Matcher i = ICERIK.matcher(m.group()); if (i.find()) { String s = Akis.duz(i.group(1) != null ? i.group(1) : i.group(2)); if (s.length() > Math.max(a, b)) { p = new ArrayList<>(); p.add(s); } } }
        }
        return p;
    }
    /** Uzun paragrafı okunur parçalara böler; reklam ve abonelik satırlarını atar. */
    private static void ekle(List<String> l, String s) {
        s = s.replaceAll("\\s*\\([^()]{0,20}https?://[^)]*\\)", "").replaceAll("https?://\\S+", "").trim();   // metindeki link kalıntıları
        int top = 0;
        for (String x : l) top += x.length();
        if (s.length() < 3 || top > 14000 || l.contains(s) || (s.length() < 260 && COP.matcher(s).find())) return;
        if (s.length() <= 600) { l.add(s); return; }
        StringBuilder b = new StringBuilder();
        for (String c : CUMLE.split(s)) { if (b.length() > 0 && b.length() + c.length() > 420) { l.add(b.toString()); b.setLength(0); } b.append(b.length() > 0 ? " " : "").append(c); }
        if (b.length() > 0) l.add(b.toString());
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

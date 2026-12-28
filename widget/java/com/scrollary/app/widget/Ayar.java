package com.scrollary.app.widget;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.List;

/** Widget ayarları (bütün widget'lar için ortak), widget başına durum ve veri önbelleği. */
final class Ayar {
    static final int[][] RENK = {   // zemin, vurgu
        { 0xFF10131A, 0xFFFFC46B }, { 0xFF7A0010, 0xFFFFD9A0 }, { 0xFF0E2A52, 0xFFFFD27A }, { 0xFF063A30, 0xFFFFE08A }, { 0xFF2E1C60, 0xFFFFC9E0 },
        { 0xFF053644, 0xFF8FE9FF }, { 0xFF4A240E, 0xFFFFE1A8 }, { 0xFF2A323E, 0xFF9AD8FF } };
    static final String[] RENK_AD = { "Gece", "Kırmızı", "Lacivert", "Zümrüt", "Mor", "Turkuaz", "Bakır", "Grafit" };
    static final int[] SURE = { 5, 8, 12, 20 };
    static final String[] BICIM = { "son", "gundem", "tum" };

    /** Uzaktan ayarda renk listesi varsa o, yoksa hazır renkler. */
    static int renkSayisi(Context c) { org.json.JSONArray a = Uzak.renkler(c); return a == null ? RENK.length : a.length(); }
    static int[] renkOf(Context c, int i) {
        org.json.JSONArray a = Uzak.renkler(c);
        try { if (a != null) return new int[] { android.graphics.Color.parseColor(a.getJSONArray(i).getString(0)), android.graphics.Color.parseColor(a.getJSONArray(i).getString(1)) }; } catch (Exception ignored) { }
        return RENK[Math.min(i, RENK.length - 1)];
    }
    static String renkAd(Context c, int i) { org.json.JSONArray a = Uzak.renkler(c); return a != null && a.optJSONArray(i) != null ? a.optJSONArray(i).optString(2) : RENK_AD[Math.min(i, RENK_AD.length - 1)]; }

    // ---- veri tasarrufu ve sayacı ----
    static boolean tasarruf(Context c) { return p(c).getBoolean("tasarruf", true); }
    static boolean mobil(Context c) {
        try { return ((android.net.ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE)).isActiveNetworkMetered(); } catch (Exception e) { return false; }
    }
    static boolean gece(Context c) {
        int s = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY);
        return tasarruf(c) && s >= Uzak.sayi(c, "gece_bas", 0, 0, 23) && s < Uzak.sayi(c, "gece_bit", 7, 0, 23);
    }
    private static String gun() { return new java.text.SimpleDateFormat("yyyyMMdd", java.util.Locale.US).format(new java.util.Date()); }
    static synchronized void veriSay(Context c) {
        long n = Net.INEN.getAndSet(0);
        if (n <= 0) return;
        SharedPreferences s = p(c);
        boolean ayni = gun().equals(s.getString("veri_gun", ""));
        SharedPreferences.Editor e = s.edit();
        if (!ayni) e.putString("veri_gun", gun()).putLong("veri_dun", s.getLong("veri_top", 0)).putLong("veri_dun_mob", s.getLong("veri_mob", 0));
        e.putLong("veri_top", (ayni ? s.getLong("veri_top", 0) : 0) + n).putLong("veri_mob", (ayni ? s.getLong("veri_mob", 0) : 0) + (mobil(c) ? n : 0)).apply();
    }

    private static SharedPreferences p(Context c) { return c.getSharedPreferences("panel_widget", Context.MODE_PRIVATE); }

    static int renk(Context c) { return Math.max(0, Math.min(renkSayisi(c) - 1, p(c).getInt("renk", 0))); }
    /** 0 = dolu, 100 = tamamen saydam */
    static int saydam(Context c) { return p(c).getInt("saydam", 45); }
    static int sure(Context c) { return p(c).getInt("sure", 5); }
    /** Yazı boyutları, sp. Eski Küçük/Normal/Büyük seçimi başlangıç değeri olur. */
    static final int OKU_AZ = 10, OKU_COK = 30, LISTE_AZ = 10, LISTE_COK = 20;
    private static int eskiYazi(Context c) { return Math.max(0, Math.min(2, p(c).getInt("yazi", 1))); }
    /** Eski sürümde ana ekran yazıyı telefonun yazı ölçeği kadar küçültüyordu; seçilen boyut bir kez, ekranda görünene çevrilir. */
    static void boyGecis(Context c) {
        if (p(c).getBoolean("boy_kesin", false)) return;
        float o = c.getResources().getConfiguration().fontScale;
        android.content.SharedPreferences.Editor e = p(c).edit().putBoolean("boy_kesin", true);
        if (o > 1.02f && (p(c).contains("boy_oku") || p(c).contains("boy_liste"))) e.putInt("boy_oku", Math.round(okuBoy(c) / o)).putInt("boy_liste", Math.round(listeBoy(c) / o));
        e.commit();
    }
    static int okuBoy(Context c) { return Math.max(OKU_AZ, Math.min(OKU_COK, p(c).getInt("boy_oku", new int[] { 12, 14, 16 }[eskiYazi(c)]))); }
    static int listeBoy(Context c) { return Math.max(LISTE_AZ, Math.min(LISTE_COK, p(c).getInt("boy_liste", new int[] { 12, 14, 15 }[eskiYazi(c)]))); }
    /** Habere dokununca: 0 = tam metin, 1 = özet, 2 = doğrudan Scrollary */
    static int dokununca(Context c) { return p(c).getInt("dokununca", p(c).getBoolean("ozetle", true) ? 0 : 2); }
    static boolean ozetle(Context c) { return dokununca(c) != 2; }
    /** Açık haberde özet mi, tam metin mi görünüyor */
    static boolean ozet(Context c, int id) { return p(c).getBoolean("ozet" + id, false); }

    static boolean foto(Context c) { return p(c).getBoolean("foto", true); }
    static void koy(Context c, String k, int v) { p(c).edit().putInt(k, v).apply(); }
    static void koy(Context c, String k, boolean v) { p(c).edit().putBoolean(k, v).apply(); }
    static void koy(Context c, String k, String v) { p(c).edit().putString(k, v).apply(); }
    static String al(Context c, String k, String d) { return p(c).getString(k, d); }
    static boolean al(Context c, String k, boolean d) { return p(c).getBoolean(k, d); }
    static long an(Context c, String k) { return p(c).getLong(k, 0); }
    static void an(Context c, String k, long v) { p(c).edit().putLong(k, v).apply(); }

    static List<String> liste(Context c, String k, String d) {
        List<String> out = new ArrayList<>();
        for (String s : p(c).getString(k, d).split("\\|")) if (s.length() > 0 && !out.contains(s)) out.add(s);
        return out;
    }
    static void liste(Context c, String k, List<String> v) {
        StringBuilder b = new StringBuilder();
        for (String s : v) { if (b.length() > 0) b.append('|'); b.append(s.replace("|", " ")); }
        koy(c, k, b.toString());
    }
    static List<String> fiyatlar(Context c) { return liste(c, "fiyat", "ONS|USD|AVAXUSDT"); }

    // ---- widget başına durum: haber biçimi, ülke ve açık pencere ----
    static String bicim(Context c, int id) { return p(c).getString("bicim" + id, p(c).getString("bicim", "gundem")); }
    static String ulke(Context c, int id) { return p(c).getString("ulke" + id, p(c).getString("ulke", "TR")); }
    static void bicim(Context c, int id, String v) { p(c).edit().putString("bicim" + id, v).putString("bicim", v).apply(); }
    static void ulke(Context c, int id, String v) { p(c).edit().putString("ulke" + id, v).putString("ulke", v).apply(); }
    static void pencere(Context c, int id, String ad, String deger, long sureMs) {
        p(c).edit().putString("pen" + id, ad).putString("deg" + id, deger).putLong("bit" + id, System.currentTimeMillis() + sureMs).apply();
    }
    static String pencere(Context c, int id) { return System.currentTimeMillis() < p(c).getLong("bit" + id, 0) ? p(c).getString("pen" + id, "") : ""; }
    static String deger(Context c, int id) { return p(c).getString("deg" + id, ""); }
    static void kapat(Context c, int id) { p(c).edit().remove("pen" + id).remove("deg" + id).remove("bit" + id).apply(); }
    static void sil(Context c, int id) { p(c).edit().remove("pen" + id).remove("deg" + id).remove("bit" + id).remove("bicim" + id).remove("ulke" + id).apply(); }

    // ---- dosya önbelleği ----
    static synchronized void yaz(Context c, String ad, String veri) {
        File f = new File(c.getFilesDir(), "w_" + ad), t = new File(c.getFilesDir(), "w_" + ad + ".tmp");
        try (FileOutputStream o = new FileOutputStream(t)) { o.write(veri.getBytes("UTF-8")); } catch (Exception e) { t.delete(); return; }
        if (!t.renameTo(f)) t.delete();
    }
    static synchronized String oku(Context c, String ad) {
        File f = new File(c.getFilesDir(), "w_" + ad);
        if (!f.exists()) return "";
        try (FileInputStream i = new FileInputStream(f)) {
            byte[] b = new byte[(int) f.length()];
            int n = 0;
            for (int k; n < b.length && (k = i.read(b, n, b.length - n)) > 0; ) n += k;
            return new String(b, 0, n, "UTF-8");
        } catch (Exception e) { return ""; }
    }
    static JSONObject json(Context c, String ad) { try { return new JSONObject(oku(c, ad)); } catch (Exception e) { return new JSONObject(); } }
    static JSONArray dizi(Context c, String ad) { try { return new JSONArray(oku(c, ad)); } catch (Exception e) { return new JSONArray(); } }

    private Ayar() { }
}

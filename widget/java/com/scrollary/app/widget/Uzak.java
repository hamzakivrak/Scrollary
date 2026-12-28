package com.scrollary.app.widget;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.util.regex.Pattern;

/**
 * Depodaki widget/uzak.json: kaynaklar, eleme kuralları, yenileme sıklığı ve renkler APK değişmeden buradan güncellenir.
 * Yalnızca veri okunur, kod çalıştırılmaz; bozuk ya da sınır dışı değer yok sayılır. Yeni APK var mı bilgisi de buradan izlenir.
 */
final class Uzak {
    private static JSONObject bellek;
    private static Pattern dolgu;
    private static long okundu;

    static String adres(Context c, String ad) {
        try (InputStream in = c.getAssets().open("widget_adres.json")) {
            byte[] b = new byte[in.available()];
            int n = in.read(b);
            return new JSONObject(new String(b, 0, n, "UTF-8")).getString(ad);
        } catch (Exception e) { return ""; }
    }
    static void cek(Context c, boolean zorla) {
        long simdi = System.currentTimeMillis();
        if (!zorla && simdi - Ayar.an(c, "uzak_an") < 3 * 3600000L) return;
        try {
            JSONObject o = new JSONObject(Net.text(adres(c, "uzak"), 200000, 6000));
            Ayar.yaz(c, "uzak.json", o.toString());
            bellek = null;
            Ayar.an(c, "uzak_an", simdi);
        } catch (Exception e) { android.util.Log.w("PanelWidget", "uzak ayar " + e); }
        try {
            JSONObject s = new JSONObject(Net.text(adres(c, "surum"), 20000, 6000));
            if (s.getInt("kod") > 0 && s.getString("sha256").length() == 64) Ayar.yaz(c, "surum.json", s.toString());
            Ayar.an(c, "surum_an", simdi);
        } catch (Exception e) { android.util.Log.w("PanelWidget", "sürüm bilgisi " + e); }
    }
    private static synchronized JSONObject al(Context c) {
        if (bellek == null || System.currentTimeMillis() - okundu > 600000) {
            bellek = Ayar.json(c, "uzak.json");
            okundu = System.currentTimeMillis();
            try { dolgu = bellek.optString("ele").isEmpty() ? null : Pattern.compile(bellek.optString("ele")); } catch (Exception e) { dolgu = null; }
        }
        return bellek;
    }
    static boolean ele(Context c, String baslik) { al(c); Pattern p = dolgu; return p != null && p.matcher(baslik.toLowerCase(new java.util.Locale("tr"))).find(); }
    static JSONArray kaynakEk(Context c, String ulke) { JSONObject o = al(c).optJSONObject("kaynak_ekle"); return o == null ? null : o.optJSONArray(ulke); }
    static boolean kaynakSil(Context c, String ad) { JSONArray a = al(c).optJSONArray("kaynak_cikar"); for (int i = 0; a != null && i < a.length(); i++) if (ad.equals(a.optString(i))) return true; return false; }
    static String yazi(Context c, String ad) { return al(c).optString(ad); }
    static int sayi(Context c, String ad, int yoksa, int az, int cok) { int v = al(c).optInt(ad, yoksa); return v < az || v > cok ? yoksa : v; }
    /** [[zemin, vurgu, ad], ...]; hazır renklerin yerine geçer. */
    static JSONArray renkler(Context c) { JSONArray a = al(c).optJSONArray("renkler"); return a != null && a.length() >= 4 && a.length() <= 9 ? a : null; }

    // ---------------------------------------------------------------- sürüm
    @SuppressWarnings("deprecation")
    static int kurulu(Context c) {
        try { PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0); return Build.VERSION.SDK_INT >= 28 ? (int) p.getLongVersionCode() : p.versionCode; } catch (Exception e) { return Integer.MAX_VALUE; }
    }
    static JSONObject yeni(Context c) { JSONObject s = Ayar.json(c, "surum.json"); return s.optInt("kod") > kurulu(c) ? s : null; }
    static boolean goster(Context c) { return System.currentTimeMillis() > Ayar.an(c, "guncelleme_sonra") && yeni(c) != null; }
    private Uzak() { }
}

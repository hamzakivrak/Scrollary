package com.scrollary.app.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.AlarmClock;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.text.style.AbsoluteSizeSpan;
import android.text.style.StyleSpan;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import com.scrollary.app.MainActivity;
import com.scrollary.app.R;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

/** Widget'ın ekrana çizilmesi. Boyuta göre üç düzen: dar, kompakt (alçak) ve büyük. */
final class Cizim {
    static final String[][] ULKE = { { "TR", "🇹🇷", "Türkiye" }, { "EN", "🇬🇧", "İngilizce" }, { "DE", "🇩🇪", "Almanya" }, { "FR", "🇫🇷", "Fransa" }, { "ES", "🇪🇸", "İspanya" }, { "RU", "🇷🇺", "Rusya" }, { "AR", "🇸🇦", "Arapça" }, { "HI", "🇮🇳", "Hindistan" } };
    private static final int YESIL = 0xFFB4F5C8, KIRMIZI = 0xFFFFC2BA, KOYU = 0xFF141821, BEYAZ = 0xFFFFFFFF;

    private final Context c;
    private final int id, w, h, vurgu;
    private final float yog;
    private final String pk;

    private Cizim(Context c, int id, int w, int h) {
        this.c = c; this.id = id; this.w = w; this.h = h;
        vurgu = Ayar.renkOf(c, Ayar.renk(c))[1];
        yog = c.getResources().getDisplayMetrics().density;
        pk = c.getPackageName();
    }

    static void hepsi(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : PanelWidget.kimlikler(c)) ciz(c, m, id);
    }
    static void ciz(Context c, AppWidgetManager m, int id) {
        try {
            Ayar.boyGecis(c);
            int[] by = boyut(c, m, id);
            m.updateAppWidget(id, yap(c, id, by[0], by[1]));
            m.notifyAppWidgetViewDataChanged(id, Ayar.pencere(c, id).equals("haber") ? R.id.metin : R.id.liste);
        } catch (Exception e) { android.util.Log.w("PanelWidget", "çizilemedi", e); }
    }
    private static int[] boyut(Context c, AppWidgetManager m, int id) {
            Bundle o = m.getAppWidgetOptions(id);
            boolean yatay = c.getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
            int w = o.getInt(yatay ? AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH : AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o.getInt(yatay ? AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
            return w <= 0 || h <= 0 ? new int[] { 330, 170 } : new int[] { w, h };
    }

    static RemoteViews yap(Context c, int id, int w, int h) { return new Cizim(c, id, w, h).kok(); }

    // ---------------------------------------------------------------- dokunuşlar
    static PendingIntent is(Context c, int id, String ne, String deger) {
        Intent i = new Intent(c, PanelWidget.class).setAction(PanelWidget.DOKUN).setData(Uri.parse("panel://" + id + "/" + ne + "/" + Uri.encode(deger))).addFlags(Intent.FLAG_RECEIVER_FOREGROUND)
            .putExtra("id", id).putExtra("ne", ne).putExtra("deger", deger);
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    private PendingIntent is(String ne, String deger) { return is(c, id, ne, deger); }
    private PendingIntent ekran(Intent i, String ad) { return PendingIntent.getActivity(c, 0, i.setData(Uri.parse("panel://" + id + "/ekran/" + ad)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
    private PendingIntent haberAc(Haber x) { return ekran(new Intent(c, MainActivity.class).putExtra(Kopru.HABER, x.json().toString()), "haber/" + Uri.encode(x.adres)); }
    private PendingIntent ozetAc(Haber x) {
        Intent i = new Intent(c, PanelWidget.class).setAction(PanelWidget.DOKUN).setData(Uri.parse("panel://" + id + "/ozet/" + Uri.encode(x.adres))).addFlags(Intent.FLAG_RECEIVER_FOREGROUND).putExtra("id", id).putExtra("ne", "haber").putExtra("deger", x.json().toString());
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    /** Listedeki dokunuş: satır ne yapılacağını kendisi ekler, hedef hep bu widget'tır. */
    private static PendingIntent yayinSablon(Context c, int id) {
        Intent i = new Intent(c, PanelWidget.class).setAction(PanelWidget.DOKUN).setData(Uri.parse("panel://" + id + "/satir")).addFlags(Intent.FLAG_RECEIVER_FOREGROUND).putExtra("id", id);
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
    }
    static Haber acikHaber(Context c, int id) {
        JSONObject o = Ayar.json(c, "acik_" + id + ".json");
        return o.optString("u").isEmpty() ? null : Haber.oku(o);
    }
    /** Haber özeti: üstte kaynak ve ev düğmesi, ortada kaydırılan metin, altta düğmeler. */
    private void oku(RemoteViews r) {
        Haber x = acikHaber(c, id);
        RemoteViews u = p(R.layout.p_oku);
        u.setTextViewText(R.id.oku_kaynak, alt(x));
        u.setOnClickPendingIntent(R.id.oku_ev, is("ana", ""));
        boolean alcak = h < 215;   // alçak boyutta üst satır yok: bütün yer metnin, ev düğmesi altta
        boolean ab = w >= 300;
        for (int v : new int[] { R.id.oku_az, R.id.oku_boy, R.id.oku_cok }) u.setViewVisibility(v, ab ? View.VISIBLE : View.GONE);
        u.setTextViewText(R.id.oku_boy, "" + Ayar.okuBoy(c));
        u.setOnClickPendingIntent(R.id.oku_az, is("boy", "-"));
        u.setOnClickPendingIntent(R.id.oku_cok, is("boy", "+"));
        if (!alcak) r.addView(R.id.ust, u);
        Intent i = new Intent(c, ListeServis.class).putExtra("id", id).putExtra("oku", true).putExtra("alcak", alcak).putExtra("w", w).putExtra("adres", x.adres);
        i.setData(Uri.parse("panel://" + id + "/oku/" + alcak + "/" + w + "/" + Uri.encode(x.adres)));   // her haber baştan açılsın
        r.setRemoteAdapter(R.id.metin, i);
        r.setPendingIntentTemplate(R.id.metin, yayinSablon(c, id));
        RemoteViews s = p(R.layout.p_aralik);
        s.removeAllViews(R.id.sira);
        s.addView(R.id.sira, dugme(w < 230 ? "Sonra" : "Sonraki", true, is("sonraki", x.adres)));
        boolean oz = Ayar.ozet(c, id);
        s.addView(R.id.sira, dugme(oz ? (w < 230 ? "Metin" : "Tam metin") : "Özet", false, is("metin", oz ? "tam" : "ozet")));
        if (w >= 230) s.addView(R.id.sira, dugme("Scrollary", false, haberAc(x)));
        if (alcak) { RemoteViews e = p(R.layout.d_ev); e.setOnClickPendingIntent(R.id.oku_ev, is("ana", "")); s.addView(R.id.sira, e); }
        r.addView(R.id.alt, s);
    }
    static PendingIntent haberSablon(Context c, int id) {
        if (Ayar.ozetle(c)) return yayinSablon(c, id);
        return PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class).setData(Uri.parse("panel://" + id + "/liste")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));   // listedeki satır kendi haberini ekler; hedef ekran sabittir
    }

    // ---------------------------------------------------------------- düzen
    private RemoteViews p(int l) { return new RemoteViews(pk, l); }

    private RemoteViews kok() {
        RemoteViews r = p(R.layout.w_ana);
        int zemin = Ayar.renkOf(c, Ayar.renk(c))[0];
        r.setInt(R.id.zemin, "setColorFilter", zemin);
        r.setInt(R.id.zemin, "setImageAlpha", Math.round(255 * (100 - Ayar.saydam(c)) / 100f));
        r.removeAllViews(R.id.ust);
        r.removeAllViews(R.id.dolgu);
        boolean liste = false;
        String pen = Ayar.pencere(c, id);
        r.removeAllViews(R.id.alt);
        boolean oku = pen.equals("haber") && acikHaber(c, id) != null;
        r.setViewVisibility(R.id.metin, oku ? View.VISIBLE : View.GONE);
        r.setViewVisibility(R.id.liste, oku ? View.GONE : View.VISIBLE);
        if (oku) { oku(r); liste = true; }
        else if (w < 230) dar(r, pen);
        else if (!pen.isEmpty()) pencere(r, pen);
        else {
            boolean buyuk = h >= 225;
            r.addView(R.id.ust, baslik(buyuk ? R.layout.p_bas_buyuk : R.layout.p_bas));
            int kalan = h - 15 - (buyuk ? 81 : 55);
            if (kalan >= 40) { r.addView(R.id.ust, fiyat(buyuk)); kalan -= buyuk ? 51 : 35; }
            List<Haber> l = Veri.liste(c, Ayar.bicim(c, id), Ayar.ulke(c, id));
            if (!buyuk) { if (kalan >= 40) r.addView(R.id.dolgu, serit(l, kalan)); }
            else {
                r.addView(R.id.ust, sekme());
                kalan -= 39;
                if (l.isEmpty()) r.addView(R.id.dolgu, bos());
                else if (kalan >= 165 && l.size() >= 2) {   // öne çıkan haberler kendiliğinden değişir, altında kaydırılan liste durur
                    r.addView(R.id.ust, manset(l.subList(0, ust(l)), R.layout.p_manset, false));
                    listeKur(r);
                    liste = true;
                } else r.addView(R.id.dolgu, manset(l, R.layout.p_manset_dolu, kalan >= 125));
            }
        }
        r.setViewVisibility(R.id.liste_kutu, liste ? View.VISIBLE : View.GONE);
        r.setViewVisibility(R.id.dolgu, liste ? View.GONE : View.VISIBLE);
        return r;
    }

    private RemoteViews baslik(int l) {
        RemoteViews r = p(l);
        r.setOnClickPendingIntent(R.id.saat_kutu, PendingIntent.getActivity(c, 0, new Intent(AlarmClock.ACTION_SHOW_ALARMS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        r.setOnClickPendingIntent(R.id.ayar, ekran(new Intent(c, AyarEkrani.class).putExtra("id", id), "ayar"));
        String tr = w >= 345 || l == R.layout.p_bas_buyuk && w >= 335 ? "d MMMM EEEE" : w < 290 && l != R.layout.p_dar ? "d MMM EEE" : "d MMM EEEE";
        r.setCharSequence(R.id.tarih, "setFormat12Hour", tr);
        r.setCharSequence(R.id.tarih, "setFormat24Hour", tr);
        boolean gun = Uzak.goster(c);   // yeni sürüm varsa tarihin yerinde yazar
        r.setViewVisibility(R.id.guncelle, gun ? View.VISIBLE : View.GONE);
        r.setViewVisibility(R.id.tarih, gun ? View.GONE : View.VISIBLE);
        if (gun) { r.setTextColor(R.id.guncelle, vurgu); r.setOnClickPendingIntent(R.id.guncelle, ekran(new Intent(c, Guncelle.class), "guncelle")); }
        if (l != R.layout.p_dar) {
            r.setViewVisibility(R.id.yenile_kutu, w < 290 ? View.GONE : View.VISIBLE);
            r.setOnClickPendingIntent(R.id.yenile, is("yenile", ""));
            boolean don = System.currentTimeMillis() < Ayar.an(c, "donuyor");
            r.setViewVisibility(R.id.donuyor, don ? View.VISIBLE : View.GONE);
            r.setViewVisibility(R.id.yenile, don ? View.INVISIBLE : View.VISIBLE);
        }
        r.setOnClickPendingIntent(R.id.hava_kutu, is("hava", ""));
        JSONObject k = Veri.hava(c, Veri.OTO), a = simdi(k);
        if (a == null) { r.setTextViewText(R.id.isi, "–"); r.setTextViewText(R.id.yer, "Hava bekleniyor"); return r; }
        r.setImageViewResource(R.id.hava_simge, Bicim.havaSimge(a.optInt("weather_code"), a.optInt("is_day", 1) == 1));
        r.setContentDescription(R.id.hava_kutu, k.optString("ad") + ", " + Bicim.havaAd(a.optInt("weather_code")) + ", 5 günlük havayı aç");
        r.setTextViewText(R.id.isi, Math.round(a.optDouble("temperature_2m")) + "°");
        r.setTextViewText(R.id.yer, k.optString("ad"));
        if (l == R.layout.p_bas_buyuk) r.setTextViewText(R.id.hava_ek, Bicim.havaAd(a.optInt("weather_code")));
        return r;
    }
    /** Son yüklemeden sonra saat ilerlediyse o saatin tahmini gösterilir. */
    private static JSONObject simdi(JSONObject k) {
        JSONObject v = k.optJSONObject("veri");
        if (v == null) return null;
        JSONObject a = v.optJSONObject("current");
        if (System.currentTimeMillis() - k.optLong("an") < 75 * 60000L) return a;
        JSONObject s = v.optJSONObject("hourly");
        JSONArray z = s == null ? null : s.optJSONArray("time");
        try {
            for (int i = 0; z != null && i < z.length(); i++) if (Math.abs(z.getLong(i) * 1000 - System.currentTimeMillis()) <= 1800000)
                return new JSONObject().put("temperature_2m", s.getJSONArray("temperature_2m").getDouble(i)).put("weather_code", s.getJSONArray("weather_code").getInt(i)).put("is_day", s.getJSONArray("is_day").getInt(i));
        } catch (Exception ignored) { }
        return null;
    }

    private RemoteViews fiyat(boolean buyuk) {
        RemoteViews r = p(buyuk ? R.layout.p_fiyat_buyuk : R.layout.p_fiyat);
        r.removeAllViews(R.id.fiyatlar);
        JSONObject q = Ayar.json(c, "fiyat.json");
        List<String> kod = Ayar.fiyatlar(c);
        int en = buyuk ? (w - 28) / 74 : (w - 28) / 98;
        for (String k : kod.subList(0, Math.min(Math.max(2, en), kod.size()))) r.addView(R.id.fiyatlar, tekFiyat(p(buyuk ? R.layout.f_buyuk : R.layout.f_kucuk), k, q, buyuk || w / Math.min(en, kod.size()) >= 145));
        return r;
    }
    private RemoteViews tekFiyat(RemoteViews f, String k, JSONObject q, boolean fark) {
        JSONObject o = q.optJSONObject(k);
        boolean eski = o != null && System.currentTimeMillis() - o.optLong("an") > 3 * 3600000L;
        f.setTextViewText(R.id.f_ad, Veri.kisa(k));
        f.setTextViewText(R.id.f_deger, o == null ? "–" : Veri.isaret(k) + Bicim.sayi(o.optDouble("v")));
        double d = o == null ? 0 : o.optDouble("d", 0);
        boolean goster = fark && o != null && (eski || Math.abs(d) >= 0.05);
        f.setViewVisibility(R.id.f_fark, goster ? View.VISIBLE : View.GONE);
        if (goster) { f.setTextViewText(R.id.f_fark, eski ? "eski" : Bicim.degisim(d)); f.setTextColor(R.id.f_fark, eski ? 0xB3FFFFFF : d < 0 ? KIRMIZI : YESIL); }
        if (Veri.grafikVar(k)) f.setOnClickPendingIntent(R.id.f, is("grafik", k + ";0"));
        return f;
    }

    // ---------------------------------------------------------------- haber
    private RemoteViews sekme() {
        RemoteViews r = p(R.layout.p_sekme);
        int[] d = { R.id.b_son, R.id.b_gundem, R.id.b_tum };
        String s = Ayar.bicim(c, id);
        for (int i = 0; i < 3; i++) {
            boolean on = Ayar.BICIM[i].equals(s);
            r.setInt(d[i], "setBackgroundResource", on ? R.drawable.w_dugme_secili : R.drawable.w_dugme);
            r.setTextColor(d[i], on ? KOYU : BEYAZ);
            r.setOnClickPendingIntent(d[i], is("bicim", Ayar.BICIM[i]));
        }
        String[] u = ulke();
        r.setTextViewText(R.id.ulke, u[1] + " " + u[0] + " ▾");
        r.setContentDescription(R.id.ulke, "Haber ülkesi: " + u[2]);
        r.setOnClickPendingIntent(R.id.ulke, is("ulkeler", ""));
        return r;
    }
    private String[] ulke() { String k = Ayar.ulke(c, id); for (String[] u : ULKE) if (u[0].equals(k)) return u; return ULKE[0]; }

    private RemoteViews serit(List<Haber> l, int kalan) {
        RemoteViews r = p(R.layout.p_serit);
        String b = Ayar.bicim(c, id);
        String[] u = ulke();
        r.setTextViewText(R.id.bicim, b.equals("son") ? "⚡ Son dk" : b.equals("gundem") ? "🔥 Gündem" : "Tümü");
        r.setOnClickPendingIntent(R.id.bicim, is("bicim", b.equals("son") ? "gundem" : b.equals("gundem") ? "tum" : "son"));   // dokundukça sıradaki biçim
        r.setTextViewText(R.id.ulke, u[1] + " " + u[0] + " ▾");
        r.setContentDescription(R.id.ulke, "Haber ülkesi: " + u[2]);
        r.setOnClickPendingIntent(R.id.ulke, is("ulkeler", ""));
        r.removeAllViews(R.id.cevir);
        if (l.isEmpty()) { RemoteViews m = p(R.layout.m_kucuk); m.setTextViewText(R.id.m_baslik, bosYazi()); m.setTextViewText(R.id.m_alt, ""); r.addView(R.id.cevir, m); return r; }
        doldur(r, l, R.layout.m_kucuk, 15, false, kalan >= 74 ? 3 : 2, kalan);
        return r;
    }
    /** Büyük düzende ilk haberler üstte sırayla değişir, kalanlar listede durur: aynı haber iki yerde görünmez. */
    private static int ust(List<Haber> l) { return l.size() >= 9 ? 6 : l.size() >= 6 ? 3 : 1; }
    static List<Haber> kalan(List<Haber> l) { return l.size() >= 2 ? l.subList(ust(l), l.size()) : l; }
    private RemoteViews manset(List<Haber> l, int duzen, boolean ozet) {
        RemoteViews r = p(duzen);
        r.removeAllViews(R.id.cevir);
        doldur(r, l, R.layout.m_buyuk, 12, ozet, 3, 0);
        return r;
    }
    private void doldur(RemoteViews r, List<Haber> l, int duzen, int en, boolean ozet, int satir, int kalan) {
        r.setInt(R.id.cevir, "setFlipInterval", Ayar.sure(c) * 1000);
        int secili = Ayar.listeBoy(c), n = Math.min(en, l.size());
        float boy = secili - 14;
        boolean elle = System.currentTimeMillis() - Ayar.an(c, "mansetan" + id) < 120000 && n > 1;   // okla gezilirken seçilen haberden başlar ve daha yavaş akar
        int bas = elle ? (int) (Ayar.an(c, "manset" + id) % n) : 0;
        if (elle) r.setInt(R.id.cevir, "setFlipInterval", 20000);
        for (int s = 0; s < n; s++) {
            int i = (bas + s) % n;
            Haber x = l.get(i);
            RemoteViews m = p(duzen);
            float yb = (duzen == R.layout.m_buyuk ? 15 : duzen == R.layout.m_kucuk && satir == 2 ? 13 : 14) + boy;
            m.setInt(R.id.m_baslik, "setMaxLines", satir + (duzen == R.layout.m_dar ? 3 : 0));
            if (duzen == R.layout.m_kucuk && satir == 2 && x.gor().length() * (13 + boy) * 0.55f > 2 * (w - 158)) {   // uzun başlık: alt satırın yerine üçüncü başlık satırı
                m.setInt(R.id.m_baslik, "setMaxLines", 3);
                yb = Math.min(yb, 12.5f);
                m.setViewVisibility(R.id.m_alt, View.GONE);
            }
            if (duzen == R.layout.m_kucuk && secili > 14) {   // seçilen boyut aynen kullanılır, sığdığı kadar satır
                float yer = kalan - 15, sat = secili * 1.17f;
                int kac = (int) Math.max(1, Math.min(4, (yer + 1) / sat));
                yb = secili;
                m.setInt(R.id.m_baslik, "setMaxLines", kac);
                m.setViewVisibility(R.id.m_alt, kac * sat + 15 <= yer ? View.VISIBLE : View.GONE);
            } else if (duzen == R.layout.m_dar && secili > 14) m.setInt(R.id.m_baslik, "setMaxLines", (int) Math.max(1, (kalan - 40 - (kalan >= 130 ? 32 : 0)) / (secili * 1.17f)));
            m.setTextViewText(R.id.m_baslik, boylu(c, x.gor(), yb));
            boolean ok = n > 1 && (duzen != R.layout.m_dar || kalan >= 130);
            m.setViewVisibility(R.id.m_ok, ok ? View.VISIBLE : View.GONE);
            if (ok) { m.setOnClickPendingIntent(R.id.m_geri, is("manset", "" + (i + n - 1) % n)); m.setOnClickPendingIntent(R.id.m_ileri, is("manset", "" + (i + 1) % n)); }
            if (x.tepki || x.kaynakSayisi >= 5) m.setTextColor(R.id.m_baslik, vurgu);
            m.setTextViewText(R.id.m_alt, alt(x) + (duzen == R.layout.m_dar ? "" : "  ·  " + (i + 1) + "/" + n));
            if (duzen == R.layout.m_buyuk) {
                Bitmap f = Ayar.foto(c) ? Veri.foto(c, x.foto) : null;
                m.setViewVisibility(R.id.m_foto, f == null ? View.GONE : View.VISIBLE);
                if (f != null) m.setImageViewBitmap(R.id.m_foto, f);
                m.setViewVisibility(R.id.m_ozet, ozet && x.gorOzet().length() > 20 ? View.VISIBLE : View.GONE);
                if (ozet) m.setTextViewText(R.id.m_ozet, x.gorOzet());
            }
            m.setOnClickPendingIntent(R.id.m, Ayar.ozetle(c) ? ozetAc(x) : haberAc(x));
            r.addView(R.id.cevir, m);
        }
    }
    static String alt(Haber x) { return (x.kaynakSayisi > 1 ? x.kaynakSayisi + " kaynak · " : "") + x.kaynak + (x.tarihsiz ? "" : " · " + Bicim.sure(System.currentTimeMillis() - x.zaman)); }

    /** Listedeki satır: başlık, ardından küçük yazıyla kaynak ve süre; satırlar birbirine yakın durur. */
    static RemoteViews satir(Context c, Haber x) {
        RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.l_haber);
        SpannableStringBuilder b = new SpannableStringBuilder(x.gor());
        b.setSpan(new StyleSpan(android.graphics.Typeface.BOLD), 0, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        if (x.tepki || x.kaynakSayisi >= 5) b.setSpan(new ForegroundColorSpan(Ayar.renkOf(c, Ayar.renk(c))[1]), 0, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        int n = b.length();
        float d = c.getResources().getDisplayMetrics().density;
        b.append("  ").append(alt(x));
        b.setSpan(new AbsoluteSizeSpan(Math.round(Ayar.listeBoy(c) * d)), 0, n, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        b.setSpan(new AbsoluteSizeSpan(Math.round(Ayar.listeBoy(c) * 0.82f * d)), n, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        b.setSpan(new ForegroundColorSpan(0xCCFFFFFF), n, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        r.setTextViewText(R.id.l_yazi, b);
        Bitmap f = Ayar.foto(c) ? Veri.foto(c, x.foto) : null;
        r.setViewVisibility(R.id.l_foto, f == null ? View.GONE : View.VISIBLE);
        if (f != null) r.setImageViewBitmap(R.id.l_foto, Bitmap.createScaledBitmap(f, 112, 112, true));
        r.setOnClickFillInIntent(R.id.l, Ayar.ozetle(c) ? new Intent().putExtra("ne", "haber").putExtra("deger", x.json().toString()) : new Intent().putExtra(Kopru.HABER, x.json().toString()));
        return r;
    }
    private void listeKur(RemoteViews r) {
        Intent i = new Intent(c, ListeServis.class).putExtra("id", id);
        i.setData(Uri.parse("panel://" + id + "/veri"));
        r.setRemoteAdapter(R.id.liste, i);
        r.setPendingIntentTemplate(R.id.liste, haberSablon(c, id));
    }
    private String bosYazi() {
        String u = Ayar.ulke(c, id);
        if (Ayar.an(c, "haber_" + u) == 0) return System.currentTimeMillis() < Ayar.an(c, "donuyor") ? "Haberler geliyor…" : "Haberlere ulaşılamadı. Yenile düğmesine dokun.";
        return Ayar.bicim(c, id).equals("gundem") ? "Şu an çok kaynağın birlikte yazdığı bir olay yok." : "Son 3 saatte yeni haber yok.";
    }
    private RemoteViews bos() { RemoteViews r = p(R.layout.p_bos); r.setTextViewText(R.id.bos_yazi, bosYazi()); return r; }

    // ---------------------------------------------------------------- dar düzen (2 sütun)
    private void dar(RemoteViews r, String pen) {
        r.addView(R.id.ust, baslik(R.layout.p_dar));
        int kalan = h - 15 - 105;
        if (pen.equals("hava")) {
            RemoteViews g = p(R.layout.p_gunler);
            gunler(g, Veri.hava(c, Veri.OTO), 3);
            g.setOnClickPendingIntent(R.id.gunler, is("ana", ""));
            r.addView(R.id.dolgu, g);
            return;
        }
        if (kalan < 40) return;
        JSONObject q = Ayar.json(c, "fiyat.json");
        List<String> kod = Ayar.fiyatlar(c);
        for (int i = 0; i < Math.min(h >= 330 ? 3 : 1, kod.size()); i++) {
            RemoteViews f = p(R.layout.p_fiyat);
            f.removeAllViews(R.id.fiyatlar);
            RemoteViews t = tekFiyat(p(R.layout.f_kucuk), kod.get(i), q, false);
            t.setOnClickPendingIntent(R.id.f, null);
            f.addView(R.id.fiyatlar, t);
            r.addView(R.id.ust, f);
            kalan -= 35;
        }
        if (kalan < 60) return;
        List<Haber> l = Veri.liste(c, Ayar.bicim(c, id), Ayar.ulke(c, id));
        if (l.isEmpty()) { r.addView(R.id.dolgu, bos()); return; }
        RemoteViews m = p(R.layout.p_manset_dolu);
        m.removeAllViews(R.id.cevir);
        doldur(m, l, R.layout.m_dar, 12, false, Math.max(0, Math.min(5, (kalan - 40) / 18 - 3)), kalan);
        r.addView(R.id.dolgu, m);
    }

    // ---------------------------------------------------------------- açılan pencereler
    private void pencere(RemoteViews r, String pen) {
        RemoteViews p = p(R.layout.p_pencere);
        int iw = w - 20 - 16, ih = h - 15 - 5 - 13 - 34 - 4;   // içerik alanı
        p.setOnClickPendingIntent(R.id.pen_ev, is("ana", ""));
        p.setOnClickPendingIntent(R.id.pen_icerik, is("ana", ""));   // içeriğe tek dokunuş da ana ekrana döner
        p.removeAllViews(R.id.pen_icerik);
        p.removeAllViews(R.id.pen_alt);
        p.setViewVisibility(R.id.pen_dugme, View.GONE);
        p.setViewVisibility(R.id.pen_tr, View.GONE);
        p.setViewVisibility(R.id.pen_or, View.GONE);
        p.setTextViewText(R.id.pen_deger, "");
        p.setTextViewText(R.id.pen_ek, "");
        String deger = Ayar.deger(c, id);
        if (pen.equals("hava")) hava(p, deger.isEmpty() ? Veri.OTO : deger, iw, ih);
        else if (pen.equals("grafik")) grafik(p, deger, iw, ih);
        else if (pen.equals("ulkeler")) {
            p.setTextViewText(R.id.pen_ad, w >= 300 ? "Haber ülkesi" : "Ülke");
            boolean tr = !"orijinal".equals(Ayar.al(c, "haberdili", "turkce"));   // yabancı haberler Türkçe mi, kendi dilinde mi
            int[] dd = { R.id.pen_tr, R.id.pen_or };
            for (int i = 0; i < 2; i++) {
                boolean on = (i == 0) == tr;
                p.setViewVisibility(dd[i], View.VISIBLE);
                p.setInt(dd[i], "setBackgroundResource", on ? R.drawable.w_dugme_secili : R.drawable.w_dugme);
                p.setTextColor(dd[i], on ? KOYU : BEYAZ);
                p.setOnClickPendingIntent(dd[i], is("dil", i == 0 ? "turkce" : "orijinal"));
            }
            RemoteViews s = null;
            for (int i = 0; i < ULKE.length; i++) {
                if (i % 4 == 0) { s = p(ih >= 180 ? R.layout.p_sira_kisa : R.layout.p_sira); s.removeAllViews(R.id.sira); }
                s.addView(R.id.sira, dugme(ULKE[i][1] + "\n" + ULKE[i][2], ULKE[i][0].equals(Ayar.ulke(c, id)), is("ulke", ULKE[i][0])));
                if (i % 4 == 3) p.addView(R.id.pen_icerik, s);
            }
        } else if (pen.equals("sehirler")) {
            p.setTextViewText(R.id.pen_ad, "Hava durumu için şehir");
            List<String> l = Ayar.liste(c, "sehir", "");
            int n = Math.min(l.size(), 6) + 2;
            RemoteViews s = null;
            for (int i = 0; i < 8; i++) {
                if (i % 4 == 0) { if (i >= n) break; s = p(ih >= 180 ? R.layout.p_sira_kisa : R.layout.p_sira); s.removeAllViews(R.id.sira); }
                if (i == 0) s.addView(R.id.sira, dugme("📍\nKonumum", true, is("sehir", Veri.OTO)));
                else if (i < n - 1) s.addView(R.id.sira, dugme(l.get(i - 1).split(";")[0], false, is("sehir", l.get(i - 1))));
                else if (i == n - 1) s.addView(R.id.sira, dugme("＋\nŞehir ekle", false, ekran(new Intent(c, AyarEkrani.class).putExtra("id", id).putExtra("git", "sehir"), "sehir")));
                else { RemoteViews b = dugme("", false, is("ana", "")); b.setViewVisibility(R.id.d, View.INVISIBLE); s.addView(R.id.sira, b); }
                if (i % 4 == 3) p.addView(R.id.pen_icerik, s);
            }
        }
        r.addView(R.id.dolgu, p);
    }
    /** Yazı boyutu metnin içine kesin ölçüyle yazılır: telefonun yazı ölçeği ya da ana ekran uygulaması değiştiremez. */
    static CharSequence boylu(Context c, CharSequence s, float dp) {
        SpannableStringBuilder b = s instanceof SpannableStringBuilder ? (SpannableStringBuilder) s : new SpannableStringBuilder(s);
        b.setSpan(new AbsoluteSizeSpan(Math.round(dp * c.getResources().getDisplayMetrics().density)), 0, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        return b;
    }
    private RemoteViews dugme(String yazi, boolean secili, PendingIntent is) {
        RemoteViews d = p(secili ? R.layout.d_secili : R.layout.d_dugme);
        d.setTextViewText(R.id.d, yazi);
        d.setTextColor(R.id.d, secili ? KOYU : BEYAZ);
        d.setOnClickPendingIntent(R.id.d, is);
        return d;
    }
    private void hava(RemoteViews p, String yer, int iw, int ih) {
        JSONObject k = Veri.hava(c, yer), a = simdi(k), v = k.optJSONObject("veri");
        p.setViewVisibility(R.id.pen_dugme, View.VISIBLE);
        p.setTextViewText(R.id.pen_dugme, (yer.equals(Veri.OTO) ? "📍 " : "") + (a != null ? k.optString("ad") : yer.split(";")[0]) + " ▾");
        p.setOnClickPendingIntent(R.id.pen_dugme, is("sehirler", ""));
        if (a == null) { RemoteViews b = p(R.layout.p_bos); b.setTextViewText(R.id.bos_yazi, System.currentTimeMillis() < Ayar.an(c, "donuyor") ? "Hava durumu geliyor…" : "Hava durumuna ulaşılamadı."); p.addView(R.id.pen_icerik, b); return; }
        p.setTextViewText(R.id.pen_deger, Math.round(a.optDouble("temperature_2m")) + "°");
        p.setTextViewText(R.id.pen_ek, Bicim.havaAd(a.optInt("weather_code")));
        boolean kisa = ih >= 175;
        if (kisa) {
            if (a.has("wind_speed_10m")) {
                RemoteViews e = p(R.layout.p_ek);
                e.setTextViewText(R.id.ek, "Hissedilen " + Math.round(a.optDouble("apparent_temperature")) + "°  ·  Nem %" + a.optInt("relative_humidity_2m") + "  ·  Rüzgâr " + Math.round(a.optDouble("wind_speed_10m")) + " km/sa");
                p.addView(R.id.pen_icerik, e);
                ih -= 22;
            }
            RemoteViews e = p(R.layout.p_resim);
            e.setImageViewBitmap(R.id.resim, Resim.saatler(v, iw, ih - 92, yog, vurgu));
            e.setContentDescription(R.id.resim, "Önümüzdeki 24 saatin sıcaklık eğrisi");
            p.addView(R.id.pen_icerik, e);
        }
        RemoteViews g = p(kisa ? R.layout.p_gunler_kisa : R.layout.p_gunler);
        gunler(g, k, 5);
        p.addView(R.id.pen_icerik, g);
    }
    private void gunler(RemoteViews g, JSONObject k, int en) {
        g.removeAllViews(R.id.gunler);
        JSONObject v = k.optJSONObject("veri"), d = v == null ? null : v.optJSONObject("daily");
        if (d == null) return;
        JSONArray z = d.optJSONArray("time"), u = d.optJSONArray("temperature_2m_max"), l = d.optJSONArray("temperature_2m_min"), s = d.optJSONArray("weather_code"), y = d.optJSONArray("precipitation_probability_max");
        SimpleDateFormat f = new SimpleDateFormat("EEE", new Locale("tr")), gun = new SimpleDateFormat("yyyyMMdd", Locale.US);
        TimeZone t = TimeZone.getTimeZone(v.optString("timezone", "Europe/Istanbul"));
        f.setTimeZone(t);
        gun.setTimeZone(t);
        String bugun = gun.format(new Date());
        for (int i = 0, n = 0; z != null && i < z.length() && n < en; i++) {
            Date x = new Date(z.optLong(i) * 1000 + 12 * 3600000L);
            if (gun.format(x).compareTo(bugun) < 0) continue;
            boolean b = gun.format(x).equals(bugun);
            RemoteViews r = p(R.layout.g_gun);
            r.setTextViewText(R.id.g_ad, b ? "Bugün" : f.format(x));
            if (b) r.setTextColor(R.id.g_ad, vurgu);
            r.setImageViewResource(R.id.g_simge, Bicim.havaSimge(s.optInt(i), true));
            r.setTextViewText(R.id.g_isi, Math.round(u.optDouble(i)) + "° / " + Math.round(l.optDouble(i)) + "°");
            r.setTextViewText(R.id.g_yagis, y == null ? "" : "💧%" + y.optInt(i));
            g.addView(R.id.gunler, r);
            n++;
        }
    }
    /** Vadeli ve borsa verisi güncel fiyatla aynı düzeye getirilir. */
    static Resim.Seri seri(Context c, String kod, JSONObject g) {
        JSONObject f = Ayar.json(c, "fiyat.json").optJSONObject(kod);
        JSONArray v = g.optJSONArray("v");
        double oran = f == null || v == null || v.length() == 0 ? 1 : f.optDouble("v") / v.optDouble(v.length() - 1);
        if (Veri.tl(kod) != null && Math.abs(oran - 1) > 0.0005 && Math.abs(oran - 1) < 0.08) try { Borsa.kat(g, oran); } catch (Exception ignored) { }
        return new Resim.Seri(g);
    }
    /** Çubuk oynarken yalnızca grafik ve değer yazısı yenilenir: düğmeler yerinde kalır, hızlı dokunuşlar kaybolmaz. */
    static void cubukCiz(Context c, AppWidgetManager m, int id) {
        try {
            int[] b = boyut(c, m, id);
            Cizim z = new Cizim(c, id, b[0], b[1]);
            String[] x = Ayar.deger(c, id).split(";");
            int ar = Integer.parseInt(x[1]), iw = z.w - 36, ih = z.h - 71;
            JSONObject g = Veri.grafik(c, x[0], ar);
            long t = Ayar.an(c, "imlec" + id);
            if (z.w < 230 || t <= 0 || !Ayar.pencere(c, id).equals("grafik") || !grafikTaze(g, 6 * 3600000L)) { ciz(c, m, id); return; }
            Resim.Seri s = seri(c, x[0], g);
            boolean genis = ih >= 200;
            int im = s.bul(t);
            RemoteViews r = z.p(R.layout.w_ana);
            r.setTextViewText(genis ? R.id.im_yazi : R.id.pen_ek, z.imlec(s, im, ar, Ayar.liste(c, "gosterge", "RSI|ORT"), genis));
            r.setImageViewBitmap(R.id.resim, z.resim(s, x[0], ar, iw, ih - 35 * satirSayisi(iw, ih) - (genis ? 54 : 0), genis, im));
            m.partiallyUpdateAppWidget(id, r);
        } catch (Exception e) { ciz(c, m, id); }
    }
    private static int satirSayisi(int iw, int ih) { return ih < 200 ? 1 : ih >= 250 ? 3 : 2; }
    private Bitmap resim(Resim.Seri s, String kod, int ar, int iw, int rh, boolean genis, int im) {
        String gor = Ayar.al(c, "gosterge_alcak", "FIYAT");
        java.util.Collection<String> ne = genis ? Ayar.liste(c, "gosterge", "RSI|ORT") : java.util.Collections.singletonList(gor);
        return Resim.grafik(s, Veri.isaret(kod), ar, iw, Math.max(20, rh), yog, vurgu, ne, genis || gor.equals("FIYAT") || gor.equals("MUM"), im);
    }
    static boolean grafikTaze(JSONObject g, long ms) { return g.optInt("s") == 2 && System.currentTimeMillis() - g.optLong("an") < ms; }
    private void grafik(RemoteViews p, String deger, int iw, int ih) {
        String[] x = deger.split(";");
        String kod = x[0];
        int ar = x.length > 1 ? Integer.parseInt(x[1]) : 0;
        JSONObject g = Veri.grafik(c, kod, ar);
        p.setTextViewText(R.id.pen_ad, w >= 300 ? Veri.ad(kod) : Veri.kisa(kod));
        boolean genis = ih >= 200, ferah = ih >= 250 && iw >= 270, dar = iw < 270;   // büyük boyut: göstergeler fiyatın altında; alçak boyut: aynı yerde sırayla
        List<String> gos = Ayar.liste(c, "gosterge", "RSI|ORT");
        String gor = Ayar.al(c, "gosterge_alcak", "FIYAT");
        boolean veri = grafikTaze(g, 6 * 3600000L), cubuk = false;
        int satirlar = satirSayisi(iw, ih);
        if (veri) {
            Resim.Seri s = seri(c, kod, g);
            int n = s.v.length;
            long t = Ayar.an(c, "imlec" + id);
            int im = t > 0 ? s.bul(t) : -1;
            cubuk = im >= 0;
            double son = s.v[n - 1], fark = (son / s.v[s.ilk] - 1) * 100;
            JSONObject o = Ayar.json(c, "fiyat.json").optJSONObject(kod);
            int rh = ih - 35 * satirlar;
            if (cubuk && !genis) {   // alçak boyut: üst satır çubuğun değerlerini gösterir
                p.setTextViewText(R.id.pen_ad, "");
                p.setTextViewText(R.id.pen_deger, "");
                p.setTextViewText(R.id.pen_ek, imlec(s, im, ar, gos, false));
                p.setInt(R.id.pen_ek, "setMaxLines", 2);
                p.setTextColor(R.id.pen_ek, BEYAZ);
            } else {
                p.setTextViewText(R.id.pen_deger, Veri.isaret(kod) + Bicim.sayi(o == null ? son : o.optDouble("v")));
                p.setTextViewText(R.id.pen_ek, Bicim.degisim(fark) + (genis || Double.isNaN(s.rsi[n - 1]) ? "" : "  RSI " + Math.round(s.rsi[n - 1])));
                p.setTextColor(R.id.pen_ek, fark < 0 ? KIRMIZI : YESIL);
            }
            if (cubuk && genis) {
                RemoteViews e = p(R.layout.p_imlec);
                e.setTextViewText(R.id.im_yazi, imlec(s, im, ar, gos, true));
                e.setOnClickPendingIntent(R.id.im_kapat, is("imlec", deger + "|0"));
                p.addView(R.id.pen_icerik, e);
                rh -= 54;
            } else if (genis && rh >= 170 && !g.optString("k").isEmpty()) {
                RemoteViews e = p(R.layout.p_ek);
                e.setTextViewText(R.id.ek, "Grafik: " + g.optString("k") + ", güncel fiyata göre ölçekli");
                p.addView(R.id.pen_icerik, e);
                rh -= 22;
            }
            RemoteViews r = p(R.layout.p_resim);
            java.util.Collection<String> ne = genis ? gos : java.util.Collections.singletonList(gor);
            boolean fiyat = genis || gor.equals("FIYAT") || gor.equals("MUM"), mum = fiyat && ne.contains("MUM");
            r.setImageViewBitmap(R.id.resim, resim(s, kod, ar, iw, rh, genis, im));
            r.setContentDescription(R.id.resim, Veri.ad(kod) + " grafiği, " + Veri.grafikAd(ar));
            r.removeAllViews(R.id.bolgeler);   // dokunulan yere çubuk gelir
            int bol = Math.min(30, n - s.ilk);
            for (int i = 0; i < bol; i++) {
                RemoteViews b = p(R.layout.d_bolge);
                b.setOnClickPendingIntent(R.id.bolge, is("imlec", deger + "|" + s.z[Resim.nokta(s, iw, mum, iw * (i + 0.5f) / bol)]));
                r.addView(R.id.bolgeler, b);
            }
            p.addView(R.id.pen_icerik, r);
        } else {
            RemoteViews b = p(R.layout.p_bos);
            b.setTextViewText(R.id.bos_yazi, System.currentTimeMillis() < Ayar.an(c, "donuyor") ? "Grafik geliyor…" : "Grafiğe ulaşılamadı. Aralığa yeniden dokun.");
            p.addView(R.id.pen_icerik, b);
        }
        boolean per = Ayar.al(c, "periyot", false);
        if (genis) {
            RemoteViews e = sira(null, iw);
            boolean ok = iw >= 270;
            if (ok) e.addView(R.id.sira, ok(deger, -1));
            String[][] ad = { { "RSI", "RSI" }, { "MACD", dar ? "Mcd" : "MACD" }, { "ORT", iw < 330 ? "Ort" : "Ort.20" }, { "BOL", dar ? "Bol" : "Boll." }, { "MUM", "Mum" } };
            for (String[] a : ad) e.addView(R.id.sira, kucuk(a[1], gos.contains(a[0]), is("gosterge", deger + "|" + a[0])));
            if (ok) e.addView(R.id.sira, ok(deger, 1));
            p.addView(R.id.pen_alt, e);
            if (ferah) { p.addView(R.id.pen_alt, sureler(kod, ar, false, iw, "Süre")); p.addView(R.id.pen_alt, sureler(kod, ar, true, iw, "Periyot")); }
            else {
                p.addView(R.id.pen_alt, sureler(kod, ar, per, iw, null));
                if (satirlar == 3) { RemoteViews k = sira(null, iw); k.addView(R.id.sira, ok(deger, -1)); k.addView(R.id.sira, ok(deger, 1)); p.addView(R.id.pen_alt, k); }
            }
        } else {
            RemoteViews s;
            if (cubuk) {
                s = sira(null, iw);
                s.addView(R.id.sira, ok(deger, -1));
                s.addView(R.id.sira, ok(deger, 1));
                s.addView(R.id.sira, dugme("Kapat", false, is("imlec", deger + "|0")));
            } else s = sureler(kod, ar, per && !dar, iw, dar ? "" : null);
            s.addView(R.id.sira, kucuk(gor.equals("FIYAT") ? "Çizgi" : gor.equals("MUM") ? "Mum" : gor, !gor.equals("FIYAT"), is("gosterge", deger + "|#")));
            p.addView(R.id.pen_alt, s);
        }
    }
    private RemoteViews sira(String etiket, int iw) {
        RemoteViews s = p(R.layout.p_aralik);
        s.removeAllViews(R.id.sira);
        if (etiket != null && !etiket.isEmpty() && iw >= 290) { RemoteViews e = p(R.layout.d_etiket); e.setTextViewText(R.id.etiket, etiket); s.addView(R.id.sira, e); }
        return s;
    }
    /** etiket null ise satırın başında süre ile periyot arasında geçiş düğmesi olur. */
    private RemoteViews sureler(String kod, int ar, boolean per, int iw, String etiket) {
        RemoteViews s = sira(etiket, iw);
        boolean sikisik = etiket == null;
        if (sikisik) { RemoteViews d = dugme("⇄", false, is("satir", kod + ";" + ar)); d.setContentDescription(R.id.d, per ? "Süre seçeneklerini göster" : "Periyot seçeneklerini göster"); s.addView(R.id.sira, d); }
        boolean kisa = sikisik || iw < 290;
        String[] ad = per ? (kisa ? Veri.PERIYOT_KISA : Veri.PERIYOT) : kisa ? Veri.ARALIK_KISA : Veri.ARALIK;
        for (int i = 0; i < ad.length; i++) {
            int k = per ? Borsa.PERIYOT + i : i;
            PendingIntent t = is("grafik", kod + ";" + k);
            s.addView(R.id.sira, kisa ? kucuk(ad[i], k == ar, t) : dugme(ad[i], k == ar, t));
        }
        return s;
    }
    private RemoteViews kucuk(String yazi, boolean secili, PendingIntent is) { RemoteViews d = dugme(yazi, secili, is); d.setTextViewText(R.id.d, boylu(c, yazi, 11)); d.setInt(R.id.d, "setMaxLines", 1); d.setViewPadding(R.id.d, 1, 0, 1, 0); return d; }
    private RemoteViews ok(String deger, int yon) {
        RemoteViews d = dugme(yon < 0 ? "◀" : "▶", false, is("ok", deger + "|" + yon));
        d.setContentDescription(R.id.d, yon < 0 ? "Çubuğu sola kaydır" : "Çubuğu sağa kaydır");
        return d;
    }
    /** Çubuğun durduğu mumun tarihi ve değerleri. */
    private CharSequence imlec(Resim.Seri s, int k, int ar, List<String> gos, boolean uzun) {
        java.util.Locale tr = new java.util.Locale("tr");
        boolean gunluk = ar == 2 || ar == 8, hafta = ar == 3 || ar == 4 || ar == 9, ay = ar == 10;
        String tarih = new java.text.SimpleDateFormat(ay ? "MMMM yyyy" : hafta ? "d MMM yyyy" : gunluk ? "d MMM yyyy EEEE" : uzun ? "d MMM yyyy EEE HH:mm" : "d MMM HH:mm", tr).format(new java.util.Date(s.z[k])) + (hafta ? " haftası" : "");
        double fark = k > 0 ? (s.v[k] / s.v[k - 1] - 1) * 100 : 0;
        SpannableStringBuilder b = new SpannableStringBuilder();
        parca(b, "", tarih, vurgu);
        parca(b, "   ", (fark < 0 ? "−" : "+") + "%" + String.format(tr, "%.2f", Math.abs(fark)), fark < 0 ? KIRMIZI : YESIL);
        rsiParca(b, s, k);
        b.append("\n");
        parca(b, uzun ? "Aç " : "A ", Bicim.sayi(s.o[k]), BEYAZ);
        parca(b, uzun ? "  Maks " : "  Y ", Bicim.sayi(s.h[k]), BEYAZ);
        parca(b, uzun ? "  Min " : "  D ", Bicim.sayi(s.l[k]), BEYAZ);
        parca(b, uzun ? "  Kap " : "  K ", Bicim.sayi(s.v[k]), BEYAZ);
        if (!uzun) return boylu(c, b, 11.5f);
        b.append("\n");
        if (gos.contains("MACD") && !Double.isNaN(s.macd[1][k])) parca(b, "MACD ", ince(s.macd[0][k]) + "/" + ince(s.macd[1][k]), BEYAZ);
        if (gos.contains("ORT") && !Double.isNaN(s.ort[k])) parca(b, b.charAt(b.length() - 1) == '\n' ? "Ort " : "  Ort ", Bicim.sayi(s.ort[k]), BEYAZ);
        if (gos.contains("BOL") && !Double.isNaN(s.bol[0][k])) parca(b, b.charAt(b.length() - 1) == '\n' ? "Boll " : "  Boll ", Bicim.sayi(s.bol[1][k]) + "-" + Bicim.sayi(s.bol[0][k]), BEYAZ);
        return b;
    }
    private void rsiParca(SpannableStringBuilder b, Resim.Seri s, int k) {
        if (Double.isNaN(s.rsi[k])) return;
        parca(b, "   RSI ", String.format(new java.util.Locale("tr"), "%.1f", s.rsi[k]), s.rsi[k] >= 70 ? KIRMIZI : s.rsi[k] <= 30 ? YESIL : BEYAZ);
    }
    /** Üç anlamlı basamak: MACD gibi çok küçük olabilen değerler için. */
    private static String ince(double d) {
        if (d == 0) return "0";
        int on = (int) Math.max(0, Math.min(8, 2 - Math.floor(Math.log10(Math.abs(d)))));
        return String.format(new java.util.Locale("tr"), "%." + on + "f", d).replace('-', '−');
    }
    private static void parca(SpannableStringBuilder b, String ad, String deger, int renk) {
        int i = b.length();
        b.append(ad);
        if (!ad.isEmpty()) b.setSpan(new ForegroundColorSpan(0xCCFFFFFF), i, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        i = b.length();
        b.append(deger);
        b.setSpan(new StyleSpan(android.graphics.Typeface.BOLD), i, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        b.setSpan(new ForegroundColorSpan(renk), i, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
    }
}

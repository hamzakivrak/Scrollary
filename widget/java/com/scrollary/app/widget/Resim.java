package com.scrollary.app.widget;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;
import android.graphics.Typeface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/** Fiyat grafiği ve sıcaklık eğrisi. Ölçüler dp, çizim telefonun yoğunluğunda. */
final class Resim {
    private static final int YAZI = 0xCCFFFFFF, CIZGI = 0x26FFFFFF;

    private static Bitmap bos(int w, int h, float d) { return Bitmap.createBitmap(Math.max(1, Math.round(w * d)), Math.max(1, Math.round(h * d)), Bitmap.Config.ARGB_8888); }
    private static Paint yazi(float boy, int renk, boolean kalin) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setTextSize(boy);
        p.setColor(renk);
        p.setTypeface(Typeface.create("sans-serif", kalin ? Typeface.BOLD : Typeface.NORMAL));
        return p;
    }
    static float yogunluk(float d, int w, int h) { return Math.min(d, (float) Math.sqrt(1100000.0 / Math.max(1, w * h))); }

    private static Path egri(float[] x, float[] y) {
        Path p = new Path();
        p.moveTo(x[0], y[0]);
        for (int i = 1; i < x.length; i++) { float m = (x[i - 1] + x[i]) / 2; p.cubicTo(m, y[i - 1], m, y[i], x[i], y[i]); }
        return p;
    }

    private static final int ORT = 0xFF7CC4FF, BOL = 0xB3FFFFFF, YES = 0xFF8FE3B0, KIR = 0xFFFF9E94;

    /** Grafik verisi ve göstergeleri; ilk: görünen ilk nokta. */
    static final class Seri {
        final long[] z; final double[] o, h, l, v, rsi, ort; final double[][] macd, bol; final int ilk;
        Seri(JSONObject g) {
            v = dizi(g, "v"); o = dizi(g, "o"); h = dizi(g, "h"); l = dizi(g, "l");
            JSONArray a = g.optJSONArray("z");
            z = new long[v.length];
            for (int i = 0; i < z.length; i++) z[i] = a.optLong(i);
            ilk = Math.max(0, Math.min(g.optInt("b"), v.length - 2));
            rsi = Gosterge.rsi(v, 14); ort = Gosterge.ort(v, 20); macd = Gosterge.macd(v); bol = Gosterge.bollinger(v, 20, 2);
        }
        private static double[] dizi(JSONObject g, String ad) {
            JSONArray a = g.optJSONArray(ad), y = g.optJSONArray("v");
            double[] d = new double[y == null ? 0 : y.length()];
            for (int i = 0; i < d.length; i++) d[i] = a == null ? y.optDouble(i) : a.optDouble(i, y.optDouble(i));
            return d;
        }
        int bul(long t) { int k = v.length - 1; while (k > ilk && z[k] > t) k--; return k; }
    }
    private static float sag(Seri s) {   // sağdaki değer ölçeğinin genişliği
        double az = Double.MAX_VALUE, cok = 0;
        for (int i = s.ilk; i < s.v.length; i++) { az = Math.min(az, s.l[i]); cok = Math.max(cok, s.h[i]); }
        Paint p = yazi(10, 0, false);
        float en = Math.max(p.measureText("70"), yazi(10, 0, true).measureText(Bicim.sayi(son(s.v))));
        for (int k = 3; k <= 16; k++) en = Math.max(en, p.measureText(olcek(cok, adim(cok - az, k))));   // uzun grafikte basamak sıklaşır, sayılar uzar
        return 8 + en;
    }
    private static float[] yerler(Seri s, float cw, boolean mum) {
        int n = s.v.length - s.ilk;
        float bas = 3, son = cw - 4;
        if (mum) { float y = (cw - 2) / n / 2; bas = Math.max(1, y); son = cw - 1 - Math.max(1, y); }
        float[] x = new float[n];
        for (int i = 0; i < n; i++) x[i] = bas + (son - bas) * i / (n - 1);
        return x;
    }
    /** Grafiğin tx noktasına (dp) en yakın veri. */
    static int nokta(Seri s, int w, boolean mum, float tx) {
        float[] x = yerler(s, w - sag(s), mum);
        int k = 0;
        for (int i = 1; i < x.length; i++) if (Math.abs(x[i] - tx) < Math.abs(x[k] - tx)) k = i;
        return s.ilk + k;
    }

    /** gos: "RSI", "MACD", "ORT", "BOL", "MUM" içerebilir; fiyat=false ise yalnızca gösterge panelleri çizilir. im: dikey çubuğun durduğu veri, yoksa -1. */
    static Bitmap grafik(Seri s, String isaret, int aralik, int w, int h, float yog, int renk, java.util.Collection<String> gos, boolean fiyat, int im) {
        float d = yogunluk(yog, w, h);
        Bitmap b = bos(w, h, d);
        Canvas c = new Canvas(b);
        c.scale(d, d);
        if (s.v.length < 2) return b;
        Paint olc = yazi(10, 0xCCFFFFFF, false);
        boolean mum = gos.contains("MUM") && fiyat;
        float cw = w - sag(s), ch = h - (h >= 46 ? 14 : 0);
        float[] x = yerler(s, cw, mum);
        if (h >= 46) zaman(c, s.z, s.ilk, x, aralik, cw, ch, h, olc);
        int panel = (gos.contains("RSI") ? 1 : 0) + (gos.contains("MACD") ? 1 : 0);
        float ph = panel == 0 ? 0 : fiyat ? Math.max(46, Math.min(78, ch * 0.25f)) : ch / panel, hf = fiyat ? ch - ph * panel : 0;
        if (im >= 0) c.drawLine(x[im - s.ilk], 0, x[im - s.ilk], ch, firca(0xE6FFFFFF, 1.2f, false));
        if (fiyat) fiyatCiz(c, s, x, isaret, cw, w, hf, renk, gos, mum, im);
        float ust = hf;
        int k = im >= 0 ? im : s.v.length - 1;   // göstergelerin yazdığı değer: çubuk varsa onun yeri
        if (gos.contains("RSI")) { rsiCiz(c, s.rsi, s.ilk, x, cw, w, ust, ph, renk, k); ust += ph; }
        if (gos.contains("MACD")) macdCiz(c, s.macd, s.ilk, x, cw, ust, ph, renk, k);
        Paint cz = firca(0x40FFFFFF, 0.8f, false);
        c.drawLine(cw, 0, cw, ch, cz);
        if (h >= 46) c.drawLine(0, ch, cw, ch, cz);
        return b;
    }
    /** Yuvarlak ölçek adımı: 1, 2, 2,5 ya da 5 çarpı onun kuvveti. */
    private static double adim(double fark, int kac) {
        if (!(fark > 0)) return 1;
        double ham = fark / kac, us = Math.pow(10, Math.floor(Math.log10(ham))), k = ham / us;
        return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * us;
    }
    private static String olcek(double d, double adim) {
        int on = 0;
        for (double a = adim; on < 8 && Math.abs(a - Math.rint(a)) > 1e-6 * Math.max(1, a); a *= 10) on++;
        return String.format(new Locale("tr"), "%,." + on + "f", d);
    }
    /** Zaman ölçeği: gün değişince tarih, gün içinde saat; uzun aralıklarda ay ve yıl. */
    private static void zaman(Canvas c, long[] z, int ilk, float[] x, int aralik, float w, float ch, int h, Paint t) {
        int tur = new int[] { 0, 2, 2, 3, 4, 0, 1, 2, 2, 3, 4 }[aralik];   // 3 saatte bir, 12 saatte bir, gün, ay, yıl
        java.util.Calendar k = java.util.Calendar.getInstance();
        Locale tr = new Locale("tr");
        SimpleDateFormat saatB = new SimpleDateFormat("HH:mm", tr), gunB = new SimpleDateFormat("d MMM", tr), ayB = new SimpleDateFormat("MMM", tr), yilB = new SimpleDateFormat("yyyy", tr);
        Paint cz = firca(CIZGI, 0.8f, false);
        float son = -100;
        int onceki = -1, oGun = -1;
        for (int i = 0; i < x.length; i++) {
            Date an = new Date(z[ilk + i]);
            k.setTime(an);
            int saat = k.get(java.util.Calendar.HOUR_OF_DAY), gun = k.get(java.util.Calendar.DAY_OF_YEAR), ay = k.get(java.util.Calendar.MONTH);
            int kova = tur == 0 ? gun * 8 + saat / 3 : tur == 1 ? gun * 2 + saat / 12 : tur == 2 ? gun : tur == 3 ? ay : k.get(java.util.Calendar.YEAR);
            boolean yeni = onceki >= 0 && kova != onceki, yeniGun = oGun >= 0 && gun != oGun;
            onceki = kova;
            oGun = gun;
            if (!yeni) continue;
            String s = (tur == 4 || tur == 3 && ay == 0 ? yilB : tur == 3 ? ayB : tur == 2 || yeniGun ? gunB : saatB).format(an);
            float g = t.measureText(s);
            if (x[i] - g / 2 < 0 || x[i] + g / 2 > w + 6 || x[i] - g / 2 < son + 14) continue;
            c.drawLine(x[i], 0, x[i], ch, cz);
            c.drawText(s, x[i] - g / 2, h - 2.5f, t);
            son = x[i] + g / 2;
        }
    }
    private static Path cizgi(double[] v, int ilk, float[] x, double az, double fark, float ust, float alt) {
        Path p = new Path();
        boolean basladi = false;
        for (int i = 0; i < x.length; i++) {
            double t = v[ilk + i];
            if (Double.isNaN(t)) continue;
            float y = (float) (alt - (t - az) / fark * (alt - ust));
            if (basladi) p.lineTo(x[i], y); else { p.moveTo(x[i], y); basladi = true; }
        }
        return p;
    }
    private static Paint firca(int renk, float en, boolean kesik) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(en);
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setColor(renk);
        if (kesik) p.setPathEffect(new android.graphics.DashPathEffect(new float[] { 4, 3 }, 0));
        return p;
    }
    private static void fiyatCiz(Canvas c, Seri s1, float[] x, String isaret, float w, int tw, float h, int renk, java.util.Collection<String> gos, boolean mum, int im) {
        int n = x.length, ilk = s1.ilk;
        double[] v = s1.v, yk = mum ? s1.h : v, dk = mum ? s1.l : v, ort = gos.contains("ORT") ? s1.ort : null;
        double[][] bol = gos.contains("BOL") ? s1.bol : null;
        double az = Double.MAX_VALUE, cok = 0, en = Double.MAX_VALUE, ek = 0;
        int iaz = 0, icok = 0;
        for (int i = 0; i < n; i++) {
            if (dk[ilk + i] < az) { az = dk[ilk + i]; iaz = i; }
            if (yk[ilk + i] > cok) { cok = yk[ilk + i]; icok = i; }
            en = Math.min(en, az);
            ek = Math.max(ek, cok);
            if (ort != null && !Double.isNaN(ort[ilk + i])) { en = Math.min(en, ort[ilk + i]); ek = Math.max(ek, ort[ilk + i]); }
            if (bol != null && !Double.isNaN(bol[0][ilk + i])) { en = Math.min(en, bol[1][ilk + i]); ek = Math.max(ek, bol[0][ilk + i]); }
        }
        double fark = ek > en ? ek - en : ek * 0.01;
        boolean uc = h >= 90;   // en yüksek ve en düşük değer, yer varsa çizginin yanında
        float ust = uc ? 15 : 6, alt = h - (uc ? 15 : 6);
        float[] y = new float[n];
        for (int i = 0; i < n; i++) y[i] = (float) (alt - (v[ilk + i] - en) / fark * (alt - ust));
        Paint cz = new Paint(Paint.ANTI_ALIAS_FLAG);
        cz.setColor(CIZGI);
        cz.setStrokeWidth(0.8f);
        double ad = adim(fark, Math.max(3, Math.round((alt - ust) / 28)));
        Paint t = yazi(10, 0xCCFFFFFF, false);
        for (double d = Math.ceil(en / ad) * ad; d <= ek + ad * 1e-6; d += ad) {
            float yy = (float) (alt - (d - en) / fark * (alt - ust));
            c.drawLine(0, yy, w, yy, cz);
            if (Math.abs(yy - y[n - 1]) > 12) c.drawText(olcek(d, ad), w + 5, yy + 3.5f, t);
        }
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        if (mum) mumCiz(c, s1, x, w, en, fark, ust, alt);
        else {
        Path yol = egri(x, y), dolu = new Path(yol);
        dolu.lineTo(x[n - 1], alt + 1);
        dolu.lineTo(x[0], alt + 1);
        dolu.close();
        p.setShader(new LinearGradient(0, ust, 0, alt, (renk & 0xFFFFFF) | 0x66000000, renk & 0xFFFFFF, Shader.TileMode.CLAMP));
        c.drawPath(dolu, p);
        p = firca(renk, 2.2f, false);
        c.drawPath(yol, p);
        }
        if (bol != null) for (double[] s : bol) c.drawPath(cizgi(s, ilk, x, en, fark, ust, alt), firca(BOL, 1.1f, true));
        if (ort != null) c.drawPath(cizgi(ort, ilk, x, en, fark, ust, alt), firca(ORT, 1.7f, false));
        p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(renk);
        if (!mum) c.drawCircle(x[n - 1], y[n - 1], 3.2f, p);
        if (im >= 0) {
            float iy = y[im - ilk];
            c.drawLine(0, iy, w, iy, firca(0x99FFFFFF, 0.9f, true));
            c.drawCircle(x[im - ilk], iy, 4, firca(0xFFFFFFFF, 2, false));
        }
        if (uc) {
            t = yazi(10.5f, YAZI, false);
            etiket(c, isaret + Bicim.sayi(cok), x[icok], (float) (alt - (cok - en) / fark * (alt - ust)) - 5, (int) w, t);
            etiket(c, isaret + Bicim.sayi(az), x[iaz], Math.min(alt + 12, (float) (alt - (az - en) / fark * (alt - ust)) + 13), (int) w, t);
        }
        c.drawRoundRect(new android.graphics.RectF(w + 1, y[n - 1] - 7, tw, y[n - 1] + 7), 4, 4, p);   // güncel değer etiketi
        c.drawText(Bicim.sayi(v[v.length - 1]), w + 4, y[n - 1] + 3.6f, yazi(10, 0xFF14202B, true));
    }
    /** Yükselen mum yeşil, düşen kırmızı. Mumlar çok sıkışırsa yan yana olanlar birleştirilerek çizilir. */
    private static void mumCiz(Canvas c, Seri s, float[] x, float w, double en, double fark, float ust, float alt) {
        int n = x.length, k = (int) Math.max(1, Math.ceil(2.6 * n / w));
        float gen = Math.max(1.4f, w / n * k * 0.66f);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        for (int i = 0; i < n; i += k) {
            int j = Math.min(n, i + k) - 1;
            double o = s.o[s.ilk + i], v = s.v[s.ilk + j], h = 0, l = Double.MAX_VALUE;
            for (int a = i; a <= j; a++) { h = Math.max(h, s.h[s.ilk + a]); l = Math.min(l, s.l[s.ilk + a]); }
            float m = (x[i] + x[j]) / 2, yo = (float) (alt - (o - en) / fark * (alt - ust)), yv = (float) (alt - (v - en) / fark * (alt - ust));
            p.setColor(v >= o ? 0xFF4FD08A : 0xFFFF7A70);
            p.setStrokeWidth(1);
            c.drawLine(m, (float) (alt - (h - en) / fark * (alt - ust)), m, (float) (alt - (l - en) / fark * (alt - ust)), p);
            float a = Math.min(yo, yv), b = Math.max(yo, yv);
            if (b - a < 1) { a -= 0.5f; b += 0.5f; }
            c.drawRect(m - gen / 2, a, m + gen / 2, b, p);
        }
    }
    private static double son(double[] v) { return v[v.length - 1]; }
    static String rsiAd(double r) { return r >= 70 ? "aşırı alım bölgesi" : r <= 30 ? "aşırı satım bölgesi" : "nötr bölge"; }
    private static void rsiCiz(Canvas c, double[] r, int ilk, float[] x, float w, int tw, float y0, float h, int renk, int k1) {
        float ust = y0 + 16, alt = y0 + h - 4;
        Paint ty = yazi(10.5f, YAZI, false);
        double s = r[k1];
        if (Double.isNaN(s)) { c.drawText("RSI için yeterli veri yok", 2, y0 + 11, ty); return; }
        c.drawText("RSI 14", 2, y0 + 11, ty);
        float g = ty.measureText("RSI 14  ") + 2;
        Paint k = yazi(10.5f, s >= 70 ? KIR : s <= 30 ? YES : 0xFFFFFFFF, true);
        c.drawText(String.format(new Locale("tr"), "%.1f  ", s) + rsiAd(s), g, y0 + 11, k);
        Paint bant = new Paint();
        bant.setColor(0x14FFFFFF);
        float y70 = alt - 0.7f * (alt - ust), y30 = alt - 0.3f * (alt - ust);
        c.drawRect(0, y70, w, y30, bant);
        Paint kk = firca(0x66FFFFFF, 0.9f, true);
        c.drawLine(0, y70, w, y70, kk);
        c.drawLine(0, y30, w, y30, kk);
        c.drawPath(cizgi(r, ilk, x, 0, 100, ust, alt), firca(renk, 1.9f, false));
        Paint kc = yazi(10, 0xCCFFFFFF, false);
        c.drawText("70", w + 5, y70 + 3.5f, kc);
        c.drawText("30", w + 5, y30 + 3.5f, kc);
    }
    private static void macdCiz(Canvas c, double[][] m, int ilk, float[] x, float w, float y0, float h, int renk, int k1) {
        float ust = y0 + 16, alt = y0 + h - 4;
        Paint ty = yazi(10.5f, YAZI, false);
        double a = m[0][k1], s = m[1][k1];
        if (Double.isNaN(s)) { c.drawText("MACD için yeterli veri yok", 2, y0 + 11, ty); return; }
        c.drawText("MACD 12/26/9", 2, y0 + 11, ty);
        Paint k = yazi(10.5f, a >= s ? YES : KIR, true);
        c.drawText(a >= s ? "sinyalin üstünde" : "sinyalin altında", ty.measureText("MACD 12/26/9  ") + 2, y0 + 11, k);
        double en = 0;
        for (int i = ilk; i < m[0].length; i++) { if (!Double.isNaN(m[0][i])) en = Math.max(en, Math.abs(m[0][i])); if (!Double.isNaN(m[1][i])) en = Math.max(en, Math.max(Math.abs(m[1][i]), Math.abs(m[0][i] - m[1][i]))); }
        if (en == 0) en = 1;
        float orta = (ust + alt) / 2, gen = Math.max(1, (w - 6f) / x.length * 0.6f);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        for (int i = 0; i < x.length; i++) {
            double f = m[0][ilk + i] - m[1][ilk + i];
            if (Double.isNaN(f)) continue;
            p.setColor(f >= 0 ? 0x998FE3B0 : 0x99FF9E94);
            float yy = (float) (orta - f / en * (alt - ust) / 2);
            c.drawRect(x[i] - gen / 2, Math.min(yy, orta), x[i] + gen / 2, Math.max(yy, orta), p);
        }
        Paint cz = firca(0x4DFFFFFF, 0.8f, false);
        c.drawLine(0, orta, w, orta, cz);
        c.drawPath(cizgi(m[0], ilk, x, -en, 2 * en, ust, alt), firca(renk, 1.7f, false));
        c.drawPath(cizgi(m[1], ilk, x, -en, 2 * en, ust, alt), firca(ORT, 1.3f, false));
    }
    private static void etiket(Canvas c, String s, float x, float y, int w, Paint t) {
        float g = t.measureText(s);
        c.drawText(s, Math.max(1, Math.min(w - g - 1, x - g / 2)), y, t);
    }

    /** Önümüzdeki 24 saatin sıcaklık eğrisi. */
    static Bitmap saatler(JSONObject veri, int w, int h, float yog, int renk) {
        float d = yogunluk(yog, w, h);
        Bitmap b = bos(w, h, d);
        Canvas c = new Canvas(b);
        c.scale(d, d);
        JSONObject s = veri.optJSONObject("hourly");
        JSONArray z = s == null ? null : s.optJSONArray("time"), t = s == null ? null : s.optJSONArray("temperature_2m"), yg = s == null ? null : s.optJSONArray("precipitation_probability");
        if (z == null || t == null) return b;
        long simdi = System.currentTimeMillis() / 1000;
        int bas = 0;
        while (bas < z.length() && z.optLong(bas) < simdi - 1800) bas++;
        int n = Math.min(25, z.length() - bas);
        if (n < 5) return b;
        double az = 99, cok = -99;
        for (int i = 0; i < n; i++) { az = Math.min(az, t.optDouble(bas + i)); cok = Math.max(cok, t.optDouble(bas + i)); }
        double fark = Math.max(3, cok - az);
        float ust = 19, alt = h - 20;
        float[] x = new float[n], y = new float[n];
        for (int i = 0; i < n; i++) { x[i] = 14 + (w - 28f) * i / (n - 1); y[i] = (float) (alt - 6 - (t.optDouble(bas + i) - az) / fark * (alt - 6 - ust)); }
        Paint yagis = new Paint(Paint.ANTI_ALIAS_FLAG);
        yagis.setColor(0x5587C8FF);
        float en = (w - 28f) / (n - 1) * 0.6f;
        for (int i = 0; yg != null && i < n; i++) { float o = (float) (yg.optDouble(bas + i, 0) / 100); if (o >= 0.1) c.drawRoundRect(x[i] - en / 2, alt - (alt - ust) * o * 0.8f, x[i] + en / 2, alt, 2, 2, yagis); }
        Path yol = egri(x, y), dolu = new Path(yol);
        dolu.lineTo(x[n - 1], alt);
        dolu.lineTo(x[0], alt);
        dolu.close();
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new LinearGradient(0, ust, 0, alt, (renk & 0xFFFFFF) | 0x55000000, renk & 0xFFFFFF, Shader.TileMode.CLAMP));
        c.drawPath(dolu, p);
        p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(2.2f);
        p.setColor(renk);
        c.drawPath(yol, p);
        p.setStyle(Paint.Style.FILL);
        Paint ty = yazi(11.5f, 0xFFFFFFFF, true), sa = yazi(10.5f, YAZI, false);
        SimpleDateFormat f = new SimpleDateFormat("HH", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone(veri.optString("timezone", "Europe/Istanbul")));
        int adim = w >= 260 ? 4 : 6;
        for (int i = 0; i < n; i += adim) {
            c.drawCircle(x[i], y[i], 2.6f, p);
            etiket(c, Math.round(t.optDouble(bas + i)) + "°", x[i], Math.min(y[i], Math.min(y[Math.max(0, i - 1)], y[Math.min(n - 1, i + 1)])) - 6, w, ty);
            etiket(c, i == 0 ? "Şimdi" : f.format(new Date(z.optLong(bas + i) * 1000)) + ":00", x[i], h - 5, w, sa);
        }
        return b;
    }

    private Resim() { }
}

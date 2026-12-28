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

    /** gos: "RSI", "MACD", "ORT", "BOL" içerebilir; fiyat=false ise yalnızca gösterge panelleri çizilir. */
    static Bitmap grafik(JSONObject g, String isaret, int aralik, int w, int h, float yog, int renk, java.util.Collection<String> gos, boolean fiyat) {
        float d = yogunluk(yog, w, h);
        Bitmap b = bos(w, h, d);
        Canvas c = new Canvas(b);
        c.scale(d, d);
        JSONArray z = g.optJSONArray("z"), vj = g.optJSONArray("v");
        int hep = vj == null ? 0 : vj.length(), ilk = Math.max(0, Math.min(g.optInt("b"), hep - 2)), n = hep - ilk;
        if (hep < 2) return b;
        double[] v = new double[hep];
        for (int i = 0; i < hep; i++) v[i] = vj.optDouble(i);
        float[] x = new float[n];
        for (int i = 0; i < n; i++) x[i] = 3 + (w - 6f) * i / (n - 1);
        int panel = (gos.contains("RSI") ? 1 : 0) + (gos.contains("MACD") ? 1 : 0);
        float ph = panel == 0 ? 0 : fiyat ? Math.max(46, Math.min(78, h * 0.25f)) : h / (float) panel, hf = fiyat ? h - ph * panel : 0;
        if (fiyat) fiyatCiz(c, z, v, ilk, x, isaret, aralik, w, hf, renk, gos);
        float ust = hf;
        if (gos.contains("RSI")) { rsiCiz(c, Gosterge.rsi(v, 14), ilk, x, w, ust, ph, renk); ust += ph; }
        if (gos.contains("MACD")) macdCiz(c, Gosterge.macd(v), ilk, x, w, ust, ph, renk);
        return b;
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
    private static void fiyatCiz(Canvas c, JSONArray z, double[] v, int ilk, float[] x, String isaret, int aralik, int w, float h, int renk, java.util.Collection<String> gos) {
        int n = x.length;
        double[] ort = gos.contains("ORT") ? Gosterge.ort(v, 20) : null;
        double[][] bol = gos.contains("BOL") ? Gosterge.bollinger(v, 20, 2) : null;
        double az = Double.MAX_VALUE, cok = 0, en = Double.MAX_VALUE, ek = 0;
        int iaz = 0, icok = 0;
        for (int i = 0; i < n; i++) {
            double t = v[ilk + i];
            if (t < az) { az = t; iaz = i; }
            if (t > cok) { cok = t; icok = i; }
            en = Math.min(en, t);
            ek = Math.max(ek, t);
            if (ort != null && !Double.isNaN(ort[ilk + i])) { en = Math.min(en, ort[ilk + i]); ek = Math.max(ek, ort[ilk + i]); }
            if (bol != null && !Double.isNaN(bol[0][ilk + i])) { en = Math.min(en, bol[1][ilk + i]); ek = Math.max(ek, bol[0][ilk + i]); }
        }
        double fark = ek > en ? ek - en : ek * 0.01;
        boolean eksen = h >= 90;
        float ust = h >= 60 ? 15 : 3, alt = h - (eksen ? 28 : h >= 60 ? 15 : 3);
        float[] y = new float[n];
        for (int i = 0; i < n; i++) y[i] = (float) (alt - (v[ilk + i] - en) / fark * (alt - ust));
        Paint cz = new Paint(Paint.ANTI_ALIAS_FLAG);
        cz.setColor(CIZGI);
        cz.setStrokeWidth(0.8f);
        if (h >= 60) for (int i = 0; i < 3; i++) { float yy = ust + (alt - ust) * i / 2; c.drawLine(0, yy, w, yy, cz); }
        Path yol = egri(x, y), dolu = new Path(yol);
        dolu.lineTo(x[n - 1], alt + 1);
        dolu.lineTo(x[0], alt + 1);
        dolu.close();
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new LinearGradient(0, ust, 0, alt, (renk & 0xFFFFFF) | 0x66000000, renk & 0xFFFFFF, Shader.TileMode.CLAMP));
        c.drawPath(dolu, p);
        if (bol != null) for (double[] s : bol) c.drawPath(cizgi(s, ilk, x, en, fark, ust, alt), firca(BOL, 1.1f, true));
        if (ort != null) c.drawPath(cizgi(ort, ilk, x, en, fark, ust, alt), firca(ORT, 1.7f, false));
        p = firca(renk, 2.2f, false);
        c.drawPath(yol, p);
        p.setStyle(Paint.Style.FILL);
        c.drawCircle(x[n - 1], y[n - 1], 3.2f, p);
        if (h >= 60) {
            Paint t = yazi(10.5f, YAZI, false);
            etiket(c, isaret + Bicim.sayi(cok), x[icok], y[icok] - 5, w, t);
            etiket(c, isaret + Bicim.sayi(az), x[iaz], Math.min(alt + 12, y[iaz] + 13), w, t);
        }
        if (eksen) {
            Paint t = yazi(10, 0x99FFFFFF, false);
            SimpleDateFormat f = new SimpleDateFormat(aralik == 0 ? "HH:mm" : aralik == 3 ? "MMM yy" : "d MMM", new Locale("tr"));
            int k = w >= 260 ? 4 : 3;
            for (int i = 0; i <= k; i++) { int j = (n - 1) * i / k; etiket(c, f.format(new Date(z.optLong(ilk + j))), x[j], h - 4, w, t); }
        }
    }
    private static double son(double[] v) { return v[v.length - 1]; }
    static String rsiAd(double r) { return r >= 70 ? "aşırı alım bölgesi" : r <= 30 ? "aşırı satım bölgesi" : "nötr bölge"; }
    static double rsi(JSONObject g) {
        JSONArray a = g.optJSONArray("v");
        if (a == null || a.length() < 16) return Double.NaN;
        double[] v = new double[a.length()];
        for (int i = 0; i < v.length; i++) v[i] = a.optDouble(i);
        return son(Gosterge.rsi(v, 14));
    }
    private static void rsiCiz(Canvas c, double[] r, int ilk, float[] x, int w, float y0, float h, int renk) {
        float ust = y0 + 16, alt = y0 + h - 4;
        Paint ty = yazi(10.5f, YAZI, false);
        double s = son(r);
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
        Paint kc = yazi(9, 0xB3FFFFFF, false);
        c.drawText("70", w - kc.measureText("70") - 1, y70 - 2, kc);
        c.drawText("30", w - kc.measureText("30") - 1, y30 + 9, kc);
    }
    private static void macdCiz(Canvas c, double[][] m, int ilk, float[] x, int w, float y0, float h, int renk) {
        float ust = y0 + 16, alt = y0 + h - 4;
        Paint ty = yazi(10.5f, YAZI, false);
        double a = son(m[0]), s = son(m[1]);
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

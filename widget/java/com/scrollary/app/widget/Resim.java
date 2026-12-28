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

    static Bitmap grafik(JSONObject g, String isaret, int aralik, int w, int h, float yog, int renk) {
        float d = yogunluk(yog, w, h);
        Bitmap b = bos(w, h, d);
        Canvas c = new Canvas(b);
        c.scale(d, d);
        JSONArray z = g.optJSONArray("z"), v = g.optJSONArray("v");
        int n = v == null ? 0 : v.length();
        if (n < 2) return b;
        double az = Double.MAX_VALUE, cok = 0;
        int iaz = 0, icok = 0;
        for (int i = 0; i < n; i++) { double t = v.optDouble(i); if (t < az) { az = t; iaz = i; } if (t > cok) { cok = t; icok = i; } }
        double fark = cok > az ? cok - az : cok * 0.01;
        boolean eksen = h >= 90;
        float ust = h >= 60 ? 15 : 3, alt = h - (eksen ? 28 : h >= 60 ? 15 : 3);
        float[] x = new float[n], y = new float[n];
        for (int i = 0; i < n; i++) { x[i] = 3 + (w - 6f) * i / (n - 1); y[i] = (float) (alt - (v.optDouble(i) - az) / fark * (alt - ust)); }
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
        p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(2.2f);
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setColor(renk);
        c.drawPath(yol, p);
        p.setStyle(Paint.Style.FILL);
        c.drawCircle(x[n - 1], y[n - 1], 3.2f, p);
        if (h >= 60) {
            Paint t = yazi(10.5f, YAZI, false);
            etiket(c, isaret + Bicim.sayi(cok), x[icok], ust - 4, w, t);
            etiket(c, isaret + Bicim.sayi(az), x[iaz], alt + 12, w, t);
        }
        if (eksen) {
            Paint t = yazi(10, 0x99FFFFFF, false);
            SimpleDateFormat f = new SimpleDateFormat(aralik == 0 ? "HH:mm" : aralik == 3 ? "MMM yy" : "d MMM", new Locale("tr"));
            int k = w >= 260 ? 4 : 3;
            for (int i = 0; i <= k; i++) { int j = (n - 1) * i / k; etiket(c, f.format(new Date(z.optLong(j))), x[j], h - 2, w, t); }
        }
        return b;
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

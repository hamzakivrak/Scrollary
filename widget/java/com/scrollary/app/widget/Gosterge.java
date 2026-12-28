package com.scrollary.app.widget;

/** Teknik göstergeler. Sonuç diziler girişle aynı boydadır; hesaplanamayan ilk değerler NaN'dır. */
final class Gosterge {
    /** Wilder RSI */
    static double[] rsi(double[] v, int n) {
        double[] r = bos(v.length);
        if (v.length <= n) return r;
        double a = 0, k = 0;
        for (int i = 1; i <= n; i++) { double d = v[i] - v[i - 1]; if (d > 0) a += d; else k -= d; }
        a /= n; k /= n;
        r[n] = oran(a, k);
        for (int i = n + 1; i < v.length; i++) {
            double d = v[i] - v[i - 1];
            a = (a * (n - 1) + Math.max(0, d)) / n;
            k = (k * (n - 1) + Math.max(0, -d)) / n;
            r[i] = oran(a, k);
        }
        return r;
    }
    private static double oran(double a, double k) { return a + k == 0 ? 50 : 100 * a / (a + k); }

    static double[] ort(double[] v, int n) {
        double[] r = bos(v.length);
        double t = 0;
        for (int i = 0; i < v.length; i++) { t += v[i]; if (i >= n) t -= v[i - n]; if (i >= n - 1) r[i] = t / n; }
        return r;
    }
    /** {üst, alt}: ortalama ± k standart sapma */
    static double[][] bollinger(double[] v, int n, double k) {
        double[] o = ort(v, n), u = bos(v.length), a = bos(v.length);
        for (int i = n - 1; i < v.length; i++) {
            double t = 0;
            for (int j = i - n + 1; j <= i; j++) t += (v[j] - o[i]) * (v[j] - o[i]);
            double s = Math.sqrt(t / n) * k;
            u[i] = o[i] + s;
            a[i] = o[i] - s;
        }
        return new double[][] { u, a };
    }
    /** Üstel ortalama; ilk değeri ilk n geçerli verinin düz ortalamasıdır. */
    static double[] ema(double[] v, int n) {
        double[] r = bos(v.length);
        int b = 0;
        while (b < v.length && Double.isNaN(v[b])) b++;
        if (v.length - b < n) return r;
        double t = 0;
        for (int i = b; i < b + n; i++) t += v[i];
        r[b + n - 1] = t / n;
        for (int i = b + n; i < v.length; i++) r[i] = r[i - 1] + (v[i] - r[i - 1]) * 2 / (n + 1);
        return r;
    }
    /** {MACD, sinyal} 12/26/9 */
    static double[][] macd(double[] v) {
        double[] h = ema(v, 12), y = ema(v, 26), m = bos(v.length);
        for (int i = 0; i < v.length; i++) m[i] = h[i] - y[i];
        return new double[][] { m, ema(m, 9) };
    }
    private static double[] bos(int n) { double[] r = new double[n]; java.util.Arrays.fill(r, Double.NaN); return r; }
    private Gosterge() { }
}

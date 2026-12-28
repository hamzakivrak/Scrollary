package com.scrollary.app.widget;

import com.scrollary.app.R;

import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;

/** Sayı, süre ve hava yazıları. */
final class Bicim {
    static String sayi(double v) {
        DecimalFormatSymbols s = new DecimalFormatSymbols(new Locale("tr"));
        double a = Math.abs(v);
        if (a >= 1e6) return new DecimalFormat("#,##0.00", s).format(v / 1e6) + " Mn";
        return new DecimalFormat(a >= 1000 ? "#,##0" : a >= 1 ? "#,##0.00" : a >= 0.01 ? "0.0000" : "0.########", s).format(v);
    }
    static String degisim(double d) { return (d < 0 ? "−" : "+") + "%" + new DecimalFormat("0.0", new DecimalFormatSymbols(new Locale("tr"))).format(Math.abs(d)); }
    static String sure(long ms) {
        long dk = Math.max(0, ms / 60000);
        return dk < 1 ? "şimdi" : dk < 60 ? dk + " dk" : dk < 1440 ? dk / 60 + " sa" : dk / 1440 + " gün";
    }
    static int havaSimge(int k, boolean gunduz) {
        if (k == 0) return gunduz ? R.drawable.h_gunes : R.drawable.h_ay;
        if (k <= 2) return gunduz ? R.drawable.h_parcali : R.drawable.h_parcali_gece;
        if (k == 3) return R.drawable.h_bulut;
        if (k == 45 || k == 48) return R.drawable.h_sis;
        if (k >= 95) return R.drawable.h_firtina;
        if ((k >= 71 && k <= 77) || k == 85 || k == 86) return R.drawable.h_kar;
        return R.drawable.h_yagmur;
    }
    static String havaAd(int k) {
        return k == 0 ? "Açık" : k == 1 ? "Az bulutlu" : k == 2 ? "Parçalı bulutlu" : k == 3 ? "Bulutlu" : k == 45 || k == 48 ? "Sisli" : k >= 95 ? "Fırtınalı" : (k >= 71 && k <= 77) || k == 85 || k == 86 ? "Karlı" : k <= 57 ? "Çiseli" : k >= 80 ? "Sağanak" : "Yağmurlu";
    }
    private Bicim() { }
}

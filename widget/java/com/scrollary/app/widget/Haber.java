package com.scrollary.app.widget;

import org.json.JSONObject;

import java.util.Set;

/** Tek haber. */
final class Haber {
    String baslik = "", adres = "", kaynak = "", ozet = "", foto = "";
    long zaman;           // yayın zamanı
    long ilk;             // bilinen en erken zaman; 0 = Son Dakika'ya alınmaz
    int kaynakSayisi = 1;
    boolean tepki;        // başlıkta tepki/infial kelimesi var
    transient Set<String> kok;

    JSONObject json() {
        JSONObject o = new JSONObject();
        try {
            o.put("t", baslik).put("u", adres).put("s", kaynak).put("d", ozet).put("i", foto).put("z", zaman).put("f", ilk).put("n", kaynakSayisi).put("r", tepki);
        } catch (Exception ignored) { }
        return o;
    }
    static Haber oku(JSONObject o) {
        Haber h = new Haber();
        h.baslik = o.optString("t"); h.adres = o.optString("u"); h.kaynak = o.optString("s"); h.ozet = o.optString("d"); h.foto = o.optString("i");
        h.zaman = o.optLong("z"); h.ilk = o.optLong("f"); h.kaynakSayisi = o.optInt("n", 1); h.tepki = o.optBoolean("r");
        return h;
    }
    Haber kopya() { return oku(json()); }
}

package com.scrollary.app.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;


import org.json.JSONObject;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

/** Ana ekran widget'ı: olaylar, dokunuşlar ve verinin yenilenmesi. */
public class PanelWidget extends AppWidgetProvider {
    static final String DOKUN = "com.scrollary.app.widget.DOKUN";
    private static final long BIR_DK = 60000L;
    private static volatile boolean suruyor;

    static int[] kimlikler(Context c) { return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, PanelWidget.class)); }

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        Is.kur(c);
        for (int id : ids) Cizim.ciz(c, m, id);
        if (System.currentTimeMillis() - Ayar.an(c, "yenilendi") > 14 * BIR_DK && !Ayar.gece(c)) arkada(c, () -> yenile(c.getApplicationContext(), false, 8500));
    }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { Cizim.ciz(c, m, id); }
    @Override public void onDeleted(Context c, int[] ids) { for (int id : ids) Ayar.sil(c, id); }
    @Override public void onDisabled(Context c) { Is.durdur(c); }

    @Override public void onReceive(final Context c, Intent i) {
        if (!DOKUN.equals(i.getAction())) { super.onReceive(c, i); return; }
        final int id = i.getIntExtra("id", 0);
        final String ne = String.valueOf(i.getStringExtra("ne")), deger = String.valueOf(i.getStringExtra("deger"));
        final Context a = c.getApplicationContext();
        final AppWidgetManager m = AppWidgetManager.getInstance(a);
        switch (ne) {
            case "ana": Ayar.kapat(a, id); Cizim.ciz(a, m, id); break;
            case "yenile": arkada(a, () -> yenile(a, true, 8500)); break;
            case "bicim": Ayar.an(a, "mansetan" + id, 0); Ayar.bicim(a, id, deger); Cizim.ciz(a, m, id); arkada(a, () -> { Veri.fotoCek(a, Ayar.ulke(a, id), deger); Cizim.ciz(a, m, id); }); break;
            case "ulkeler": case "sehirler": ac(a, id, ne, "", BIR_DK); Cizim.ciz(a, m, id); break;
            case "gosterge": {   // "KOD;aralık|AD"; AD "#" ise alçak boyutta sıradaki görünüm
                int ay = deger.lastIndexOf('|');
                String ad = deger.substring(ay + 1);
                if (ad.equals("#")) { String s = Ayar.al(a, "gosterge_alcak", "FIYAT"); Ayar.koy(a, "gosterge_alcak", s.equals("FIYAT") ? "MUM" : s.equals("MUM") ? "RSI" : s.equals("RSI") ? "MACD" : "FIYAT"); }
                else {
                    List<String> l = Ayar.liste(a, "gosterge", "RSI|ORT");
                    if (!l.remove(ad)) l.add(ad);
                    if (l.isEmpty()) l.add("YOK");
                    else l.remove("YOK");
                    if (l.isEmpty()) l.add("YOK");
                    Ayar.liste(a, "gosterge", l);
                }
                ac(a, id, "grafik", deger.substring(0, ay), 2 * BIR_DK);
                Cizim.ciz(a, m, id);
                break;
            }
            case "satir":   // alçak boyut: süre ile periyot düğmeleri arasında geçiş
                Ayar.koy(a, "periyot", !Ayar.al(a, "periyot", false));
                ac(a, id, "grafik", deger, 2 * BIR_DK);
                Cizim.ciz(a, m, id);
                break;
            case "imlec": {   // "KOD;aralık|zaman", 0 kapatır
                int ay = deger.lastIndexOf('|');
                boolean acik = Ayar.an(a, "imlec" + id) > 0;
                Ayar.an(a, "imlec" + id, Long.parseLong(deger.substring(ay + 1)));
                ac(a, id, "grafik", deger.substring(0, ay), 3 * BIR_DK);
                if (acik) Cizim.cubukCiz(a, m, id); else Cizim.ciz(a, m, id);
                break;
            }
            case "ok": {   // art arda hızlı basılınca adım büyür: 1, 2, 4, 8 mum
                int ay = deger.lastIndexOf('|'), yon = Integer.parseInt(deger.substring(ay + 1));
                String[] k = deger.substring(0, ay).split(";");
                JSONObject g = Veri.grafik(a, k[0], Integer.parseInt(k[1]));
                final long olcum = System.nanoTime();
                boolean acik = Ayar.an(a, "imlec" + id) > 0;
                if (g.optJSONArray("z") != null && g.optJSONArray("z").length() > 1) {
                    long simdi = System.currentTimeMillis();
                    int kac = simdi - Ayar.an(a, "okan" + id) < 900 && Ayar.an(a, "okyon" + id) == yon ? (int) Ayar.an(a, "oksay" + id) + 1 : 0;
                    Ayar.an(a, "okan" + id, simdi); Ayar.an(a, "okyon" + id, yon); Ayar.an(a, "oksay" + id, kac);
                    Resim.Seri s = new Resim.Seri(g);
                    long t = Ayar.an(a, "imlec" + id);
                    int yer = (t > 0 ? s.bul(t) : s.v.length - (yon < 0 ? 1 : 2)) + yon * (kac < 3 ? 1 : kac < 6 ? 2 : kac < 9 ? 4 : 8);
                    Ayar.an(a, "imlec" + id, s.z[Math.max(s.ilk, Math.min(s.v.length - 1, yer))]);
                }
                ac(a, id, "grafik", deger.substring(0, ay), 3 * BIR_DK);
                if (acik) Cizim.cubukCiz(a, m, id); else Cizim.ciz(a, m, id);
                android.util.Log.i("OKSURE", yon + " " + (System.nanoTime() - olcum) / 1000000 + " ms");
                break;
            }
            case "manset":   // öne çıkan haberlerde okla gezinme
                Ayar.an(a, "manset" + id, Long.parseLong(deger));
                Ayar.an(a, "mansetan" + id, System.currentTimeMillis());
                Cizim.ciz(a, m, id);
                break;
            case "boy":   // okurken A− / A+
                Ayar.koy(a, "boy_oku", Math.max(Ayar.OKU_AZ, Math.min(Ayar.OKU_COK, Ayar.okuBoy(a) + (deger.equals("+") ? 1 : -1))));
                Cizim.ciz(a, m, id);
                break;
            case "metin": {
                Ayar.koy(a, "ozet" + id, deger.equals("ozet"));
                Haber h = Cizim.acikHaber(a, id);
                if (h != null) oku(a, m, id, h);
                break;
            }
            case "haber": case "sonraki": {
                if (ne.equals("haber")) Ayar.koy(a, "ozet" + id, Ayar.dokununca(a) == 1);
                Haber x = null;
                try { if (ne.equals("haber")) x = Haber.oku(new JSONObject(deger)); } catch (Exception ignored) { }
                if (ne.equals("sonraki")) {
                    List<Haber> l = Veri.liste(a, Ayar.bicim(a, id), Ayar.ulke(a, id));
                    int k = 0;
                    for (int j = 0; j < l.size(); j++) if (l.get(j).adres.equals(deger)) k = (j + 1) % l.size();
                    if (!l.isEmpty()) x = l.get(k);
                }
                if (x == null || x.adres.isEmpty()) { Ayar.kapat(a, id); Cizim.ciz(a, m, id); break; }
                final Haber h = x;
                Ayar.yaz(a, "acik_" + id + ".json", h.json().toString());
                oku(a, m, id, h);
                break;
            }
            case "dil":   // pencere açık kalır: ardından ülke seçilir
                Ayar.koy(a, "haberdili", deger);
                ac(a, id, "ulkeler", "", BIR_DK);
                Cizim.hepsi(a);
                arkada(a, () -> { Veri.cevir(a, Ayar.ulke(a, id), 7000); Cizim.hepsi(a); });
                break;
            case "ulke":
                Ayar.ulke(a, id, deger);
                Ayar.kapat(a, id);
                boolean taze = System.currentTimeMillis() - Ayar.an(a, "haber_" + deger) < 10 * BIR_DK;
                if (!taze) Ayar.an(a, "donuyor", System.currentTimeMillis() + 9000);
                Cizim.ciz(a, m, id);
                if (!taze) arkada(a, () -> { Veri.haberCek(a, deger, 7000, () -> { Cizim.hepsi(a); Veri.fotoCek(a, deger, Ayar.bicim(a, id)); Cizim.hepsi(a); }); Ayar.an(a, "donuyor", 0); Cizim.hepsi(a); Veri.fotoCek(a, deger, Ayar.bicim(a, id)); Cizim.hepsi(a); });
                break;
            case "hava": case "sehir": {
                if (ne.equals("hava") && Ayar.pencere(a, id).equals("hava")) { Ayar.kapat(a, id); Cizim.ciz(a, m, id); break; }
                final String yer = ne.equals("hava") || deger.isEmpty() ? Veri.OTO : deger;
                ac(a, id, "hava", yer, yer.equals(Veri.OTO) ? BIR_DK : 30000);   // başka şehre bakış 30 saniye sürer, sonra konuma döner
                boolean yeni = System.currentTimeMillis() - Veri.hava(a, yer).optLong("an") < 30 * BIR_DK;
                if (!yeni) Ayar.an(a, "donuyor", System.currentTimeMillis() + 9000);
                Cizim.ciz(a, m, id);
                if (!yeni) arkada(a, () -> { try { Veri.havaCek(a, yer); } finally { Ayar.an(a, "donuyor", 0); Cizim.ciz(a, m, id); } });
                break;
            }
            case "grafik": {
                if (!Ayar.pencere(a, id).equals("grafik") || !Ayar.deger(a, id).equals(deger)) Ayar.an(a, "imlec" + id, 0);
                ac(a, id, "grafik", deger, 2 * BIR_DK);
                final String[] x = deger.split(";");
                final int ar = Integer.parseInt(x[1]);
                JSONObject eg = Veri.grafik(a, x[0], ar);
                boolean yeni = Cizim.grafikTaze(eg, 3 * BIR_DK);
                if (!yeni) Ayar.an(a, "donuyor", System.currentTimeMillis() + 9000);
                Cizim.ciz(a, m, id);
                if (!yeni) arkada(a, () -> { try { Veri.grafikCek(a, x[0], ar); } finally { Ayar.an(a, "donuyor", 0); Cizim.ciz(a, m, id); } });
                break;
            }
            default: break;
        }
    }

    /** Açık haberi gösterir; metni daha önce alınmadıysa arka planda alır, gelince satırları yeniler. */
    private void oku(final Context a, final AppWidgetManager m, final int id, final Haber h) {
        final String ulke = Ayar.ulke(a, id);
        ac(a, id, "haber", h.adres, 10 * BIR_DK);   // okumaya süre kalsın
        Cizim.ciz(a, m, id);
        List<String> o = Ozet.sakli(a, h.adres);
        final boolean yok = o == null || Ozet.sakli(a, "metinler.json", h.adres) == null;
        final boolean oz = Ayar.ozet(a, id);
        final boolean hazir = !yok && (oz ? Ozet.zekaHazir(a, h.adres, ulke) : Ozet.tam(a, h.adres, ulke) != null), kapak = Veri.kapakGerek(a, h);
        new Handler(Looper.getMainLooper()).postDelayed(() -> tazele(a, m, id, h), 700);   // yeniden açılan haberde eski görüntü kalmasın
        if (hazir && !kapak) return;
        arkada(a, () -> {
            Future<?> f = kapak ? Veri.yap((Callable<Object>) () -> { if (Veri.kapakCek(a, h)) tazele(a, m, id, h); return null; }) : null;   // fotoğraf metni bekletmez
            if (!hazir) {
                if (yok) Ozet.hazirla(a, h, ulke);
                if (oz) Ozet.zekaYap(a, h, ulke); else Ozet.tamCevir(a, h.adres, ulke);
                tazele(a, m, id, h);
                if (f == null && Veri.kapakCek(a, h)) tazele(a, m, id, h);
            }
            if (f != null) f.get(8, TimeUnit.SECONDS);
        });
    }
    private static void tazele(Context a, AppWidgetManager m, int id, Haber h) {
        if (Ayar.pencere(a, id).equals("haber") && Ayar.deger(a, id).equals(h.adres)) m.notifyAppWidgetViewDataChanged(id, com.scrollary.app.R.id.metin);
    }

    /** Pencereyi açar; süresi dolunca widget kendiliğinden ana görünüme döner. */
    private static void ac(final Context a, final int id, String ad, String deger, long sure) {
        Ayar.pencere(a, id, ad, deger, sure);
        Is.kapanis(a, id, sure);
        new Handler(Looper.getMainLooper()).postDelayed(() -> { if (Ayar.pencere(a, id).isEmpty()) { Ayar.kapat(a, id); Cizim.ciz(a, AppWidgetManager.getInstance(a), id); } }, sure + 300);
    }

    interface Gorev { void yap() throws Exception; }
    private void arkada(final Context c, final Gorev g) {
        final BroadcastReceiver.PendingResult s = goAsync();
        final Future<?> f = Veri.yap((Callable<Object>) () -> { try { g.yap(); Ayar.veriSay(c.getApplicationContext()); } catch (Throwable t) { android.util.Log.w("PanelWidget", "arka plan", t); } return null; });
        Veri.yap((Callable<Object>) () -> { try { f.get(9200, TimeUnit.MILLISECONDS); } catch (Exception ignored) { } finally { if (s != null) s.finish(); } return null; });
    }

    static Set<String> ulkeler(Context c) { Set<String> u = new LinkedHashSet<>(); for (int id : kimlikler(c)) u.add(Ayar.ulke(c, id)); return u; }

    /** Fiyat, hava ve haberi birlikte yeniler; hangisi gelirse hemen çizer. */
    static void yenile(final Context a, final boolean zorla, final long sure) {
        if (suruyor) return;
        suruyor = true;
        try {
            long simdi = System.currentTimeMillis();
            Ayar.an(a, "donuyor", simdi + sure + 500);
            Cizim.hepsi(a);
            List<Future<?>> l = new ArrayList<>();
            boolean az = Ayar.tasarruf(a) && Ayar.mobil(a);
            int hdk = Uzak.sayi(a, az ? "haber_mobil_dk" : "haber_wifi_dk", az ? 60 : 15, 15, 360) - 4;
            l.add(Veri.yap((Callable<Object>) () -> { Uzak.cek(a, zorla && System.currentTimeMillis() - Ayar.an(a, "uzak_an") > 5 * BIR_DK); return null; }));
            l.add(Veri.yap((Callable<Object>) () -> { Veri.fiyatCek(a); Cizim.hepsi(a); return null; }));
            if (zorla || simdi - Veri.hava(a, Veri.OTO).optLong("an") > (az ? 55 : 25) * BIR_DK) l.add(Veri.yap((Callable<Object>) () -> { Veri.havaCek(a, Veri.OTO); Cizim.hepsi(a); return null; }));
            for (final String u : ulkeler(a)) if (zorla || simdi - Ayar.an(a, "haber_" + u) > hdk * BIR_DK) l.add(Veri.yap((Callable<Object>) () -> { Veri.haberCek(a, u, Math.min(7000, sure - 1000), () -> { Cizim.hepsi(a); for (int id : kimlikler(a)) if (u.equals(Ayar.ulke(a, id))) Veri.fotoCek(a, u, Ayar.bicim(a, id)); Cizim.hepsi(a); }); return null; }));
            for (Future<?> f : l) try { f.get(Math.max(1, simdi + sure - System.currentTimeMillis()), TimeUnit.MILLISECONDS); } catch (Exception e) { android.util.Log.w("PanelWidget", "yenileme", e); }
            Ayar.an(a, "yenilendi", simdi);
            Ayar.an(a, "donuyor", 0);
            Cizim.hepsi(a);
            for (int id : kimlikler(a)) Veri.fotoCek(a, Ayar.ulke(a, id), Ayar.bicim(a, id));
            Cizim.hepsi(a);
        } finally { Ayar.an(a, "donuyor", 0); suruyor = false; Ayar.veriSay(a); }
    }
}

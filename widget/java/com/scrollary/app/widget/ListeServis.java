package com.scrollary.app.widget;

import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import com.scrollary.app.R;

import java.util.ArrayList;
import java.util.List;

/** Büyük boyuttaki kaydırılan haber listesi. */
public class ListeServis extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent i) { return i.getBooleanExtra("oku", false) ? new Metin(getApplicationContext(), i.getIntExtra("id", 0), i.getBooleanExtra("alcak", false), i.getIntExtra("w", 330), i.getStringExtra("adres")) : new Liste(getApplicationContext(), i.getIntExtra("id", 0)); }

    private static final class Liste implements RemoteViewsFactory {
        private final Context c;
        private final int id;
        private List<Haber> l = new ArrayList<>();
        Liste(Context c, int id) { this.c = c; this.id = id; }
        @Override public void onCreate() { }
        @Override public void onDataSetChanged() { l = Cizim.kalan(Veri.liste(c, Ayar.bicim(c, id), Ayar.ulke(c, id))); }
        @Override public void onDestroy() { }
        @Override public int getCount() { return l.size(); }
        @Override public RemoteViews getViewAt(int i) { return i < l.size() ? Cizim.satir(c, l.get(i)) : null; }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int i) { return i < l.size() ? l.get(i).adres.hashCode() : i; }
        @Override public boolean hasStableIds() { return true; }
    }

    /** Açılan haberin başlığı ve özet cümleleri. */
    private static final class Metin implements RemoteViewsFactory {
        private final Context c;
        private final int id;
        private final List<String> s = new ArrayList<>();
        private final boolean alcak;
        private final int w;
        private final String adres;   // her liste yalnızca kendi haberini gösterir
        private Gazete g;
        private boolean bekle, dip;
        private String zekaDenendi = "";
        Metin(Context c, int id, boolean alcak, int w, String adres) { this.adres = adres; this.c = c; this.id = id; this.alcak = alcak; this.w = w; }
        @Override public void onCreate() { }
        @Override public void onDataSetChanged() {
            Haber h = Cizim.acikHaber(c, id);
            if (h == null || !h.adres.equals(adres)) return;   // widget başka habere geçti: bu listenin içeriği değişmez
            s.clear();
            doldur(h);
            List<Gazete.Parca> l = new ArrayList<>();
            for (int i = 0; i < s.size(); i++) l.add(new Gazete.Parca(i == 0 ? Gazete.BASLIK : (bekle || alcak || dip) && i == s.size() - 1 ? Gazete.SOLUK : Gazete.GOVDE, s.get(i)));
            g = new Gazete(c, l, Ayar.foto(c) ? Veri.kapakHam(c, h) : null, w, alcak);
        }
        private void doldur(Haber h) {
            s.add(h.gor());
            String ulke = Ayar.ulke(c, id);
            dip = false;
            if (Ayar.ozet(c, id)) {
                List<String> z = Ozet.zeka(c, h.adres, ulke), k = Ozet.sakli(c, h.adres);
                boolean anahtar = !Zeka.anahtarlar(c).isEmpty();
                bekle = false;
                if (z != null) { for (String x : z) s.add("•  " + x); s.add("Yapay zeka özeti" + (alcak ? "  ·  " + Cizim.alt(h) : ", hata içerebilir")); }
                else if (k == null || (anahtar && !zekaDenendi.equals(h.adres))) { zekaDenendi = h.adres; bekle = true; s.add("Özet hazırlanıyor…"); }
                else {
                    s.addAll(k);
                    if (k.isEmpty()) s.add("Bu haberin özeti çıkarılamadı.");
                    s.add(anahtar ? "Yapay zeka yanıt vermedi (" + Ozet.neden() + "). Haberin kendi cümleleri gösteriliyor." : "Haberin kendi cümlelerinden seçildi. Yapay zeka özeti için widget ayarlarından anahtar ekle.");
                }
                dip = true;
                return;
            }
            zekaDenendi = "";
            List<String> o = Ozet.tam(c, h.adres, ulke);
            bekle = o == null;
            boolean yok = o != null && o.isEmpty();   // site metnini vermiyor: kendi kısa tanıtımı gösterilir, nedeni yazılır
            if (yok) o = Ozet.sakli(c, h.adres);
            if (o != null && !o.isEmpty()) s.addAll(o);
            else if (h.gorOzet().length() > 20) s.add(h.gorOzet());
            if (bekle) s.add("Haberin tamamı geliyor…");
            else if (yok) s.add("Bu site haberin tamamını vermiyor. \"Scrollary\" düğmesiyle bakabilirsin.");
            if (alcak) s.add(Cizim.alt(h));   // üst satır olmadığı için kaynak metnin sonunda
        }
        @Override public void onDestroy() { }
        @Override public int getCount() { Gazete x = g; return x == null ? 0 : x.say(); }
        @Override public RemoteViews getViewAt(int i) { Gazete x = g; return x != null && i < x.say() ? x.satir(i) : null; }
        @Override public RemoteViews getLoadingView() { return new RemoteViews(c.getPackageName(), R.layout.l_metin); }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int i) { return i; }
        @Override public boolean hasStableIds() { return false; }
    }
}

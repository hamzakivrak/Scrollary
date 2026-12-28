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
    @Override public RemoteViewsFactory onGetViewFactory(Intent i) { return i.getBooleanExtra("oku", false) ? new Metin(getApplicationContext(), i.getIntExtra("id", 0), i.getBooleanExtra("alcak", false)) : new Liste(getApplicationContext(), i.getIntExtra("id", 0)); }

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
        private boolean bekle;
        Metin(Context c, int id, boolean alcak) { this.c = c; this.id = id; this.alcak = alcak; }
        @Override public void onCreate() { }
        @Override public void onDataSetChanged() {
            s.clear();
            Haber h = Cizim.acikHaber(c, id);
            if (h == null) return;
            s.add(h.gor());
            boolean tam = Ayar.tam(c, id);
            List<String> o = tam ? Ozet.tam(c, h.adres, Ayar.ulke(c, id)) : Ozet.sakli(c, h.adres);
            bekle = o == null;
            boolean yok = tam && o != null && o.isEmpty();   // tam metin alınamadı: özeti göster, nedenini yaz
            if (yok) o = Ozet.sakli(c, h.adres);
            if (o != null && !o.isEmpty()) s.addAll(o);
            else if (h.gorOzet().length() > 20) s.add(h.gorOzet());
            if (bekle) s.add(tam ? "Metin hazırlanıyor…" : "Özet hazırlanıyor…");
            else if (yok) s.add("Bu sitenin tam metni alınamıyor, kısa özeti gösteriliyor. \"Scrollary\" düğmesiyle açabilirsin.");
            else if (s.size() == 1) s.add("Bu site özet vermiyor. \"Scrollary\" düğmesiyle açabilirsin.");
            if (alcak) s.add(Cizim.alt(h));   // üst satır olmadığı için kaynak metnin sonunda
        }
        @Override public void onDestroy() { }
        @Override public int getCount() { return s.size(); }
        @Override public RemoteViews getViewAt(int i) { return i < s.size() ? Cizim.metinSatiri(c, s.get(i), i == 0, (bekle || alcak) && i == s.size() - 1, alcak) : null; }
        @Override public RemoteViews getLoadingView() { return new RemoteViews(c.getPackageName(), R.layout.l_metin); }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int i) { return i; }
        @Override public boolean hasStableIds() { return false; }
    }
}

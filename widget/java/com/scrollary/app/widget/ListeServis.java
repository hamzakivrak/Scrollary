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
    @Override public RemoteViewsFactory onGetViewFactory(Intent i) { return new Liste(getApplicationContext(), i.getIntExtra("id", 0)); }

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
}

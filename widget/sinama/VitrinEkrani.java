package com.scrollary.app.widget;

import android.app.Activity;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.FrameLayout;

/** Yalnızca GitHub'daki sınama için: widget'ı istenen boyutta gerçek bir ana ekran gibi barındırır. APK'ya girmez. */
public class VitrinEkrani extends Activity {
    private AppWidgetHost host;
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Zeka.sinama = getIntent().getStringExtra("zeka");
        if (getIntent().getStringExtra("anahtar") != null) { if (getIntent().getStringExtra("anahtar").equals("sil")) Zeka.koy(this, new java.util.ArrayList<>()); else Zeka.ekle(this, getIntent().getStringExtra("anahtar")); }
        Net.engel = getIntent().getStringExtra("engel");
        if (getIntent().getBooleanExtra("sina", false)) { sina(); return; }
        int w = getIntent().getIntExtra("w", 330), h = getIntent().getIntExtra("h", 167);
        float d = getResources().getDisplayMetrics().density;
        FrameLayout k = new FrameLayout(this);
        k.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[] { 0xFF8A3B5E, 0xFF35568F, 0xFF2A8C86, 0xFFE0B26B }));
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        host = new AppWidgetHost(this, 77);
        int id = getSharedPreferences("vitrin", 0).getInt("id", 0);
        if (id == 0 || m.getAppWidgetInfo(id) == null) {
            id = host.allocateAppWidgetId();
            if (!m.bindAppWidgetIdIfAllowed(id, new ComponentName(this, PanelWidget.class))) { android.util.Log.e("Vitrin", "bağlanamadı"); finish(); return; }
            getSharedPreferences("vitrin", 0).edit().putInt("id", id).commit();
        }
        Bundle o = new Bundle();
        o.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, w); o.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, w);
        o.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, h); o.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, h);
        m.updateAppWidgetOptions(id, o);
        AppWidgetHostView v = host.createView(this, id, m.getAppWidgetInfo(id));
        v.setPadding(0, 0, 0, 0);
        k.addView(v, new FrameLayout.LayoutParams(Math.round(w * d), Math.round(h * d), Gravity.CENTER));
        setContentView(k);
        final float kuc = getIntent().getFloatExtra("kucult", 1);   // yazıları kendince küçülten ana ekran taklidi
        if (kuc != 1) k.getViewTreeObserver().addOnGlobalLayoutListener(() -> kucult(k, kuc));
    }
    private final java.util.WeakHashMap<android.widget.TextView, Float> son = new java.util.WeakHashMap<>();
    private void kucult(android.view.View v, float o) {
        if (v instanceof android.widget.TextView) {
            android.widget.TextView t = (android.widget.TextView) v;
            Float s = son.get(t);
            if (s == null || Math.abs(s - t.getTextSize()) > 0.5f) { t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, t.getTextSize() / o); son.put(t, t.getTextSize()); }
        } else if (v instanceof android.view.ViewGroup) for (int i = 0; i < ((android.view.ViewGroup) v).getChildCount(); i++) kucult(((android.view.ViewGroup) v).getChildAt(i), o);
    }
    private void sina() {
        new Thread(() -> {
            for (String k : new String[] { "AVAXUSDT", "AVAXTRY", "PAXGUSDT", "USDTTRY" }) for (java.util.Map.Entry<String, Borsa.Is<double[]>> e : Borsa.fiyatYollari(k).entrySet())
                try { double[] v = e.getValue().yap(); android.util.Log.i("SINA", "fiyat " + k + " " + e.getKey() + " " + v[0] + " %" + v[1]); } catch (Exception x) { android.util.Log.i("SINA", "fiyat " + k + " " + e.getKey() + " HATA " + x); }
            for (String k : new String[] { "AVAXUSDT", "ONS", "USD", "GRAM", "GUMUS", "EUR", "GBP", "CHF", "SAR", "XU100" }) for (int a = 0; a < 11; a++) for (java.util.Map.Entry<String, Borsa.Is<org.json.JSONObject>> e : Borsa.grafikYollari(k, a).entrySet())
                try { org.json.JSONArray v = e.getValue().yap().getJSONArray("v"); android.util.Log.i("SINA", "grafik " + k + " " + a + " " + e.getKey() + " n=" + v.length() + " " + v.getDouble(0) + " > " + v.getDouble(v.length() - 1)); } catch (Exception x) { android.util.Log.i("SINA", "grafik " + k + " " + a + " " + e.getKey() + " HATA " + x); }
            android.util.Log.i("SINA", "BITTI");
        }).start();
    }
    @Override protected void onStart() { super.onStart(); if (host == null) return; host.startListening(); }
    @Override protected void onStop() { super.onStop(); if (host != null) host.stopListening(); }
}

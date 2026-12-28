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
    }
    @Override protected void onStart() { super.onStart(); host.startListening(); }
    @Override protected void onStop() { super.onStop(); host.stopListening(); }
}

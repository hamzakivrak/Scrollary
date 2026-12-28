package com.scrollary.app.widget;

import android.app.Activity;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.lang.ref.WeakReference;

/** Widget ile Scrollary arasındaki köprü: dokunulan haberi Scrollary'nin kendi okuma penceresinde açar, eklenen kaynakları widget'a taşır. */
public final class Kopru {
    static final String HABER = "widget_haber";

    public static void baslat(Activity a, WebView web, Intent i) {
        Veri.konumSakla(a.getApplicationContext());
        kaynakAl(a, web, 0);
        yeni(web, i);
    }

    public static void yeni(WebView web, Intent i) {
        if (web == null || i == null) return;
        String h = i.getStringExtra(HABER);
        if (h == null) return;
        i.removeExtra(HABER);
        try {
            Haber n = Haber.oku(new JSONObject(h));
            JSONObject o = new JSONObject().put("title", n.baslik).put("description", n.ozet).put("link", n.adres).put("image", n.foto).put("source", n.kaynak).put("timestamp", n.zaman).put("content", "").put("categories", new JSONArray()).put("wCevir", !n.cevBaslik.isEmpty()).put("wBaslik", n.cevBaslik);
            ac(web, o.toString(), 0);
        } catch (Exception ignored) { }
    }

    /** Sayfa hazır olana kadar yarım saniyede bir dener (en çok 40 sn). */
    private static void ac(WebView web, final String json, final int kez) {
        final WeakReference<WebView> w = new WeakReference<>(web);
        String js = "(function(o){try{if(document.readyState!=='complete'||typeof window.openModal!=='function'||typeof openModalSafe!=='function')return 'bekle';"
            + "if(!window.__wAsil&&typeof window.langMode==='function'){window.__wAsil=window.langMode;window.langMode=function(){var m=document.getElementById('newsModal');"
            + "if(window.__wAn&&Date.now()-window.__wAn>4000&&!(m&&m.style.display==='flex'))window.__wAn=0;return window.__wAn?'read':window.__wAsil();};}"
            + "window.__wAn=o.wCevir?Date.now():0;o.date=new Date(o.timestamp);window.openModal(o);"
            + "if(o.wCevir)[300,1500,4000].forEach(function(s){setTimeout(function(){var b=document.getElementById('modalTitle');if(b&&window.__wAn&&(b.dataset.w===o.link||b.textContent.trim()===o.title.trim())){b.dataset.w=o.link;b.textContent=o.wBaslik;}},s);});return 'tamam';}catch(e){return 'hata';}})(" + json.replace("\u2028", " ").replace("\u2029", " ") + ")";
        web.evaluateJavascript(js, v -> {
            if (v != null && v.contains("bekle") && kez < 80) new Handler(Looper.getMainLooper()).postDelayed(() -> { if (w.get() != null) try { ac(w.get(), json, kez + 1); } catch (Exception ignored) { } }, 500);
        });
    }

    /** Kullanıcının bu uygulamadaki Scrollary'ye eklediği yapay zeka anahtarları widget özetinde de kullanılır; telefondan çıkmaz. */
    private static void anahtarAl(final Activity a, WebView web) {
        if (web == null || Ayar.al(a, "anahtar_alma", false)) return;
        web.evaluateJavascript("(function(){try{return (localStorage.getItem('groqApiKeys')||'')+' '+(localStorage.getItem('geminiApiKeys')||'')}catch(e){return ''}})()", v -> {
            try { Zeka.ekle(a.getApplicationContext(), (String) new JSONTokener(v).nextValue()); } catch (Exception ignored) { }
        });
    }

    private static void kaynakAl(final Activity a, WebView web, final int kez) {
        final WeakReference<WebView> w = new WeakReference<>(web);
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (w.get() == null || a.isDestroyed()) return;
            try {
                w.get().evaluateJavascript("(function(){try{return typeof RSS_FEEDS==='undefined'||!RSS_FEEDS.length?'':(localStorage.getItem('customRSSFeeds')||'[]')}catch(e){return ''}})()", v -> {
                    try {
                        String s = (String) new JSONTokener(v).nextValue();
                        if (s.isEmpty()) { if (kez < 6) kaynakAl(a, w.get(), kez + 1); return; }
                        JSONArray g = new JSONArray(s), out = new JSONArray();
                        for (int i = 0; i < g.length() && out.length() < 60; i++) {
                            JSONObject o = g.optJSONObject(i);
                            if (o != null && o.optString("url").startsWith("http")) out.put(new JSONObject().put("name", o.optString("name")).put("url", o.optString("url")).put("lang", o.optString("lang")));
                        }
                        Ayar.yaz(a.getApplicationContext(), "ozel.json", out.toString());
                        anahtarAl(a, w.get());
                    } catch (Exception ignored) { }
                });
            } catch (Exception ignored) { }
        }, 5000);
    }

    private Kopru() { }
}

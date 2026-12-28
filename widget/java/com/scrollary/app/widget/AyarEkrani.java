package com.scrollary.app.widget;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.widget.ArrayAdapter;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.Callable;

/** Widget'ın kendi ayar ekranı. Her değişiklik hemen widget'a yansır. */
public class AyarEkrani extends Activity {
    private static final int ZEMIN = 0xFF0E1420, KART = 0xFF182031, YAZI = 0xFFF1F5FB, SOLUK = 0xFF9DABC1, VURGU = 0xFFF0386B, CIZGI = 0xFF263048;
    private final Handler h = new Handler(Looper.getMainLooper());
    private float d;
    private int id;
    private FrameLayout onizleme;
    private LinearLayout renkler, fiyatKutu, sehirKutu;
    private TextView saydamYazi;
    private View sehirBaslik;
    private ScrollView kaydir;
    private boolean fiyatDegisti, haberDegisti;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        d = getResources().getDisplayMetrics().density;
        id = getIntent().getIntExtra("id", getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0));
        setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id));
        getWindow().setStatusBarColor(ZEMIN);
        getWindow().setNavigationBarColor(ZEMIN);
        Veri.konumSakla(this);

        LinearLayout kok = dikey();
        kok.setBackgroundColor(ZEMIN);
        kok.setFitsSystemWindows(true);
        LinearLayout ust = yatay();
        ust.setPadding(dp(18), dp(12), dp(12), dp(8));
        ust.addView(yazi("Widget ayarları", 21, YAZI, true), new LinearLayout.LayoutParams(0, -2, 1));
        ust.addView(dugme("Bitti", VURGU, v -> finish()));
        kok.addView(ust);
        onizleme = new FrameLayout(this);
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[] { 0xFF7B2F5B, 0xFF2F4E86, 0xFF1F7A7A });
        g.setCornerRadius(dp(22));
        onizleme.setBackground(g);
        onizleme.setPadding(dp(8), dp(8), dp(8), dp(8));
        LinearLayout.LayoutParams op = new LinearLayout.LayoutParams(-1, dp(186));
        op.setMargins(dp(14), 0, dp(14), dp(8));
        kok.addView(onizleme, op);

        kaydir = new ScrollView(this);
        LinearLayout ic = dikey();
        ic.setPadding(dp(14), 0, dp(14), dp(28));
        kaydir.addView(ic);
        kok.addView(kaydir, new LinearLayout.LayoutParams(-1, 0, 1));

        LinearLayout k = kart(ic, "Görünüm");
        k.addView(yazi("Renk", 14, SOLUK, false));
        renkler = yatay();
        k.addView(renkler, ust(dp(8)));
        renkleriCiz();
        saydamYazi = yazi("", 14, SOLUK, false);
        k.addView(saydamYazi, ust(dp(16)));
        SeekBar s = new SeekBar(this);
        s.setMax(100);
        s.setProgress(Ayar.saydam(this));
        saydamYazi.setText("Saydamlık: %" + Ayar.saydam(this));
        s.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar x, int v, boolean k) { saydamYazi.setText("Saydamlık: %" + v); if (k) { Ayar.koy(AyarEkrani.this, "saydam", v); onizle(); } }
            public void onStartTrackingTouch(SeekBar x) { }
            public void onStopTrackingTouch(SeekBar x) { ciz(); }
        });
        k.addView(s, new LinearLayout.LayoutParams(-1, dp(44)));
        Ayar.boyGecis(this);
        final TextView ornek = yazi("Açılan haberin metni bu büyüklükte görünür.", Ayar.okuBoy(this), YAZI, false);
        k.addView(boyut("Haber metni", "boy_oku", Ayar.okuBoy(this), Ayar.OKU_AZ, Ayar.OKU_COK, ornek), ust(dp(8)));
        ornek.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, Ayar.okuBoy(this));
        k.addView(ornek, ust(dp(8)));
        final TextView ornek2 = yazi("Listedeki başlıklar böyle görünür", Ayar.listeBoy(this), YAZI, true);
        k.addView(boyut("Haber başlıkları", "boy_liste", Ayar.listeBoy(this), Ayar.LISTE_AZ, Ayar.LISTE_COK, ornek2), ust(dp(16)));
        ornek2.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, Ayar.listeBoy(this));
        k.addView(ornek2, ust(dp(8)));

        k = kart(ic, "Haberler");
        k.addView(yazi("Öne çıkan haber kaç saniyede değişsin", 14, SOLUK, false));
        int si = 0;
        for (int i = 0; i < Ayar.SURE.length; i++) if (Ayar.SURE[i] == Ayar.sure(this)) si = i;
        k.addView(secenek(new String[] { "5 sn", "8 sn", "12 sn", "20 sn" }, si, i -> Ayar.koy(this, "sure", Ayar.SURE[i])), ust(dp(8)));
        Switch f = new Switch(this);
        f.setText("Haber fotoğrafları");
        f.setTextColor(YAZI);
        f.setTextSize(15);
        f.setChecked(Ayar.foto(this));
        f.setMinHeight(dp(48));
        f.setOnCheckedChangeListener((x, v) -> { Ayar.koy(this, "foto", v); haberDegisti |= v; ciz(); });
        k.addView(f, ust(dp(8)));
        k.addView(yazi("Habere dokununca", 14, SOLUK, false), ust(dp(6)));
        k.addView(secenek(new String[] { "Tam metin", "Özet", "Scrollary" }, Ayar.dokununca(this), i -> Ayar.koy(this, "dokununca", i)), ust(dp(8)));
        k.addView(yazi("Yabancı ülkelerin haberleri", 14, SOLUK, false), ust(dp(6)));
        k.addView(secenek(new String[] { "Türkçe", "Orijinal dilinde" }, "orijinal".equals(Ayar.al(this, "haberdili", "turkce")) ? 1 : 0, i -> {
            final android.content.Context a = getApplicationContext();
            Ayar.koy(a, "haberdili", i == 0 ? "turkce" : "orijinal");
            if (i == 0) Veri.yap((Callable<Object>) () -> { for (String u : PanelWidget.ulkeler(a)) Veri.cevir(a, u, 9000); Cizim.hepsi(a); h.post(this::onizle); return null; });
        }), ust(dp(8)));
        k.addView(dugme("Kaynakları seç", CIZGI, v -> kaynakSec()), ust(dp(6)));
        k.addView(yazi("Haber biçimi (Son dk, Gündem, Tümü) ve ülke doğrudan widget üzerinden değişir. Scrollary'de eklediğin kaynaklar da buraya gelir.", 13, SOLUK, false), ust(dp(10)));

        k = kart(ic, "Yapay zeka özeti");
        final TextView zd = yazi("", 14, YAZI, false);
        final Runnable zy = () -> {
            int groq = 0, gemini = 0;
            for (String zk : Zeka.anahtarlar(this)) if (zk.startsWith("gsk_")) groq++; else gemini++;
            zd.setText(groq + gemini == 0 ? "Anahtar yok: özet, haberin kendi cümlelerinden seçiliyor." : "Kayıtlı: " + groq + " Groq, " + gemini + " Gemini anahtarı");
        };
        zy.run();
        k.addView(zd);
        k.addView(dugme("Anahtar ekle (kopyaladığını yapıştır)", CIZGI, v -> anahtarEkle(zy)), ust(dp(8)));
        k.addView(dugme("Anahtarları sil", CIZGI, v -> { Zeka.koy(this, new ArrayList<>()); Ayar.koy(this, "anahtar_alma", true); zy.run(); }), ust(dp(8)));
        k.addView(yazi("Bu uygulamanın içindeki Scrollary'ye eklediğin anahtarlar kendiliğinden gelir. Anahtarlar yalnızca bu telefonda durur, yedeklere girmez. Özet istediğinde haberin metni Groq'a ya da Gemini'ye gönderilir.", 13, SOLUK, false), ust(dp(10)));

        k = kart(ic, "Fiyatlar");
        fiyatKutu = dikey();
        k.addView(fiyatKutu);
        fiyatlariCiz();
        k.addView(dugme("＋ Fiyat ya da parite ekle", CIZGI, v -> fiyatEkle()), ust(dp(8)));
        k.addView(yazi("Üsttekiler önce gösterilir. Kaç tanesinin sığacağı widget'ın genişliğine bağlıdır.", 13, SOLUK, false), ust(dp(10)));

        k = kart(ic, "Hava durumu");
        sehirBaslik = k;
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            k.addView(yazi("Konumun şu an internet bağlantından tahmin ediliyor. Daha doğru olması için izin verebilirsin.", 13, SOLUK, false));
            k.addView(dugme("Konum izni ver", CIZGI, v -> requestPermissions(new String[] { Manifest.permission.ACCESS_COARSE_LOCATION }, 5)), ust(dp(8)));
        }
        sehirKutu = dikey();
        k.addView(sehirKutu, ust(dp(4)));
        sehirleriCiz();
        k.addView(dugme("＋ Şehir ya da ilçe ekle", CIZGI, v -> sehirEkle()), ust(dp(8)));

        k = kart(ic, "Veri kullanımı");
        Switch vt = new Switch(this);
        vt.setText("Veri tasarrufu");
        vt.setTextColor(YAZI);
        vt.setTextSize(15);
        vt.setChecked(Ayar.tasarruf(this));
        vt.setMinHeight(dp(48));
        vt.setOnCheckedChangeListener((x, v) -> Ayar.koy(this, "tasarruf", v));
        k.addView(vt);
        k.addView(yazi("Mobil veride haberler saatte bir yenilenir, fotoğraflar yalnızca Wi-Fi'da iner, gece 00.00-07.00 arası yenileme durur. Yenile düğmesi her zaman çalışır.", 13, SOLUK, false));
        k.addView(yazi("Bugün inen: " + mb("veri_top") + " (mobil veride " + mb("veri_mob") + ")\nDün inen: " + mb("veri_dun") + " (mobil veride " + mb("veri_dun_mob") + ")", 14, YAZI, false), ust(dp(10)));

        k = kart(ic, "Güncelleme");
        k.addView(yazi("Kurulu sürüm: " + Uzak.kurulu(this) + ". Yeni sürüm çıkınca widget'ta tarihin yerinde \"Güncelleme var\" yazar.", 13, SOLUK, false));
        k.addView(dugme("Güncellemeyi denetle", CIZGI, v -> {
            final android.content.Context a = getApplicationContext();
            Toast.makeText(this, "Bakılıyor…", Toast.LENGTH_SHORT).show();
            Veri.yap((Callable<Object>) () -> { Uzak.cek(a, true); Ayar.an(a, "guncelleme_sonra", 0); Cizim.hepsi(a); h.post(() -> { if (!isDestroyed()) startActivity(new Intent(this, Guncelle.class)); }); return null; });
        }), ust(dp(8)));

        k = kart(ic, "Düzenli yenilenmesi için");
        k.addView(yazi("Bazı telefonlar pil tasarrufu için widget'ı durdurur. Haberler eskiyorsa Scrollary'nin pil ayarını \"Kısıtlama yok\" yap.", 13, SOLUK, false));
        k.addView(dugme("Uygulama ayarlarını aç", CIZGI, v -> { try { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + getPackageName()))); } catch (Exception ignored) { } }), ust(dp(8)));

        setContentView(kok);
        onizle();
        if ("sehir".equals(getIntent().getStringExtra("git"))) h.postDelayed(() -> { kaydir.smoothScrollTo(0, sehirBaslik.getTop()); sehirEkle(); }, 350);
    }

    @Override public void onRequestPermissionsResult(int r, String[] p, int[] g) {
        if (g.length == 0 || g[0] != PackageManager.PERMISSION_GRANTED) return;
        Veri.konumSakla(this);
        final android.content.Context a = getApplicationContext();
        Veri.yap((Callable<Object>) () -> { Veri.havaCek(a, Veri.OTO); Cizim.hepsi(a); h.post(this::onizle); return null; });
        Toast.makeText(this, "Konum izni verildi", Toast.LENGTH_SHORT).show();
    }

    @Override protected void onStop() {
        super.onStop();
        final android.content.Context a = getApplicationContext();
        Cizim.hepsi(a);
        if (haberDegisti) for (String u : PanelWidget.ulkeler(a)) Ayar.an(a, "haber_" + u, 1);
        if (fiyatDegisti || haberDegisti) Veri.yap((Callable<Object>) () -> { PanelWidget.yenile(a, false, 12000); return null; });
        fiyatDegisti = haberDegisti = false;
    }

    // ---------------------------------------------------------------- görünüm yardımcıları
    private String mb(String k) { return String.format(new Locale("tr"), "%.1f MB", ("veri_dun".equals(k) || "veri_dun_mob".equals(k) || new java.text.SimpleDateFormat("yyyyMMdd", Locale.US).format(new java.util.Date()).equals(Ayar.al(this, "veri_gun", "")) ? Ayar.an(this, k) : 0) / 1048576.0); }
    private int dp(float v) { return Math.round(v * d); }
    private LinearLayout dikey() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    private LinearLayout yatay() { LinearLayout l = new LinearLayout(this); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    private LinearLayout.LayoutParams ust(int m) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2); p.topMargin = m; return p; }
    private TextView yazi(String s, float boy, int renk, boolean kalin) { TextView t = new TextView(this); t.setText(s); t.setTextSize(boy); t.setTextColor(renk); if (kalin) t.setTypeface(Typeface.DEFAULT_BOLD); return t; }
    private GradientDrawable zemin(int renk, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(renk); g.setCornerRadius(dp(r)); return g; }
    private TextView dugme(String s, int renk, View.OnClickListener is) {
        TextView t = yazi(s, 15, YAZI, true);
        t.setGravity(Gravity.CENTER);
        t.setPadding(dp(18), 0, dp(18), 0);
        t.setMinHeight(dp(46));
        t.setBackground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x33FFFFFF), zemin(renk, 14), null));
        t.setOnClickListener(is);
        return t;
    }
    private LinearLayout kart(LinearLayout ic, String ad) {
        LinearLayout k = dikey();
        k.setBackground(zemin(KART, 20));
        k.setPadding(dp(16), dp(14), dp(16), dp(16));
        TextView t = yazi(ad, 17, YAZI, true);
        t.setPadding(0, 0, 0, dp(10));
        k.addView(t);
        ic.addView(k, ust(dp(12)));
        return k;
    }
    private interface Sec { void sec(int i); }
    /** Ad  [−] 14 [+]: rakama dokununca sayı yazılır. */
    private View boyut(String ad, final String anahtar, int ilk, final int az, final int cok, final TextView ornek) {
        LinearLayout l = yatay();
        l.setGravity(Gravity.CENTER_VERTICAL);
        l.addView(yazi(ad, 15, YAZI, false), new LinearLayout.LayoutParams(0, -2, 1));
        final TextView sayi = yazi("" + ilk, 18, YAZI, true);
        sayi.setGravity(Gravity.CENTER);
        sayi.setContentDescription(ad + " boyutu " + ilk + ", değiştirmek için dokun");
        final Sec koy = v -> {
            int y = Math.max(az, Math.min(cok, v));
            Ayar.koy(this, anahtar, y);
            sayi.setText("" + y);
            sayi.setContentDescription(ad + " boyutu " + y + ", değiştirmek için dokun");
            ornek.setTextSize(android.util.TypedValue.COMPLEX_UNIT_DIP, y);
            ciz();
        };
        TextView e = dugme("−", CIZGI, v -> koy.sec(Integer.parseInt(sayi.getText().toString()) - 1)), a = dugme("+", CIZGI, v -> koy.sec(Integer.parseInt(sayi.getText().toString()) + 1));
        e.setContentDescription(ad + " küçült");
        a.setContentDescription(ad + " büyüt");
        sayi.setOnClickListener(v -> {
            final EditText g = new EditText(this);
            g.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
            g.setText(sayi.getText());
            g.setSelectAllOnFocus(true);
            FrameLayout f = new FrameLayout(this);
            f.setPadding(dp(20), dp(6), dp(20), 0);
            f.addView(g);
            new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle(ad + " (" + az + "-" + cok + ")").setView(f)
                .setPositiveButton("Tamam", (x, i) -> { try { koy.sec(Integer.parseInt(g.getText().toString().trim())); } catch (NumberFormatException h) { } }).setNegativeButton("Vazgeç", null).show();
        });
        l.addView(e, new LinearLayout.LayoutParams(dp(52), dp(44)));
        l.addView(sayi, new LinearLayout.LayoutParams(dp(52), dp(44)));
        l.addView(a, new LinearLayout.LayoutParams(dp(52), dp(44)));
        return l;
    }
    private View secenek(String[] ad, int secili, final Sec is) {
        final LinearLayout l = yatay();
        l.setBackground(zemin(0xFF0F1624, 14));
        l.setPadding(dp(3), dp(3), dp(3), dp(3));
        for (int i = 0; i < ad.length; i++) {
            final int k = i;
            TextView t = yazi(ad[i], 14, YAZI, true);
            t.setGravity(Gravity.CENTER);
            t.setMinHeight(dp(42));
            t.setBackground(i == secili ? zemin(VURGU, 11) : null);
            t.setOnClickListener(v -> { for (int j = 0; j < l.getChildCount(); j++) l.getChildAt(j).setBackground(j == k ? zemin(VURGU, 11) : null); is.sec(k); ciz(); });
            l.addView(t, new LinearLayout.LayoutParams(0, -2, 1));
        }
        return l;
    }
    private void renkleriCiz() {
        renkler.removeAllViews();
        for (int i = 0; i < Ayar.renkSayisi(this); i++) {
            final int k = i;
            TextView t = new TextView(this);
            GradientDrawable g = zemin(Ayar.renkOf(this, i)[0], 30);
            g.setStroke(dp(i == Ayar.renk(this) ? 3 : 1), i == Ayar.renk(this) ? Color.WHITE : 0x55FFFFFF);
            t.setBackground(g);
            t.setText("●");
            t.setTextSize(11);
            t.setTextColor(Ayar.renkOf(this, i)[1]);
            t.setGravity(Gravity.CENTER);
            t.setContentDescription(Ayar.renkAd(this, i));
            t.setOnClickListener(v -> { Ayar.koy(this, "renk", k); renkleriCiz(); ciz(); });
            LinearLayout yer = yatay();
            yer.setGravity(Gravity.CENTER);
            yer.addView(t, new LinearLayout.LayoutParams(dp(34), dp(34)));
            renkler.addView(yer, new LinearLayout.LayoutParams(0, dp(44), 1));
        }
    }
    private void onizle() {
        try {
            onizleme.removeAllViews();
            int w = Math.round(getResources().getDisplayMetrics().widthPixels / d) - 44;
            onizleme.addView(Cizim.yap(this, id, w, 170).apply(getApplicationContext(), onizleme), new FrameLayout.LayoutParams(-1, -1));
            View ortu = new View(this);   // önizlemeye dokunmak widget'ı çalıştırmasın
            ortu.setClickable(true);
            onizleme.addView(ortu, new FrameLayout.LayoutParams(-1, -1));
        } catch (Exception e) { android.util.Log.w("PanelWidget", "önizleme", e); }
    }
    private void ciz() { onizle(); Cizim.hepsi(getApplicationContext()); }

    private LinearLayout satir(String ad, String alt, View.OnClickListener yukari, View.OnClickListener sil) {
        LinearLayout l = yatay();
        l.setMinimumHeight(dp(48));
        LinearLayout y = dikey();
        y.addView(yazi(ad, 15, YAZI, false));
        if (!alt.isEmpty()) y.addView(yazi(alt, 12, SOLUK, false));
        l.addView(y, new LinearLayout.LayoutParams(0, -2, 1));
        if (yukari != null) l.addView(simge("↑", "Yukarı taşı", yukari));
        l.addView(simge("✕", "Çıkar", sil));
        return l;
    }
    private TextView simge(String s, String ad, View.OnClickListener is) {
        TextView t = yazi(s, 17, YAZI, false);
        t.setGravity(Gravity.CENTER);
        t.setContentDescription(ad);
        t.setBackground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x33FFFFFF), null, zemin(Color.WHITE, 22)));
        t.setLayoutParams(new LinearLayout.LayoutParams(dp(44), dp(44)));
        t.setOnClickListener(is);
        return t;
    }

    private void anahtarEkle(final Runnable bitince) {
        final EditText e = new EditText(this);
        e.setHint("gsk_… ya da AIza…");
        e.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE | android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        e.setMaxLines(5);
        FrameLayout f = new FrameLayout(this);
        f.setPadding(dp(20), dp(6), dp(20), 0);
        f.addView(e);
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle("Groq ya da Gemini anahtarı").setView(f).setPositiveButton("Kaydet", (x, i) -> {
            int n = Zeka.ekle(this, e.getText().toString());
            if (n > 0) Ayar.koy(this, "anahtar_alma", false);
            Toast.makeText(this, n > 0 ? n + " anahtar kaydedildi" : Zeka.ayikla(e.getText().toString()).isEmpty() ? "Anahtar bulunamadı. gsk_ ya da AIza ile başlamalı." : "Bu anahtar zaten kayıtlı", Toast.LENGTH_LONG).show();
            bitince.run();
        }).setNegativeButton("Vazgeç", null).show();
    }

    // ---------------------------------------------------------------- fiyatlar
    private void fiyatlariCiz() {
        fiyatKutu.removeAllViews();
        final List<String> l = Ayar.fiyatlar(this);
        for (int i = 0; i < l.size(); i++) {
            final int k = i;
            fiyatKutu.addView(satir(Veri.ad(l.get(i)), "", i == 0 ? null : v -> { String x = l.remove(k); l.add(k - 1, x); fiyatKoy(l); }, v -> {
                if (l.size() < 2) { Toast.makeText(this, "En az bir fiyat kalmalı", Toast.LENGTH_SHORT).show(); return; }
                l.remove(k);
                fiyatKoy(l);
            }));
        }
    }
    private void fiyatKoy(List<String> l) { Ayar.liste(this, "fiyat", l); fiyatDegisti = true; fiyatlariCiz(); ciz(); }
    private void fiyatEkle() {
        final List<String> hepsi = new ArrayList<>();
        for (String[] t : Veri.TL) hepsi.add(t[0]);
        final Arama a = new Arama("Fiyat ekle", "Ara: AVAX, BTC, altın, euro…");
        a.suz = s -> {
            String q = s.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", ""), tr = s.toLowerCase(new Locale("tr")).trim();
            a.temizle();
            for (String k : hepsi) {
                if (a.kod.size() >= 80) break;
                boolean tl = Veri.tl(k) != null;
                if (tr.isEmpty() || (tl ? Veri.ad(k).toLowerCase(new Locale("tr")).contains(tr) : !q.isEmpty() && k.startsWith(q))) a.koy(k, Veri.ad(k) + (tl ? "" : "   ·   kripto"));
            }
            for (String k : hepsi) if (a.kod.size() < 80 && q.length() > 1 && Veri.tl(k) == null && !k.startsWith(q) && k.contains(q)) a.koy(k, Veri.ad(k) + "   ·   kripto");
            a.bitti(hepsi.size() <= Veri.TL.length ? "Pariteler yükleniyor…" : "Bulunamadı");
        };
        a.sec = k -> { List<String> l = Ayar.fiyatlar(this); if (!l.contains(k)) { l.add(k); fiyatKoy(l); final android.content.Context c = getApplicationContext(); Veri.yap((Callable<Object>) () -> { Veri.fiyatCek(c); Cizim.hepsi(c); h.post(this::onizle); return null; }); } };
        a.ac();
        Veri.yap((Callable<Object>) () -> {
            try { final List<String> p = Borsa.pariteler(getApplicationContext()); h.post(() -> { hepsi.addAll(p); a.suz.suz(a.kutu.getText().toString()); }); }
            catch (Exception e) { h.post(() -> Toast.makeText(this, "Pariteler alınamadı, internetini kontrol et", Toast.LENGTH_LONG).show()); }
            return null;
        });
    }

    // ---------------------------------------------------------------- şehirler
    private void sehirleriCiz() {
        sehirKutu.removeAllViews();
        final List<String> l = Ayar.liste(this, "sehir", "");
        for (int i = 0; i < l.size(); i++) {
            final int k = i;
            String[] p = l.get(i).split(";");
            sehirKutu.addView(satir(p[0], p[1], i == 0 ? null : v -> { String x = l.remove(k); l.add(k - 1, x); Ayar.liste(this, "sehir", l); sehirleriCiz(); }, v -> { l.remove(k); Ayar.liste(this, "sehir", l); sehirleriCiz(); }));
        }
    }
    private void sehirEkle() {
        final Arama a = new Arama("Şehir ya da ilçe ekle", "Örnek: Zonguldak, Çankaya, Berlin");
        final int[] sira = { 0 };
        a.suz = s -> {
            final int n = ++sira[0];
            final String q = s.trim();
            if (q.length() < 2) { a.temizle(); a.bitti("En az iki harf yaz"); return; }
            h.postDelayed(() -> {
                if (n != sira[0]) return;
                Veri.yap((Callable<Object>) () -> {
                    JSONArray r;
                    try { r = Veri.yerAra(q); } catch (Exception e) { h.post(() -> { a.temizle(); a.bitti("Aramaya ulaşılamadı"); }); return null; }
                    final JSONArray g = r;
                    h.post(() -> {
                        if (n != sira[0]) return;
                        a.temizle();
                        for (int i = 0; i < g.length(); i++) {
                            JSONObject o = g.optJSONObject(i);
                            a.koy(String.format(Locale.US, "%s;%s;%.3f;%.3f", o.optString("ad").replace(";", " "), o.optString("bolge").replace(";", " "), o.optDouble("lat"), o.optDouble("lon")), o.optString("ad") + (o.optString("bolge").isEmpty() ? "" : "   ·   " + o.optString("bolge")));
                        }
                        a.bitti("Bulunamadı");
                    });
                    return null;
                });
            }, 350);
        };
        a.sec = k -> { List<String> l = Ayar.liste(this, "sehir", ""); l.remove(k); l.add(0, k); while (l.size() > 6) l.remove(6); Ayar.liste(this, "sehir", l); sehirleriCiz(); };
        a.ac();
    }

    // ---------------------------------------------------------------- kaynaklar
    private void kaynakSec() {
        final String u = Ayar.ulke(this, id);
        final List<Veri.Kaynak> l = Veri.kaynaklar(this, u);
        final Set<String> kapali = Veri.kapali(this);
        String[] ad = new String[l.size()];
        boolean[] on = new boolean[l.size()];
        for (int i = 0; i < l.size(); i++) { ad[i] = l.get(i).ad + (l.get(i).ek ? "  (senin eklediğin)" : ""); on[i] = !kapali.contains(l.get(i).ad); }
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle("Haber kaynakları (" + u + ")").setMultiChoiceItems(ad, on, (x, i, v) -> { if (v) kapali.remove(l.get(i).ad); else kapali.add(l.get(i).ad); })
            .setPositiveButton("Tamam", (x, i) -> { Ayar.liste(this, "kapali", new ArrayList<>(kapali)); haberDegisti = true; }).setNegativeButton("Vazgeç", null).show();
    }

    // ---------------------------------------------------------------- arama penceresi
    private interface Suz { void suz(String s); }
    private interface SecKod { void sec(String kod); }
    private final class Arama {
        final List<String> kod = new ArrayList<>(), ad = new ArrayList<>();
        final EditText kutu;
        final String baslik;
        Suz suz;
        SecKod sec;
        private final TextView bos;
        private final ArrayAdapter<String> uyar;
        private AlertDialog pen;
        Arama(String baslik, String ipucu) {
            this.baslik = baslik;
            kutu = new EditText(AyarEkrani.this);
            kutu.setHint(ipucu);
            kutu.setSingleLine(true);
            kutu.setTextColor(YAZI);
            kutu.setHintTextColor(SOLUK);
            kutu.setImeOptions(EditorInfo.IME_ACTION_SEARCH);
            bos = yazi("", 14, SOLUK, false);
            uyar = new ArrayAdapter<String>(AyarEkrani.this, 0, ad) {
                @Override public View getView(int i, View v, ViewGroup g) {
                    TextView t = v instanceof TextView ? (TextView) v : yazi("", 16, YAZI, false);
                    t.setText(getItem(i));
                    t.setGravity(Gravity.CENTER_VERTICAL);
                    t.setMinHeight(dp(48));
                    return t;
                }
            };
        }
        void temizle() { kod.clear(); ad.clear(); }
        void koy(String k, String a) { kod.add(k); ad.add(a); }
        void bitti(String yok) { bos.setText(yok); bos.setVisibility(kod.isEmpty() ? View.VISIBLE : View.GONE); uyar.notifyDataSetChanged(); }
        void ac() {
            LinearLayout l = dikey();
            l.setPadding(dp(20), dp(16), dp(20), dp(8));
            l.setBackground(zemin(KART, 22));
            l.addView(yazi(baslik, 18, YAZI, true));
            l.addView(kutu, ust(dp(8)));
            l.addView(bos, ust(dp(8)));
            ListView v = new ListView(AyarEkrani.this);
            v.setAdapter(uyar);
            v.setDivider(new android.graphics.drawable.ColorDrawable(CIZGI));
            v.setDividerHeight(1);
            l.addView(v, new LinearLayout.LayoutParams(-1, dp(330)));
            pen = new AlertDialog.Builder(AyarEkrani.this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setView(l).create();
            if (pen.getWindow() != null) pen.getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.TRANSPARENT));
            v.setOnItemClickListener((x, y, i, z) -> { String k = kod.get(i); pen.dismiss(); sec.sec(k); });
            kutu.addTextChangedListener(new TextWatcher() {
                public void beforeTextChanged(CharSequence s, int a, int b, int c) { }
                public void onTextChanged(CharSequence s, int a, int b, int c) { }
                public void afterTextChanged(Editable e) { suz.suz(e.toString()); }
            });
            suz.suz("");
            pen.show();
        }
    }
}

package com.scrollary.app.widget;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.concurrent.Callable;

/**
 * Yeni sürümü indirir ve Android'in kendi kurucusuna verir. Dosyanın özeti sürüm bilgisiyle, paket adı bu uygulamayla karşılaştırılır;
 * Android de yalnızca aynı anahtarla imzalanmış sürümü üstüne kurar.
 */
public class Guncelle extends Activity {
    private static final String DURUM = "com.scrollary.app.widget.KURULUM";
    private float d;
    private TextView yazi, evet, sonra;
    private ProgressBar cubuk;
    private boolean izinBekle, suruyor;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        d = getResources().getDisplayMetrics().density;
        LinearLayout k = new LinearLayout(this);
        k.setOrientation(LinearLayout.VERTICAL);
        k.setPadding(dp(22), dp(20), dp(22), dp(18));
        k.setBackground(zemin(0xFF182031, 24));
        TextView t = metin("Yeni sürüm hazır", 20, Color.WHITE, true);
        k.addView(t);
        JSONObject s = Uzak.yeni(this);
        String not = s == null ? "" : s.optString("not");
        yazi = metin(s == null ? "En yeni sürümü kullanıyorsun." : (not.isEmpty() ? "" : not + "\n\n") + "Ayarların ve ana ekrandaki widget yerinde kalır.", 15, 0xFFD5DDEA, false);
        yazi.setPadding(0, dp(10), 0, dp(16));
        k.addView(yazi);
        cubuk = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        cubuk.setMax(100);
        cubuk.setVisibility(View.GONE);
        k.addView(cubuk, new LinearLayout.LayoutParams(-1, dp(24)));
        LinearLayout a = new LinearLayout(this);
        sonra = dugme(s == null ? "Kapat" : "Sonra", 0xFF263048);
        sonra.setOnClickListener(v -> { if (Uzak.yeni(this) != null) { Ayar.an(this, "guncelleme_sonra", System.currentTimeMillis() + 86400000L); Cizim.hepsi(getApplicationContext()); } finish(); });
        a.addView(sonra, new LinearLayout.LayoutParams(0, dp(48), 1));
        if (s != null) {
            evet = dugme("Güncelle", 0xFFF0386B);
            evet.setOnClickListener(v -> basla());
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, dp(48), 1);
            p.leftMargin = dp(10);
            a.addView(evet, p);
        } else t.setText("Güncel");
        k.addView(a);
        setContentView(k);
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.TRANSPARENT));
        getWindow().setLayout((int) (getResources().getDisplayMetrics().widthPixels * 0.9f), -2);
        setFinishOnTouchOutside(false);
        durum(getIntent());
    }
    private int dp(float v) { return Math.round(v * d); }
    private GradientDrawable zemin(int renk, float r) { GradientDrawable g = new GradientDrawable(); g.setColor(renk); g.setCornerRadius(dp(r)); return g; }
    private TextView metin(String s, float boy, int renk, boolean kalin) { TextView t = new TextView(this); t.setText(s); t.setTextSize(boy); t.setTextColor(renk); if (kalin) t.setTypeface(Typeface.DEFAULT_BOLD); return t; }
    private TextView dugme(String s, int renk) { TextView t = metin(s, 16, Color.WHITE, true); t.setGravity(Gravity.CENTER); t.setBackground(zemin(renk, 14)); t.setClickable(true); return t; }

    @Override protected void onResume() {
        super.onResume();
        if (izinBekle && (Build.VERSION.SDK_INT < 26 || getPackageManager().canRequestPackageInstalls())) { izinBekle = false; basla(); }
    }
    private void basla() {
        if (suruyor) return;
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            izinBekle = true;
            yazi.setText("Bir kez izin gerekiyor: açılan ekranda \"Bu kaynağa izin ver\"i aç, sonra geri dön.");
            yazi.postDelayed(() -> { try { startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()))); } catch (Exception e) { yazi.setText("İzin ekranı açılamadı. Uygulama ayarlarından \"Bilinmeyen uygulamaları yükle\" iznini ver."); } }, 900);
            return;
        }
        suruyor = true;
        evet.setAlpha(0.5f);
        cubuk.setVisibility(View.VISIBLE);
        yazi.setText("İndiriliyor…");
        Veri.yap((Callable<Object>) () -> {
            try { kur(indir()); } catch (Exception e) { android.util.Log.w("PanelWidget", "güncelleme", e); bitti("Güncellenemedi: " + (e.getMessage() == null ? "bağlantı sorunu" : e.getMessage()) + ". Tekrar deneyebilirsin."); }
            return null;
        });
    }
    private void bitti(String s) { runOnUiThread(() -> { suruyor = false; if (evet != null) evet.setAlpha(1); cubuk.setVisibility(View.GONE); yazi.setText(s); }); }

    private File indir() throws Exception {
        JSONObject s = Uzak.yeni(this);
        if (s == null) throw new Exception("yeni sürüm yok");
        File f = new File(getCacheDir(), "yeni.apk");
        MessageDigest m = MessageDigest.getInstance("SHA-256");
        HttpURLConnection c = (HttpURLConnection) new URL(Uzak.adres(this, "apk")).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(20000);
        try (InputStream in = c.getInputStream(); OutputStream o = new FileOutputStream(f)) {
            byte[] b = new byte[32768];
            long top = Math.max(1, s.optLong("boyut", c.getContentLength())), al = 0;
            for (int n; (n = in.read(b)) > 0; ) {
                o.write(b, 0, n);
                m.update(b, 0, n);
                al += n;
                if (al > 80000000) throw new Exception("dosya beklenenden büyük");
                final int y = (int) Math.min(100, al * 100 / top);
                runOnUiThread(() -> cubuk.setProgress(y));
            }
        } finally { c.disconnect(); }
        StringBuilder h = new StringBuilder();
        for (byte x : m.digest()) h.append(String.format("%02x", x));
        if (!h.toString().equalsIgnoreCase(s.getString("sha256"))) { f.delete(); throw new Exception("indirilen dosya doğrulanamadı"); }
        PackageInfo p = getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
        if (p == null || !getPackageName().equals(p.packageName)) { f.delete(); throw new Exception("dosya bu uygulamaya ait değil"); }
        return f;
    }
    private void kur(File f) throws Exception {
        runOnUiThread(() -> yazi.setText("Kuruluyor…"));
        PackageInstaller i = getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(getPackageName());
        if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = i.createSession(p);
        try (PackageInstaller.Session s = i.openSession(id)) {
            try (OutputStream o = s.openWrite("apk", 0, f.length()); InputStream in = new FileInputStream(f)) {
                byte[] b = new byte[65536];
                for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
                s.fsync(o);
            }
            PendingIntent geri = PendingIntent.getActivity(this, id, new Intent(this, Guncelle.class).setAction(DURUM), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
            s.commit(geri.getIntentSender());
        }
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); durum(i); }
    @SuppressWarnings("deprecation")
    private void durum(Intent i) {
        if (i == null || !DURUM.equals(i.getAction())) return;
        int s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -99);
        if (s == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent o = i.getParcelableExtra(Intent.EXTRA_INTENT);
            try { if (o != null) startActivity(o); } catch (Exception e) { bitti("Kurulum ekranı açılamadı."); }
            return;
        }
        if (s == PackageInstaller.STATUS_SUCCESS) { finish(); return; }
        String m = String.valueOf(i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
        bitti(s == PackageInstaller.STATUS_FAILURE_ABORTED ? "Güncelleme iptal edildi." : s == PackageInstaller.STATUS_FAILURE_CONFLICT || m.contains("signatures") ? "İmza farklı: bu sürüm üstüne kurulamıyor. Uygulamayı kaldırıp yeniden kurmak gerekir." : "Kurulamadı (" + s + ").");
    }
}

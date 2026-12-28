package com.scrollary.app.widget;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.location.Location;
import android.location.LocationManager;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

/** Haber, hava ve fiyat verisini çeker, telefonda saklar. */
final class Veri {
    static final String OTO = "Konumum";
    private static final ExecutorService HAVUZ = Executors.newFixedThreadPool(20), UST = Executors.newCachedThreadPool();   // UST: HAVUZ'daki işleri bekleyen işler

    // ------------------------------------------------------------------ HABER
    static final class Kaynak { String ad, url; boolean ek; }

    static List<Kaynak> kaynaklar(Context c, String ulke) {
        List<Kaynak> out = new ArrayList<>();
        Set<String> var = new HashSet<>();
        try (InputStream in = c.getAssets().open("widget_kaynaklar.json")) {
            byte[] b = new byte[in.available()];
            int n = 0;
            for (int k; n < b.length && (k = in.read(b, n, b.length - n)) > 0; ) n += k;
            ekle(out, var, new JSONObject(new String(b, 0, n, "UTF-8")).optJSONArray(ulke), null, false);
        } catch (Exception ignored) { }
        ekle(out, var, Uzak.kaynakEk(c, ulke), null, false);   // APK değişmeden eklenenler
        for (int i = out.size() - 1; i >= 0; i--) if (Uzak.kaynakSil(c, out.get(i).ad)) out.remove(i);
        ekle(out, var, Ayar.dizi(c, "ozel.json"), ulke, true);   // Scrollary'de kullanıcının eklediği kaynaklar
        return out;
    }
    private static void ekle(List<Kaynak> out, Set<String> var, JSONArray a, String ulke, boolean ek) {
        for (int i = 0; a != null && i < a.length() && out.size() < 45; i++) {
            JSONObject o = a.optJSONObject(i);
            if (o == null || (ulke != null && !ulke.equals(o.optString("lang")))) continue;
            Kaynak k = new Kaynak();
            k.ad = o.optString("name"); k.url = o.optString("url"); k.ek = ek;
            if (!k.ad.isEmpty() && k.url.startsWith("http") && !k.url.contains("bing.com/news") && !k.url.contains("duckduckgo.com") && var.add(k.url.replaceAll("^https?://(www\\.)?|/$", ""))) out.add(k);
        }
    }
    static Set<String> kapali(Context c) { return new HashSet<>(Ayar.liste(c, "kapali", "")); }

    /** Seçili ülkenin bütün kaynaklarını çeker; ulaşılamayan kaynağın eski haberleri kalır. */
    static boolean haberCek(Context c, String ulke, long sureMs) { return haberCek(c, ulke, sureMs, null); }
    /** sureMs dolunca eldekilerle liste kurulur; yavaş kaynaklar beklemeye devam eder, gelince listeye eklenir ve "sonra" çağrılır. */
    static boolean haberCek(final Context c, final String ulke, long sureMs, final Runnable sonra) {
        final long simdi = System.currentTimeMillis();
        Set<String> kapali = kapali(c);
        final List<Future<List<Haber>>> is = new ArrayList<>();
        final List<String> ad = new ArrayList<>();
        final Set<String> dolu = new HashSet<>();   // haberleri saklı kaynaklar: site "değişmedi" diyebilir
        for (Haber h : haberler(c, ulke)) dolu.add(h.kaynak);
        for (final Kaynak k : kaynaklar(c, ulke)) {
            if (kapali.contains(k.ad)) continue;
            ad.add(k.ad);
            is.add(HAVUZ.submit(new Callable<List<Haber>>() { public List<Haber> call() throws Exception { return Akis.oku(Net.degistiyse(c, k.url, 1500000, 9000, dolu.contains(k.ad)), k.ad, k.url, simdi); } }));
        }
        final List<Integer> gec = new ArrayList<>();
        boolean oldu = isle(c, ulke, is, ad, simdi, simdi + sureMs, gec);
        if (!gec.isEmpty() && sonra != null) {
            List<Future<List<Haber>>> is2 = new ArrayList<>();
            List<String> ad2 = new ArrayList<>();
            for (int i : gec) { is2.add(is.get(i)); ad2.add(ad.get(i)); }
            if (isle(c, ulke, is2, ad2, simdi, simdi + sureMs + 14000, new ArrayList<Integer>())) oldu = true;
        }
        if (sonra != null) sonra.run();
        return oldu;
    }
    private static synchronized boolean isle(Context c, String ulke, List<Future<List<Haber>>> is, List<String> ad, long simdi, long son, List<Integer> gec) {
        Set<String> kapali = kapali(c);
        JSONObject kayit = Ayar.json(c, "ilk_" + ulke + ".json"), yeniKayit = new JSONObject();
        List<Haber> hepsi = new ArrayList<>();
        Set<String> gelen = new HashSet<>(), var = new HashSet<>();
        StringBuilder durum = new StringBuilder();
        for (int i = 0; i < is.size(); i++) {
            try {
                List<Haber> l = is.get(i).get(Math.max(1, son - System.currentTimeMillis()), TimeUnit.MILLISECONDS);
                durum.append(ad.get(i)).append(' ').append(l.size()).append("; ");
                if (l.isEmpty()) continue;
                degerlendir(l, ad.get(i), kayit, simdi);
                gelen.add(ad.get(i));
                for (Haber h : l) if (!Uzak.ele(c, h.baslik) && var.add(temiz(h.adres))) hepsi.add(h);
            } catch (java.util.concurrent.TimeoutException e) { gec.add(i); durum.append(ad.get(i)).append(" GEÇ; ");
            } catch (java.util.concurrent.ExecutionException e) {
                if (e.getCause() instanceof Net.Degismedi) { gelen.add(ad.get(i)); durum.append(ad.get(i)).append(" aynı; "); }
                else durum.append(ad.get(i)).append(" YOK ").append(String.valueOf(e.getCause()).replaceAll("[|<>\"]", " ")).append("; ");
            } catch (Exception e) { Throwable s = e.getCause() == null ? e : e.getCause(); durum.append(ad.get(i)).append(" YOK ").append(s.getClass().getSimpleName()).append(' ').append(String.valueOf(s.getMessage()).replaceAll("[|<>\"]", " ")).append("; "); }
        }
        Ayar.koy(c, "durum_" + ulke, (gec.isEmpty() ? Ayar.al(c, "durum_" + ulke, "") + " // " : "") + durum);
        if (gelen.isEmpty()) return false;
        // Akıştan düşen haberler Gündem için 3 gün saklanır
        for (Haber h : haberler(c, ulke)) if (simdi - h.zaman < 72 * 3600000L && !kapali.contains(h.kaynak) && var.add(temiz(h.adres))) hepsi.add(h);
        Collections.sort(hepsi, (a, b) -> Long.compare(b.zaman, a.zaman));
        JSONArray a = new JSONArray();
        try {
            yeniKayit.put("_", kayit.optJSONObject("_") == null ? new JSONObject() : kayit.optJSONObject("_"));
            for (int i = 0; i < Math.min(1500, hepsi.size()); i++) { a.put(hepsi.get(i).json()); }
            java.util.Iterator<String> it = kayit.keys();
            while (it.hasNext()) { String k = it.next(); if (!k.equals("_") && simdi / 60000 - Math.abs(kayit.optLong(k)) < 5 * 1440) yeniKayit.put(k, kayit.optLong(k)); }
        } catch (Exception ignored) { }
        Ayar.yaz(c, "haber_" + ulke + ".json", a.toString());
        Ayar.yaz(c, "ilk_" + ulke + ".json", yeniKayit.toString());
        Ayar.an(c, "haber_" + ulke, simdi);
        hazirla(c, ulke, hepsi, simdi);
        cevir(c, ulke, 5000);
        return true;
    }

    /** sondakika.js'teki kural: eski haberi yeni tarihle tekrar atan kaynak Son Dakika'ya sızamaz. */
    private static void degerlendir(List<Haber> l, String kaynak, JSONObject kayit, long simdi) {
        try {
            JSONObject taban = kayit.optJSONObject("_");
            if (taban == null) kayit.put("_", taban = new JSONObject());
            boolean ilkSefer = !taban.has(kaynak);
            if (ilkSefer) taban.put(kaynak, 1);
            boolean supheli = false;
            if (l.size() >= 6) {
                int yeni = 0, en = 0;
                java.util.HashMap<Long, Integer> dk = new java.util.HashMap<>();
                for (Haber h : l) {
                    if (simdi - h.zaman < 600000) yeni++;
                    Integer v = dk.get(h.zaman / 60000);
                    v = v == null ? 1 : v + 1;
                    dk.put(h.zaman / 60000, v);
                    en = Math.max(en, v);
                }
                supheli = yeni >= 0.6 * l.size() || en >= 0.5 * l.size();
            }
            for (Haber h : l) {
                String k = Integer.toString(temiz(h.adres).hashCode(), 36) + Integer.toString(h.adres.length(), 36);
                boolean bilinen = kayit.has(k);
                long eski = kayit.optLong(k), benim = (supheli ? simdi : h.zaman) / 60000;
                boolean disi = eski < 0 || (!bilinen && supheli && ilkSefer);
                long ilk = bilinen ? Math.min(benim, Math.abs(eski)) : benim;
                kayit.put(k, disi ? -ilk : ilk);
                if (bilinen && h.zaman > ilk * 60000 + 600000) h.zaman = ilk * 60000;
                h.ilk = disi ? 0 : ilk * 60000;
            }
        } catch (Exception ignored) { }
    }
    private static String temiz(String u) { return u.replaceAll("[?&](utm_[^&]*|fbclid=[^&]*|gclid=[^&]*)", "").replaceAll("#.*$|/$", ""); }

    static List<Haber> haberler(Context c, String ulke) {
        List<Haber> out = new ArrayList<>();
        JSONArray a = Ayar.dizi(c, "haber_" + ulke + ".json");
        for (int i = 0; i < a.length(); i++) if (a.optJSONObject(i) != null) out.add(Haber.oku(a.optJSONObject(i)));
        return out;
    }

    /** Üç biçimin sıralanmış listesi önceden hazırlanır: biçim değiştirmek anında olur. */
    private static void hazirla(Context c, String ulke, List<Haber> hepsi, long simdi) {
        List<List<Haber>> uc = new ArrayList<>();
        uc.add(Suzgec.sonDakika(hepsi, simdi, 3));
        List<Haber> g = Suzgec.gundem(hepsi, simdi, 24);
        uc.add(g);
        uc.add(Suzgec.tumu(hepsi, simdi));
        for (int i = 0; i < 3; i++) {
            JSONArray a = new JSONArray();
            for (Haber h : uc.get(i)) a.put(h.json());
            Ayar.yaz(c, "liste_" + Ayar.BICIM[i] + "_" + ulke + ".json", a.toString());
        }
    }
    /** Ekrandaki biçim önce olmak üzere öne çıkan haberlerin küçük fotoğrafları. */
    static void fotoCek(Context c, String ulke, String once) {
        if (!Ayar.foto(c) || (Ayar.tasarruf(c) && Ayar.mobil(c))) return;   // tasarrufta fotoğraflar yalnızca Wi-Fi'da iner
        List<Haber> l = new ArrayList<>(ilkler(liste(c, once, ulke), 30));
        for (String b : Ayar.BICIM) if (!b.equals(once)) l.addAll(ilkler(liste(c, b, ulke), 12));
        fotolar(c, l);
    }
    private static List<Haber> ilkler(List<Haber> l, int n) { return l.subList(0, Math.min(n, l.size())); }
    static List<Haber> liste(Context c, String bicim, String ulke) {
        List<Haber> out = new ArrayList<>();
        JSONObject cev = Ceviri.acik(c, ulke) ? Ceviri.bellek(c, ulke) : null;
        JSONArray a = Ayar.dizi(c, "liste_" + bicim + "_" + ulke + ".json");
        for (int i = 0; i < a.length(); i++) {
            if (a.optJSONObject(i) == null) continue;
            Haber h = Haber.oku(a.optJSONObject(i));
            if (cev != null) { h.cevBaslik = cev.optString(Ceviri.anahtar(h.baslik)); h.cevOzet = cev.optString(Ceviri.anahtar(h.ozet)); }
            out.add(h);
        }
        return out;
    }
    /** Görünecek başlıkları (öne çıkanların özetleriyle) Türkçeye çevirir. */
    static void cevir(Context c, String ulke, long sureMs) {
        if (!Ceviri.acik(c, ulke)) return;
        List<String> m = new ArrayList<>(), o = new ArrayList<>();
        for (String b : Ayar.BICIM) { List<Haber> l = liste(c, b, ulke); for (int i = 0; i < Math.min(40, l.size()); i++) { m.add(l.get(i).baslik); if (i < 12) o.add(l.get(i).ozet); } }
        m.addAll(o);
        Ceviri.yap(c, ulke, m, sureMs);
    }

    // ------------------------------------------------------------------ FOTOĞRAF
    private static File fotoDosya(Context c, String url) { return new File(new File(c.getCacheDir(), "wfoto"), Integer.toHexString(url.hashCode()) + "_" + url.length()); }
    static Bitmap foto(Context c, String url) {
        if (url == null || url.isEmpty()) return null;
        File f = fotoDosya(c, url);
        return f.length() > 0 ? BitmapFactory.decodeFile(f.getPath()) : null;
    }
    // ---- açılan haberin büyük fotoğrafı ----
    private static String kapakAdres(Context c, Haber h) {
        if (!h.foto.isEmpty()) return h.foto;
        List<String> l = Ozet.sakli(c, "kapak.json", h.adres);   // akışta fotoğraf yoksa sayfanın kendi kapak fotoğrafı
        return l == null || l.isEmpty() ? "" : l.get(0);
    }
    private static File kapakDosya(Context c, String url) { return new File(new File(c.getCacheDir(), "wfoto"), "b" + Integer.toHexString(url.hashCode()) + "_" + url.length()); }
    /** Büyük fotoğraf inene kadar listedeki küçük fotoğraf kullanılır. */
    static Bitmap kapakHam(Context c, Haber h) {
        String u = kapakAdres(c, h);
        if (u.isEmpty()) return null;
        File f = kapakDosya(c, u);
        Bitmap b = f.length() > 0 ? BitmapFactory.decodeFile(f.getPath()) : null;
        if (b != null) return b;
        b = foto(c, u);
        return b == null ? null : Bitmap.createBitmap(b, 9, 9, b.getWidth() - 18, b.getHeight() - 18);   // yuvarlatılmış köşeler dışarıda kalsın
    }
    static boolean kapakGerek(Context c, Haber h) {
        String u = kapakAdres(c, h);
        return !u.isEmpty() && Ayar.foto(c) && !(Ayar.tasarruf(c) && Ayar.mobil(c)) && kapakDosya(c, u).length() == 0;
    }
    static boolean kapakCek(Context c, Haber h) {
        if (!kapakGerek(c, h)) return false;
        String u = kapakAdres(c, h);
        try {
            byte[] b = Net.bytes(u, 4000000, 7000, null);
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(b, 0, b.length, o);
            int k = 1;
            while (Math.min(o.outWidth / 400f, o.outHeight / 330f) >= k * 2) k *= 2;
            o = new BitmapFactory.Options();
            o.inSampleSize = k;
            Bitmap s = BitmapFactory.decodeByteArray(b, 0, b.length, o);
            if (s == null || s.getWidth() < 100 || s.getHeight() < 70) return false;
            File f = kapakDosya(c, u), t = new File(f.getPath() + ".tmp");
            f.getParentFile().mkdirs();
            try (FileOutputStream out = new FileOutputStream(t)) { s.compress(Bitmap.CompressFormat.JPEG, 88, out); }
            return t.renameTo(f);
        } catch (Throwable e) { android.util.Log.w("PanelWidget", "kapak " + e); return false; }
    }
    static Bitmap kapak(Bitmap ham, int w, int h, float olcek) {
        Bitmap b = kirp(ham, Math.round(w * olcek), Math.round(h * olcek), 9 * olcek);
        b.setDensity(Math.round(160 * olcek));
        return b;
    }
    private static void fotolar(final Context c, List<Haber> l) {
        File dir = new File(c.getCacheDir(), "wfoto");
        dir.mkdirs();
        File[] eski = dir.listFiles();
        if (eski != null) for (File f : eski) if (System.currentTimeMillis() - f.lastModified() > 3 * 86400000L) f.delete();
        List<Future<?>> is = new ArrayList<>();
        for (Haber h : l) {
            final String u = h.foto;
            final File f = fotoDosya(c, u);
            if (u.isEmpty() || f.exists()) continue;
            is.add(HAVUZ.submit(new Runnable() { public void run() {
                try {
                    byte[] b = Net.bytes(u, 2500000, 5000, null);
                    BitmapFactory.Options o = new BitmapFactory.Options();
                    o.inJustDecodeBounds = true;
                    BitmapFactory.decodeByteArray(b, 0, b.length, o);
                    int k = 1;
                    while (Math.min(o.outWidth, o.outHeight) / (k * 2) >= 170) k *= 2;
                    o = new BitmapFactory.Options();
                    o.inSampleSize = k;
                    Bitmap s = BitmapFactory.decodeByteArray(b, 0, b.length, o);
                    if (s == null || s.getWidth() < 60 || s.getHeight() < 40) return;
                    Bitmap d = kirp(s, 192, 192, 30);
                    File t = new File(f.getPath() + ".tmp");
                    try (FileOutputStream out = new FileOutputStream(t)) { d.compress(Bitmap.CompressFormat.PNG, 100, out); }
                    t.renameTo(f);
                } catch (Throwable ignored) { }
            } }));
        }
        long son = System.currentTimeMillis() + 9000;
        for (Future<?> f : is) try { f.get(Math.max(1, son - System.currentTimeMillis()), TimeUnit.MILLISECONDS); } catch (Exception e) { f.cancel(true); }
    }
    private static Bitmap kirp(Bitmap s, int w, int h, float r) {
        Bitmap d = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        float k = Math.max(w / (float) s.getWidth(), h / (float) s.getHeight());
        Matrix m = new Matrix();
        m.setScale(k, k);
        m.postTranslate((w - s.getWidth() * k) / 2, (h - s.getHeight() * k) * 0.3f);
        BitmapShader sh = new BitmapShader(s, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
        sh.setLocalMatrix(m);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        p.setShader(sh);
        new Canvas(d).drawRoundRect(new RectF(0, 0, w, h), r, r, p);
        return d;
    }

    // ------------------------------------------------------------------ HAVA
    /** Sonuç: [{ad, bolge, lat, lon}] */
    static JSONArray yerAra(String ad) throws Exception {
        JSONArray r = new JSONObject(Net.text("https://geocoding-api.open-meteo.com/v1/search?count=12&language=tr&name=" + URLEncoder.encode(ad, "UTF-8"))).optJSONArray("results"), out = new JSONArray();
        for (int i = 0; r != null && i < r.length(); i++) {
            JSONObject o = r.getJSONObject(i);
            String il = o.optString("admin1"), a2 = o.optString("admin2"), ulke = o.optString("country");
            String bolge = "TR".equals(o.optString("country_code")) ? il : (il.isEmpty() ? ulke : il + ", " + ulke);
            out.put(new JSONObject().put("ad", o.optString("name")).put("bolge", bolge.equals(o.optString("name")) ? "" : bolge).put("lat", o.getDouble("latitude")).put("lon", o.getDouble("longitude")));
        }
        return out;
    }
    /** Uygulama ya da ayar ekranı açıkken telefonun son bilinen konumunu saklar. Arka planda konum izlenmez. */
    static void konumSakla(Context c) {
        try {
            if (Build.VERSION.SDK_INT >= 23 && c.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) return;
            LocationManager m = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
            Location en = null;
            for (String p : m.getProviders(true)) { Location l = m.getLastKnownLocation(p); if (l != null && (en == null || l.getTime() > en.getTime())) en = l; }
            if (en == null || System.currentTimeMillis() - en.getTime() > 6 * 3600000L) return;
            Ayar.koy(c, "gps", String.format(Locale.US, "%.3f,%.3f", en.getLatitude(), en.getLongitude()));
            Ayar.an(c, "gps_an", System.currentTimeMillis());
        } catch (Exception ignored) { }
    }
    private static JSONObject konum(Context c) throws Exception {
        JSONObject ip = null;
        try {
            JSONObject o = new JSONObject(Net.text("https://ipwho.is/?lang=en", 100000, 5000));
            if (o.optBoolean("success", true) && !Double.isNaN(o.optDouble("latitude"))) ip = new JSONObject().put("ad", o.optString("city")).put("lat", o.getDouble("latitude")).put("lon", o.getDouble("longitude"));
        } catch (Exception ignored) { }
        if (System.currentTimeMillis() - Ayar.an(c, "gps_an") < 12 * 3600000L) {
            String[] g = Ayar.al(c, "gps", "").split(",");
            if (g.length == 2) {
                double la = Double.parseDouble(g[0]), lo = Double.parseDouble(g[1]);
                String ad = Ayar.al(c, "gps_ad", "");
                if (!Ayar.al(c, "gps_adi_icin", "").equals(g[0] + g[1])) {
                    ad = yerAdi(c, la, lo);
                    if (ad.isEmpty() && ip != null) ad = ip.optString("ad");
                    Ayar.koy(c, "gps_ad", ad);
                    Ayar.koy(c, "gps_adi_icin", g[0] + g[1]);
                }
                return new JSONObject().put("ad", ad.isEmpty() ? "Konumum" : ad).put("lat", la).put("lon", lo);
            }
        }
        if (ip == null) {
            JSONObject eski = Ayar.json(c, "hava_" + OTO + ".json");
            if (eski.has("lat")) return new JSONObject().put("ad", eski.optString("ad")).put("lat", eski.getDouble("lat")).put("lon", eski.getDouble("lon"));
            return new JSONObject().put("ad", "İstanbul").put("lat", 41.01).put("lon", 28.95);
        }
        try {   // adın Türkçe yazılışı
            JSONArray a = yerAra(ip.getString("ad"));
            for (int i = 0; i < a.length(); i++) { JSONObject y = a.getJSONObject(i); if (Math.abs(y.getDouble("lat") - ip.getDouble("lat")) < 1 && Math.abs(y.getDouble("lon") - ip.getDouble("lon")) < 1) { ip.put("ad", y.getString("ad")); break; } }
        } catch (Exception ignored) { }
        return ip;
    }
    @SuppressWarnings("deprecation")
    private static String yerAdi(Context c, double la, double lo) {
        try {
            List<android.location.Address> l = new android.location.Geocoder(c, new Locale("tr")).getFromLocation(la, lo, 1);
            if (l == null || l.isEmpty()) return "";
            android.location.Address a = l.get(0);
            String s = a.getSubAdminArea() != null ? a.getSubAdminArea() : a.getLocality() != null ? a.getLocality() : a.getAdminArea();
            return s == null ? "" : s;
        } catch (Exception e) { return ""; }
    }
    /** yer: "Konumum" ya da "Ad;Bölge;lat;lon" */
    static JSONObject havaCek(Context c, String yer) throws Exception {
        JSONObject k;
        if (OTO.equals(yer)) k = konum(c);
        else { String[] p = yer.split(";"); k = new JSONObject().put("ad", p[0]).put("lat", Double.parseDouble(p[2])).put("lon", Double.parseDouble(p[3])); }
        JSONObject d = new JSONObject(Net.text(String.format(Locale.US, "https://api.open-meteo.com/v1/forecast?latitude=%.3f&longitude=%.3f&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day,precipitation_probability&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&forecast_days=6&timezone=auto&timeformat=unixtime", k.getDouble("lat"), k.getDouble("lon"))));
        d.getJSONObject("current");
        k.put("veri", d).put("an", System.currentTimeMillis());
        Ayar.yaz(c, "hava_" + dosya(yer) + ".json", k.toString());
        return k;
    }
    static JSONObject hava(Context c, String yer) { return Ayar.json(c, "hava_" + dosya(yer) + ".json"); }
    private static String dosya(String yer) { return OTO.equals(yer) ? OTO : Integer.toHexString(yer.hashCode()); }

    // ------------------------------------------------------------------ FİYAT
    /** kod, tam ad, kısa ad, işaret, truncgil anahtarı, ons mu */
    static final String[][] TL = {
        { "ONS", "Ons altın", "Ons", "$", "GRA", "1" }, { "GRAM", "Gram altın", "Gram", "₺", "GRA", "" }, { "CEYREK", "Çeyrek altın", "Çeyrek", "₺", "CEYREKALTIN", "" }, { "GUMUS", "Ons gümüş", "Gümüş", "$", "GUMUS", "1" },
        { "USD", "Dolar/TL", "Dolar", "₺", "USD", "" }, { "EUR", "Euro/TL", "Euro", "₺", "EUR", "" }, { "GBP", "Sterlin/TL", "Sterlin", "₺", "GBP", "" }, { "CHF", "Frank/TL", "Frank", "₺", "CHF", "" }, { "SAR", "Riyal/TL", "Riyal", "₺", "SAR", "" }, { "XU100", "BIST 100", "BIST", "", "XU100", "" } };
    private static final String[] KARSI = { "USDT", "FDUSD", "USDC", "TRY", "EUR", "BRL", "JPY", "BTC", "ETH", "BNB" };
    static String[] tl(String kod) { for (String[] t : TL) if (t[0].equals(kod)) return t; return null; }
    static String[] parite(String s) { for (String k : KARSI) if (s.endsWith(k) && s.length() > k.length()) return new String[] { s.substring(0, s.length() - k.length()), k }; return new String[] { s, "" }; }
    static String ad(String kod) { String[] t = tl(kod); if (t != null) return t[1]; String[] p = parite(kod); return p[1].isEmpty() ? kod : p[0] + "/" + p[1]; }
    static String kisa(String kod) { String[] t = tl(kod); return t != null ? t[2] : parite(kod)[0]; }
    static String isaret(String kod) { String[] t = tl(kod); if (t != null) return t[3]; String k = parite(kod)[1]; return k.equals("USDT") || k.equals("USDC") || k.equals("FDUSD") ? "$" : k.equals("TRY") ? "₺" : k.equals("EUR") ? "€" : ""; }

    static void fiyatCek(final Context c) throws Exception {
        JSONObject q = Ayar.json(c, "fiyat.json");
        List<String> kod = Ayar.fiyatlar(c), coin = new ArrayList<>();
        long an = System.currentTimeMillis();
        boolean tl = false;
        for (String k : kod) if (tl(k) != null) tl = true; else coin.add(k);
        List<Future<double[]>> f = new ArrayList<>();
        for (final String k : coin) f.add(UST.submit(() -> Borsa.fiyat(c, k)));
        Exception hata = null;
        if (tl) try {
            JSONObject t = new JSONObject(Net.text("https://finans.truncgil.com/v4/today.json", 1000000, 6000));
            JSONObject usd = t.optJSONObject("USD");
            for (String k : kod) {
                String[] x = tl(k);
                JSONObject o = x == null ? null : t.optJSONObject(x[4]);
                if (o == null) continue;
                double v = o.optDouble("Selling", 0), d = o.optDouble("Change", 0);
                if (x[5].equals("1")) { double u = usd == null ? 0 : usd.optDouble("Selling", 0); v = u > 0 ? v / u * 31.1035 : 0; d -= usd == null ? 0 : usd.optDouble("Change", 0); }
                if (v > 0) q.put(k, new JSONObject().put("v", v).put("d", d).put("an", an));
            }
        } catch (Exception e) {
            hata = e;
            // Yedek: ons için PAXG (1 ons altına bağlı), dolar için USDT/TRY
            if (kod.contains("ONS") || kod.contains("USD")) try {
                if (kod.contains("ONS")) yazF(q, "ONS", Borsa.fiyat(c, "PAXGUSDT"), an);
                if (kod.contains("USD")) yazF(q, "USD", Borsa.fiyat(c, "USDTTRY"), an);
                hata = null;
            } catch (Exception ignored) { }
        }
        for (int i = 0; i < coin.size(); i++) try { yazF(q, coin.get(i), f.get(i).get(9000, TimeUnit.MILLISECONDS), an); } catch (Exception e) { hata = e; }
        Ayar.yaz(c, "fiyat.json", q.toString());
        if (hata != null) throw hata;
    }
    private static void yazF(JSONObject q, String kod, double[] v, long an) throws Exception { q.put(kod, new JSONObject().put("v", v[0]).put("d", v[1]).put("an", an)); }

    // ------------------------------------------------------------------ GRAFİK
    static final String[] ARALIK = { "24 sa", "7 gün", "30 gün", "1 yıl", "5 yıl" }, ARALIK_KISA = { "24s", "7g", "30g", "1y", "5y" },
        PERIYOT = { "15 dk", "1 sa", "4 sa", "1 gün", "1 hf", "1 ay" }, PERIYOT_KISA = { "15dk", "1sa", "4sa", "1gn", "1hf", "1ay" };
    static String grafikAd(int ar) { return ar < ARALIK.length ? "son " + ARALIK[ar] : ("her mum " + new String[] { "15 dakika", "1 saat", "4 saat", "1 gün", "1 hafta", "1 ay" }[ar - ARALIK.length]); }
    static boolean grafikVar(String kod) { return !kod.equals("CEYREK"); }
    /** {z:[ms], v:[değer], k:kaynak} */
    static JSONObject grafikCek(Context c, String kod, int aralik) throws Exception {
        JSONObject o = Borsa.grafik(c, kod, aralik).put("an", System.currentTimeMillis());
        Ayar.yaz(c, "grafik_" + kod + "_" + aralik + ".json", o.toString());
        return o;
    }
    static JSONObject grafik(Context c, String kod, int aralik) { return Ayar.json(c, "grafik_" + kod + "_" + aralik + ".json"); }

    static Future<?> yap(final Callable<?> is) { return UST.submit(is); }
    private Veri() { }
}

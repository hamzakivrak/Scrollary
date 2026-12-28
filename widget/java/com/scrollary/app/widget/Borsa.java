package com.scrollary.app.widget;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletionService;
import java.util.concurrent.ExecutorCompletionService;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

/**
 * Parite fiyatı ve grafik. Bir adres (ör. Binance) telefonun internetinden açılmıyorsa diğerleri devreye girer:
 * en son çalışan kaynak önce tek başına denenir, yanıt vermezse hepsi aynı anda sorulur ve ilk gelen kullanılır.
 */
final class Borsa {
    private static final ExecutorService HAVUZ = Executors.newCachedThreadPool();
    private static final String[] BINANCE = { "https://data-api.binance.vision/api/v3/", "https://api.binance.me/api/v3/", "https://api.binance.com/api/v3/" };
    private static final int SURE = 5000;

    interface Is<T> { T yap() throws Exception; }

    static <T> T ilk(Context c, String konu, LinkedHashMap<String, Is<T>> isler) throws Exception {
        String son = Ayar.al(c, "calisan_" + konu, "");
        final Is<T> once = isler.remove(son);
        Exception hata = new Exception("kaynak yok");
        if (once != null) {
            Future<T> f = HAVUZ.submit((Callable<T>) once::yap);
            try { return f.get(3000, TimeUnit.MILLISECONDS); } catch (Exception e) { hata = e; }
        }
        CompletionService<Object[]> s = new ExecutorCompletionService<>(HAVUZ);
        for (final Map.Entry<String, Is<T>> e : isler.entrySet()) s.submit(() -> new Object[] { e.getKey(), e.getValue().yap() });
        long bit = System.currentTimeMillis() + SURE + 500;
        for (int i = 0; i < isler.size(); i++) {
            Future<Object[]> f = s.poll(Math.max(1, bit - System.currentTimeMillis()), TimeUnit.MILLISECONDS);
            if (f == null) break;
            try {
                Object[] r = f.get();
                Ayar.koy(c, "calisan_" + konu, (String) r[0]);
                @SuppressWarnings("unchecked") T t = (T) r[1];
                return t;
            } catch (Exception e) { hata = e; }
        }
        throw hata;
    }
    private static String al(String u) throws Exception { return Net.text(u, 6000000, SURE); }
    private static boolean dolar(String k) { return k.equals("USDT") || k.equals("USDC") || k.equals("FDUSD"); }

    // ---------------------------------------------------------------- fiyat: {değer, günlük % değişim}
    static LinkedHashMap<String, Is<double[]>> fiyatYollari(final String kod) {
        LinkedHashMap<String, Is<double[]>> m = new LinkedHashMap<>();
        for (int i = 0; i < BINANCE.length; i++) {
            final String b = BINANCE[i];
            m.put("binance" + i, () -> { JSONObject o = new JSONObject(al(b + "ticker/24hr?symbol=" + kod)); return dogru(o.getDouble("lastPrice"), o.optDouble("priceChangePercent", 0)); });
        }
        m.put("btcturk", () -> { JSONObject o = new JSONObject(al("https://api.btcturk.com/api/v2/ticker?pairSymbol=" + kod)).getJSONArray("data").getJSONObject(0); return dogru(o.getDouble("last"), o.optDouble("dailyPercent", 0)); });
        final String[] p = Veri.parite(kod);
        if (dolar(p[1])) {
            m.put("okx", () -> { JSONObject o = new JSONObject(al("https://www.okx.com/api/v5/market/ticker?instId=" + p[0] + "-USDT")).getJSONArray("data").getJSONObject(0); double v = o.getDouble("last"), a = o.getDouble("open24h"); return dogru(v, (v / a - 1) * 100); });
            m.put("yahoo", () -> { JSONObject o = yahoo(p[0] + "-USD", 0); JSONArray v = o.getJSONArray("v"); double x = v.getDouble(v.length() - 1); return dogru(x, (x / v.getDouble(basla(o.getJSONArray("z"), GUN)) - 1) * 100); });
        }
        return m;
    }
    private static double[] dogru(double v, double d) throws Exception { if (!(v > 0)) throw new Exception("boş fiyat"); return new double[] { v, d }; }
    static double[] fiyat(Context c, String kod) throws Exception { return ilk(c, "fiyat_" + kod, fiyatYollari(kod)); }

    // ---------------------------------------------------------------- grafik: {z:[ms], v:[değer], k:kaynak}
    private static final long GUN = 86400000L;
    private static final long[] GERI = { GUN, 7 * GUN, 30 * GUN, 365 * GUN, 1826 * GUN };
    private static final String[] MUM = { "30m&limit=89", "4h&limit=83", "1d&limit=71", "1w&limit=93", "1w&limit=300" }, YMUM = { "30m", "60m", "1d", "1wk", "1wk" }, OMUM = { "30m&limit=89", "4H&limit=83", "1D&limit=71", "1W&limit=93", "1W&limit=300" };
    /** Göstergelerin ısınması için görünen aralıktan önce alınan süre (40 mum). */
    private static final long[] ISIN = { 20 * 3600000L, 160 * 3600000L, 40 * GUN, 280 * GUN, 280 * GUN };
    private static final int[] TMUM = { 30, 240, 1440, 10080, 10080 };

    static LinkedHashMap<String, Is<JSONObject>> grafikYollari(final String kod, final int ar) {
        LinkedHashMap<String, Is<JSONObject>> m = new LinkedHashMap<>();
        switch (kod) {
            case "ONS": m.put("yahoo", () -> ad(yahoo("GC=F", ar), "altın vadeli (COMEX)")); coin(m, "PAXGUSDT", ar, "PAXG/USDT"); break;
            case "GRAM":
                m.put("yahoo", () -> ad(carp(yahoo("GC=F", ar), yahoo("TRY=X", ar), 1 / 31.1035), "ons ve dolar/TL"));
                m.put("binance", () -> ad(carp(mum(BINANCE[0], "PAXGUSDT", ar), mum(BINANCE[0], "USDTTRY", ar), 1 / 31.1035), "PAXG ve USDT/TRY"));
                break;
            case "GUMUS": m.put("yahoo", () -> ad(yahoo("SI=F", ar), "gümüş vadeli (COMEX)")); break;
            case "USD": m.put("yahoo", () -> ad(yahoo("TRY=X", ar), "")); coin(m, "USDTTRY", ar, "USDT/TRY"); break;
            case "SAR": m.put("yahoo", () -> { JSONObject o = yahoo("TRY=X", ar); JSONArray v = o.getJSONArray("v"), y = new JSONArray(); for (int i = 0; i < v.length(); i++) y.put(v.getDouble(i) / 3.75); return ad(o.put("v", y), "dolar/TL (riyal dolara sabit)"); }); break;
            case "EUR": case "GBP": case "CHF": m.put("yahoo", () -> ad(yahoo(kod + "TRY=X", ar), "")); break;
            case "XU100": m.put("yahoo", () -> ad(yahoo("XU100.IS", ar), "")); break;
            case "CEYREK": break;
            default:
                coin(m, kod, ar, "");
                final String[] p = Veri.parite(kod);
                if (dolar(p[1])) m.put("yahoo", () -> ad(yahoo(p[0] + "-USD", ar), ""));
        }
        return m;
    }
    private static void coin(LinkedHashMap<String, Is<JSONObject>> m, final String kod, final int ar, final String ad) {
        for (int i = 0; i < BINANCE.length; i++) { final String b = BINANCE[i]; m.put("binance" + i, () -> ad(mum(b, kod, ar), ad)); }
        m.put("btcturk", () -> {
            long s = System.currentTimeMillis() / 1000;
            JSONObject o = new JSONObject(al("https://graph-api.btcturk.com/v1/klines/history?symbol=" + kod + "&resolution=" + TMUM[ar] + "&from=" + (s - (GERI[ar] + ISIN[ar]) / 1000) + "&to=" + s));
            JSONArray t = o.getJSONArray("t"), k = o.getJSONArray("c"), z = new JSONArray(), v = new JSONArray();
            for (int i = 0; i < t.length(); i++) { z.put(t.getLong(i) * 1000); v.put(k.getDouble(i)); }
            return ad(dolu(z, v), ad);
        });
        final String[] p = Veri.parite(kod);
        if (dolar(p[1])) m.put("okx", () -> {
            JSONArray a = new JSONObject(al("https://www.okx.com/api/v5/market/candles?instId=" + p[0] + "-USDT&bar=" + OMUM[ar])).getJSONArray("data"), z = new JSONArray(), v = new JSONArray();
            for (int i = a.length() - 1; i >= 0; i--) { z.put(a.getJSONArray(i).getLong(0)); v.put(a.getJSONArray(i).getDouble(4)); }
            return ad(dolu(z, v), ad);
        });
    }
    private static JSONObject ad(JSONObject o, String ad) throws Exception { return o.put("k", ad); }
    private static JSONObject dolu(JSONArray z, JSONArray v) throws Exception { if (v.length() < 5) throw new Exception("az veri"); return new JSONObject().put("z", z).put("v", v); }
    private static JSONObject mum(String b, String kod, int ar) throws Exception {
        JSONArray a = new JSONArray(al(b + "klines?symbol=" + kod + "&interval=" + MUM[ar])), z = new JSONArray(), v = new JSONArray();
        for (int i = 0; i < a.length(); i++) { z.put(a.getJSONArray(i).getLong(0)); v.put(a.getJSONArray(i).getDouble(4)); }
        return dolu(z, v);
    }
    private static JSONObject yahoo(String s, int ar) throws Exception {
        long simdi = System.currentTimeMillis() / 1000, geri = ar == 0 ? 6 * 86400 : (GERI[ar] + (ar == 1 ? 5 * GUN : ar == 2 ? 62 * GUN : ISIN[3])) / 1000;   // kapalı piyasa günleri için pay
        String yol = "/v8/finance/chart/" + java.net.URLEncoder.encode(s, "UTF-8") + "?period1=" + (simdi - geri) + "&period2=" + simdi + "&interval=" + YMUM[ar];
        String j;
        try { j = al("https://query1.finance.yahoo.com" + yol); } catch (Exception e) { j = al("https://query2.finance.yahoo.com" + yol); }
        JSONObject o = new JSONObject(j).getJSONObject("chart").getJSONArray("result").getJSONObject(0);
        JSONArray t = o.getJSONArray("timestamp"), k = o.getJSONObject("indicators").getJSONArray("quote").getJSONObject(0).getJSONArray("close"), z = new JSONArray(), v = new JSONArray();
        for (int i = 0; i < t.length(); i++) if (!k.isNull(i) && k.getDouble(i) > 0) { z.put(t.getLong(i) * 1000); v.put(k.getDouble(i)); }
        return dolu(z, v);
    }
    /** İki seriyi zamana göre eşleyip çarpar. */
    private static JSONObject carp(JSONObject a, JSONObject b, double kat) throws Exception {
        JSONArray z = a.getJSONArray("z"), x = a.getJSONArray("v"), bz = b.getJSONArray("z"), y = b.getJSONArray("v"), v = new JSONArray();
        for (int i = 0, j = 0; i < z.length(); i++) { while (j + 1 < bz.length() && bz.getLong(j + 1) <= z.getLong(i)) j++; v.put(x.getDouble(i) * y.getDouble(j) * kat); }
        return dolu(z, v);
    }
    static JSONObject grafik(Context c, String kod, int ar) throws Exception {
        JSONObject o = ilk(c, "grafik_" + kod, grafikYollari(kod, ar));
        return o.put("b", basla(o.getJSONArray("z"), GERI[ar]));
    }
    /** Görünecek ilk nokta; öncesi yalnızca göstergelerin hesabına girer. Piyasa kapalıysa en az 48 nokta görünür. */
    private static int basla(JSONArray z, long geri) {
        int n = z.length(), b = 0;
        while (b < n && z.optLong(b) < z.optLong(n - 1) - geri) b++;
        return n - b < 8 ? Math.max(0, n - 48) : b;
    }

    // ---------------------------------------------------------------- parite listesi, çok işlem görenden aza
    static List<String> pariteler(Context c) throws Exception {
        LinkedHashMap<String, Is<List<String>>> m = new LinkedHashMap<>();
        for (int i = 0; i < 2; i++) {
            final String b = BINANCE[i];
            m.put("binance" + i, () -> {
                JSONArray a = new JSONArray(al(b + "ticker/24hr?type=MINI"));
                List<JSONObject> l = new ArrayList<>();
                for (int k = 0; k < a.length(); k++) if (a.getJSONObject(k).optDouble("quoteVolume", 0) > 0) l.add(a.getJSONObject(k));
                java.util.Collections.sort(l, (x, y) -> Long.compare(y.optLong("count"), x.optLong("count")));
                List<String> out = new ArrayList<>();
                for (JSONObject o : l) if (!Veri.parite(o.optString("symbol"))[1].isEmpty()) out.add(o.optString("symbol"));
                if (out.size() < 20) throw new Exception("liste kısa");
                return out;
            });
        }
        try { return ilk(c, "liste", m); } catch (Exception e) {   // Binance kapalıysa BtcTurk pariteleri
            JSONArray a = new JSONObject(al("https://api.btcturk.com/api/v2/ticker")).getJSONArray("data");
            LinkedHashSet<String> s = new LinkedHashSet<>();
            for (String k : new String[] { "BTCUSDT", "ETHUSDT", "AVAXUSDT", "SOLUSDT", "XRPUSDT", "BNBUSDT", "BTCTRY", "ETHTRY", "AVAXTRY" }) s.add(k);
            for (int i = 0; i < a.length(); i++) { String k = a.getJSONObject(i).optString("pair"); if (!Veri.parite(k)[1].isEmpty()) s.add(k); }
            return new ArrayList<>(s);
        }
    }
    private Borsa() { }
}

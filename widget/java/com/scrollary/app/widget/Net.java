package com.scrollary.app.widget;

import android.content.Context;

import java.io.ByteArrayOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;

/** Küçük HTTP okuyucu: sıkıştırma, yönlendirme, zaman aşımı, boyut sınırı ve indirilen verinin sayımı. */
final class Net {
    private static final String UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36";
    private static final Pattern CHARSET = Pattern.compile("(?:charset|encoding)\\s*=\\s*[\"']?([\\w-]+)", Pattern.CASE_INSENSITIVE);
    static volatile String engel;   // yalnızca sınama: bu adresler kapalıymış gibi davranılır
    /** Son sayımdan beri ağdan inen bayt (sıkıştırılmış hâliyle). */
    static final AtomicLong INEN = new AtomicLong();

    /** Yanıt "değişmedi" (304) ise fırlatılır. */
    static final class Degismedi extends IOException { }

    private static final class Sayan extends FilterInputStream {
        Sayan(InputStream i) { super(i); }
        @Override public int read() throws IOException { int b = super.read(); if (b >= 0) INEN.incrementAndGet(); return b; }
        @Override public int read(byte[] b, int o, int l) throws IOException { int n = super.read(b, o, l); if (n > 0) INEN.addAndGet(n); return n; }
    }

    /** kosul: {ETag, Last-Modified}; doluysa istekle gönderilir, yanıttakiyle değiştirilir. */
    private static byte[] bytes(String url, int max, int timeoutMs, String[] type, String[] kosul) throws Exception {
        if (engel != null && url.matches(".*(" + engel + ").*")) throw new java.net.ConnectException("engelli");
        String at = url;
        for (int hop = 0; hop < 5; hop++) {
            HttpURLConnection c = (HttpURLConnection) new URL(at).openConnection();
            try {
                c.setConnectTimeout(timeoutMs);
                c.setReadTimeout(timeoutMs);
                c.setInstanceFollowRedirects(false);   // http <-> https geçişini de izleyebilmek için elle
                c.setRequestProperty("User-Agent", UA);
                c.setRequestProperty("Accept", "*/*");
                c.setRequestProperty("Accept-Language", "tr,en;q=0.7");
                c.setRequestProperty("Accept-Encoding", "gzip");
                if (kosul != null && !kosul[0].isEmpty()) c.setRequestProperty("If-None-Match", kosul[0]);
                if (kosul != null && !kosul[1].isEmpty()) c.setRequestProperty("If-Modified-Since", kosul[1]);
                int code = c.getResponseCode();
                INEN.addAndGet(600);   // başlıklar için yaklaşık pay
                if (code == 304) throw new Degismedi();
                if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) {
                    at = new URL(new URL(at), c.getHeaderField("Location")).toString();
                    if (!at.startsWith("http://") && !at.startsWith("https://")) throw new Exception("adres");
                    continue;
                }
                if (code != 200) throw new Exception("http " + code);
                if (type != null) type[0] = c.getContentType();
                if (kosul != null) { kosul[0] = bos(c.getHeaderField("ETag")); kosul[1] = bos(c.getHeaderField("Last-Modified")); }
                InputStream in = new Sayan(c.getInputStream());
                if ("gzip".equalsIgnoreCase(c.getContentEncoding())) in = new GZIPInputStream(in);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] b = new byte[16384];
                long end = System.currentTimeMillis() + timeoutMs * 2L;
                for (int n; (n = in.read(b)) > 0; ) {
                    out.write(b, 0, n);
                    if (out.size() > max || System.currentTimeMillis() > end) break;
                }
                in.close();
                return out.toByteArray();
            } finally {
                c.disconnect();
            }
        }
        throw new Exception("yönlendirme");
    }
    private static String bos(String s) { return s == null || s.contains("|") ? "" : s; }
    static byte[] bytes(String url, int max, int timeoutMs, String[] type) throws Exception { return bytes(url, max, timeoutMs, type, null); }

    static String text(String url, int max, int timeoutMs) throws Exception { return text(url, max, timeoutMs, (String[]) null); }
    private static String text(String url, int max, int timeoutMs, String[] kosul) throws Exception {
        String[] type = new String[1];
        byte[] b = bytes(url, max, timeoutMs, type, kosul);
        String cs = null;
        Matcher m = CHARSET.matcher(type[0] == null ? "" : type[0]);
        if (m.find()) cs = m.group(1);
        if (cs == null) {
            m = CHARSET.matcher(new String(b, 0, Math.min(b.length, 300), "ISO-8859-1"));
            if (m.find()) cs = m.group(1);
        }
        Charset set;
        try { set = Charset.forName(cs == null ? "UTF-8" : cs); } catch (Exception e) { set = Charset.forName("UTF-8"); }
        return new String(b, set);
    }
    static String text(String url) throws Exception { return text(url, 3000000, 7000); }

    /** Site destekliyorsa değişmeyen sayfayı yeniden indirmez, Degismedi fırlatır. kosullu=false ise tamamı istenir. */
    static String degistiyse(Context c, String url, int max, int timeoutMs, boolean kosullu) throws Exception {
        String k = "et_" + Integer.toHexString(url.hashCode());
        String[] s = (Ayar.al(c, k, "|") + "| ").split("\\|", -1), kosul = kosullu ? new String[] { s[0], s[1].trim() } : new String[] { "", "" };
        String t = text(url, max, timeoutMs, kosul);
        Ayar.koy(c, k, kosul[0] + "|" + kosul[1]);
        return t;
    }
    private Net() { }
}

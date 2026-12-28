package com.scrollary.app.widget;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Küçük HTTP okuyucu: yönlendirme, zaman aşımı ve boyut sınırı. */
final class Net {
    private static final String UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36";
    private static final Pattern CHARSET = Pattern.compile("(?:charset|encoding)\\s*=\\s*[\"']?([\\w-]+)", Pattern.CASE_INSENSITIVE);

    static volatile String engel;   // yalnızca sınama: bu adresler kapalıymış gibi davranılır

    static byte[] bytes(String url, int max, int timeoutMs, String[] type) throws Exception {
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
                int code = c.getResponseCode();
                if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) {
                    at = new URL(new URL(at), c.getHeaderField("Location")).toString();
                    if (!at.startsWith("http://") && !at.startsWith("https://")) throw new Exception("adres");
                    continue;
                }
                if (code != 200) throw new Exception("http " + code);
                if (type != null) type[0] = c.getContentType();
                InputStream in = c.getInputStream();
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

    static String text(String url, int max, int timeoutMs) throws Exception {
        String[] type = new String[1];
        byte[] b = bytes(url, max, timeoutMs, type);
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

    private Net() { }
}

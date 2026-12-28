package com.scrollary.app.widget;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** RSS, Atom ve haber sitemap'i okur. Bozuk XML'de de çalışsın diye düzenli ifadeyle ayıklar. Android'e bağlı değildir. */
final class Akis {
    private static final int F = Pattern.CASE_INSENSITIVE | Pattern.DOTALL;
    private static final Pattern BASLIK = Pattern.compile("<(?:news:|media:)?title[^>]*>(.*?)</(?:news:|media:)?title>", F), LINK = Pattern.compile("<(?:link|loc)>(.*?)</(?:link|loc)>", F),
        ATOM = Pattern.compile("<link\\b([^>]*)/?>", F), HREF = Pattern.compile("href=[\"']([^\"']+)", F), GUID = Pattern.compile("<guid[^>]*>\\s*(?:<!\\[CDATA\\[)?\\s*(https?://[^<\\]\\s]+)", F),
        OZET = Pattern.compile("<(description|summary|content)\\b[^>/]*>(.*?)</\\1>", F), TARIH = Pattern.compile("<(?:pubDate|published|updated|dc:date|news:publication_date|lastmod)>(.*?)</", F),
        MEDYA = Pattern.compile("<(?:enclosure|media:content|media:thumbnail)\\b[^>]*?url=[\"']([^\"']+)[\"'][^>]*>", F), RESIM = Pattern.compile("<(?:image|image:loc|url)>\\s*(?:<!\\[CDATA\\[)?\\s*(https?://[^<\\]\\s]+\\.(?:jpe?g|png|webp)[^<\\]\\s]*)", F),
        IMG = Pattern.compile("<img[^>]+src=[\"']([^\"']+)", F), ETIKET = Pattern.compile("<[^>]+>"), ONLUK = Pattern.compile("&#(\\d{1,7});"), ONALTI = Pattern.compile("&#x([0-9a-f]{1,6});", Pattern.CASE_INSENSITIVE);
    private static final Pattern ISO = Pattern.compile("(\\d{4})-(\\d\\d)-(\\d\\d)(?:[T ](\\d\\d):(\\d\\d)(?::(\\d\\d))?(?:\\.\\d+)?\\s*(Z|[+-]\\d\\d:?\\d\\d)?)?"),
        RFC = Pattern.compile("(\\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -](\\d{2,4})\\s+(\\d\\d?):(\\d\\d)(?::(\\d\\d))?\\s*([+-]\\d{2}:?\\d{2}|[A-Z]{1,4})?");
    private static final Pattern ADLI = Pattern.compile("&([A-Za-z]{2,7});");
    private static final Map<String, String> AD = new HashMap<>();
    static {
        String[] a = { "quot", "\"", "apos", "'", "lt", "<", "gt", ">", "nbsp", " ", "rsquo", "’", "lsquo", "‘", "rdquo", "”", "ldquo", "“", "ndash", "–", "mdash", "—", "hellip", "…", "uuml", "ü", "Uuml", "Ü", "ouml", "ö", "Ouml", "Ö",
            "auml", "ä", "Auml", "Ä", "szlig", "ß", "ccedil", "ç", "Ccedil", "Ç", "eacute", "é", "egrave", "è", "ecirc", "ê", "agrave", "à", "acirc", "â", "aacute", "á", "iacute", "í", "oacute", "ó", "uacute", "ú", "ntilde", "ñ", "ocirc", "ô", "icirc", "î", "laquo", "«", "raquo", "»", "euro", "€" };
        for (int i = 0; i < a.length; i += 2) AD.put(a[i], a[i + 1]);
    }

    static String coz(String s) {
        for (int tur = 0; tur < 2 && s.indexOf('&') >= 0; tur++) {   // iki kez kodlanmış metin de gelir
            s = s.replace("&amp;", "&");
            StringBuffer b = new StringBuffer();
            Matcher m = ONLUK.matcher(s);
            while (m.find()) m.appendReplacement(b, Matcher.quoteReplacement(harf(Integer.parseInt(m.group(1)))));
            m.appendTail(b);
            m = ONALTI.matcher(b.toString());
            b = new StringBuffer();
            while (m.find()) m.appendReplacement(b, Matcher.quoteReplacement(harf(Integer.parseInt(m.group(1), 16))));
            m.appendTail(b);
            s = b.toString();
            m = ADLI.matcher(s);
            b = new StringBuffer();
            while (m.find()) m.appendReplacement(b, Matcher.quoteReplacement(AD.containsKey(m.group(1)) ? AD.get(m.group(1)) : m.group()));
            m.appendTail(b);
            s = b.toString();
        }
        return s;
    }
    private static String harf(int k) { return Character.isValidCodePoint(k) && k > 0 ? new String(Character.toChars(k)) : ""; }
    static String duz(String s) {
        s = s.replace("<![CDATA[", "").replace("]]>", "");
        return ETIKET.matcher(coz(ETIKET.matcher(s).replaceAll(" "))).replaceAll(" ").replaceAll("[\\s\\u00a0]+", " ").trim();
    }

    static long tarih(String s) {
        try {
            Matcher m = ISO.matcher(s);
            Calendar c = Calendar.getInstance(TimeZone.getTimeZone("UTC"), Locale.US);
            c.clear();
            String z;
            if (m.find()) {
                c.set(sayi(m.group(1)), sayi(m.group(2)) - 1, sayi(m.group(3)), sayi(m.group(4)), sayi(m.group(5)), sayi(m.group(6)));
                z = m.group(7);
            } else {
                m = RFC.matcher(s);
                if (!m.find()) return 0;
                int ay = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m.group(2).toLowerCase(Locale.US)) / 3, yil = sayi(m.group(3));
                if (ay < 0) return 0;
                c.set(yil < 100 ? 2000 + yil : yil, ay, sayi(m.group(1)), sayi(m.group(4)), sayi(m.group(5)), sayi(m.group(6)));
                z = m.group(7);
            }
            return c.getTimeInMillis() - fark(z);
        } catch (Exception e) { return 0; }
    }
    private static int sayi(String s) { return s == null ? 0 : Integer.parseInt(s); }
    private static long fark(String z) {
        if (z == null) return 0;
        if (z.startsWith("+") || z.startsWith("-")) {
            String d = z.replace(":", "");
            long v = (sayi(d.substring(1, 3)) * 60L + sayi(d.substring(3, 5))) * 60000L;
            return z.startsWith("-") ? -v : v;
        }
        switch (z) { case "TRT": case "MSK": return 180 * 60000L; case "EST": return -300 * 60000L; case "EDT": return -240 * 60000L; case "CET": return 60 * 60000L; case "CEST": return 120 * 60000L; case "PST": return -480 * 60000L; case "PDT": return -420 * 60000L; case "IST": return 330 * 60000L; default: return 0; }
    }

    static List<Haber> oku(String xml, String kaynak, String akisAdresi, long simdi) {
        List<Haber> out = new ArrayList<>();
        String kok = akisAdresi.replaceAll("^(https?://[^/]+).*$", "$1");
        String[] par = (xml.contains("<urlset") ? Pattern.compile("<url>") : Pattern.compile("<(?:item|entry)[\\s>]")).split(xml);
        for (int i = 1; i < par.length && out.size() < 80; i++) {
            String x = par[i];
            Haber h = new Haber();
            h.kaynak = kaynak;
            h.baslik = duz(bul(BASLIK, x, 1));
            String u = duz(bul(LINK, x, 1));
            if (!u.startsWith("http")) {
                Matcher m = ATOM.matcher(x);
                while (m.find()) {
                    String g = bul(HREF, m.group(1), 1);
                    if (g.isEmpty() || m.group(1).contains("enclosure") || m.group(1).contains("\"self\"")) continue;
                    if (!u.startsWith("http") || m.group(1).contains("alternate")) u = coz(g);
                }
            }
            if (!u.startsWith("http")) u = coz(bul(GUID, x, 1));
            if (h.baslik.length() < 8 || h.baslik.length() > 260 || !u.startsWith("http") || u.length() > 900) continue;
            h.adres = u;
            String ham = "";
            Matcher o = OZET.matcher(x);
            if (o.find()) ham = o.group(2);
            if (ham.length() > 2500) ham = ham.substring(0, 2500);
            String d = duz(ham);
            h.ozet = d.length() > 300 ? d.substring(0, 300) + "…" : d;
            String f = "";
            Matcher md = MEDYA.matcher(x);
            while (md.find()) { String t = md.group(); if (t.contains("audio") || t.contains("video") || t.contains(".mp")) continue; f = md.group(1); break; }
            if (f.isEmpty()) f = bul(RESIM, x, 1);
            if (f.isEmpty()) { int k = x.indexOf("<img"); if (k < 0) k = x.indexOf("&lt;img"); if (k >= 0) f = bul(IMG, coz(x.substring(k, Math.min(x.length(), k + 900))), 1); }
            f = coz(f.trim());
            if (f.startsWith("//")) f = "https:" + f; else if (f.startsWith("/")) f = kok + f;
            h.foto = f.startsWith("http") && f.length() < 700 ? f.replaceFirst("^http:", "https:") : "";
            long t = tarih(duz(bul(TARIH, x, 1)));
            h.tarihsiz = t <= 0 || t > simdi + 3600000;   // saati bilinmeyen haber "yeni" sayılmaz, listenin gerisine düşer
            h.zaman = h.tarihsiz ? simdi - 12 * 3600000L : Math.min(t, simdi);
            if (Suzgec.dolgu(h.baslik)) continue;
            out.add(h);
        }
        return out;
    }
    private static String bul(Pattern p, String s, int g) { Matcher m = p.matcher(s); return m.find() ? m.group(g) : ""; }

    private Akis() { }
}

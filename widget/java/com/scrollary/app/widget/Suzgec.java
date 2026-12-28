package com.scrollary.app.widget;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Haberleri sıralar. Kurallar Scrollary'nin gundem.js ve sondakika.js dosyalarındakiyle aynıdır:
 * Gündem = birçok farklı kaynağın yazdığı (en az 3; tepki kelimesi varsa 2) olaylar; Son Dakika = son saatlerin tekrarsız haberleri.
 * Android'e bağlı değildir, bilgisayarda da denenebilir.
 */
final class Suzgec {
    private static final Locale TR = new Locale("tr");
    private static final long SAAT = 3600000L;
    private static final Pattern TEPKI = Pattern.compile("(infial|tepki|öfke|isyan|skandal|rezalet|tartışma|polemik|kepaze|şok|outrage|backlash|scandal|furor|uproar|indignaci|escándalo|empörung|colère|polémique|скандал|возмущ|غضب)");
    private static final Pattern CIDDI = Pattern.compile("(patlama|yangın|deprem|sel felaketi|saldırı|katliam|cinayet|hayatını kaybet|öldü|ölü|yaralı|istifa|gözaltı|tutuklan|soruşturma|zam geldi|rekor|çöktü|kaza|protesto|boykot|explosion|attack|killed|dead|resign|arrest|crisis|record|collapse|earthquake|tote|angriff|rücktritt|explosión|muertos|attentat|morts|взрыв|погиб|زلزال|انفجار)");
    private static final Set<String> GENEL = new HashSet<>(Arrays.asList(("yarın bugün işte büyük yeni flaş açıkl canlı video haber nedir sonra neden nasıl gelen olan kadar daha tüm dünya türki "
        + "after about their would could says said with from that this have been will over into amid news live watch what when where more than first latest break updat "
        + "nach über sich wird sind eine einen neue heute jetzt aktue meldu dans pour avec plus sont cette après nouve derni direc "
        + "para como sobre tras esta este entre nuevo ahora última после этого будет новый сегод сейча видео").split(" ")));
    private static final Pattern EK = Pattern.compile("\\s[-–|]\\s[^-–|]{2,40}$"), HARF_DISI = Pattern.compile("[^\\p{L}\\p{M}\\p{N}\\s]+"), TR_HARF = Pattern.compile("[ğüşöçıİĞÜŞÖÇ]");
    private static final Pattern LATIN = Pattern.compile("^\\p{IsLatin}+$"), SAYI = Pattern.compile("^\\d{2,}$"), YIL = Pattern.compile("^(19|20)\\d\\d$");

    /** Haber olmayan arama motoru içerikleri: çekiliş sonucu, burç, "deprem mi oldu", kesinti saati, maç hangi kanalda... */
    private static final Pattern DOLGU = Pattern.compile("deprem mi oldu|nerede deprem oldu|son depremler|şans topu|milli piyango|sayısal loto|süper loto|on numara|çekiliş sonuç|burç yorum|günlük burç|burçlar|astroloji|elektrikler ne zaman|elektrik kesintisi|su kesintisi|namaz vakt|ezan vakti|imsak|iftar saat|nöbetçi eczane|hangi kanalda|saat kaçta|yayın akışı|şifresiz|canlı izle|muhtemel 11|okullar tatil mi|yarım gün mü|tatil mi|bugün ne kadar|kaç tl oldu|bulmaca");
    static boolean dolgu(String baslik) { return DOLGU.matcher(baslik.toLowerCase(TR)).find(); }
    static String duz(String s) {
        s = TR_HARF.matcher(s).find() ? s.toLowerCase(TR) : s.toLowerCase(Locale.ROOT);
        return HARF_DISI.matcher(EK.matcher(s).replaceFirst("")).replaceAll(" ").trim();
    }
    static Set<String> kokler(Haber h) {
        if (h.kok != null) return h.kok;
        Set<String> s = new LinkedHashSet<>();
        for (String w : duz(h.baslik).split("\\s+")) {
            if (w.length() >= (LATIN.matcher(w).matches() ? 4 : 3) && !SAYI.matcher(w).matches()) s.add(w.substring(0, Math.min(5, w.length())));
            else if (SAYI.matcher(w).matches()) s.add(w);
        }
        return h.kok = s;
    }
    private static boolean benzer(Set<String> x, Set<String> y) {
        int k = 0;
        for (String w : x) if (y.contains(w)) k++;
        int az = Math.min(x.size(), y.size()), hep = x.size() + y.size() - k;
        return (k >= 3 && k >= 0.6 * az) || (k >= 2 && hep > 0 && k >= 0.5 * hep);
    }
    private static int kilit(Set<String> x, Set<String> y, Set<String> yaygin) {
        int n = 0;
        for (String w : x) if (y.contains(w) && !GENEL.contains(w) && !yaygin.contains(w) && !YIL.matcher(w).matches()) n++;
        return n;
    }
    private static String kaynak(Haber h) { return h.kaynak.toLowerCase(TR).replaceAll("\\s[-–|].*$", "").replaceAll("[^\\p{L}\\p{N}]+", ""); }

    private static final class Kume {
        List<Haber> haber = new ArrayList<>();
        Set<String> kok;
        long son;
    }

    /** Çok kaynağın yazdığı olaylar, en çok kaynaktan aza. */
    static List<Haber> gundem(List<Haber> hepsi, long simdi, int saat) {
        List<Haber> l = new ArrayList<>();
        for (Haber h : hepsi) if (h.zaman <= simdi + 300000 && simdi - h.zaman <= saat * SAAT) l.add(h);
        Collections.sort(l, (a, b) -> Long.compare(a.zaman, b.zaman));
        // Genel kelime: çok haberde geçen ve zamana yayılmış olan. Kısa sürede yığılan kelime bir olayın kelimesidir.
        Map<String, List<Long>> gecis = new HashMap<>();
        for (Haber h : l) for (String w : kokler(h)) { List<Long> t = gecis.get(w); if (t == null) gecis.put(w, t = new ArrayList<>()); t.add(h.zaman); }
        int sinir = Math.max(6, Math.round(l.size() * 0.04f));
        Set<String> yaygin = new HashSet<>();
        for (Map.Entry<String, List<Long>> e : gecis.entrySet()) {
            List<Long> t = e.getValue();
            if (t.size() <= sinir) continue;
            int en = 0;
            for (int i = 0, j = 0; i < t.size(); i++) { while (t.get(i) - t.get(j) > 3 * SAAT) j++; en = Math.max(en, i - j + 1); }
            if (en < 0.6 * t.size()) yaygin.add(e.getKey());
        }
        List<Kume> kume = new ArrayList<>();
        for (Haber h : l) {
            Set<String> k = kokler(h);
            if (k.size() < 2) continue;
            Kume bul = null;
            for (Kume c : kume) {
                if (benzer(c.kok, k) && kilit(c.kok, k, yaygin) >= (Math.min(c.kok.size(), k.size()) <= 4 ? 2 : 3)) { bul = c; break; }
                if (h.zaman - c.son <= 2 * SAAT) { for (Haber o : c.haber) if (kilit(kokler(o), k, yaygin) >= 3) { bul = c; break; } if (bul != null) break; }
            }
            if (bul == null) { bul = new Kume(); bul.kok = k; kume.add(bul); }
            bul.haber.add(h);
            bul.son = h.zaman;
        }
        List<Haber> out = new ArrayList<>(), arka = new ArrayList<>();
        Set<Kume> zayif = new HashSet<>();   // iki kaynağın yazdığı ama tepki kelimesi olmayan olaylar: yalnızca liste kısa kalırsa sona eklenir
        final Map<Haber, Double> puan = new HashMap<>();
        for (Kume c : kume) {
            Set<String> kay = new HashSet<>(), yakin = new HashSet<>(), soz = new HashSet<>();
            double ek = 0;
            boolean tepki = false;
            Haber yuz = null;
            for (Haber h : c.haber) {
                kay.add(kaynak(h));
                if (simdi - h.zaman <= 3 * SAAT) yakin.add(kaynak(h));
                String t = duz(h.baslik);
                Matcher r = TEPKI.matcher(t), s = CIDDI.matcher(t);
                if (r.find()) { tepki = true; if (soz.add("r" + r.group())) ek += 1; }
                if (s.find() && soz.add("s" + s.group())) ek += 0.5;
                if (yuz == null || (yuz.foto.isEmpty() && !h.foto.isEmpty())) yuz = h;
            }
            ek = Math.min(2, ek);
            int n = kay.size();
            if (n < 2) continue;
            if (!(n >= 3 || ek >= 1)) zayif.add(c);
            Haber k = yuz.kopya();
            k.kaynakSayisi = n;
            k.tepki = tepki;
            k.zaman = c.son;
            puan.put(k, ((n - 1) + 0.6 * yakin.size() + 0.8 * ek) * Math.exp(-(simdi - c.son) / (double) SAAT / 20));
            (zayif.contains(c) ? arka : out).add(k);
        }
        Collections.sort(out, (a, b) -> b.kaynakSayisi != a.kaynakSayisi ? b.kaynakSayisi - a.kaynakSayisi : Double.compare(puan.get(b), puan.get(a)));
        Collections.sort(arka, (a, b) -> Long.compare(b.zaman, a.zaman));
        for (Haber h : arka) if (out.size() < 12) out.add(h);
        return out.size() > 40 ? new ArrayList<>(out.subList(0, 40)) : out;
    }

    /** Son saatlerin haberleri, en yeni üstte; aynı olay tek satır. */
    static List<Haber> sonDakika(List<Haber> hepsi, long simdi, int saat) {
        List<Haber> l = new ArrayList<>();
        for (Haber h : hepsi) if (h.ilk > 0 && h.ilk <= simdi + 300000 && simdi - h.ilk <= saat * SAAT) l.add(h);
        Collections.sort(l, (a, b) -> Long.compare(a.ilk, b.ilk));
        List<Haber> out = new ArrayList<>();
        Map<Haber, Set<String>> kay = new HashMap<>();
        for (Haber h : l) {
            Haber es = null;
            for (Haber o : out) if (benzer(kokler(o), kokler(h))) { es = o; break; }
            if (es != null) { kay.get(es).add(h.kaynak); es.kaynakSayisi = kay.get(es).size(); if (es.foto.isEmpty()) es.foto = h.foto; continue; }
            Haber k = h.kopya();
            k.zaman = h.ilk;
            k.tepki = TEPKI.matcher(duz(h.baslik)).find();
            kay.put(k, new HashSet<>(Collections.singleton(h.kaynak)));
            out.add(k);
        }
        Collections.sort(out, (a, b) -> Long.compare(b.zaman, a.zaman));
        return out.size() > 60 ? new ArrayList<>(out.subList(0, 60)) : out;
    }

    /** Bütün kaynaklar: yeniden eskiye, aynı kaynak art arda gelmeden. */
    static List<Haber> tumu(List<Haber> hepsi, long simdi) {
        List<Haber> kalan = new ArrayList<>(), out = new ArrayList<>();
        Set<String> var = new HashSet<>();
        for (Haber h : hepsi) if (simdi - h.zaman < 48 * SAAT) kalan.add(h);
        Collections.sort(kalan, (a, b) -> Long.compare(b.zaman, a.zaman));
        for (int i = kalan.size() - 1; i >= 0; i--) { String k = duz(kalan.get(i).baslik).replace(" ", ""); if (k.length() >= 20 && !var.add(k)) kalan.remove(i); }
        while (!kalan.isEmpty() && out.size() < 60) {
            int al = 0;
            for (int i = 0; i < Math.min(40, kalan.size()); i++) {
                if (kalan.get(0).zaman - kalan.get(i).zaman > 3 * SAAT) break;
                boolean yakin = false;
                for (int j = Math.max(0, out.size() - 3); j < out.size(); j++) if (out.get(j).kaynak.equals(kalan.get(i).kaynak)) yakin = true;
                if (!yakin) { al = i; break; }
            }
            Haber h = kalan.remove(al).kopya();
            h.tepki = TEPKI.matcher(duz(h.baslik)).find();
            out.add(h);
        }
        return out;
    }

    private Suzgec() { }
}

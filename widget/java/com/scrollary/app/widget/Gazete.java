package com.scrollary.app.widget;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Typeface;
import android.os.Build;
import android.text.Layout;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.TextUtils;
import android.text.style.ForegroundColorSpan;
import android.text.style.AbsoluteSizeSpan;
import android.text.style.StyleSpan;
import android.view.View;
import android.widget.RemoteViews;

import com.scrollary.app.R;

import java.util.ArrayList;
import java.util.List;

/**
 * Haber metninin gazete düzeni: fotoğraf sağ üstte, başlık ve ilk satırlar solunda, kalanı tam genişlikte.
 * Widget'larda yazı bir resmin çevresinden akamaz; satırlar burada ölçülür ve metin fotoğrafın bittiği satırda ikiye ayrılır.
 */
final class Gazete {
    static final int BASLIK = 0, GOVDE = 1, SOLUK = 2;
    static final class Parca { final int tur; final String yazi; Parca(int tur, String yazi) { this.tur = tur; this.yazi = yazi; } }
    private static final class Satir { CharSequence yazi; int ust = 4, alt = 4; boolean foto; }

    private final Context c;
    private final float boy;      // gövde yazısı, dp
    private final int en;         // yazının tam genişliği, dp
    private final List<Satir> satirlar = new ArrayList<>();
    private Bitmap foto;
    private int fw, fh;           // fotoğraf, dp
    private boolean yanda;        // fotoğraf yazının yanında mı (dar widget'ta üstünde)

    Gazete(Context c, List<Parca> l, Bitmap ham, int w, boolean alcak) {
        this.c = c;
        boy = Ayar.okuBoy(c);
        en = w - 44;   // widget 10+10, liste 4+4, satır 8+8
        if (l.isEmpty()) return;
        if (ham == null || en < 80) { for (Parca p : l) ekle(yaz(p), 4); return; }
        CharSequence[] ys = new CharSequence[l.size()];
        for (int i = 0; i < ys.length; i++) ys[i] = yaz(l.get(i));
        yanda = en >= 190;
        fw = Math.min(160, Math.round(en * (alcak ? 0.36f : 0.42f)));
        if (yanda) {   // sütuna sığmayan uzun sözcük bölünmesin: gerekirse fotoğraf biraz küçülür
            float uzun = 0;
            for (int i = 0; i < Math.min(2, ys.length); i++) for (int a = 0, b; a < Math.min(ys[i].length(), 120); a = b + 1) { b = TextUtils.indexOf(ys[i], ' ', a); if (b < 0) b = ys[i].length(); uzun = Math.max(uzun, Layout.getDesiredWidth(ys[i], a, b, firca())); }
            int sigan = en - 13 - (int) Math.ceil(uzun / yog()) - 1;
            yanda = sigan >= Math.round(en * 0.3f);   // çok büyük yazıda yan sütun daralır: fotoğraf metnin üstüne geçer
            fw = Math.min(fw, sigan);
        }
        if (!yanda) fw = en;
        fh = yanda ? Math.round(fw * 0.82f) : Math.min(alcak ? 80 : 160, Math.round(fw * 0.56f));
        if (!yanda) {
            foto = Veri.kapak(ham, fw, fh, Math.min(2.5f, yog()));
            Satir s = ekle(ys[0], 4); s.foto = true; for (int i = 1; i < ys.length; i++) ekle(ys[i], 4); return; }

        SpannableStringBuilder b = new SpannableStringBuilder();
        int[] bas = new int[ys.length];
        for (int i = 0; i < ys.length; i++) {
            if (i > 0) { int a = b.length(); b.append("\n\n"); b.setSpan(new AbsoluteSizeSpan(px(boy)), a, a + 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE); b.setSpan(new AbsoluteSizeSpan(px(boy * 0.5f)), a + 1, a + 2, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE); }   // paragraf arası: yarım satır
            bas[i] = b.length();
            b.append(ys[i]);
        }
        Layout y = olc(b, Math.round((en - fw - 13) * yog()))   /* ekrandakinden 4 dp dar: satır sonları aşağıda sabitlenir */;
        if (!alcak && ys.length > 1) {   // başlık uzunsa fotoğraf biraz uzar: yanında haberin ilk satırları da dursun
            int hedef = Math.min(y.getLineCount() - 1, y.getLineForOffset(bas[1]) + 2);
            fh = Math.max(fh, Math.min(Math.round(fw * 1.08f), Math.round(y.getLineBottom(hedef) / yog()) - 3));
        }
        foto = Veri.kapak(ham, fw, fh, Math.min(2.5f, yog()));
        int n = 0, sinir = Math.round((fh + 3) * yog());
        while (n < y.getLineCount() && y.getLineTop(n) < sinir) n++;
        int kes = n < y.getLineCount() ? y.getLineStart(n) : b.length(), k = ys.length;
        for (int i = ys.length - 1; i >= 0; i--) if (bas[i] >= kes) k = i;   // tümüyle fotoğrafın altında kalan ilk paragraf
        for (int i = 0; i + 1 < n; i++) { int e = y.getLineEnd(i) - 1; if (b.charAt(e) == ' ') b.replace(e, e + 1, "\n"); }   // satırlar ekranda da tam ölçülen yerde bitsin
        int son = kes;
        while (son > 0 && Character.isWhitespace(b.charAt(son - 1))) son--;
        Satir s = ekle(b.subSequence(0, son), 4);
        s.foto = true;
        int bit = bas[k - 1] + ys[k - 1].length();
        if (kes < bit) { s.alt = 2; ekle(b.subSequence(kes, bit), 0).alt = 4; }   // aynı paragrafın devamı: araya boşluk girmez
        for (int i = k; i < ys.length; i++) ekle(ys[i], 4);
    }

    private Satir ekle(CharSequence y, int ust) { Satir s = new Satir(); s.yazi = y; s.ust = ust; satirlar.add(s); return s; }
    private CharSequence yaz(Parca p) {
        SpannableStringBuilder b = new SpannableStringBuilder(p.yazi.trim());
        b.setSpan(new AbsoluteSizeSpan(px(p.tur == BASLIK ? boy + 1.5f : boy)), 0, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);   // bazı ana ekranlar yazıyı kendince ölçekler; metnin içindeki kesin ölçüye dokunamaz
        if (p.tur == GOVDE) return b;
        b.setSpan(new ForegroundColorSpan(p.tur == SOLUK ? 0xB3FFFFFF : Ayar.renkOf(c, Ayar.renk(c))[1]), 0, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        if (p.tur == BASLIK) {
            b.setSpan(new StyleSpan(Typeface.BOLD), 0, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
        return b;
    }
    private int px(float b) { return Math.round(b * yog()); }
    private float yog() { return c.getResources().getDisplayMetrics().density; }
    private TextPaint firca() {
        TextPaint p = new TextPaint(TextPaint.ANTI_ALIAS_FLAG);
        p.setTypeface(Typeface.create("sans-serif", Typeface.NORMAL));
        p.setTextSize(px(boy));
        return p;
    }
    /** l_metin.xml'deki yazıyla aynı ayarlar: satırlar ekranda da aynı yerde bölünür. */
    @SuppressWarnings("deprecation")
    private Layout olc(CharSequence s, int px) {
        if (Build.VERSION.SDK_INT < 23) return new StaticLayout(s, firca(), px, Layout.Alignment.ALIGN_NORMAL, 1.12f, 0, false);
        return StaticLayout.Builder.obtain(s, 0, s.length(), firca(), px).setLineSpacing(0, 1.12f).setIncludePad(false)
            .setBreakStrategy(Layout.BREAK_STRATEGY_SIMPLE).setHyphenationFrequency(Layout.HYPHENATION_FREQUENCY_NONE).build();
    }

    int say() { return satirlar.size(); }
    RemoteViews satir(int i) {
        Satir s = satirlar.get(i);
        RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.l_metin);
        r.setTextViewText(R.id.l_yazi, s.yazi);
        float d = yog();
        r.setViewPadding(R.id.l, Math.round(8 * d), Math.round(s.ust * d), Math.round(8 * d), Math.round(s.alt * d));
        boolean f = s.foto && foto != null;
        r.setViewVisibility(R.id.l_foto, f ? View.VISIBLE : View.GONE);
        if (f) r.setImageViewBitmap(R.id.l_foto, foto);
        r.setViewPadding(R.id.l_yazi, 0, f && !yanda ? Math.round((fh + 7) * d) : 0, f && yanda ? Math.round((fw + 9) * d) : 0, 0);
        r.setOnClickFillInIntent(R.id.l, new android.content.Intent().putExtra("ne", "ana").putExtra("deger", ""));   // metne dokunmak ana görünüme döner
        return r;
    }
}

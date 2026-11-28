// ozet-yerel.js v1 — Yapay zekasız, anahtarsız, internetsiz yerel özet ve soru-cevap yedeği.
//  • localSummarize(text, hint, n): haberin en bilgilendirici 2-4 cümlesini seçer (kelime ağırlığı + başlık ilişkisi + konum + tekrar eleme)
//  • localAnswer(question, text): soruyla en çok örtüşen cümleleri haberden çıkarır
// Türkçe ekler için kelimeler ilk 5 harfe (kök) indirilir. Kullanıcının mevcut yapay zeka özeti bozulmaz: bu dosya yalnızca anahtar yoksa / kota doluysa devreye girer.
(function () {
    'use strict';
    const STOP = new Set(('ve veya ile ama fakat ancak çünkü için gibi kadar daha çok bir bu şu o da de ki mi mı mu mü ne ya hem ise ise olarak olan olup oldu olduğu olduğunu olması ' +
        'etti etmiş eden edildi edilen edilmesi yapıldı yapılan yaptı yapan yapılması var yok her tüm bütün bazı diğer sonra önce göre ise ile ayrıca ancak yani hatta bunun bunu bunlar ' +
        'onun onu onlar şunu şunun bunda orada burada ilgili kendi kendisi bin milyon milyar the and for with that this from have has was were are not but you your').split(/\s+/));
    const ABBR = /(?:^|\s)(?:Dr|Prof|Doç|Av|Sn|Yrd|Müh|Gen|Alb|Bşk|Bkn|No|Sk|Cd|Mah|St|vb|vs|bkz|Tel|Ltd|Şti|A\.Ş|Inc|Co|U\.S|e-ÇED)\.$/;

    function stem(w) { return w.toLocaleLowerCase('tr').slice(0, 5); }
    function tokens(s) {
        const out = [], m = String(s).toLocaleLowerCase('tr').match(/[\p{L}\p{N}]{3,}/gu) || [];
        for (const w of m) { if (!STOP.has(w)) out.push(stem(w)); }
        return out;
    }
    function splitSentences(text) {
        const parts = String(text || '').replace(/\r/g, '').split(/\n+/);
        const out = [];
        for (let p of parts) {
            p = p.replace(/\s+/g, ' ').trim();
            if (!p) continue;
            const raw = p.split(/(?<=[.!?…])["”’')\]]*\s+(?=["“‘'(]?[A-ZÇĞİÖŞÜ0-9])/u);
            let buf = '';
            for (const r of raw) {
                buf = buf ? buf + ' ' + r : r;
                if (ABBR.test(buf) || /\b\p{Lu}\.$/u.test(buf)) continue;   // "Dr." gibi kısaltmada bölme
                out.push(buf.trim()); buf = '';
            }
            if (buf) out.push(buf.trim());
        }
        return out;
    }
    function jaccard(a, b) {
        if (!a.size || !b.size) return 0;
        let i = 0; a.forEach(x => { if (b.has(x)) i++; });
        return i / (a.size + b.size - i);
    }

    function analyze(text, hint) {
        const sents = splitSentences(text).filter(s => s.length >= 25 && s.length <= 600);
        const sTok = sents.map(tokens);
        const tf = new Map();
        sTok.forEach(ts => ts.forEach(t => tf.set(t, (tf.get(t) || 0) + 1)));
        const df = new Map();
        sTok.forEach(ts => new Set(ts).forEach(t => df.set(t, (df.get(t) || 0) + 1)));
        const hintStems = new Set(tokens(((hint && hint.title) || '')));
        const descStems = new Set(tokens(((hint && hint.description) || '')));
        return { sents, sTok, tf, df, hintStems, descStems };
    }

    window.localSummarize = function (text, hint, n) {
        const A = analyze(text, hint);
        const N = A.sents.length;
        if (!N) return [];
        const total = A.sents.join(' ').length;
        n = n || (total > 3500 ? 4 : total > 900 ? 3 : 2);
        if (N <= n) return A.sents.slice();
        const scored = A.sents.map((s, i) => {
            const ts = A.sTok[i];
            if (ts.length < 4) return { i, sc: -1, set: new Set(ts) };
            let sc = 0;
            for (const t of ts) {
                const f = A.tf.get(t) || 0;
                if (f >= 2) sc += f;                       // metinde tekrar eden kelimeler konunun omurgasıdır
                if (A.hintStems.has(t)) sc += 4;           // başlıkla ilişki
                else if (A.descStems.has(t)) sc += 1.5;    // RSS özetiyle ilişki
            }
            sc = sc / Math.sqrt(ts.length);
            if (i === 0) sc *= 1.5; else if (i === 1) sc *= 1.2; else if (i === 2) sc *= 1.08;
            const len = s.length;
            if (len < 45) sc *= 0.6; else if (len > 320) sc *= 0.8;
            const nums = (s.match(/\d/g) || []).length;
            if (nums > 0 && nums < 14) sc *= 1.08;         // somut veri taşıyan cümle
            if (/^["“‘']/.test(s) && !/[.!?]["”’']$/.test(s)) sc *= 0.7;
            if (/(abone ol|tüm hakları|çerez|reklam|©|paylaş)/i.test(s)) sc = -1;
            return { i, sc, set: new Set(ts) };
        });
        const pick = [];
        const pool = scored.filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
        for (const c of pool) {
            if (pick.length >= n) break;
            if (pick.some(p => jaccard(p.set, c.set) > 0.5)) continue;   // aynı şeyi tekrar eden cümleyi alma
            pick.push(c);
        }
        if (!pick.length) return A.sents.slice(0, n);
        return pick.sort((a, b) => a.i - b.i).map(p => A.sents[p.i]);
    };

    window.localAnswer = function (question, text) {
        const A = analyze(text, null);
        const q = Array.from(new Set(tokens(question)));
        if (!A.sents.length || !q.length) return '';
        const N = A.sents.length;
        const scored = A.sents.map((s, i) => {
            const set = new Set(A.sTok[i]);
            let sc = 0;
            for (const t of q) if (set.has(t)) sc += Math.log(1 + N / (A.df.get(t) || 1));   // nadir kelime eşleşmesi daha değerli
            return { i, sc };
        }).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
        if (!scored.length) return '';
        const best = scored.filter(x => x.sc >= scored[0].sc * 0.6).slice(0, 2).sort((a, b) => a.i - b.i);
        return best.map(b => A.sents[b.i]).join(' ');
    };

    // Okuma ekranındaki yapay zeka özet kutusuyla aynı görünümde (summary-card) yerel özet
    window.localSummaryHtml = function (text, hint, note) {
        const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        const sents = window.localSummarize(text, hint);
        if (!sents.length) return '';
        const [first, ...rest] = sents;
        return '<div class="summary-card"><div class="card-header">📊 HABER ÖZETİ (yerel)</div>' +
            '<p class="card-intro">' + esc(first) + '</p>' +
            (rest.length ? '<div class="card-section"><h4>📌 Öne Çıkanlar</h4><ul class="card-list">' + rest.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul></div>' : '') +
            '<div class="card-section"><p style="opacity:.7;font-size:.8rem;">' + esc(note || 'Yapay zeka kullanılmadı: haberdeki en önemli cümleler seçildi.') + '</p></div></div>';
    };
})();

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
    // Sıra/tarih noktası ("24. Dezember", "38. Olağan") ve yabancı kısaltmalar cümle sonu değildir
    const ORD_NEXT = /^(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık|Olağan|Uluslararası|Ulusal|Dönem|Yıl|Jahrhundert|Lebensjahr|Platz|Bundes)/;
    const ABBR2 = /(?:^|\s)(?:z\. ?B|d\. ?h|u\. ?a|usw|bzw|ca|Mio|Mrd|Nr|Mr|Mrs|Ms|Jr|Sr|M|Mme|Sra|Sr|Dott|ing)\.$/;
    function splitSentences(text) {
        const parts = String(text || '').replace(/\r/g, '').split(/\n+/);
        const out = [];
        for (let p of parts) {
            p = p.replace(/\s+/g, ' ').trim();
            if (!p) continue;
            const raw = p.split(/(?<=[.!?…])["”’')\]]*\s+(?=["“‘'(]?[A-ZÇĞİÖŞÜ0-9])/u);
            let buf = '';
            for (let k = 0; k < raw.length; k++) {
                const r = raw[k];
                buf = buf ? buf + ' ' + r : r;
                if (raw[k + 1] && (ABBR2.test(buf) || (/(?:^|\s)\d{1,2}\.$/.test(buf) && ORD_NEXT.test(raw[k + 1])))) continue;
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

    /* TV için yapay zekasız kısa özet: önce editörün kendi özeti (spot), sonra haberden tek başına anlaşılan 2-3 cümle.
       Cümleler haberden aynen alınır, hiçbir şey uydurulmaz. */
    const STOP2 = new Set('der die das den dem des ein eine einen einem einer und ist sind war mit von für auf nicht auch sich nach bei über aus wie wird wurde haben hat dass les des une est dans pour que qui sur avec par pas plus los las del una por con para como más fue han gli della dei delle che per sono non com uma dos das não foi who will said they their which would been its'.split(' ').map(w => w.slice(0, 5)));
    // Önceki cümleye bağlı başlayan cümle tek başına anlaşılmaz
    const DANGLE = /^["“„»‘'(]*(bu|bunun|bunu|buna|bunlar|bunların|bununla|böylece|böylelikle|şu|o|onun|onlar|ayrıca|ancak|fakat|ama|öte yandan|diğer yandan|buna göre|söz konusu|aynı zamanda|daha sonra|ardından|dolayısıyla|öyle|çünkü|sonra|er|sie|es|dies|diese|dieser|dieses|das sei|dabei|damit|dazu|daher|darüber|deshalb|doch|aber|allerdings|außerdem|zudem|auch|denn|so|he|she|it|they|this|that|these|those|but|and|however|also|meanwhile|il|elle|ils|elles|cela|ce|cette|mais|él|ella|esto|esta|pero|además|sin embargo|lui|lei|questo|questa|ma|inoltre|он|она|они|это|но|однако|также)(?=[\s,])/iu;
    const JUNK = /(abone ol|tüm hakları|çerez|reklam|©|paylaş|tıkla|haberin devamı|bizi takip|fotoğraf:|foto:|kaynak:|newsletter|abonnement|abonnieren|cookie|mehr zum thema|lesen sie|read more|subscribe|sign up|lire aussi|leer más|google haberler)/i;
    window.localDigest = function (paras, art, n) {
        n = n || 4; art = art || {};
        const title = String(art.title || '').replace(/\s+-\s+[^-]+$/, '');
        const desc = String(art.description || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
        const whole = s => /[.!?]["”’“«»')\]]*$/.test(s) && !/(\.\.\.|…)["”’')\]]*$/.test(s);
        const tset = s => new Set(tokens(s).filter(t => !STOP2.has(t)));
        const T = tset(title);
        const echo = set => { if (!T.size || !set.size) return false; let h = 0; set.forEach(x => { if (T.has(x)) h++; }); return h / set.size > 0.7; };   // başlığın tekrarı
        const covers = (a, b) => { let i = 0; a.forEach(x => { if (b.has(x)) i++; }); return a.size ? i / Math.min(a.size, b.size || 1) : 1; };
        const good = s => s.length >= 35 && s.length <= 340 && whole(s) && !JUNK.test(s) && !/\?["”’“]?$/.test(s);
        const out = [], sets = [];
        const add = (s, i) => { const set = tset(s); if (set.size < 3 || echo(set) || sets.some(p => jaccard(p, set) > 0.45 || covers(set, p) > 0.75)) return false; out.push({ s, i }); sets.push(set); return true; };
        const body = splitSentences((Array.isArray(paras) ? paras : []).join('\n'));
        // 1) Editörün spotu: haber metninde aynısı varsa oradan zaten gelir; en çok 2 cümle
        splitSentences(desc).filter(good).filter(s => !DANGLE.test(s)).slice(0, 2).forEach((s, k) => add(s, k - 10));
        // 2) Haberin gövdesinden seçim
        const tf = new Map(), B = body.map((s, i) => ({ s, i, set: tset(s) }));
        B.forEach(b => b.set.forEach(t => tf.set(t, (tf.get(t) || 0) + 1)));
        const N = B.length;
        B.forEach(b => {
            if (!good(b.s) || b.set.size < 4) { b.sc = -1; return; }
            let sc = 0; b.set.forEach(t => { const f = tf.get(t); if (f >= 2) sc += Math.min(f, 6); if (T.has(t)) sc += 3; });
            sc /= Math.sqrt(b.set.size);
            sc *= b.i === 0 ? 1.7 : b.i === 1 ? 1.35 : b.i < 5 ? 1.15 : b.i > N * 0.8 ? 0.8 : 1;                    // haberde önemli bilgi baştadır
            const nums = (b.s.match(/\d+/g) || []).length; if (nums && nums < 6) sc *= 1.15;                       // sayı, tarih
            if (/\s\p{Lu}\p{L}+/u.test(b.s.slice(1))) sc *= 1.08;                                                 // kişi, yer, kurum
            if (b.s.length > 240) sc *= 0.75; else if (b.s.length < 60) sc *= 0.85;
            if (/^["“„»‘]/.test(b.s) || /["”“«]/.test(b.s)) sc *= 0.4;                                              // alıntı özet değildir
            if (DANGLE.test(b.s)) sc *= 0.2;
            b.sc = sc;
        });
        for (const b of B.filter(b => b.sc > 0).sort((x, y) => y.sc - x.sc)) { if (out.length >= n) break; if (DANGLE.test(b.s) && !out.some(o => o.i === b.i - 1)) continue; add(b.s, b.i); }
        if (out.length < 2) for (const b of B) { if (out.length >= Math.min(n, 3)) break; if (b.s.length >= 25 && !JUNK.test(b.s) && !out.some(o => o.s === b.s)) add(b.s, b.i); }
        return out.sort((a, b) => a.i - b.i).map(o => o.s);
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

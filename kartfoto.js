/* kartfoto.js — Fotoğrafı olmayan (veya fotoğrafı bozuk/ikon boyutunda) haber kartlarına,
   haber başlığına (ve varsa özetine) göre ilgili bir fotoğraf bulup yerleştirir.
   - TV modunda çalışmaz (TV'nin kendi mekanizması var: tv.js).
   - Ayarlar'dan açılıp kapatılabilir (varsayılan: açık). Anahtar: localStorage.cardPhotoFind = 'on' | 'off'
   - Yalnızca ekrana yaklaşan kartlar için, aynı anda en fazla 3 arama yapılır (mobil veriyi ve pili korur).
   - Bulunamazsa kart eskisi gibi Scrollary amblemiyle kalır; alakasız "manzara" resmi koymaz. */
(function () {
    'use strict';
    if (window.__cardPhotoInit) return;
    window.__cardPhotoInit = true;

    const MAX_ACTIVE = 4;
    const KIND_PRE = {};
    const CACHE = new Map();       // anahtar -> bulunan adres ('' = bulunamadı)
    const PKEY = 'cpCacheV1';       // bulunan görseller kalıcı: yeniden açılışta kartlar görseliyle hemen gelir
    try { const o = JSON.parse(localStorage.getItem(PKEY) || '{}'); Object.keys(o).forEach(k0 => { CACHE.set(k0, o[k0][0]); if (o[k0][1]) KIND_PRE[o[k0][0]] = o[k0][1]; }); } catch (e) {}
    let saveT = null;
    function persist() {
        clearTimeout(saveT);
        saveT = setTimeout(() => {
            try {
                const out = {}; let n = 0; const ks = [...CACHE.keys()].reverse();
                for (const k0 of ks) { const v = CACHE.get(k0); if (v && n < 300) { out[k0] = [v, KIND.get(v) || KIND_PRE[v] || '']; n++; } }
                localStorage.setItem(PKEY, JSON.stringify(out));
            } catch (e) {}
        }, 4000);
    }
    const INFLIGHT = new Map();
    const QUEUE = [];
    const PENDING = new WeakMap(); // kart öğesi -> iş
    let active = 0;

    const STOP = new Set(['ancak', 'ayrıca', 'bunun', 'bunlar', 'fakat', 'ama', 'bugün', 'dün', 'yarın', 'haber', 'detaylar', 'bilgi', 'son', 'yeni', 'the', 'and', 'but', 'this', 'that', 'with', 'from', 'after', 'about']);

    function enabled() {
        try { return localStorage.getItem('cardPhotoFind') !== 'off'; } catch (e) { return true; }
    }

    // Başlıkta Türkçe harf varsa (veya bölge TR ise) 'haber', değilse 'news'
    function suffixWord(title) {
        if (/[çğıöşüİ]/i.test(String(title || ''))) return 'haber';
        return (typeof currentRegion !== 'undefined' && currentRegion && currentRegion !== 'TR') ? 'news' : 'haber';
    }

    function hashInt(s) {
        let h = 0; s = String(s || 'x');
        for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
        return Math.abs(h);
    }

    function cleanTitleOf(t) {
        try {
            if (typeof gnSplitTitle === 'function') {
                const r = gnSplitTitle(t);
                if (r && r.clean) return r.clean;
            }
        } catch (e) {}
        return String(t || '').replace(/\s+[-–—|]\s+[^-–—|]{2,40}$/, '').trim();
    }

    function toWords(s) {
        return String(s || '')
            .replace(/<[^>]*>/g, ' ')
            .replace(/&[a-z#0-9]+;/gi, ' ')
            .replace(/https?:\/\/\S+/g, ' ')
            .replace(/["'“”‘’?!:;,.()\[\]|…]/g, ' ')
            .split(/\s+/)
            .filter(w => w.length > 2);
    }

    // Özetten, başlıkta geçmeyen özel isim gibi görünen (büyük harfle başlayan) en fazla 3 kelime
    function summaryExtras(desc, titleWords) {
        const have = new Set(titleWords.map(w => w.toLocaleLowerCase('tr')));
        const out = [];
        const ws = toWords(desc);
        for (let i = 1; i < ws.length && out.length < 3; i++) {   // ilk kelime cümle başı, atlanır
            const w = ws[i];
            if (w.length < 4 || !/^[A-ZÇĞİÖŞÜ]/.test(w)) continue;
            const lw = w.toLocaleLowerCase('tr');
            if (STOP.has(lw) || have.has(lw) || out.some(x => x.toLocaleLowerCase('tr') === lw)) continue;
            out.push(w);
        }
        return out;
    }

    function bingThumb(query, key, w, h, title, suffix) {
        const sub = (hashInt(key) % 4) + 1;
        return 'https://tse' + sub + '.mm.bing.net/th?q=' + encodeURIComponent(query + (suffix === undefined ? ' ' + suffixWord(title) : suffix)) +
            '&w=' + w + '&h=' + h + '&c=7&rs=1&p=0';
    }

    function probe(url, timeoutMs, minW, minH) {
        return new Promise(resolve => {
            if (!url) { resolve(''); return; }
            let done = false;
            const finish = v => { if (!done) { done = true; resolve(v); } };
            const timer = setTimeout(() => finish(''), timeoutMs);
            const img = new Image();
            img.referrerPolicy = 'no-referrer';
            img.onload = () => { clearTimeout(timer); finish(img.naturalWidth >= minW && img.naturalHeight >= minH ? url : ''); };
            img.onerror = () => { clearTimeout(timer); finish(''); };
            img.src = url;
        });
    }

    // Ayırt edicilik puanı: cümle ortasındaki büyük harfli kelimeler (özel isim) + özetten gelen özel isimler = 1 puan; rakam = 0,5.
    // Küçük harfli genel başlıklar ("Borçla dönen hayat, baskıyla geçen mesai") puan alamaz; Bing bunlara rastgele görsel döndürür.
    function hasAnchors(title, extras) {
        const raw = String(title || '').replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean);
        if (!/[a-zçğıöşü]/.test(raw.join(' '))) return true;   // TAMAMI BÜYÜK HARF başlıkta ayrım yapılamaz
        const names = new Map();
        raw.forEach((w, i) => {
            const c = w.replace(/^["'“”‘’(]+/, '');
            const base = c.split(/['’]/)[0].replace(/[^\p{L}\p{N}]/gu, '');
            const sentStart = i === 0 || /[:;.!?…\-–—]$/.test(raw[i - 1]);   // cümle/alt başlık başı: büyük harf özel isim anlamına gelmez
            const hasSuffix = /['’]/.test(c);                                 // "Mut'ta": ek alan kelime özel isimdir
            if (base.length >= 3 && /^[A-ZÇĞİÖŞÜ]/.test(c) && (!sentStart || hasSuffix) && !STOP.has(base.toLocaleLowerCase('tr'))) names.add(base.toLocaleLowerCase('tr'));
        });
        extras.forEach(e => names.add(String(e).toLocaleLowerCase('tr')));
        const nums = /\d/.test(title) ? 0.5 : 0;
        return names.size + nums >= 1.5;
    }


    // Görselde büyük yazı/afiş var mı? Pikseller okunabilirse true = yazılı, false = temiz; okunamazsa null.
    // Okuma önce doğrudan (CORS), olmazsa Worker'ın küçük görsel proxy'si (/img) üzerinden denenir.
    function loadImg(src, cors) {
        return new Promise(resolve => {
            const img = new Image(); if (cors) img.crossOrigin = 'anonymous'; img.referrerPolicy = 'no-referrer';
            const t = setTimeout(() => resolve(null), 2500);
            img.onerror = () => { clearTimeout(t); resolve(null); };
            img.onload = () => { clearTimeout(t); resolve(img); };
            img.src = src;
        });
    }
    function analyzeImg(img) {
        const W = 128, H = 72, c = document.createElement('canvas'); c.width = W; c.height = H;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H);
        const d = x.getImageData(0, 0, W, H).data, L = i => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
        let edges = 0, hot = 0, n = 0;
        for (let y = 0; y < H; y++) {
            let re = 0;
            for (let xx = 1; xx < W; xx++) { const i = (y * W + xx) * 4; if (Math.abs(L(i) - L(i - 4)) > 60) re++; }   // sert açık/koyu geçiş: harf kenarı
            edges += re; n += W - 1; if (re / (W - 1) > 0.12) hot++;                                                    // çok kenarlı satır: yazı satırı
        }
        return edges / n > 0.08 || hot >= 4;
    }
    async function textyScore(url) {
        const img = await loadImg(url, true);
        if (img) { try { return analyzeImg(img); } catch (e) {} }
        try {
            const wb = (typeof workerBase === 'function') ? workerBase() : '';
            if (wb && /^https:\/\/(tse\d\.mm\.bing\.net|th\.bing\.com|encrypted-tbn\d\.gstatic\.com)\//.test(url)) {
                const r = await fetchWithTimeout(wb + '/img?url=' + encodeURIComponent(url), 5000);
                if (r.ok) {
                    const b = await r.blob();
                    if (/^image\//.test(b.type)) { const ou = URL.createObjectURL(b); try { const im = await loadImg(ou, false); if (im) return analyzeImg(im); } finally { URL.revokeObjectURL(ou); } }
                }
            }
        } catch (e) {}
        return null;
    }
    window.cardPhotoTexty = textyScore; window.cardPhotoStrong = strongNames;


    // Güçlü özel isim sayısı: Her kelimesi büyük harfle başlayan "Başlık Biçimi" başlıklarda büyük harf özel isim kanıtı değildir.
    // Kanıt: ek alan isim (HABAŞ'ta, Rize'de), BÜYÜK HARF kısaltma, ya da başlık biçimi değilse cümle ortasındaki büyük harfli kelime.
    function strongNames(title) { return strongList(title).length; }
    function strongList(title) {
        const raw = String(title || '').replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean);
        const long = raw.filter(w => w.replace(/[^\p{L}]/gu, '').length >= 3);
        const caps = long.filter(w => /^["'“‘(]*[A-ZÇĞİÖŞÜ]/.test(w)).length;
        const titleCase = long.length >= 3 && caps / long.length > 0.6;
        const allCaps = !/[a-zçğıöşü]/.test(raw.join(' '));
        if (allCaps) return [];                                  // tamamı büyük harf: ayrım yapılamaz
        const shout = raw.filter(w => { const b = w.replace(/[^\p{L}]/gu, ''); return b.length >= 3 && b === b.toLocaleUpperCase('tr'); }).length > 2;   // 3+ BÜYÜK HARFLİ kelime = vurgu, kısaltma değil
        const names = new Map();
        raw.forEach((w, i) => {
            const c = w.replace(/^["'“‘(]+/, ''), base = c.split(/['’]/)[0].replace(/[^\p{L}\p{N}]/gu, '');
            if (base.length < 3 || !/^[A-ZÇĞİÖŞÜ]/.test(c)) return;
            const suffix = /['’]/.test(c), abbr = !shout && base.length >= 3 && base === base.toLocaleUpperCase('tr') && /\p{L}/u.test(base);
            const sentStart = i === 0 || /[:;.!?…\-–—]$/.test(raw[i - 1]);
            if (shout && base === base.toLocaleUpperCase('tr') && !suffix) return;
            if (suffix || abbr || (!titleCase && !sentStart)) names.set(base.toLocaleLowerCase('tr'), base);
        });
        return [...names.values()];
    }


    // Çok genel, konuya ilişkin görsel sorguları (özel kişi/yer içermez)
    const TOPICS = [
        [/maden|kömür|linyit/, 'maden ocağı madencilik'], [/deprem|artçı|zelzele/, 'deprem enkaz arama kurtarma'], [/yangın|alev|itfaiye/, 'itfaiye yangın söndürme'],
        [/sel|su baskın|fırtına|yağış|hava durumu|kar yağ|don/, 'yağmurlu hava şehir'], [/kaza|çarpış|devril|otoyol|trafik/, 'karayolu trafik'], [/uçak|havalimanı|thy|havayolu/, 'uçak havalimanı'],
        [/dolar|euro|borsa|enflasyon|faiz|merkez bankası|ekonomi|zam|maaş|asgari ücret|emekli/, 'ekonomi finans para'], [/altın|gümüş|ons/, 'altın külçe'], [/akaryakıt|benzin|motorin|petrol|doğalgaz|elektrik|enerji/, 'enerji petrol rafineri'],
        [/seçim|oy|sandık|meclis|parti|milletvekili|bakan|cumhurbaşkan|hükümet|kanun|yasa/, 'meclis binası ankara'], [/mahkeme|dava|tutuklan|gözaltı|soruşturma|hakim|savcı|adliye|yargı/, 'adliye adalet terazisi'],
        [/polis|operasyon|jandarma|suç|cinayet|hırsız|dolandırıc/, 'polis aracı'], [/futbol|maç|lig|gol|teknik direktör|şampiyon|kupa|transfer/, 'futbol stadyumu'], [/basketbol|voleybol|olimpiyat|atlet|spor/, 'spor salonu'],
        [/hastane|doktor|sağlık|ameliyat|grip|aşı|ilaç|salgın/, 'hastane sağlık'], [/okul|öğrenci|üniversite|sınav|eğitim|öğretmen|yök|meb/, 'okul sınıf eğitim'],
        [/yapay zeka|teknoloji|telefon|iphone|yazılım|bilgisayar|siber|uygulama|robot|uzay|roket/, 'teknoloji bilgisayar'], [/savaş|çatışma|ordu|asker|füze|saldırı|ateşkes/, 'bayrak gökyüzü'],
        [/tarım|çiftçi|hasat|buğday|zeytin|hayvan|çay|fındık/, 'tarla tarım'], [/turizm|otel|tatil|plaj|turist/, 'sahil tatil'], [/film|dizi|sinema|oyuncu|konser|müzik|sanat|ödül/, 'sinema salonu'],
        [/inşaat|konut|kira|tapu|müteahhit|bina/, 'inşaat şantiyesi'], [/işçi|iş kazası|grev|sendika|çalışma/, 'fabrika işçiler'], [/aile|çocuk/, 'aile']
    ];
    function topicQuery(art) {
        const t = (String(art.title || '') + ' ' + String(art.description || '').slice(0, 200)).toLocaleLowerCase('tr');
        for (const [re, q] of TOPICS) if (re.test(t)) return q;
        return '';
    }

    // Hiçbir ağ görseli bulunamazsa: konuya göre çizilmiş, çevrimdışı, her zaman çalışan görsel (emoji + degrade)
    const EMO = { 'maden ocağı madencilik': '⛏️', 'deprem enkaz arama kurtarma': '🏚️', 'itfaiye yangın söndürme': '🔥', 'yağmurlu hava şehir': '🌧️', 'karayolu trafik': '🚗', 'uçak havalimanı': '✈️', 'ekonomi finans para': '💹', 'altın külçe': '🪙',
        'enerji petrol rafineri': '⛽', 'meclis binası ankara': '🏛️', 'adliye adalet terazisi': '⚖️', 'polis aracı': '🚓', 'futbol stadyumu': '⚽', 'spor salonu': '🏅', 'hastane sağlık': '🏥', 'okul sınıf eğitim': '🎓', 'teknoloji bilgisayar': '💻',
        'bayrak gökyüzü': '🌐', 'tarla tarım': '🌾', 'sahil tatil': '🏖️', 'sinema salonu': '🎬', 'inşaat şantiyesi': '🏗️', 'fabrika işçiler': '🏭', 'aile': '👪' };
    const GRAD = [['#1e3a8a', '#7c3aed'], ['#0f766e', '#1d4ed8'], ['#9d174d', '#4338ca'], ['#b45309', '#be123c'], ['#065f46', '#0e7490'], ['#4c1d95', '#be185d'], ['#1e40af', '#0891b2']];
    function localArt(art) {
        const tq = topicQuery(art), emo = EMO[tq] || '📰', g = GRAD[hashInt(tq || art.source || art.title) % GRAD.length];
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + g[0] + '"/><stop offset="1" stop-color="' + g[1] + '"/></linearGradient></defs>' +
            '<rect width="800" height="450" fill="url(#g)"/><circle cx="650" cy="80" r="170" fill="#fff" fill-opacity=".07"/><circle cx="120" cy="420" r="150" fill="#fff" fill-opacity=".06"/>' +
            '<text x="400" y="270" font-size="170" text-anchor="middle" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif">' + emo + '</text></svg>';
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    const KIND = new Map();       // görsel adresi -> 'name' | 'generic'

    // Aday sırası (hepsi doğrudan görsel adresi; proxy kullanılmaz, okuma modunun indirmelerini yavaşlatmaz):
    //   1) başlık + özetten özel isimler   2) yalnızca başlık (kısaltılmış arama yok: genel sorgu alakasız sonuç getirir)

    // Arama motoru sayfalarından (Bing Görseller, Google Görseller) adayları çek: Worker/proxy yarışıyla; hangisi çalışırsa o
    const tmo = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(''), ms))]);
    async function scrapeCandidates(q) {
        if (typeof fetchHtmlRace !== 'function') return [];
        const enc = encodeURIComponent(q), out = [], seen = new Set();
        const add = u => { u = String(u || '').replace(/&amp;/g, '&'); if (/^https:/.test(u) && !seen.has(u) && out.length < 14) { seen.add(u); out.push(u); } };
        const bing = (async () => {
            const html = await tmo(fetchHtmlRace('https://www.bing.com/images/search?q=' + enc + '&qft=+filterui:photo-photo&form=IRFLTR&first=1&setlang=tr&cc=TR'), 7000);
            const re = /\sm="(\{[^"]*\})"/g; let m;
            while ((m = re.exec(html || ''))) { try { const j = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')); if (j.turl) add(j.turl); } catch (e) {} }
        })().catch(() => {});
        const goog = (async () => {
            const html = await tmo(fetchHtmlRace('https://www.google.com/search?q=' + enc + '&tbm=isch&gbv=1&hl=tr'), 7000);
            const re = /https:\/\/encrypted-tbn\d\.gstatic\.com\/images\?q=tbn:[A-Za-z0-9_\-]+/g; let m;
            while ((m = re.exec(html || ''))) add(m[0]);
        })().catch(() => {});
        await Promise.race([Promise.all([bing, goog]), new Promise(r => setTimeout(r, 8000))]);
        return out;
    }
    // Adaylardan ilk uygun olanı seç: yazısız doğrulanmış > (izin varsa) doğrulanamayan
    async function viaSearch(q, kind, requireClean) {
        try {
            const cands = await scrapeCandidates(q); let unv = '';
            for (const u of cands.slice(0, 8)) {
                const ok = await probe(u, 3000, 150, 80); if (!ok) continue;
                const tx = await textyScore(ok);
                if (tx === false) { if (kind) KIND.set(ok, kind); return ok; }
                if (tx === null && !requireClean && !unv) unv = ok;
            }
            if (unv) { if (kind) KIND.set(unv, kind); return unv; }
        } catch (e) {}
        return '';
    }

    async function findPhoto(art) {
        const key = art.link || art.title || '';
        const sib = window.gdSiblingImage ? window.gdSiblingImage(art) : '';   // aynı olaya ait, aynı saatlerdeki başka haberin fotoğrafı: yazı olsa da güvenilir
        if (sib) { const okS = await probe(sib, 3000, 200, 100); if (okS) return okS; }
        const title = cleanTitleOf(art.title);
        const tw = toWords(title).slice(0, 7);
        const base = tw.join(' ');
        if (base.length < 5) return '';
        const extras = summaryExtras(art.description, tw);
        // Doğrulanmış haber fotoğrafı ile yedek (isim/genel konu) görsel AYNI ANDA aranır: toplam süre ikisinin toplamı değil, uzun olanı kadar
        const verifyP = (async () => {
        // 2) Haber aramasından doğrulama: başlığı benzer + zamanı yakın (±6 sa) bir sonucun fotoğrafı (yazı olabilir, aynı habere ait)
        if (window.wsFetchRaw && window.gdKeyShared) {
            try {
                const res = await Promise.race([window.wsFetchRaw(tw.slice(0, 9).join(' '), '7d'), new Promise(r => setTimeout(() => r([]), 3500))]);
                for (const r of (res || [])) {
                    if (!r || !r.image || r.isDefaultImage || r.image.length > 500 || /favicon|logo|1x1|pixel|placeholder|default/i.test(r.image)) continue;
                    if (isFinite(r.timestamp) && isFinite(art.timestamp) && Math.abs(r.timestamp - art.timestamp) > 6 * 3600000) continue;
                    const s = window.gdKeyShared(art.title, r.title); if (s.n < s.need) continue;
                    const okN = await probe(r.image, 3000, 200, 100); if (okN) return okN;
                }
            } catch (e) {}
        }
            return '';
        })().catch(() => '');
        const fallbackP = (async () => {
        // 3) Görsel arama: yalnızca başlıkta en az 2 güçlü özel isim varsa ve görsel yazısızsa. Genel başlıklara Bing rastgele (ünlü) fotoğraf döndürür.
        const strong = strongNames(title) + extras.length >= 2 && hasAnchors(title, extras);
        if (!strong) {
            // 4) Başlıkta tek bir güçlü isim varsa: yalnızca isme ait yazısız görsel
            const nm = strongList(title).slice(0, 3);
            if (nm.length) { const u = bingThumb(nm.join(' '), key, 800, 450, title, ''); const ok = await probe(u, 3000, 200, 100); if (ok && (await textyScore(ok)) !== true) { KIND.set(ok, 'name'); return ok; } const sN = await viaSearch(nm.join(' '), 'name', false); if (sN) return sN; }
            // 5) Son çare: konuya ilişkin çok genel, yazısız görsel (kişi/yer belirtmeden)
            const tq = topicQuery(art);
            if (tq) { const u = bingThumb(tq, key, 800, 450, title, ' fotoğraf'); const ok = await probe(u, 3000, 200, 100); if (ok && (await textyScore(ok)) !== true) { KIND.set(ok, 'generic'); return ok; } const sG = await viaSearch(tq + ' fotoğraf', 'generic', false); if (sG) return sG; }
            return '';
        }

        const queries = [];
        if (extras.length) queries.push(base + ' ' + extras.join(' '));
        queries.push(base);

        for (const q of queries) {
            const ok = await probe(bingThumb(q, key, 800, 450, title), 3000, 200, 100);
            if (!ok) continue;
            // Arama sonucu görselde alakasız yazı/afiş olabilir: yalnızca temiz fotoğraf kabul edilir (doğrulanamıyorsa da kabul edilmez)
            if ((await textyScore(ok)) === false) return ok;
        }
        { const sT = await viaSearch(base + (extras.length ? ' ' + extras.join(' ') : ''), '', true); if (sT) return sT; }   // başlıkla Bing/Google Görseller: yalnızca yazısız doğrulananlar
        const tq2 = topicQuery(art);
        if (tq2) { const ok = await probe(bingThumb(tq2, key, 800, 450, title, ' fotoğraf'), 3000, 200, 100); if (ok && (await textyScore(ok)) !== true) { KIND.set(ok, 'generic'); return ok; } const sG2 = await viaSearch(tq2 + ' fotoğraf', 'generic', false); if (sG2) return sG2; }
        return '';
        })().catch(() => '');
        return (await verifyP) || (await fallbackP);
    }


    function applyLocalNow(job) {
        const w = job && job.imgWrap; if (!w || w.dataset.local === '1') return;
        if (w.getAttribute('data-default-img') !== 'true' && !job.broken) return;
        const lu = localArt(job.art); KIND.set(lu, 'local'); applyPhoto(w, lu);
    }
    function applyPhoto(imgWrap, url) {
        if (!imgWrap || !url) return;
        // Uygulamanın kendi çizimi yerindeyse: yeni görsel tamamen inene kadar çizim kalsın, sonra yumuşakça değişsin
        if (imgWrap.dataset.local === '1' && KIND.get(url) !== 'local') {
            const pre = new Image(); pre.referrerPolicy = 'no-referrer';
            pre.onload = () => doApply(imgWrap, url); pre.onerror = () => {}; pre.src = url; return;
        }
        doApply(imgWrap, url);
    }
    function doApply(imgWrap, url) {
        imgWrap.querySelectorAll('img.fallback-logo').forEach(x => x.remove());
        let main = imgWrap.querySelector('img.main-img');
        if (!main) {
            main = document.createElement('img');
            main.className = 'main-img';
            imgWrap.appendChild(main);
        }
        main.removeAttribute('onerror');
        main.onerror = null;
        main.referrerPolicy = 'no-referrer';
        main.style.display = '';
        main.style.opacity = 0;
        main.onload = () => { main.style.opacity = 1; imgWrap.classList.remove('img-skeleton'); };
        main.src = url;
        if (KIND.get(url) === 'local') imgWrap.dataset.local = '1'; else delete imgWrap.dataset.local;
        imgWrap.removeAttribute('data-default-img');
        { const kd = KIND.get(url) || KIND_PRE[url]; imgWrap.setAttribute('data-headline-photo', kd === 'generic' ? '2' : kd === 'name' ? '3' : kd === 'local' ? '4' : '1'); }
    }

    async function runJob(job) {
        if (job.wrapper && !job.wrapper.isConnected) return;
        const key = job.art.link || job.art.title || '';
        let url = CACHE.get(key);
        if (url === undefined) {
            let p = INFLIGHT.get(key);
            if (!p) {
                p = findPhoto(job.art);
                INFLIGHT.set(key, p);
                p.then(() => INFLIGHT.delete(key), () => INFLIGHT.delete(key));
            }
            try { url = await p; } catch (e) { url = ''; }
            if (CACHE.size > 600) CACHE.clear();
            CACHE.set(key, url || ''); if (url) persist();
        }
        const live = job.wrapper && job.wrapper.isConnected;
        if (url && live) { if (job.hold && !job.wrapper.__cpReady) applyHeld(job, url); else applyPhoto(job.imgWrap, url); }
        else if (live) { applyLocalNow(job); markReady(job); }   // bulunamadı: konu çizimi kalır
    }

    // Kart tutma: görseli olmayan kart, görseli bulunana (ya da en çok 4 sn) kadar ekrana düşmez; kartlar sırayla açılır
    function flushHold() {
        const grid = document.getElementById('newsGrid'); if (!grid) return;
        for (const w of Array.from(grid.children)) {
            if (!w.classList.contains('cp-hold')) continue;
            if (!w.__cpReady) break;
            w.classList.remove('cp-hold');
        }
    }
    function markReady(job) {
        if (!job || !job.hold || !job.wrapper) return;
        job.wrapper.__cpReady = true; flushHold();
    }
    function applyHeld(job, url) {
        const pre = new Image(); pre.referrerPolicy = 'no-referrer'; let done = false;
        const fin = ok => { if (done) return; done = true; if (ok) doApply(job.imgWrap, url); else applyLocalNow(job); markReady(job); };
        pre.onload = () => fin(true); pre.onerror = () => fin(false); pre.src = url;
    }
    function holdCard(job, needs) {
        const w = job.wrapper; w.classList.add('cp-hold'); job.hold = true;
        if (!needs) { w.__cpReady = true; setTimeout(flushHold, 0); return; }
        setTimeout(() => markReady(job), 4000);   // en çok 4 sn bekle
    }

    function pump() {
        while (active < MAX_ACTIVE && QUEUE.length) {
            const job = QUEUE.shift();
            active++;
            runJob(job).catch(() => {}).then(() => { active--; pump(); });
        }
    }

    function enqueue(job) { QUEUE.push(job); pump(); }

    const io = ('IntersectionObserver' in window) ? new IntersectionObserver(entries => {
        entries.forEach(en => {
            if (!en.isIntersecting) return;
            io.unobserve(en.target);
            const job = PENDING.get(en.target);
            PENDING.delete(en.target);
            if (job && enabled()) enqueue(job);
        });
    }, { rootMargin: '1400px 0px' }) : null;

    function watch(job) {
        if (job.watching) return;
        job.watching = true;
        const key = job.art.link || job.art.title || '';
        const cached = CACHE.get(key);
        if (cached) { if (job.hold) applyHeld(job, cached); else applyPhoto(job.imgWrap, cached); return; }
        applyLocalNow(job);                              // arama sürerken uygulamanın kendi çizimi hemen görünsün
        if (cached === '') { markReady(job); return; }   // daha önce arandı, bulunamadı: konu çizimi
        if (!io || job.hold) { enqueue(job); return; }
        PENDING.set(job.wrapper, job);
        io.observe(job.wrapper);
    }

    // Sıradaki kartlar için ekrana gelmeden hazırlık: görseli olmayanlara arama (önbelleğe), olanlara görseli önceden indir
    let preImgs = 0;
    window.cardPhotoPrefetch = function (arts) {
        try {
            if (window.IS_TV || !enabled() || !arts) return;
            arts.forEach(art => {
                if (!art) return;
                if (art.image && !looksLikePlaceholder(art.image)) {
                    if (preImgs < 400 && !art.__pre) { art.__pre = 1; preImgs++; const im = new Image(); im.referrerPolicy = 'no-referrer'; im.decoding = 'async'; im.src = art.image; }
                    return;
                }
                const key = art.link || art.title || ''; if (CACHE.has(key) || INFLIGHT.has(key)) return;
                QUEUE.push({ art, prefetch: true }); pump();
            });
        } catch (e) {}
    };

    function looksLikePlaceholder(u) {
        return /favicon|1x1|pixel\.|spacer|blank\.(gif|png)|placeholder|no[-_]?image|default[-_]?(image|img|thumb)/i.test(String(u || ''));
    }

    // ui.js her kartı oluşturduktan sonra çağırır
    window.cardPhotoHook = function (wrapper, art) {
        try {
            if (window.IS_TV || !enabled() || !wrapper || !art) return;
            const imgWrap = wrapper.querySelector('.card-img-wrapper');
            if (!imgWrap) return;
            const job = { wrapper, art, imgWrap, watching: false };
            const main = imgWrap.querySelector('img.main-img');
            const photoless = !main || !art.image || looksLikePlaceholder(art.image);
            const prev = wrapper.previousElementSibling;
            if (photoless || (prev && prev.classList.contains('cp-hold'))) holdCard(job, photoless);
            if (photoless) { watch(job); return; }
            main.addEventListener('error', () => { job.broken = true; job.watching = false; watch(job); }, { once: true });
            main.addEventListener('load', () => {
                if (main.naturalWidth < 140 || main.naturalHeight < 80) { job.broken = true; job.watching = false; watch(job); }   // Google Haberler ikonu gibi küçük görseller
            }, { once: true });
        } catch (e) {}
    };

    function refreshButtons() {
        const on = enabled();
        document.querySelectorAll('#cardPhotoBtns .vm-btn').forEach(el => el.classList.toggle('active', (el.dataset.mode === 'on') === on));
    }

    // Ayarlar'daki Açık/Kapalı düğmeleri
    window.setCardPhotoFind = function (mode) {
        try { localStorage.setItem('cardPhotoFind', mode === 'off' ? 'off' : 'on'); } catch (e) {}
        refreshButtons();
        if (mode === 'off') {
            QUEUE.length = 0;
            if (typeof showToastGlobal === 'function') showToastGlobal('🖼️ Fotoğraf arama kapalı', 1500);
            return;
        }
        if (typeof showToastGlobal === 'function') showToastGlobal('🖼️ Fotoğrafı olmayan haberlere görsel aranacak', 1800);
        // Ekrandaki fotoğrafsız kartları hemen tara
        try {
            const list = (typeof filteredArticles !== 'undefined' && filteredArticles) || [];
            document.querySelectorAll('#newsGrid .swipe-wrapper').forEach(w => {
                const imgWrap = w.querySelector('.card-img-wrapper');
                if (!imgWrap || imgWrap.getAttribute('data-default-img') !== 'true') return;
                const art = list.find(a => a.link === w.dataset.link);
                if (art) window.cardPhotoHook(w, art);
            });
        } catch (e) {}
    };

    refreshButtons();
})();

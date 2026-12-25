// reader.js v3 — okuma modu: reklamsız metin çıkarma (eski openModal'ın yerine geçer)
let readerToken = 0;
const originalState = { art: null, loaded: false, html: null, link: null };
const READER_CACHE = new Map();
window.READER_CACHE = READER_CACHE;
try { localStorage.removeItem('readerCacheV1'); (JSON.parse(localStorage.getItem('readerCacheV3')) || []).forEach(([k, v]) => READER_CACHE.set(k, v)); } catch (e) {}
const $id = id => document.getElementById(id);

function persistReaderCache() {
    try { localStorage.setItem('readerCacheV3', JSON.stringify([...READER_CACHE.entries()].slice(-30))); } catch (e) {}
}

// ---------- Yardımcılar ----------
function decodeGoogleNewsUrl(link) {
    try {
        const m = link.match(/articles\/([^?#/]+)/);
        if (!m) return null;
        let b = m[1].replace(/-/g, '+').replace(/_/g, '/');
        while (b.length % 4) b += '=';
        const hit = atob(b).match(/https?:\/\/[^\s\x00-\x1f"<>\x7f-\xff]+/);
        return hit && !/google\./.test(hit[0]) ? hit[0] : null;
    } catch (e) { return null; }
}


// ---------- Google News: gerçek yayıncı adresini bulma ----------
const gnCache = (() => { try { return JSON.parse(localStorage.getItem('gnResolveV1')) || {}; } catch (e) { return {}; } })();
function gnId(link) { const m = (link || '').match(/articles\/([^?#/]+)/); return m ? m[1] : null; }
function gnRemember(id, url) {
    gnCache[id] = url;
    const keys = Object.keys(gnCache);
    if (keys.length > 300) delete gnCache[keys[0]];
    try { localStorage.setItem('gnResolveV1', JSON.stringify(gnCache)); } catch (e) {}
    return url;
}
// Google'ın batchexecute yanıtından adresi çıkarır (saf fonksiyon; JSON bozulursa regex yedeği)
function parseGnBatch(text) {
    const ok = u => (/^https?:\/\//.test(u) && !/google\./.test(u)) ? u : null;
    try {
        const arr = JSON.parse(text.split('\n\n')[1]);
        const u = ok(JSON.parse(arr[0][2])[1]);
        if (u) return u;
    } catch (e) {}
    const m = text.match(/garturlres[^h]{0,12}(https?:(?:\\\\u003d|\\\\u0026|\\\\\/|\\\/|[^"\\\s])+)/);
    if (m) return ok(m[1].replace(/\\+u003d/g, '=').replace(/\\+u0026/g, '&').replace(/\\+\//g, '/'));
    return null;
}

// ---------- Yayıncı sitesini arama motoruyla bulma (Google linki çözülemezse son çare) ----------
const trNorm = s => (s || '').toLowerCase().replace(/[ıİ]/g, 'i').replace(/[^a-z0-9ğüşöçâîû\s]/gi, ' ').replace(/\s+/g, ' ').trim();
const PUB_DOMAINS = {
    'hürriyet':'hurriyet.com.tr','sözcü':'sozcu.com.tr','habertürk':'haberturk.com','cnn türk':'cnnturk.com','ntv':'ntv.com.tr','milliyet':'milliyet.com.tr',
    'cumhuriyet':'cumhuriyet.com.tr','birgün':'birgun.net','evrensel':'evrensel.net','t24':'t24.com.tr','sabah':'sabah.com.tr','yeni şafak':'yenisafak.com',
    'trt haber':'trthaber.com','anadolu ajansı':'aa.com.tr','diken':'diken.com.tr','medyascope':'medyascope.tv','bianet':'bianet.org','dünya':'dunya.com',
    'ekonomim':'ekonomim.com','haber7':'haber7.com','takvim':'takvim.com.tr','star':'star.com.tr','akşam':'aksam.com.tr','yeni akit':'yeniakit.com.tr',
    'karar':'karar.com','halk tv':'halktv.com.tr','tele1':'tele1.com.tr','euronews':'tr.euronews.com','dw':'dw.com','independent türkçe':'indyturk.com',
    'gazete duvar':'gazeteduvar.com.tr','ensonhaber':'ensonhaber.com','internet haber':'internethaber.com','fanatik':'fanatik.com.tr','fotomaç':'fotomac.com.tr',
    'sporx':'sporx.com','a haber':'ahaber.com.tr','haberler.com':'haberler.com','mynet':'mynet.com','cnn türk':'cnnturk.com','bbc türkçe':'bbc.com','sputnik türkiye':'anlatilaninotesi.com.tr'
};
let PUB_DOMAINS_N = null;
// Yayıncı adresi: önce RSS'teki <source url>, yoksa başlığın sonundaki " - Evrensel.net" / " - Habertürk" ekinden
function artDomain(art) {
    try { if (art && art.pubUrl) return new URL(art.pubUrl).hostname.replace(/^www\./, ''); } catch (e) {}
    const pub = ((art && art.title) ? gnSplitTitle(art.title).pub : '').trim();
    if (!pub) return '';
    const low = pub.toLowerCase();
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(low)) return low.replace(/^www\./, '');
    if (!PUB_DOMAINS_N) { PUB_DOMAINS_N = {}; Object.keys(PUB_DOMAINS).forEach(k => { PUB_DOMAINS_N[trNorm(k)] = PUB_DOMAINS[k]; }); }
    return PUB_DOMAINS_N[trNorm(pub)] || '';
}
function gnSplitTitle(title) {
    const i = title.lastIndexOf(' - ');
    return i > 10 ? { clean: title.slice(0, i).trim(), pub: title.slice(i + 3).trim() } : { clean: title.trim(), pub: '' };
}
function titleOverlap(a, b) {
    const A = new Set(trNorm(a).split(' ').filter(w => w.length > 2)), B = new Set(trNorm(b).split(' ').filter(w => w.length > 2));
    if (!A.size) return 0;
    let n = 0; A.forEach(w => { if (B.has(w)) n++; });
    return n / A.size;
}
function pickSearchResults(cands, clean, domain, pub) {
    const bad = /(^|\.)(google|bing|duckduckgo|microsoft|facebook|twitter|x|youtube|instagram|wikipedia)\./i;
    const pubKey = trNorm(pub).replace(/\s/g, '').replace(/(net|com|org|tr)$/g, '');
    const scored = [], seen = new Set();
    for (const c of cands) {
        let host = ''; try { host = new URL(c.href).hostname.replace(/^www\./, ''); } catch (e) { continue; }
        if (bad.test(host + '.')) continue;
        if (domain && !(host === domain || host.endsWith('.' + domain))) continue;
        if (!domain && pubKey.length > 3 && !host.replace(/[^a-z0-9]/g, '').includes(pubKey)) continue;
        if (seen.has(c.href)) continue; seen.add(c.href);
        const sc = titleOverlap(clean, c.text);
        if (sc >= 0.5) scored.push({ href: c.href, sc, date: c.date || 0 });   // başlık yeterince benzemiyorsa yanlış habere gitmeyelim
    }
    return scored.sort((a, b) => b.sc - a.sc).slice(0, 3);
}
function pickSearchResult(cands, clean, domain, pub) { const l = pickSearchResults(cands, clean, domain, pub); return l.length ? l[0].href : null; }

// ---------- Tarih doğrulaması: aynı başlıklı başka günün haberi açılmasın ----------
const DATE_TOL_MS = 3 * 864e5;   // Google'ın indeksleme gecikmesi / saat dilimi payı
function pageDate(html) {
    const h = String(html || '').slice(0, 200000);
    const pats = [
        /<meta[^>]+(?:property|name|itemprop)=["'](?:article:published_time|og:published_time|datePublished|date|pubdate|publishdate|publish-date|dc\.date|DC\.date\.issued|parsely-pub-date)["'][^>]*content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name|itemprop)=["'](?:article:published_time|og:published_time|datePublished|date|pubdate|publishdate|publish-date)["']/i,
        /"datePublished"\s*:\s*"([^"]+)"/i,
        /<time[^>]+datetime=["']([^"']+)["']/i
    ];
    for (const re of pats) {
        const m = re.exec(h);
        if (m) { const t = Date.parse(m[1]); if (t > 946684800000 && t < Date.now() + 864e5 * 2) return t; }
    }
    return 0;
}
// Adaylar başlık benzerliğine göre sıralı gelir. Kartın tarihi biliniyorsa yayın tarihi uyuşmayanlar elenir.
// Tarihi okunamayan aday reddedilmez (eski davranış korunur); doğrulama hata verirse ilk aday döner.
async function pickVerified(art, cands, clean, domain, pub) {
    const list = pickSearchResults(cands, clean, domain, pub);
    if (!list.length) return null;
    const ts = art && art.timestamp > 0 ? art.timestamp : 0;
    if (!ts) return list[0].href;
    try {
        const dates = await Promise.all(list.map(async c => {
            if (c.date) return c.date;
            try { return pageDate(await Promise.race([getHtmlShared(c.href), new Promise((_, r) => setTimeout(() => r(new Error('t')), 6000))])); }
            catch (e) { return 0; }
        }));
        let undated = null;
        for (let i = 0; i < list.length; i++) {
            if (!dates[i]) { if (!undated) undated = list[i].href; continue; }
            if (Math.abs(dates[i] - ts) <= DATE_TOL_MS) { gnT('tarih-doğrulama', 'OK', 0, list[i].href.replace(/^https?:\/\//, '').slice(0, 40)); return list[i].href; }
        }
        gnT('tarih-doğrulama', undated ? 'tarihsiz aday' : 'uyuşmadı', 0, list.length + ' aday');
        return undated;   // hepsinin tarihi okundu ve hiçbiri tutmadıysa null: yanlış günün haberini açmaktan iyidir
    } catch (e) { return list[0].href; }
}
async function searchPublisherUrl(art) {
    if (!art || !art.title) throw new Error('art yok');
    const { clean, pub } = gnSplitTitle(art.title);
    const domain = artDomain(art);
    const shortQ = clean.split(/\s+/).filter(w => w.length > 2).slice(0, 8).join(' ');   // uzun başlık + site: çoğu zaman 0 sonuç verir
    const q = domain ? `site:${domain} ${shortQ}` : `${shortQ} ${pub}`.trim();
    const ddg = async () => {
        const html = await fetchHtmlRace('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q));
        const d = new DOMParser().parseFromString(html, 'text/html');
        const c = [...d.querySelectorAll('a.result__a, a.result__url')].map(a => {
            let h = a.getAttribute('href') || '';
            const m = h.match(/[?&]uddg=([^&]+)/); if (m) h = decodeURIComponent(m[1]);
            if (h.startsWith('//')) h = 'https:' + h;
            return { href: h, text: a.textContent || '' };
        }).filter(x => /^https?:/.test(x.href));
        const hit = await pickVerified(art, c, clean, domain, pub);
        gnT('ddg-sayfa', c.length ? 'OK' : 'HATA', 0, html.length + ' bayt, ' + c.length + ' sonuç' + (c.length ? ' | ' + c.slice(0, 2).map(x => x.href.replace(/^https?:\/\//, '').slice(0, 28)).join(' ; ') : ' | ' + html.replace(/\s+/g, ' ').slice(0, 70)));
        if (!hit) throw new Error('ddg sonuç yok');
        return hit;
    };
    const bing = async () => {
        const html = await fetchHtmlRace('https://www.bing.com/search?setlang=tr&q=' + encodeURIComponent(q));
        const d = new DOMParser().parseFromString(html, 'text/html');
        const c = [...d.querySelectorAll('li.b_algo h2 a, #b_results h2 a')].map(a => {
            let h = a.getAttribute('href') || '';
            const m = h.match(/[?&]u=a1([^&]+)/);   // bing yönlendirmesi: base64
            if (m) { try { let b = m[1].replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; h = atob(b); } catch (e) {} }
            return { href: h, text: a.textContent || '' };
        }).filter(x => /^https?:/.test(x.href));
        const hit = await pickVerified(art, c, clean, domain, pub);
        gnT('bing-sayfa', c.length ? 'OK' : 'HATA', 0, html.length + ' bayt, ' + c.length + ' sonuç' + (c.length ? '' : ' | ' + html.replace(/\s+/g, ' ').slice(0, 70)));
        if (!hit) throw new Error('bing sonuç yok');
        return hit;
    };
    // Bing Haberler RSS: HTML kazımadan çok daha kararlı; her öğenin linkinde gerçek adres url= parametresiyle gelir
    const bingNews = async () => {
        const xml = await fetchHtmlRace('https://www.bing.com/news/search?format=rss&setlang=tr&q=' + encodeURIComponent(shortQ + (pub ? ' ' + pub : '')));
        const isHtml = /^\s*(<!doctype|<html)/i.test(xml);          // Bing çoğu zaman RSS yerine HTML sayfası döndürüyor
        const x = isHtml ? null : new DOMParser().parseFromString(xml, 'text/xml');
        const c = isHtml
            ? [...new DOMParser().parseFromString(xml, 'text/html').querySelectorAll('a.title, a[class*="title"][href^="http"]')].map(a => {
                let h = a.getAttribute('href') || '';
                if (/bing\.com\/news\/apiclick/i.test(h)) { try { h = new URL(h.replace(/&amp;/g, '&'), 'https://www.bing.com').searchParams.get('url') || h; } catch (e) {} }   // Bing yönlendirme adresinden gerçek haber adresini al
                return { href: h, text: a.textContent || '' };
            }).filter(i => /^https?:/.test(i.href) && !/bing\.com\/news\/apiclick/i.test(i.href))
            : [...x.getElementsByTagName('item')].map(n => {
            const t = (n.getElementsByTagName('title')[0] || {}).textContent || '';
            const l = ((n.getElementsByTagName('link')[0] || {}).textContent || '').trim();
            let h = l; try { h = new URL(l).searchParams.get('url') || l; } catch (e) {}
            const pd = Date.parse((n.getElementsByTagName('pubDate')[0] || {}).textContent || '') || 0;
            return { href: h, text: t, date: pd };
        }).filter(i => /^https?:/.test(i.href));
        const hit = await pickVerified(art, c, clean, domain, pub);
        gnT('bing-haber-sayfa', c.length ? 'OK' : 'HATA', 0, xml.length + ' bayt, ' + c.length + ' öğe' + (c.length ? ' | ' + c.slice(0, 2).map(x => x.href.replace(/^https?:\/\//, '').slice(0, 28)).join(' ; ') : ' | ' + xml.replace(/\s+/g, ' ').slice(0, 70)));
        if (!hit) throw new Error('bing-haber sonuç yok (' + c.length + ' öğe)');
        return hit;
    };
    return raceStaggered([tracedTask('ddg', 0, ddg), tracedTask('bing-haber-rss', 250, bingNews), tracedTask('bing', 1800, bing)]);
}

// Eski biçim yerelde çözülür; yeni (şifreli) biçim için birden çok yol yarıştırılır:
// 1) (varsa) kendi çözücü adresin  2) Google batchexecute (doğrudan + proxy'ler)  3) Jina (gerçek tarayıcı, yönlendirmeyi takip eder)
// Başarısız olursa null döner.

// ---------- Yayıncının kendi RSS'inden eşleştirme (arama motorundan hızlı ve proxy'ye az bağımlı) ----------
// Google RSS'indeki <source url> yayıncıyı verir. Yayıncının RSS'i (son ~30-50 haber) tek istekle indirilir,
// başlıktaki anlamlı kelime kökleriyle eşleştirilir; eşleşen haberin gerçek linki (ve varsa tam metni) alınır.
const PUB_FEED_MEM = {};
function pubFeedMap() { try { return JSON.parse(localStorage.getItem('pubFeeds') || '{}'); } catch (e) { return {}; } }
function pubFeedSave(m) { try { localStorage.setItem('pubFeeds', JSON.stringify(m)); } catch (e) {} }
const stemSet = s => new Set(trNorm(s).split(' ').filter(w => w.length > 3).map(w => w.slice(0, 5)));

function parseFeedItems(text) {
    const x = new DOMParser().parseFromString(text, 'text/xml');
    if (x.getElementsByTagName('parsererror').length) throw new Error('rss bozuk');
    const nodes = [...x.getElementsByTagName('item'), ...x.getElementsByTagName('entry')];
    const items = nodes.map(n => {
        const g = t => { const e = n.getElementsByTagName(t)[0]; return e ? (e.textContent || '') : ''; };
        let link = g('link').trim();
        if (!link) { const le = n.getElementsByTagName('link')[0]; link = le ? (le.getAttribute('href') || '') : ''; }
        const ce = n.getElementsByTagName('content:encoded')[0] || n.getElementsByTagName('encoded')[0] || n.getElementsByTagName('content')[0];
        return { title: g('title').trim(), link, html: ce ? (ce.textContent || '') : g('description'), date: Date.parse(g('pubDate') || g('published') || g('updated') || g('dc:date')) || 0 };
    }).filter(i => i.title && /^https?:/.test(i.link));
    if (!items.length) throw new Error('rss boş');
    return items;
}
function feedHtmlToParas(html) {
    if (!html) return [];
    const d = new DOMParser().parseFromString(html, 'text/html');
    let ps = [...d.querySelectorAll('p')].map(p => p.textContent.replace(/\s+/g, ' ').trim()).filter(t => t.length >= 30);
    if (ps.length < 2) ps = (d.body ? d.body.textContent : '').split(/\n+/).map(t => t.replace(/\s+/g, ' ').trim()).filter(t => t.length >= 30);
    return ps;
}
async function getPubItems(origin, dom) {
    const mem = PUB_FEED_MEM[dom];
    if (mem && Date.now() - mem.t < 300000) return mem.items;
    const map = pubFeedMap();
    if (map[dom] === 0 && Date.now() - (map[dom + '_t'] || 0) < 600000) throw new Error('rss yok (10 dk içinde denendi)');   // son 24 saatte denendi, yok
    const tryUrl = async (u) => parseFeedItems(await fetchHtmlRace(u));
    let items = null, used = typeof map[dom] === 'string' ? map[dom] : null;
    if (used) { try { items = await tryUrl(used); } catch (e) { used = null; } }
    if (!items) {
        const cands = [];
        try {
            const d = new DOMParser().parseFromString(await fetchHtmlRace(origin), 'text/html');
            [...d.querySelectorAll('link[rel~="alternate"][type*="rss"], link[rel~="alternate"][type*="atom"]')]
                .map(l => { try { return new URL(l.getAttribute('href'), origin).href; } catch (e) { return null; } })
                .filter(Boolean).sort((a, b) => a.length - b.length).forEach(u => cands.push(u));
        } catch (e) {}
        ['/rss', '/feed', '/rss.xml', '/feed.xml', '/rss/all', '/rss/haber.xml', '/rss/haberler', '/rss/son-dakika'].forEach(p => cands.push(origin + p));
        const uniq = [...new Set(cands)].slice(0, 9);
        try {
            const got = await raceStaggered(uniq.map((u, k) => ({ delay: k * 350, run: async () => ({ u, items: await tryUrl(u) }) })));
            items = got.items; used = got.u;
            gnT('rss-bulundu', 'OK', 0, used.replace(/^https?:\/\//, ''));
        } catch (e) { gnT('rss-aday', 'HATA', 0, uniq.length + ' adres denendi, RSS çıkmadı'); }
    }
    if (!items) { map[dom] = 0; map[dom + '_t'] = Date.now(); pubFeedSave(map); throw new Error('rss bulunamadı'); }
    map[dom] = used; delete map[dom + '_t']; pubFeedSave(map);
    PUB_FEED_MEM[dom] = { t: Date.now(), items };
    return items;
}
async function matchViaPublisherFeed(art) {
    if (!art || !art.title) throw new Error('yayıncı yok');
    const dom = artDomain(art);
    if (!dom) throw new Error('yayıncı alan adı bilinmiyor');
    const origin = art.pubUrl ? new URL(art.pubUrl).origin : 'https://' + dom;
    const items = await getPubItems(origin, dom);
    const S = stemSet(gnSplitTitle(art.title).clean);
    if (S.size < 2) throw new Error('başlık kısa');
    let best = null, bs = 0, bn = 0;
    for (const it of items) {
        const P = stemSet(it.title);
        let n = 0; S.forEach(w => { if (P.has(w)) n++; });
        const sc = n / S.size;
        if (art.timestamp > 0 && it.date && Math.abs(it.date - art.timestamp) > DATE_TOL_MS) continue;   // başka günün benzer başlıklı haberi
        if (sc > bs) { bs = sc; best = it; bn = n; }
    }
    if (!best || bs < 0.6 || bn < Math.min(3, S.size)) throw new Error('feed eşleşmedi');
    return { url: best.link, paras: feedHtmlToParas(best.html) };
}

// Tanı için adım adım iz (Ayarlar > Google çözüm tanısı)
window.GN_TRACE = [];
let gnTraceT0 = Date.now();
function gnT(step, status, ms, extra) { GN_TRACE.push({ at: Date.now() - gnTraceT0, step, status, ms, extra: String(extra == null ? '' : extra).slice(0, 90) }); if (GN_TRACE.length > 80) GN_TRACE.shift(); }
// ---------- Yol hafızası: hangi kaynak (site) için hangi yol işe yaradıysa onu hatırla ----------
// Anahtar: 'html:<site>' (sayfa indirme), 'ext:<site>' (metin çıkarma), 'gn' (Google Haberler adresi çözme).
// Kazanan yol hemen, diğerleri 0.6 sn sonra başlar. Bir yol üst üste başarısız olursa geri atılır; 30 dk sonra tekrar şans verilir.
const MEM_KEY = 'routeMem2';
let _mem = null;
function memLoad() { if (!_mem) { try { _mem = JSON.parse(localStorage.getItem(MEM_KEY) || '{}'); } catch (e) { _mem = {}; } } return _mem; }
let _memSyncT = null;
function memSave() { try { clearTimeout(_memSyncT); _memSyncT = setTimeout(() => { try { if (typeof syncToCloud === 'function') syncToCloud(); if (window.ghAutoPush) window.ghAutoPush(); } catch (e) {} }, 90000); } catch (e) {} try { const k = Object.keys(_mem); if (k.length > 150) k.slice(0, k.length - 150).forEach(x => delete _mem[x]); localStorage.setItem(MEM_KEY, JSON.stringify(_mem)); } catch (e) {} }
window.memMergeRemote = function (str) {   // buluttaki yol hafızasını yerelle birleştir (her giriş için daha yeni olan kalır)
    try {
        const rem = typeof str === 'string' ? JSON.parse(str) : str, m = memLoad();
        Object.keys(rem || {}).forEach(k => Object.keys(rem[k] || {}).forEach(n => {
            const a = ((m[k] = m[k] || {})[n]), b = rem[k][n];
            if (!a || Math.max(b.t || 0, b.ft || 0) > Math.max(a.t || 0, a.ft || 0)) m[k][n] = b;
        }));
        memSave();
    } catch (e) {}
};
function memSite(url) { try { return new URL(url).hostname.replace(/^(www|m|amp)\./, ''); } catch (e) { return 'x'; } }
function memEntry(key, name) { const m = memLoad(); return (m[key] || {})[name] || null; }
function memWin(key, name) { const m = memLoad(); const e = ((m[key] = m[key] || {})[name] = m[key][name] || { w: 0, f: 0 }); e.w++; e.f = 0; e.t = Date.now(); delete e.ft; memSave(); }
function memFail(key, name) { const m = memLoad(); const e = ((m[key] = m[key] || {})[name] = m[key][name] || { w: 0, f: 0 }); e.f++; e.ft = Date.now(); memSave(); }
function memRace(key, tasks) {   // tasks: [{ name, delay, run }]
    const now = Date.now();
    let best = null;
    tasks.forEach(t => {
        const e = memEntry(key, t.name);
        if (e && e.w > 0 && !(e.f >= 2 && now - (e.ft || 0) < 1800000) && now - (e.t || 0) < 14 * 86400000 && (!best || e.w > best.w)) best = { name: t.name, w: e.w };
    });
    let won = false;
    return raceStaggered(tasks.map(t => {
        const e = memEntry(key, t.name);
        let delay = t.delay;
        if (best) delay = t.name === best.name ? 0 : Math.max(delay, 600);
        if (e && e.f >= 3 && now - (e.ft || 0) < 1800000 && !(best && t.name === best.name)) delay += 2500;   // sürekli başarısız yol: son çare
        return { delay, run: async () => {
            try { const v = await t.run(); if (!won) { won = true; memWin(key, t.name); } return v; }
            catch (err) { if (!(err && /iptal/.test(err.message || ''))) memFail(key, t.name); throw err; }
        } };
    }));
}

function tracedTask(name, delay, run) {
    return { name, delay, run: async () => {
        const t = Date.now();
        try { const v = await run(); gnT(name, 'OK', Date.now() - t, v); return v; }
        catch (e) { gnT(name, 'HATA', Date.now() - t, e && e.message); throw e; }
    }};
}
const gnInflight = {};
function resolveGoogleNewsUrl(link, art) {
    const id = gnId(link);
    if (!id) return Promise.resolve(null);
    if (gnCache[id]) return Promise.resolve(gnCache[id]);
    if (!gnInflight[id]) gnInflight[id] = resolveGoogleNewsUrlRaw(link, art, id).finally(() => { delete gnInflight[id]; });
    return gnInflight[id];
}
async function resolveGoogleNewsUrlRaw(link, art, id) {
    gnTraceT0 = Date.now(); GN_TRACE.length = 0;
    gnT('başlangıç', '', 0, (workerBase() ? 'worker açık' : (workerDown() ? 'worker ulaşılamıyor' : 'worker yok')) + (art && art.pubUrl ? ' | yayıncı: ' + art.pubUrl : ' | pubUrl yok, başlıktan: ' + (artDomain(art) || 'BULUNAMADI')));
    const local = decodeGoogleNewsUrl(link);
    if (local) return gnRemember(id, local);
    const gUrl = `https://news.google.com/rss/articles/${id}`;
    const tasks = [];

    // 1) İsteğe bağlı: window.GN_RESOLVER_URL = 'https://senin-worker.workers.dev/?url=' (config.js'e eklenir)
    const resolverBase = workerBase() ? workerBase() + '/resolve?url=' : window.GN_RESOLVER_URL;
    if (resolverBase && !(window.__gnWorkerBad && Date.now() - window.__gnWorkerBad < 120000)) tasks.push(tracedTask('worker', 0, async () => {   // worker az önce Google imzasını alamadıysa aynı isteği tekrarlama
        const res = await fetchWithTimeout(resolverBase + encodeURIComponent(gUrl), 12000);
        if (!res.ok) throw new Error('http');
        const j = await res.json();
        if (!j.url || /google\./.test(j.url)) throw new Error('boş');
        return j.url;
    }));

    // 2) Google'ın kendi uç noktası: imza/zaman damgası sayfadan, sonra POST
    tasks.push(tracedTask('google-imza+POST', workerBase() ? 2500 : 0, async () => {
        try { if (Date.now() < parseInt(localStorage.getItem('gnPageDownUntil') || '0', 10)) throw new Error('Google sayfası son denemelerde açılmadı (20 dk atlanır)'); } catch (e) { if (/Google sayfası/.test(e.message)) throw e; }
        let page = '';
        try {
            page = await raceStaggered([`?hl=tr&gl=TR&ceid=TR:tr`, `?hl=en-US&gl=US&ceid=US:en`].map((q, i) => ({ delay: i * 300, run: async () => {
                const p = await fetchHtmlRace(gUrl + q);
                if (!/data-n-a-sg/.test(p)) throw new Error('imza yok');
                return p;
            }})));
        } catch (e) {}
        const sg = (page.match(/data-n-a-sg=["']([^"']+)["']/) || [])[1];
        const ts = (page.match(/data-n-a-ts=["']([^"']+)["']/) || [])[1];
        if (!page) { try { localStorage.setItem('gnPageDownUntil', String(Date.now() + 1200000)); } catch (e) {} }
        gnT('google-sayfa', sg && ts ? 'OK' : 'HATA', 0, sg && ts ? 'imza alındı' : 'imza yok (sayfa ' + page.length + ' bayt' + (/consent/.test(page) ? ', onay duvarı' : '') + ')');
        if (!sg || !ts) throw new Error('imza yok');
        const args = `["garturlreq",[["X","X",["X","X"],null,null,1,1,"US:en",null,1,null,null,null,null,null,0,1],"X","X",1,[1,1,1],1,1,null,0,0,null,0],"${id}",${ts},"${sg}"]`;
        const body = 'f.req=' + encodeURIComponent(JSON.stringify([[['Fbv4je', args]]]));
        const endpoint = 'https://news.google.com/_/DotsSplashUi/data/batchexecute';
        const post = (u, delay, label) => tracedTask('POST ' + label, delay, async () => {
            const res = await fetchWithTimeout(u, 10000, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body });
            if (!res.ok) throw new Error('http');
            const real = parseGnBatch(await res.text());
            if (!real) throw new Error('çözülemedi');
            return real;
        });
        return raceStaggered([
            post(endpoint, 0, 'doğrudan'),
            post(`https://corsproxy.io/?url=${encodeURIComponent(endpoint)}`, 0, 'corsproxy'),
            post(`https://thingproxy.freeboard.io/fetch/${endpoint}`, 400, 'thingproxy'),
            post(`https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(endpoint)}`, 800, 'codetabs')
        ]);
    }));

    // 3) Jina: sayfayı gerçek tarayıcıyla açar, yönlendirmeyi takip eder; son adres data.url'de gelir
    tasks.push(tracedTask('jina', 2500, async () => {
        const res = await fetchWithTimeout('https://r.jina.ai/' + gUrl, 15000, { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error('jina');
        const j = await res.json();
        const u = j && j.data && j.data.url;
        if (!u || /google\./.test(u)) throw new Error('jina boş');
        return u;
    }));

    // 4) Yayıncının kendi RSS'i: son haberleri tek istekle indirip başlık kelimeleriyle eşleştir
    if (art && artDomain(art)) tasks.push(tracedTask('yayıncı-rss', 0, async () => {
        const hit = await matchViaPublisherFeed(art);
        const ps = finalizeParas(hit.paras || [], art);
        if (ps.length >= 2 && ps.join(' ').length >= 350) { READER_CACHE.set(art.link, { paras: ps, via: 'yayıncı RSS' }); }   // tam metin de geldiyse hazır
        return hit.url;
    }));

    // 5) Son çare: başlık + yayıncı adıyla arama motorunda gerçek haberi bul (RSS eşleşmesine zaman tanı)
    if (art) tasks.push(tracedTask('arama(ddg/bing)', artDomain(art) ? 1500 : 0, () => searchPublisherUrl(art)));

    try { return gnRemember(id, await Promise.race([memRace('gn', tasks), new Promise((_, rej) => setTimeout(() => rej(new Error('zaman aşımı (14 sn)')), 14000))])); }
    catch (e) { console.warn('[GN çözümü başarısız]', e); return null; }
}


// Akıştaki en yeni Google Haberler kartlarının gerçek adreslerini arka planda önceden çözer (açılışta bekleme olmasın)
let warming = false;
window.warmGoogleLinks = async function (list) {
    if (warming) return;
    try { if (navigator.connection && navigator.connection.saveData) return; } catch (e) {}
    const wb = !!workerBase();
    const todo = (list || []).slice(0, wb ? 20 : 10).filter(a => a && /news\.google\.com/.test(a.link) && !READER_CACHE.get(a.link) && !(!wb && gnId(a.link) && gnCache[gnId(a.link)]));
    if (!todo.length) return;
    warming = true;
    const modalOpen = () => { const m = $id('newsModal'); return m && m.style.display === 'flex'; };
    try {
        await new Promise(r => setTimeout(r, wb ? 1500 : 4000));
        let saved = false;
        while (todo.length) {
            while (modalOpen()) await new Promise(r => setTimeout(r, 1500));   // kullanıcı haber açtıysa sunucuyu ona bırak
            const a = todo.shift();
            try {
                if (wb) { const w = await workerRead(a.link, a); if (w) { workerRemember(a.link, w); READER_CACHE.set(a.link, { paras: w.paras, via: 'hızlı sunucu' }); saved = true; } }
                else await resolveGoogleNewsUrl(a.link, a);
            } catch (e) {}
            await new Promise(r => setTimeout(r, wb ? 400 : 1500));
        }
        if (saved) persistReaderCache();
    } finally { warming = false; }
};

const BLOCK_RE = /security service to protect itself|Just a moment\.\.\.|cf-browser-verification|Attention Required|Enable JavaScript and cookies|Access Denied|Pardon Our Interruption|Request unsuccessful|Incapsula incident|captcha-delivery|Checking your browser|Verify you are human|px-captcha|robot or human|automatisierten? Zugriff|unbefugten und automatisierten|Data[- ]?Mining|text and data mining|crawl-request@|Sie sind kein Roboter|bot detection|unusual traffic|erişim engellendi|otomatik erişime karşı/i;
// Gerçek haber sayfaları büyüktür; küçük + engel ifadesi içeren sayfa bot korumasıdır
function isBlockedHtml(html) { return !html || html.length < 800 || (html.length < 60000 && BLOCK_RE.test(html.slice(0, 8000))); }
// Çıkarılan metnin kendisi "robot engellendi / otomatik erişim yasak" uyarısıysa haber sayma
const WALL_TEXT_RE = /(automatisierten? Zugriff|Zugriff.{0,40}(blockiert|verweigert)|unbefugten|Data[- ]?Mining|text and data mining|automated (access|means)|scrapers?, ?(crawlers|spiders)|crawlers?, ?spiders?|bot[- ]?traffic|unusual traffic|are you a robot|erişim engellendi|otomatik (erişim|araç)|veri madenciliği|kazıyıcı)/i;
// Tek başına yeterli kesin engel cümleleri (Cloudflare / WAF / Imperva güvenlik sayfaları)
const WALL_STRONG_RE = /(security service to protect itself|triggered the security solution|you have been blocked|sorry, you have been blocked|performance (&|and) security by|cloudflare ray id|ray id:\s*[0-9a-f]{8,}|checking (if the site connection is secure|your browser before)|verify(ing)? you are human|enable javascript and cookies to continue|why have i been blocked|incapsula incident|request unsuccessful)/i;
// Çerez onayı ekranı ("reklamla oku / reklamsız abone ol"): haber metni DEĞİLDİR, haber sayılıp önbelleğe girmesin
const CONSENT_RE = /(mit werbung (weiter)?lesen|weiter mit werbung|werbefrei(e|er|es)? (lesen|nutzen|abo|zugang)|zustimmen und weiter|akzeptieren und weiter|pur[- ]?abo|contentpass|mit tracking (und|&) werbung|alle akzeptieren|accept all cookies|accept (and|&) continue|before you continue|manage (your )?(privacy|cookie) (settings|preferences)|accepter et (continuer|fermer)|continuer sans accepter|aceptar y continuar|tüm çerezleri kabul)/gi;
const PAY_RE = /(isAccessibleForFree["']?\s*:\s*["']?false)/i;
const siteHost = u => { try { return new URL(u).hostname.replace(/^(www|m|amp)\./, ''); } catch (e) { return ''; } };
const SITE_WALL = new Map();   // site -> 'onay' | 'robot'
const PAY_SEEN = new Set();    // sitenin kendisinin "abonelere özel" diye işaretlediği haberler
function consentHits(t) { return new Set((t.match(CONSENT_RE) || []).map(x => x.toLowerCase())).size; }
function isConsentPage(html, finalUrl) {
    if (finalUrl && /(\/zustimmung|^https?:\/\/(consent|zustimmung|cmp|myprivacy)\.|\/consent(\/|\?|$))/i.test(finalUrl)) return true;
    if (!html || /<article\b|"articleBody"|property=["']og:type["'][^>]*article/i.test(html)) return false;
    const t = html.replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    return t.length < 12000 && consentHits(t) >= 2;
}
function looksLikeWallText(paras) {
    const t = (paras || []).join(' ');
    if (t.length < 5000 && consentHits(t) >= 2) return true;
    if (t.length >= 6000) return false;
    return WALL_STRONG_RE.test(t) || (t.match(new RegExp(WALL_TEXT_RE.source, 'gi')) || []).length >= 2;
}
const JUNK_RE = /(abone ol|tüm hakları saklıdır|çerez|cookie|©|haberi paylaş|follow us|subscribe|newsletter|sign up|advertisement|reklam)/i;
// Metnin içine/sonuna sıkışan "ilgili haberler, yorumlar, reklam..." bölümleri: görülünce bundan sonrası kesilir
const END_RE = /^(ilgili haberler|ilgili içerikler|ilgili başlıklar|bunlar da ilginizi|bunları da okuyun|bunu da okuyun|ilginizi çekebilir|çok okunanlar|gündemden|etiketler|yorumlar|yorum yap|yorum yaz|reklam\b|sponsorlu|haberi paylaş|paylaş\b|bizi takip|whatsapp|telegram|google haberler|google news|abone ol|tüm hakları|copyright|©|read more|related|you may also like|recommended|advertisement|sponsored|follow us|share this|editör|kaynak\s*:)/i;
const INLINE_JUNK_RE = /^(bunu da oku|ayrıca oku|ayrıca bakınız|devamını oku|haberin devamı|okumaya devam|ilgili haber\s*:|ilgili haberi|foto galeri|video\s*:)/i;
const TICKER_RE = /(\bUSD\b|\bEUR\b|\bGBP\b|dolar|euro\b|sterlin|gram altın|çeyrek altın|altın\b|bist ?100|borsa|bitcoin|\bons\b|brent)/i;

// "Dolar 41,50 Euro 48,20 Altın 5.100 ..." gibi kur/borsa şeritlerini yakalar
function looksLikeTicker(s) {
    const nums = (s.match(/\d+[.,]\d+/g) || []).length;
    const digits = (s.match(/\d/g) || []).length;
    const letters = (s.match(/\p{L}/gu) || []).length;
    if (s.length < 240 && nums >= 3) return true;
    if (s.length < 240 && nums >= 2 && TICKER_RE.test(s)) return true;
    if (s.length < 160 && nums >= 2 && digits > letters * 0.5) return true;
    return false;
}

function hintWords(hint) {
    const set = new Set();
    if (!hint) return set;
    ((hint.title || '') + ' ' + (hint.description || '')).toLocaleLowerCase('tr').match(/\p{L}{4,}/gu)?.forEach(w => set.add(w));
    return set;
}

// "&ouml; &uuml; &#246;" gibi HTML varlıklarını gerçek karaktere çevirir (çift kodlanmış metinler için)
let _entTA = null;
function decodeEntitiesText(t) {
    if (!t || t.indexOf('&') < 0) return t;
    try {
        if (!_entTA) _entTA = document.createElement('textarea');
        for (let i = 0; i < 2 && t.indexOf('&') >= 0; i++) { _entTA.innerHTML = t.replace(/</g, '&lt;'); const d = _entTA.value; if (d === t) break; t = d; }
    } catch (e) {}
    return t;
}

function finalizeParas(texts, hint) {
    const seen = new Set();
    let list = [];
    for (let s of texts) {
        s = decodeEntitiesText(s || '').replace(/\s+/g, ' ').trim();
        if (!s || seen.has(s)) continue;
        seen.add(s); list.push(s);
    }
    // 1) Haberin bittiği yer: "İlgili haberler / Yorumlar / Reklam..." başlığı görülünce gerisini at
    let chars = 0, cut = list.length;
    for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (s.length >= 80) chars += s.length;
        if (chars >= 250 && s.length < 100 && END_RE.test(s)) { cut = i; break; }
    }
    list = list.slice(0, cut);
    // 2) Her yerde: kısa/çöp satırlar, kur şeridi, "bunu da oku" yönlendirmeleri
    list = list.filter(s => s.length >= 40 && !looksLikeTicker(s) && !INLINE_JUNK_RE.test(s) && !(s.length < 140 && JUNK_RE.test(s)));
    // 3) Baş: kur/borsa şeridi veya habere hiç değmeyen kısa üst bilgi satırı
    const hs = hintWords(hint);
    const rel = s => (s.toLocaleLowerCase('tr').match(/\p{L}{4,}/gu) || []).filter(w => hs.has(w)).length;
    while (list.length > 2 && (looksLikeTicker(list[0]) || (hs.size && list[0].length < 110 && !/[.!?…"”»]$/.test(list[0]) && rel(list[0]) === 0))) list.shift();
    // 4) Son: noktalamayla bitmeyen kısa artıklar ("Kaynak: AA", reklam metni)
    while (list.length > 2) {
        const l = list[list.length - 1];
        if (l.length < 110 && (!/[.!?…"”»)]$/.test(l) || JUNK_RE.test(l))) list.pop(); else break;
    }
    return list;
}

function findArticleBody(node) {
    if (!node || typeof node !== 'object') return '';
    if (Array.isArray(node)) { for (const n of node) { const r = findArticleBody(n); if (r) return r; } return ''; }
    if (typeof node.articleBody === 'string' && node.articleBody.length > 400) return node.articleBody;
    return findArticleBody(node['@graph']) || '';
}

function extractFromHtml(html, hint) {
    if (isBlockedHtml(html)) return [];
    const doc = new DOMParser().parseFromString(html, 'text/html');

    // 1) JSON-LD articleBody: birçok haber sitesinde tertemiz tam metin
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
        try {
            const body = findArticleBody(JSON.parse(s.textContent));
            if (body) { const ps = finalizeParas(body.replace(/<\/p>|<br\s*\/?>/gi, '\n\n').replace(/<[^>]+>/g, ' ').split(/\n{2,}/), hint); if (ps.join('').length > 400) return ps; }
        } catch (e) {}
    }
    const linkDensity = n => { const t = n.textContent.length || 1; let l = 0; n.querySelectorAll('a').forEach(a => { l += a.textContent.length; }); return l / t; };
    const grab = root => Array.from(root.querySelectorAll('p, h2, h3, h4')).filter(n => linkDensity(n) < 0.6).map(n => n.textContent);

    // 2) Gürültüyü at, en uygun makale kutusunu seç
    const work = doc.cloneNode(true);
    work.querySelectorAll('script,style,noscript,nav,aside,footer,form,iframe,figure,figcaption,button,svg,select,[class*="related"],[class*="share"],[class*="social"],[class*="comment"],[class*="newsletter"],[class*="breadcrumb"],[class*="sidebar"],[class*="popular"],[class*="advert"],[class*="reklam"],[id*="comment"],[role="complementary"]').forEach(n => n.remove());
    const sels = ['[itemprop="articleBody"]', '[class*="article-body"]', '[class*="article_body"]', '[class*="news-text"]', '[class*="story-body"]', '[class*="post-content"]', '[class*="entry-content"]', 'article', '[class*="content-text"]', 'main'];
    let best = [];
    for (const sel of sels) {
        for (const el of work.querySelectorAll(sel)) {
            const ps = finalizeParas(grab(el), hint);
            if (ps.join('').length > best.join('').length) best = ps;
        }
        if (best.join('').length > 700) break;   // öncelik sırasındaki ilk yeterli kutu kazanır
    }
    if (best.join('').length >= 350) return best;

    // 3) <p> kullanmayan siteler (MSN, bazı SPA'lar): içinde başka blok olmayan uzun div/span metinleri
    const leaf = Array.from(work.querySelectorAll('div,span,section,li')).filter(n => !n.querySelector('div,p,section,ul,ol,h1,h2,h3,table') && (n.textContent || '').trim().length >= 80 && linkDensity(n) < 0.4).map(n => n.textContent);
    const leafPs = finalizeParas(leaf, hint);
    if (leafPs.join('').length >= 350 && leafPs.join('').length > best.join('').length) return leafPs;

    // 3b) Orijinal Site sekmesindeki sade önizlemenin gösterdiği gibi: sınıf adına bakmadan, yalnızca script/menü/altbilgi atılmış sayfadaki uzun metin blokları
    const raw2 = doc.cloneNode(true);
    raw2.querySelectorAll('script,style,noscript,nav,footer,aside,form,iframe,svg,button,select,header').forEach(n => n.remove());
    const leaf2 = Array.from(raw2.querySelectorAll('p,div,span,section,li,h2,h3')).filter(n => !n.querySelector('div,p,section,ul,ol,h1,h2,h3,table') && (n.textContent || '').trim().length >= 60 && linkDensity(n) < 0.4).map(n => n.textContent);
    const leaf2Ps = finalizeParas(leaf2, hint);
    if (leaf2Ps.join('').length >= 350) return leaf2Ps;

    // 4) Son çare: sayfadaki tüm paragraflar (eski davranış)
    return finalizeParas(grab(doc), hint);
}

function cleanMarkdown(text, hint) {
    const lines = text.split('\n').map(l => l.trim()).filter(l => {
        // Satırın çoğu link metniyse menü/ilgili haber listesidir
        const linkChars = (l.match(/\[([^\]]*)\]\([^)]*\)/g) || []).reduce((n, m) => n + m.length, 0);
        return !(l.length && linkChars / l.length > 0.6) && !/^(https?:|[|>]|[-•*]\s)/.test(l) && !l.includes('redirect=');
    }).map(l => l.replace(/!\[.*?\]\(.*?\)/g, '').replace(/\[\s*\]\([^)]+\)/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^#+\s*/, '').replace(/[*_]{1,2}/g, '').replace(/<[^>]*>/g, ''));
    return finalizeParas(lines.filter(l => l.split(' ').length >= 7 || END_RE.test(l)), hint);
}

// ---------- Hızlı sunucu (Cloudflare Worker) ----------
function workerDown() { try { return Date.now() < parseInt(localStorage.getItem('workerDownUntil') || '0', 10); } catch (e) { return false; } }
function workerBase() { if (workerDown()) return ''; try { return (localStorage.getItem('workerUrl') || window.SCROLLARY_WORKER || '').trim().replace(/\/+$/, ''); } catch (e) { return ''; } }
// Açılışta Worker'a ulaşılıyor mu bak; ulaşılamıyorsa 10 dk boyunca hiç kullanma (yoksa her istek boşuna bekler)
window.probeWorker = async function () {
    let raw = ''; try { raw = (localStorage.getItem('workerUrl') || window.SCROLLARY_WORKER || '').trim().replace(/\/+$/, ''); } catch (e) {}
    if (!raw) return;
    try { const res = await fetchWithTimeout(raw + '/', 3500); if (!res.ok) throw new Error('http'); localStorage.removeItem('workerDownUntil'); }
    catch (e) { try { localStorage.setItem('workerDownUntil', String(Date.now() + 600000)); } catch (e2) {} }
};
setTimeout(() => { try { window.probeWorker(); } catch (e) {} }, 0);
window.saveWorkerUrl = function (v) {
    v = (v || '').trim().replace(/\/+$/, '');
    if (v && !/^https:\/\/[^\s]+$/.test(v)) { alert('Adres https:// ile başlamalı (örn. https://scrollary.kullanici.workers.dev)'); return; }
    try { v ? localStorage.setItem('workerUrl', v) : localStorage.removeItem('workerUrl'); } catch (e) {}
    const st = $id('workerUrlStatus'); if (st) st.textContent = v ? '⏳ Test ediliyor…' : 'Kapalı (ücretsiz proxy kullanılıyor)';
    if (v) fetchWithTimeout(v + '/raw?url=' + encodeURIComponent('https://example.com'), 8000).then(x => { if (x.ok) { try { localStorage.removeItem('workerDownUntil'); } catch (e) {} } if (st) st.textContent = x.ok ? '✅ Hızlı sunucu çalışıyor' : '⚠️ Yanıt hatası: ' + x.status; }).catch(() => { try { localStorage.setItem('workerDownUntil', String(Date.now() + 600000)); } catch (e) {} if (st) st.textContent = '⚠️ Bu ağdan sunucuya ulaşılamıyor (şimdilik kullanılmayacak)'; });
};
// Çözme + indirme + ayıklama tek istekte. Başarısızsa null (eski zincire düşülür).
async function workerRead(url, hint) {
    const base = workerBase();
    if (!base) return null;
    let res;
    try { res = await fetchWithTimeout(`${base}/read?url=${encodeURIComponent(url)}`, 22000); }
    catch (e) { rtrace('worker /read: ulaşılamadı/zaman aşımı (' + ((e && e.message) || e) + ')'); return null; }
    if (!res.ok) { let b = ''; try { b = (await res.text()).replace(/\s+/g, ' ').slice(0, 90); } catch (e) {} rtrace('worker /read: http ' + res.status + ' ' + b); if (/imza al/.test(b)) window.__gnWorkerBad = Date.now(); return null; }
    const j = await res.json();
    if (!j || !Array.isArray(j.paras)) { rtrace('worker /read: geçersiz yanıt'); return null; }
    const paras = finalizeParas(j.paras, hint);
    if (looksLikeWallText(paras)) { rtrace('worker /read: site robot uyarı sayfası döndürdü'); return null; }
    if (paras.length < 2 || paras.join(' ').length < 350) { rtrace('worker /read: metin kısa (' + paras.length + ' paragraf, ' + paras.join(' ').length + ' karakter, via ' + (j.via || '?') + ')'); return null; }
    return { url: j.url, paras, image: j.image || '' };
}
function workerRemember(link, w) {
    if (w.url && /news\.google\.com/.test(link)) { const id = gnId(link); if (id && !/news\.google\./.test(w.url)) gnRemember(id, w.url); }
}

// Tek bir rota üzerinden sayfa HTML'i çeker
const HTML_ROUTES = [
    { delay: 0,    via: 'doğrudan',   url: u => u },
    { delay: 0,    via: 'allorigins', url: u => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}&disableCache=true` },
    { delay: 600,  via: 'corsproxy',  url: u => `https://corsproxy.io/?url=${encodeURIComponent(u)}` },
    { delay: 1200, via: 'jina-html',  url: u => 'https://r.jina.ai/' + u, headers: { 'X-Return-Format': 'html' } },   // gerçek tarayıcıyla çeker: bot korumalı sitelerde işe yarar
    { delay: 1800, via: 'allorigins2',url: u => `https://api.allorigins.win/get?url=${encodeURIComponent(u)}`, json: true },
    { delay: 2600, via: 'codetabs',   url: u => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}` },
    { delay: 3400, via: 'gçeviri-cors', url: u => `https://corsproxy.io/?url=${encodeURIComponent(translateGoogUrl(u))}` },
    { delay: 4000, via: 'gçeviri-ao',   url: u => `https://api.allorigins.win/raw?url=${encodeURIComponent(translateGoogUrl(u))}` }
];

// Hangi yolun neden başarısız olduğu (okuma ekranındaki "Ayrıntı" bölümünde görünür)
const READER_TRACE = [];
function rtrace(s) { READER_TRACE.push(new Date().toLocaleTimeString().slice(0, 8) + ' ' + s); if (READER_TRACE.length > 40) READER_TRACE.shift(); }
// Google Çeviri vekil adresi: sayfa Google sunucuları üzerinden çekilir (bot korumalı bazı sitelerde işe yarar)
function translateGoogUrl(u) {
    try {
        const x = new URL(u);
        const host = x.hostname.replace(/-/g, '--').replace(/\./g, '-') + '.translate.goog';
        return 'https://' + host + x.pathname + (x.search ? x.search + '&' : '?') + '_x_tr_sl=auto&_x_tr_tl=tr&_x_tr_hl=tr';
    } catch (e) { return u; }
}

async function fetchViaRoute(route, url, timeout = 11000) {
    if (route.native) {                                   // APK: görünmeyen gerçek tarayıcı penceresi
        const r = await window.nativeFetchPageShared(url, 18000);
        return checkPage(r.html, url, r.url);
    }
    const res = await fetchWithTimeout(route.url(url), timeout, route.headers ? { headers: route.headers } : {});
    if (!res.ok) throw new Error('http ' + res.status);
    const html = route.json ? ((await res.json()).contents || '') : await res.text();
    return checkPage(html, url, '');
}
function checkPage(html, url, finalUrl) {
    const h = siteHost(url);
    if (isBlockedHtml(html)) { if (!SITE_WALL.has(h)) SITE_WALL.set(h, 'robot'); throw new Error('engel'); }
    if (isConsentPage(html, finalUrl)) { SITE_WALL.set(h, 'onay'); throw new Error('site çerez onayı istiyor'); }
    if (PAY_RE.test(html)) PAY_SEEN.add(url);
    return html;
}

// Son kazanan rota ilk sırada, hemen başlar; diğerleri yedek olarak biraz gecikmeyle
function routesFor() {
    const wb = workerBase();
    const nat = (window.nativePageAvailable && window.nativePageAvailable()) ? [{ delay: 1200, via: 'uygulama', native: true }] : [];
    const routes = nat.concat(wb ? [{ delay: 0, via: 'worker', url: u => `${wb}/raw?url=${encodeURIComponent(u)}` }, ...HTML_ROUTES.map(x => ({ ...x, delay: Math.max(x.delay, 900) }))] : HTML_ROUTES);
    return routes;
}

async function fetchHtmlRace(url) {
    return memRace('html:' + memSite(url), routesFor().map(r => ({
        name: r.via, delay: r.delay,
        run: async () => {
            try { return await fetchViaRoute(r, url); }
            catch (e) { rtrace(r.via + ': ' + (e && e.message ? e.message : 'hata')); throw e; }
        }
    })));
}

// Aynı adres için tek indirme: okuma modu, orijinal site sekmesi ve ön yükleme aynı isteği paylaşır
const HTML_SHARED = new Map();
function getHtmlShared(url, fresh) {
    const hit = HTML_SHARED.get(url);
    if (hit && !fresh && Date.now() - hit.t < 300000) return hit.p;
    const p = fetchHtmlRace(url);
    HTML_SHARED.set(url, { t: Date.now(), p });
    p.catch(() => { const h = HTML_SHARED.get(url); if (h && h.p === p) HTML_SHARED.delete(url); });
    if (HTML_SHARED.size > 20) HTML_SHARED.delete(HTML_SHARED.keys().next().value);
    return p;
}

// Kullanıcı karta dokunduğu anda indirmeyi başlatır; açılış ekranı geldiğinde sayfa çoktan yoldadır
window.prefetchArticle = function (art) {
    try {
        if (navigator.connection && navigator.connection.saveData) return;
        if (READER_CACHE.has(art.link) || (art.content && art.content.length > 500)) return;
        if (/news\.google\.com/.test(art.link)) { resolveGoogleNewsUrl(art.link, art).then(u => { if (u) getHtmlShared(u).catch(() => {}); }).catch(() => {}); return; }
        getHtmlShared(art.link).catch(() => {});
    } catch (e) {}
};

// Sayfa yolu hızlıysa Jina hiç devreye girmez; yavaşsa/bloklandıysa 1.2 sn sonra yedek olarak başlar
async function extractArticle(url, hint, fresh) {
    // Kısa haberler (KAP/ajans bildirimi: 2-3 cümle) normal eşiğin altında kalır; hiçbir yol uzun metin bulamazsa en iyi kısa sonuç kullanılır
    let shortBest = null, shortReady = null;
    const shortP = new Promise(res => { shortReady = res; });
    const related = paras => { const hs = hintWords(hint), txt = paras.join(' ').toLocaleLowerCase('tr'); let hit = 0; hs.forEach(w => { if (txt.includes(w)) hit++; }); return !hs.size || hit >= Math.min(2, hs.size); };
    const accept = (paras, via) => {
        if (looksLikeWallText(paras)) throw new Error('site otomatik erişimi engelliyor (robot uyarı sayfası)');
        const len = paras.join(' ').length;
        if (paras.length >= 1 && len >= 110 && (!shortBest || len > shortBest.paras.join(' ').length)) {
            shortBest = { paras, via };
            if (related(paras)) setTimeout(shortReady, 2500);   // haberle ilgili kısa metin bulundu: daha uzunu 2,5 sn içinde gelmezse bunu göster
        }
        if (paras.length < 2 || len < 350) throw new Error('kısa (' + len + ' karakter, ' + paras.length + ' paragraf)');
        return { paras, via };
    };
    let finished = false;
    const traced = (name, fn) => async () => { try { return await fn(); } catch (e) { rtrace(name + ': ' + (e && e.message ? e.message : 'hata')); throw e; } };
    const page = { name: 'sayfa', delay: 0, run: traced('sayfa', async () => accept(extractFromHtml(await getHtmlShared(url, fresh), hint), 'sayfa')) };
    // İlk inen sayfa işe yaramazsa (engel sayfası/eksik içerik) diğer yollardan inenleri de dene: her yol kendi HTML'ini ayrı çıkarır
    const extra = routesFor().filter(r => r.delay >= 600).map(r => ({
        name: 'yol ' + r.via,
        delay: 2500 + r.delay,
        run: traced('yol ' + r.via, async () => {
            if (finished) throw new Error('iptal');
            return accept(extractFromHtml(await fetchViaRoute(r, url), hint), 'sayfa (' + r.via + ')');
        })
    }));
    const jina = {
        name: 'jina',
        delay: 1200,
        run: async () => {
            const res = await fetchWithTimeout('https://r.jina.ai/' + url, 14000, { headers: { Accept: 'application/json' } });
            if (!res.ok) throw new Error('http ' + res.status);
            const j = await res.json();
            if (!j || !j.data || !j.data.content) throw new Error('boş yanıt');
            return accept(cleanMarkdown(j.data.content, hint), 'jina');
        }
    };
    jina.run = traced('jina', jina.run);
    // MSN: haber metni sayfada değil, kendi içerik API'sinde (JSON) durur
    const msn = (url.match(/msn\.com\/.*?\/(?:ar-)?(AA[0-9A-Za-z]{3,})/) || [])[1];
    const msnTask = msn ? { name: 'msn', delay: 0, run: traced('msn-api', async () => {
        const api = 'https://assets.msn.com/content/view/v2/Detail/tr-tr/' + msn;
        let j = null;
        for (const u of [api, 'https://api.allorigins.win/raw?url=' + encodeURIComponent(api), 'https://corsproxy.io/?url=' + encodeURIComponent(api)]) {
            try { const r = await fetchWithTimeout(u, 7000); if (r.ok) { j = await r.json(); if (j && j.body) break; } } catch (e) {}
        }
        if (!j || !j.body) throw new Error('api yanıtı yok');
        const d = new DOMParser().parseFromString(String(j.body), 'text/html');
        let ps = Array.from(d.querySelectorAll('p,h2,h3')).map(n => n.textContent);
        if (!ps.join('').trim()) ps = (d.body.textContent || '').split(/\n+/);
        return accept(finalizeParas(ps, hint), 'msn');
    }) } : null;
    const asShort = () => ({ paras: shortBest.paras, via: shortBest.via + ' • kısa haber' });
    try {
        const all = memRace('ext:' + memSite(url), [...(msnTask ? [msnTask] : []), page, jina, ...extra]);
        const r = await Promise.race([all, shortP.then(asShort)]); all.catch(() => {}); finished = true; return r;
    } catch (e) {
        if (shortBest && related(shortBest.paras)) return asShort();
        finished = true;
        throw e;
    }
}

// ---------- Görünüm ----------
function readerFontPx() { return parseInt(localStorage.getItem('readerFontPx')) || 17; }
function applyReaderFont() { const box = $id('fullTextContainer'); if (box) box.style.setProperty('--reader-font', readerFontPx() + 'px'); }
window.changeReaderFont = function (d) {
    const v = Math.min(26, Math.max(14, readerFontPx() + d * 2));
    localStorage.setItem('readerFontPx', v); applyReaderFont();
};
const READER_THEMES = [['sepya', 'Sepya'], ['kagit', 'Kâğıt'], ['orman', 'Orman'], ['okyanus', 'Okyanus'], ['gunbatimi', 'Gün batımı'], ['gece', 'Gece']];
function readerTheme() { let t = 'sepya'; try { t = localStorage.getItem('readerTheme') || 'sepya'; } catch (e) {} return READER_THEMES.some(x => x[0] === t) ? t : 'sepya'; }
function applyReaderTheme() {
    const rv = $id('readerView'); if (!rv) return;
    const t = readerTheme(); rv.dataset.rt = t;
    document.querySelectorAll('.rt-dot').forEach(b => b.classList.toggle('on', b.dataset.rt === t));
}
window.setReaderTheme = function (t) { try { localStorage.setItem('readerTheme', t); } catch (e) {} applyReaderTheme(); };
function initReaderFontControls() {
    const rc = $id('readerControls');
    if (!rc || $id('fontCtl')) return;
    const d = document.createElement('div');
    d.id = 'fontCtl'; d.className = 'font-ctl';
    d.innerHTML = '<span class="rt-dots">' + READER_THEMES.map(x => `<button type="button" class="rt-dot" data-rt="${x[0]}" title="${x[1]}" aria-label="Okuma teması: ${x[1]}" onclick="setReaderTheme('${x[0]}')"></button>`).join('') + '</span>' +
        '<button onclick="changeReaderFont(-1)" aria-label="Yazıyı küçült">A−</button><button onclick="changeReaderFont(1)" aria-label="Yazıyı büyüt">A+</button>';
    rc.appendChild(d);
    applyReaderTheme();
}

function skeletonHtml(msg) {
    return `<div class="loading-pulse">${escapeHtml(msg)}</div>` + '<div class="skel-line"></div>'.repeat(3) + '<div class="skel-line short"></div>' + '<div class="skel-line"></div>'.repeat(2);
}

function renderReaderText(paras, art, via) {
    const box = $id('fullTextContainer');
    if (typeof window.formatTextWithControls === 'function') window.formatTextWithControls(paras, box);
    else box.innerHTML = paras.map(p => `<p>${escapeHtml(p)}</p>`).join('');
    const mins = Math.max(1, Math.round(paras.join(' ').split(/\s+/).length / 200));
    box.dataset.rlen = String(paras.join(' ').length);
    box.insertAdjacentHTML('afterbegin', `<div class="reader-meta">${window.uiNoEmoji ? '' : '⏱️ ~'}${mins} dk okuma${via ? ' • ' + escapeHtml(via) : ''}</div>`);
    const cr = READER_CACHE.get(art.link);
    if (cr && cr.pay && !window.IS_TV) {
        const n = document.createElement('div'); n.className = 'reader-pay';
        n.innerHTML = `<p><strong>Haberin devamı ${escapeHtml(art.source)} abonelerine özel.</strong> Yukarıda sitenin herkese açtığı bölüm var.</p><div class="fail-actions"></div>`;
        box.appendChild(n); wallButtons(n.querySelector('.fail-actions'), art, 'Aboneliğim var, giriş yap');
    }
    if (typeof resetArticleChat === 'function') resetArticleChat(paras.join('\n'), art.description);
    if (window.nlReaderHook) window.nlReaderHook(paras, art);   // ana dilde okuma modu
}

// Orijinal sekmesi (temiz metin) metni çekmeyi başardıysa, okuma sekmesinde hata ekranı kalmasın
window.readerSyncFromCache = function () {
    if (window.wvStop && $id('tabReader') && $id('tabReader').classList.contains('active')) wvStop();
    try {
        const art = originalState && originalState.art;
        const box = $id('fullTextContainer');
        if (!art || !box) return;
        const hit = READER_CACHE.get(art.link);
        if (!hit || !hit.paras || !hit.paras.length) return;
        const failed = !!box.querySelector('.reader-fail') || (!box.dataset.rlen && !box.querySelector('.p-container'));   // hata ekranı ya da hâlâ 'analiz ediliyor'
        const len = hit.paras.join(' ').length, shown = parseInt(box.dataset.rlen || '0', 10);
        // okuma sekmesi boşsa ya da Orijinal sayfadan çıkan metin gösterilenden belirgin biçimde uzunsa (veya gösterilen uyarı metniyse) güncelle
        if (failed || (hit.via === 'orijinal sayfa' && box.dataset.rlen && len > shown * 1.4)) renderReaderText(hit.paras, art, hit.via);
    } catch (e) {}
};

function wallButtons(host, art, openLabel) {
    const b = (label, fn, alt) => { const e = document.createElement('button'); e.type = 'button'; e.textContent = label; if (alt) e.className = 'alt'; e.onclick = fn; host.appendChild(e); };
    b(openLabel, () => window.openSiteForArticle(art));
    if (window.wsSearch) b('Başka kaynakta bul', () => window.findElsewhere(art), true);
}
const FAIL_TXT = {
    onay: h => ['Bu site önce çerez onayı istiyor', h + ' haberlerini, siteye bir kez onay verdikten sonra gösteriyor. Siteyi açıp seçimini yap, sonra geri dön; bundan sonraki haberleri de okuma modunda açılır.', 'Siteyi aç ve onayla'],
    abone: h => ['Bu haber abonelere özel', h + ' bu haberi yalnızca abonelerine açıyor. Aboneliğin varsa bir kez giriş yapman yeterli.', 'Giriş yap'],
    robot: h => ['Site otomatik okumaya izin vermedi', h + ' sayfayı uygulamaya vermedi. Siteyi açıp haberi gördükten sonra geri dönersen metin okuma moduna aktarılır.', 'Siteyi aç'],
    '': () => ['Metin alınamadı', 'Site yanıt vermedi ya da bağlantı çok yavaş.', 'Siteyi aç']
};
function renderFailUI(art, url) {
    const box = $id('fullTextContainer');
    const info = window.siteWallInfo(art), txt = FAIL_TXT[info.type](info.host || art.source);
    const inApp = window.nativeOpenSiteAvailable && window.nativeOpenSiteAvailable();
    box.innerHTML = `
        <div class="reader-fail">
            <h3>${escapeHtml(txt[0])}</h3>
            <p>${escapeHtml(txt[1])}</p>
            ${info.type && nativeOk() && !inApp ? '<p>Bunun uygulama içinde çalışması için telefon uygulamasının yeni sürümü gerekiyor: <a href="https://github.com/hamzakivrak/Scrollary/releases/tag/phone-latest" target="_blank" rel="noopener">yeni APK’yı indir</a>.</p>' : ''}
            <div class="fail-actions" id="rfActs"><button id="rfRetry" type="button" class="alt">Tekrar dene</button></div>
            <details>
                <summary>Gerçek haber linkini yapıştır</summary>
                <div class="fail-paste">
                    <input type="url" id="manualPastedUrl" placeholder="https://...">
                    <button id="autoPasteBtn" type="button">📋 Panodan al</button>
                </div>
            </details>
        </div>
        <details class="reader-trace"><summary>Ayrıntı (hangi yol neden başarısız)</summary><pre style="white-space:pre-wrap;font-size:.72rem;opacity:.8;margin:6px 0 0;">${escapeHtml(READER_TRACE.concat(GN_TRACE.map(x => '  [google] +' + (x.at / 1000).toFixed(1) + 's ' + x.step + ': ' + x.status + (x.extra ? ' | ' + x.extra : ''))).filter((l, i, a) => a.findIndex(m => m.slice(9) === l.slice(9)) === i).slice(0, 45).join('\n') || 'kayıt yok')}</pre></details>
        <div class="reader-fallback-desc"><strong>Özet:</strong><br>${escapeHtml(art.description)}</div>`;
    if (typeof resetArticleChat === 'function') resetArticleChat('Bu haberin sadece özeti mevcut:\n' + art.description, art.description);
    const token = readerToken;
    wallButtons($id('rfActs'), art, txt[2]); $id('rfActs').appendChild($id('rfRetry'));
    $id('rfRetry').onclick = () => { SITE_WALL.delete(info.host); loadReaderText(art, token, undefined, true); };
    const input = $id('manualPastedUrl');
    const go = () => { const v = input.value.trim(); if (/^https?:\/\//.test(v)) loadReaderText(art, token, v); };
    input.addEventListener('input', go);
    $id('autoPasteBtn').onclick = async () => {
        try { input.value = await navigator.clipboard.readText(); go(); }
        catch (e) { showToastGlobal('Panoya erişilemedi, linki elle yapıştırın', 3000); }
    };
}

function refreshRealLinks(art) {
    const real = realLinkOf(art);
    ['modalLinkExt', 'stickyOpenLink', 'aiResultLink'].forEach(id => { const a = $id(id); if (a) a.href = real; });
}

// ---------- Tek kaynak: okuma modu, kart özeti ve temiz metin görünümü AYNI işi bekler ----------
// Biri metne ulaşırsa (orijinal sekmesi dahil) diğerleri de anında alır.
const _artJobs = new Map(), _artWait = new Map();
const parasLen = p => (p || []).join(' ').length;
function publishArticle(art, res, force) {
    if (!res || !res.paras || !res.paras.length || looksLikeWallText(res.paras)) return false;
    const old = READER_CACHE.get(art.link);
    if (!force && old && !looksLikeWallText(old.paras) && parasLen(res.paras) <= parasLen(old.paras) * 1.4) return false;
    const pay = PAY_SEEN.has(art.link) || PAY_SEEN.has(realLinkOf(art));
    if (pay && parasLen(res.paras) < 2500) res.pay = true; else delete res.pay;
    READER_CACHE.delete(art.link); READER_CACHE.set(art.link, res); persistReaderCache();
    (_artWait.get(art.link) || []).forEach(f => f(res)); _artWait.delete(art.link);
    return true;
}
const nativeOk = () => !!(window.nativePageAvailable && window.nativePageAvailable());
// Kullanıcının uygulama içinde açıp onayladığı / giriş yaptığı siteler: önce kendi oturumuyla açılır
function ownSites() { try { return JSON.parse(localStorage.getItem('siteOwn') || '{}'); } catch (e) { return {}; } }

async function realUrlOf(url, art) {
    if (!/news\.google\.com/.test(url)) return url;
    const tasks = [{ delay: 0, run: async () => { const u = await resolveGoogleNewsUrl(url, art); if (!u) throw new Error('çözülemedi'); return u; } }];
    if (nativeOk()) tasks.push({ delay: 0, run: async () => {      // APK: yönlendirmeyi görünmeyen gerçek tarayıcı çözer
        const r = await window.nativeFetchPageShared(url, 20000);
        const host = siteHost(r.url);
        if (!host || /(^|\.)google\.com(\.tr)?$/.test(host)) { rtrace('uygulama tarayıcısı: yönlendirme tamamlanmadı (' + (host || 'adres yok') + ')'); throw new Error('yönlendirme'); }
        rtrace('uygulama tarayıcısı: ' + host);
        const gid = gnId(url); if (gid) gnRemember(gid, r.url);
        try { checkPage(r.html, r.url, r.url); HTML_SHARED.set(r.url, { t: Date.now(), p: Promise.resolve(r.html) }); } catch (e) {}
        return r.url;
    } });
    try { return await raceStaggered(tasks); } catch (e) { return null; }
}

function obtainArticle(art, fresh) {
    if (!fresh) {
        const c = READER_CACHE.get(art.link);
        if (c && c.paras && !looksLikeWallText(c.paras)) return Promise.resolve(c);
        if (_artJobs.has(art.link)) return _artJobs.get(art.link);
    }
    const work = (async () => {
        const url0 = art.link;
        const viaWorker = async () => {                              // hızlı sunucu: çöz + indir + ayıkla tek istekte
            const w = await workerRead(url0, art); if (!w) throw new Error('worker');
            workerRemember(url0, w); return { paras: w.paras, via: 'hızlı sunucu' };
        };
        const viaPage = async () => {
            const url = await realUrlOf(url0, art); if (!url) throw new Error('adres çözülemedi');
            if (originalState.art === art) refreshRealLinks(art);
            if (nativeOk() && ownSites()[siteHost(url)]) {
                try {
                    const pg = await window.nativeFetchPageShared(url, 18000), html = checkPage(pg.html, url, pg.url), ps = extractFromHtml(html, art);
                    if (parasLen(ps) >= 150 && !looksLikeWallText(ps)) return { paras: ps, via: 'kendi oturumun' };
                } catch (e) { rtrace('kendi oturumun: ' + ((e && e.message) || e)); }
            }
            try { return await extractArticle(url, art, fresh); }
            catch (e) { if (SITE_WALL.get(siteHost(url)) === 'onay') throw e; rtrace('ilk deneme başarısız, otomatik yeniden deneniyor'); return extractArticle(url, art, true); }
        };
        const own = nativeOk() && ownSites()[siteHost(realLinkOf(art))];
        const tasks = [{ delay: workerBase() && !own ? 900 : 0, run: viaPage }];
        if (workerBase() && !own) tasks.push({ delay: 0, run: viaWorker });
        SITE_WALL.delete(siteHost(realLinkOf(art)));
        const got = raceStaggered(tasks).then(res => { publishArticle(art, res, fresh); if (originalState.art === art) window.readerSyncFromCache(); return READER_CACHE.get(art.link) || res; }, () => READER_CACHE.get(art.link) || null);
        // Site onay istiyorsa kullanıcıyı bekletme: 4 sn daha tanı, olmazsa ne yapacağını göster (geç gelen metin yine de ekrana düşer)
        let iv = 0, t0 = 0;
        const wall = new Promise(res => { iv = setInterval(() => { if (SITE_WALL.get(siteHost(realLinkOf(art))) === 'onay') { t0 = t0 || Date.now(); if (Date.now() - t0 > 4000) res(null); } }, 300); });
        try { return await Promise.race([got, wall]); } finally { clearInterval(iv); }
    })();
    const seen = new Promise(res => { const l = _artWait.get(art.link) || []; l.push(res); _artWait.set(art.link, l); });
    const job = Promise.race([work, seen]).finally(() => { setTimeout(() => { if (_artJobs.get(art.link) === job) _artJobs.delete(art.link); }, 1500); });
    _artJobs.set(art.link, job);
    return job;
}

// Ekranı değiştirmeden haber metnini (paragraf listesi) getirir; kart arkasındaki özet / soru-cevap kullanır. Bulamazsa null.
window.fetchArticleParas = async function (art) {
    if (!art || !art.link) return null;
    if (art.content && !READER_CACHE.has(art.link)) { const fp = finalizeParas(art.content.split('\n\n'), art); if (fp.length >= 2) return fp; }
    const r = await obtainArticle(art, false);
    return r && r.paras ? r.paras : null;
};

async function loadReaderText(art, token, urlOverride, fresh) {
    const t = TRANSLATIONS[currentRegion];
    const box = $id('fullTextContainer');

    let cached = READER_CACHE.get(art.link);
    if (cached && looksLikeWallText(cached.paras)) { READER_CACHE.delete(art.link); persistReaderCache(); cached = null; }   // eski sürümde kaydedilmiş uyarı/onay ekranını at
    if (cached && !urlOverride && !fresh) return renderReaderText(cached.paras, art, cached.via);
    if (art.content && !urlOverride) { const fp = finalizeParas(art.content.split('\n\n'), art); if (fp.length >= 2) return renderReaderText(fp, art, 'yayıncı feed'); }

    box.innerHTML = skeletonHtml(t.extracting); delete box.dataset.rlen;
    READER_TRACE.length = 0;
    rtrace((workerBase() ? 'worker açık' : (workerDown() ? 'worker ulaşılamıyor (10 dk devre dışı)' : 'worker yok')) + ' | açılıyor: ' + (urlOverride || art.link).replace(/^https?:\/\//, '').slice(0, 60));
    let res = null, url = urlOverride || art.link;
    if (urlOverride) {
        const real = await realUrlOf(url, art);
        if (token !== readerToken) return;
        if (!real) return renderFailUI(art, url);
        url = real; const ext = $id('modalLinkExt'); if (ext) ext.href = url;
        try { res = await extractArticle(url, art, fresh); } catch (e) { res = null; }
        if (res) publishArticle(art, res, true);
    } else {
        res = await obtainArticle(art, fresh);
        url = realLinkOf(art);
    }
    if (token !== readerToken) return;               // kullanıcı başka habere geçti
    if (!res) return renderFailUI(art, url);
    refreshRealLinks(art);
    if (urlOverride) { const ext = $id('modalLinkExt'); if (ext) ext.href = url; }
    renderReaderText(res.paras, art, res.via);
}

// ---------- Sitenin kendi duvarı: kullanıcı siteyi uygulama içinde açar, onayı / girişi KENDİSİ yapar ----------
// Çerezler uygulamada kalır; görünmeyen tarayıcı sonraki haberleri aynı oturumla açar. Abonelik duvarı aşılmaz, yalnızca kullanıcının hakkı olan içerik gelir.
window.siteWallInfo = function (art) {
    const url = realLinkOf(art), h = siteHost(url), c = READER_CACHE.get(art.link);
    const pay = (c && c.pay) || PAY_SEEN.has(url) || PAY_SEEN.has(art.link);
    return { type: SITE_WALL.get(h) === 'onay' && !c ? 'onay' : pay ? 'abone' : SITE_WALL.get(h) || '', host: h, url };
};
window.openSiteForArticle = async function (art) {
    const url = realLinkOf(art), h = siteHost(url);
    if (!(window.nativeOpenSite && window.nativeOpenSiteAvailable && window.nativeOpenSiteAvailable())) { window.open(url, '_blank', 'noopener'); return false; }
    const r = await window.nativeOpenSite(url);
    const o = ownSites(); o[h] = Date.now(); try { localStorage.setItem('siteOwn', JSON.stringify(o)); } catch (e) {}
    SITE_WALL.delete(h); READER_CACHE.delete(art.link); _artJobs.delete(art.link);
    [...HTML_SHARED.keys()].forEach(k => { if (siteHost(k) === h) HTML_SHARED.delete(k); });
    if (window.nativeForgetShared) window.nativeForgetShared(h);
    if (r && r.html && siteHost(r.url) === h) {      // kullanıcının ekranında açık olan sayfanın kendisi
        try {
            const html = checkPage(r.html, url, r.url), ps = extractFromHtml(html, art), hs = hintWords(art), txt = ps.join(' ').toLocaleLowerCase('tr');
            let hit = 0; hs.forEach(w => { if (txt.includes(w)) hit++; });
            if (parasLen(ps) >= 150 && hit >= Math.min(2, hs.size)) { publishArticle(art, { paras: ps, via: 'kendi oturumun' }, true); HTML_SHARED.set(url, { t: Date.now(), p: Promise.resolve(r.html) }); }
        } catch (e) {}
    }
    if (originalState.art === art && $id('newsModal').style.display === 'flex') {
        const web = !!($id('tabWeb') && $id('tabWeb').classList.contains('active'));
        originalState.loaded = false; originalState.mounted = false; originalState.cleanForced = false;
        loadReaderText(art, readerToken, undefined, !READER_CACHE.has(art.link));
        if (web) { originalState.noAutoClean = true; doLoadOriginalFrame(false); }
    }
    window.dispatchEvent(new CustomEvent('scrollary-site', { detail: { host: h, link: art.link } }));
    return true;
};
window.findElsewhere = function (art) {              // aynı olayı yazan, herkese açık başka kaynaklar
    const w = art.title.replace(/[^\p{L}\p{N}\s'’-]/gu, ' ').split(/\s+/).filter(x => x.length > 2).slice(0, 8).join(' ');
    if (typeof closeModalSafe === 'function' && $id('newsModal').style.display === 'flex') closeModalSafe('newsModal');
    setTimeout(() => { if (window.wsSearch) window.wsSearch(w, '7d'); window.scrollTo({ top: 0 }); }, 150);
};

// ---------- Orijinal site sekmesi ----------
// Varsayılan "sade önizleme": sayfa proxy'den çekilir, scriptler/reklamlar atılır, tembel görseller açılır.
// Çoğu haber sitesi (Google Haberler yönlendirmeleri dahil) böylece gömülü pencerede sorunsuz görünür.
let frameTimer = null, webTapAt = 0;

function realLinkOf(art) {
    if (!art) return '#';
    let l = art.link;
    if (/news\.google\.com/.test(l)) { const id = gnId(l); l = (id && gnCache[id]) || decodeGoogleNewsUrl(l) || l; }
    return l;
}
window.openRealLink = function () {
    const l = realLinkOf(originalState.art);
    if (l && l !== '#') window.open(l, '_blank', 'noopener');
};

// Sekme: tek dokunuş = uygulama içi önizleme, çift dokunuş = doğrudan asıl haber (tarayıcıda)
// ---------- Son kullanılan mod hafızası ----------
// 'reader' | 'web-sade' | 'web-clean' | 'web-interactive'  (yalnızca kullanıcının bilinçli seçimleri kaydedilir)
window.getLastMode = function () { const m = localStorage.getItem('lastViewMode'); return ['reader', 'web-sade', 'web-clean', 'web-interactive'].includes(m) ? m : 'reader'; };
window.setLastMode = function (m) { try { localStorage.setItem('lastViewMode', m); if (m.indexOf('web-') === 0) localStorage.setItem('lastWebSub', m); } catch (e) {} };
// Orijinal Site sekmesinin alt modu (sade / temiz / etkileşimli), Okuma sekmesine gidip gelmekten etkilenmez
window.getLastWebSub = function () {
    let m = null; try { m = localStorage.getItem('lastWebSub') || localStorage.getItem('lastViewMode'); } catch (e) {}
    return ['web-sade', 'web-clean', 'web-interactive'].includes(m) ? m : 'web-sade';
};

window.onWebTabTap = function () {
    const now = Date.now();
    if (now - webTapAt < 450) { webTapAt = 0; clearTimeout(frameTimer); window.openRealLink(); return; }
    webTapAt = now;
    window.__frameMode = getLastWebSub();
    setLastMode(window.__frameMode);
    switchTab('web');
};

function setBanner(statusHtml, opts = {}) {
    const b = $id('iframeBanner');
    if (!b) return;
    if (opts === true) opts = { interactive: true };     // eski çağrılarla uyum
    const mode = opts.mode || (opts.interactive ? 'sade' : '');   // 'sade' | 'clean' | 'interactive' | '' (durum mesajı)
    const btn = (fn, ico, title) => `<button type="button" class="banner-link alt" onclick="${fn}" title="${title}" aria-label="${title}">${ico}</button>`;
    b.style.display = '';
    b.innerHTML = `<span class="banner-status">${statusHtml}</span><span class="banner-actions">` +
        (mode && mode !== 'interactive' ? btn('reloadFrameInteractive()', '⚡', 'Etkileşimli mod') : '') +
        (mode && mode !== 'clean' ? btn('showCleanView()', '📄', 'Temiz metin görünümü') : '') +
        (mode && mode !== 'sade' ? btn('showSadeView()', '🖼️', 'Sade önizleme') : '') +
        (opts.siteBtn ? `<button type="button" class="banner-link banner-open" onclick="openSiteForArticle(originalState.art)">Siteyi aç</button>` : '') +
        (opts.readerBtn ? btn("setLastMode('reader');switchTab('reader')", '📖', 'Okuma modu') : '') +
        `<a class="banner-link" href="${escapeHtml(realLinkOf(originalState.art))}" target="_blank" rel="noopener" title="Asıl habere git" aria-label="Asıl habere git">↗️</a></span>`;
}

window.showSadeView = function () {
    const st = originalState;
    if (!st.art) return;
    setLastMode('web-sade');
    st.noAutoClean = true; st.loaded = false; st.mounted = false; st.cleanForced = false;
    doLoadOriginalFrame(false);
};
window.showCleanView = function () { setLastMode('web-clean'); const st = originalState; if (st.art && st.link) { setBanner('⏳ Temiz metin hazırlanıyor…'); showCleanFallback(st.art, st.link).then(ok => { if (!ok) setBanner('⚠️ Metin çıkarılamadı', { interactive: true }); }); } };

// Orijinal site sekmesinden yapay zekaya: çubuktaki soruyu (varsayılan "Bu haberi özetle") gönderir
window.askAIFromWeb = function () {
    const i = $id('aiChatInput');
    if (i && !i.value.trim()) i.value = 'Bu haberi özetle';
    if (typeof handleNewChatMessage === 'function') handleNewChatMessage('aiChatInput');
};

function resetOriginalFrame(art) {
    clearTimeout(frameTimer);
    const old = $id('modalIframe');
    const iframe = document.createElement('iframe');
    iframe.id = 'modalIframe'; iframe.className = 'modal-iframe';
    iframe.setAttribute('sandbox', 'allow-popups');
    old.parentNode.replaceChild(iframe, old);
    originalState.art = art; originalState.loaded = false; originalState.html = null; originalState.link = null;
    try { wvRender(null); } catch (e) {}
    setBanner('⏳ Önizleme hazırlanıyor… <small>(çift dokun: tarayıcıda aç)</small>');
}

// ---------- Haberle ilgili video: sayfadaki YouTube/Vimeo/Dailymotion gömmeleri ve doğrudan video dosyaları ----------
// Sade önizlemede site scriptleri/iframe'leri atıldığı için videolar kaybolur; burada ayıklayıp çerçevenin ÜSTÜNDE ayrı bir oynatıcıda sunuyoruz.
function wvExtract(raw, link) {
    const out = [], seen = new Set();
    const add = (u, label) => {
        if (!u) return; let url;
        try { url = new URL(String(u).trim().replace(/&amp;/g, '&'), link).href; } catch (e) { return; }
        let m, kind = null, src = url, id = null;
        if ((m = url.match(/(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?(?:[^#]*&)?v=|v\/|shorts\/)|youtu\.be\/)([\w-]{11})/))) { id = 'yt' + m[1]; kind = 'iframe'; src = 'https://www.youtube-nocookie.com/embed/' + m[1] + '?rel=0&playsinline=1'; label = label || 'YouTube'; }
        else if ((m = url.match(/player\.vimeo\.com\/video\/(\d+)|vimeo\.com\/(\d{5,})/))) { id = 'vm' + (m[1] || m[2]); kind = 'iframe'; src = 'https://player.vimeo.com/video/' + (m[1] || m[2]); label = label || 'Vimeo'; }
        else if ((m = url.match(/dailymotion\.com\/(?:embed\/)?video\/([a-z0-9]+)/i))) { id = 'dm' + m[1]; kind = 'iframe'; src = 'https://www.dailymotion.com/embed/video/' + m[1]; label = label || 'Dailymotion'; }
        else if ((m = url.match(/players\.brightcove\.net\/(\d+)\/([\w-]+)\/index\.html\?(?:[^#]*&)?videoId=([\w:-]+)/))) { id = 'bc' + m[3]; kind = 'iframe'; src = 'https://players.brightcove.net/' + m[1] + '/' + m[2] + '/index.html?videoId=' + m[3]; }
        else if ((m = url.match(/(?:cdn\.jwplayer\.com|content\.jwplatform\.com)\/players\/([\w-]+)\.(?:html|js)/))) { id = 'jw' + m[1]; kind = 'iframe'; src = 'https://cdn.jwplayer.com/players/' + m[1] + '.html'; }
        else if (/\.(mp4|webm|m4v|m3u8)(\?|#|$)/i.test(url) && /^https:/.test(url)) { id = url.replace(/[?#].*$/, ''); kind = 'video'; label = label || 'Video'; }
        if (!kind || seen.has(id)) return;
        seen.add(id); out.push({ id, kind, src, label });
    };
    try {
        const doc = new DOMParser().parseFromString(raw, 'text/html');
        doc.querySelectorAll('meta[property="og:video"],meta[property="og:video:url"],meta[property="og:video:secure_url"],meta[name="twitter:player"],meta[name="twitter:player:stream"]').forEach(m => add(m.getAttribute('content')));
        doc.querySelectorAll('iframe[src],iframe[data-src],iframe[data-lazy-src]').forEach(f => add(f.getAttribute('src') || f.getAttribute('data-src') || f.getAttribute('data-lazy-src')));
        doc.querySelectorAll('video[src],video source[src]').forEach(v => add(v.getAttribute('src')));
        doc.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { (function walk(o) { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(walk); if (/VideoObject/i.test(String(o['@type'] || ''))) { add(o.embedUrl); add(o.contentUrl); } Object.keys(o).forEach(k => walk(o[k])); })(JSON.parse(s.textContent)); } catch (e) {} });
        doc.querySelectorAll('[data-video-id][data-account]').forEach(v => add('https://players.brightcove.net/' + v.dataset.account + '/' + (v.dataset.player || 'default') + '_default/index.html?videoId=' + v.dataset.videoId));
        if (!out.length) {                               // video bilgisi yalnızca sayfanın kendi verisinde (script) duruyorsa
            const txt = raw.replace(/\\u002F/gi, '/').replace(/\\\//g, '/');
            const bc = txt.match(/players\.brightcove\.net\/\d+\/[\w-]+\/index\.html\?videoId=[\w:-]+/);
            const acc = /(^|\.)aljazeera\.com$/.test(new URL(link).hostname) ? '665003303001' : (txt.match(/["']?(?:accountId|account_id|data-account)["']?\s*[:=]\s*["'](\d{10,})["']/) || [])[1];
            const vid = (txt.match(/["'](?:videoId|video_id|brightcoveId|brightcoveVideoId)["']\s*:\s*["']?(\d{12,14})\b/) || [])[1];
            if (bc) add('https://' + bc[0]);
            else if (acc && vid) add('https://players.brightcove.net/' + acc + '/default_default/index.html?videoId=' + vid);
            else { const f = txt.match(/https:\/\/[^\s"'<>\\]+?\.(?:mp4|m3u8)(?:\?[^\s"'<>\\]*)?/i); if (f) add(f[0]); }
        }
    } catch (e) {}
    // Aynı video hem mp4 hem m3u8 verilmişse her cihazda açılan mp4 öne geçsin
    out.sort((a, b) => /\.m3u8/i.test(a.src) - /\.m3u8/i.test(b.src));
    return out.slice(0, 4);
}
let wvList = [];
const wvFrame = m => { try { const f = $id('modalIframe'); if (f && f.contentWindow) f.contentWindow.postMessage(m, '*'); } catch (e) {} };
function wvStop() {                                      // oynatıcıyı kaldırır: ses arkada sürmesin
    const bar = $id('webVideoBar'); if (!bar || !bar.classList.contains('open')) return;
    const box = bar.querySelector('.wv-box');
    box.querySelectorAll('video').forEach(v => { try { v.pause(); if (v._hls) v._hls.destroy(); v.removeAttribute('src'); v.load(); } catch (e) {} });
    box.innerHTML = ''; bar.classList.remove('open'); wvFrame({ rdVideoState: 0 });
}
function wvHls(el, src, fail) {                          // m3u8'i kendi açamayan cihazlarda küçük oynatıcı kitaplığı (yalnızca gerekince yüklenir)
    const go = () => { try { if (!window.Hls || !window.Hls.isSupported()) return fail(); const h = el._hls = new window.Hls(); h.on(window.Hls.Events.ERROR, (e, d) => { if (d.fatal) fail(); }); h.loadSource(src); h.attachMedia(el); el.play().catch(() => {}); } catch (e) { fail(); } };
    if (window.Hls) return go();
    const sc = document.createElement('script'); sc.src = 'hls.light.min.js'; sc.onload = go; sc.onerror = fail; document.head.appendChild(sc);
}
function wvPlay(i) {
    const bar = $id('webVideoBar'), v = wvList[i]; if (!bar || !v) return;
    wvStop();
    try { window.speechSynthesis.cancel(); } catch (e) {}
    const box = bar.querySelector('.wv-box'); bar.classList.add('open');
    if (wvList.length > 1) {
        const row = document.createElement('div'); row.className = 'wv-pick';
        wvList.forEach((x, k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Video ' + (k + 1); b.className = k === i ? 'on' : ''; b.onclick = () => wvPlay(k); row.appendChild(b); });
        box.appendChild(row);
    }
    let el;
    if (v.kind === 'video') {
        el = document.createElement('video'); el.controls = true; el.playsInline = true; el.autoplay = true; el.setAttribute('playsinline', '');
        let tried = !/\.m3u8/i.test(v.src);
        const fail = () => {
            if (!el.isConnected || box.querySelector('.wv-err')) return;
            const d = document.createElement('div'); d.className = 'wv-err'; d.innerHTML = '<span>Site bu videoyu yalnızca kendi sayfasında oynatıyor.</span>';
            const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Sitede izle'; b.onclick = () => window.openRealLink(); d.appendChild(b); el.replaceWith(d);
        };
        el.addEventListener('error', () => { if (!tried) { tried = true; el.removeAttribute('src'); wvHls(el, v.src, fail); } else if (!el._hls) fail(); });
        el.src = v.src;
    } else {
        el = document.createElement('iframe'); el.src = v.src + (/\?/.test(v.src) ? '&' : '?') + (/brightcove/.test(v.src) ? 'autoplay=true' : 'autoplay=1');
        el.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; el.allowFullscreen = true; el.referrerPolicy = 'strict-origin-when-cross-origin'; el.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation allow-popups');
    }
    el.className = 'wv-player'; box.appendChild(el);
    if (v.kind === 'video') { const p = el.play(); if (p && p.catch) p.catch(() => {}); }
    wvFrame({ rdVideoState: 1 });
}
window.wvPlay = wvPlay; window.wvStop = wvStop;
function wvRender(vids) {
    if (window.IS_TV) return wvRenderTv(vids);
    const iv = $id('iframeView'); if (!iv) return;
    let bar = $id('webVideoBar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'webVideoBar'; const bn = $id('iframeBanner'); bn.parentNode.insertBefore(bar, bn.nextSibling); }
    wvStop(); bar.innerHTML = ''; wvList = vids || [];
    if (!wvList.length) { bar.style.display = 'none'; return; }
    bar.style.display = '';
    const head = document.createElement('button'); head.type = 'button'; head.className = 'wv-head';
    head.innerHTML = '<i class="wv-ico"></i><span class="wv-on">Videoyu oynat</span><span class="wv-off">Videoyu kapat</span>';
    head.onclick = () => bar.classList.contains('open') ? wvStop() : wvPlay(0);
    const box = document.createElement('div'); box.className = 'wv-box';
    bar.appendChild(head); bar.appendChild(box);
}
// Sayfadaki oynat düğmesine / kapak görseline dokununca uygulamanın oynatıcısı açılır
window.addEventListener('message', e => {
    const i = e.data && e.data.rdVideo, f = $id('modalIframe');
    if (!Number.isInteger(i) || !f || e.source !== f.contentWindow || !wvList[i]) return;
    wvPlay(i);
});
// Haber penceresi kapanınca video da dursun
document.addEventListener('DOMContentLoaded', () => { const m = $id('newsModal'); if (m && !window.IS_TV) new MutationObserver(() => { if (m.style.display === 'none') wvStop(); }).observe(m, { attributes: true, attributeFilter: ['style'] }); });
// Sade önizleme sayfasının içinde çalışır (n: video sayısı). Sitenin kendi oynatıcı kodu atıldığı için dokunuşu yakalayıp üst pencereye bildirir.
function rdVideoTap(page) {
    var last = null, RE = /(^|[\s_-])(play|player|playbtn|playbutton|oynat|izle|video)([\s_-]|$)/i;
    function big(x, y) { return document.elementsFromPoint(x, y).filter(function (n) { return /^(IMG|PICTURE|VIDEO|FIGURE)$/.test(n.tagName) && n.getBoundingClientRect().width > innerWidth * .6 && n.getBoundingClientRect().top + scrollY < innerHeight * 1.5; })[0]; }
    document.addEventListener('click', function (e) {
        var t = e.target; if (!t || !t.closest) return;
        var mark = t.closest('[data-rdv]'), idx = 0, host = mark;
        if (mark) idx = +mark.getAttribute('data-rdv');
        else {
            if (t.closest('header,nav,footer,h1,h2,h3,p')) return;
            var a = t.closest('a[href]');
            if (a) { var h = a.href.split('#')[0].replace(/\/$/, ''); if (h && h !== page && h.indexOf('javascript:') !== 0 && h.indexOf('about:') !== 0) return; }
            for (var n = t, k = 0; n && n !== document.body && k < 6; n = n.parentElement, k++) {
                var s = (n.getAttribute('class') || '') + ' ' + (n.getAttribute('aria-label') || '') + ' ' + (n.getAttribute('title') || '') + ' ' + (n.getAttribute('data-testid') || '');
                if (RE.test(s.replace(/([a-z])([A-Z])/g, '$1 $2')) && n.offsetHeight < innerHeight * 1.1 && (n.textContent || '').length < 200) { host = n; break; }
            }
            host = big(e.clientX, e.clientY) || host;
        }
        if (!host) return;
        e.preventDefault(); e.stopPropagation(); last = host;
        parent.postMessage({ rdVideo: idx }, '*');
    }, true);
    addEventListener('message', function (e) { var d = e.data || {}; if (d.rdVideoState === 1) scrollTo({ top: 0, behavior: 'smooth' }); });
}
function wvRenderTv(vids) {   // TV'deki eski davranış aynen
    const iv = $id('iframeView'); if (!iv) return;
    let bar = $id('webVideoBar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'webVideoBar'; const bn = $id('iframeBanner'); bn.parentNode.insertBefore(bar, bn.nextSibling); }
    bar.innerHTML = ''; bar.classList.remove('open');
    if (!vids || !vids.length) { bar.style.display = 'none'; return; }
    bar.style.display = '';
    const head = document.createElement('button'); head.type = 'button'; head.className = 'wv-head';
    head.textContent = '🎬 Haberle ilgili video' + (vids.length > 1 ? 'lar (' + vids.length + ')' : '') + ' ▾';
    const box = document.createElement('div'); box.className = 'wv-box';
    head.onclick = () => {
        const open = bar.classList.toggle('open');
        head.textContent = head.textContent.replace(/[▾▴]$/, open ? '▴' : '▾');
        if (open && !box.firstChild) vids.forEach(v => {
            let el;
            if (v.kind === 'video') { el = document.createElement('video'); el.src = v.src; el.controls = true; el.playsInline = true; el.preload = 'metadata'; }
            else { el = document.createElement('iframe'); el.src = v.src; el.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; el.allowFullscreen = true; el.referrerPolicy = 'strict-origin-when-cross-origin'; el.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation allow-popups'); }
            el.className = 'wv-player'; box.appendChild(el);
        });
        if (!open) box.innerHTML = '';   // kapatınca oynatma durur
    };
    bar.appendChild(head); bar.appendChild(box);
}
window.wvRender = wvRender;

// Sayfayı iframe'e uygun hale getirir
function prepareFrameHtml(rawHtml, link, interactive) {
    const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
    doc.querySelectorAll('meta[http-equiv]').forEach(m => { if (/refresh|content-security-policy/i.test(m.getAttribute('http-equiv'))) m.remove(); });
    doc.querySelectorAll('img, source').forEach(el => {
        const ds = el.getAttribute('data-src') || el.getAttribute('data-lazy-src') || el.getAttribute('data-original');
        if (ds && (!el.getAttribute('src') || /^data:|placeholder|blank|1x1/i.test(el.getAttribute('src')))) el.setAttribute('src', ds);
        else if (!el.getAttribute('src') || /^data:|placeholder|blank|1x1|loading|lazy/i.test(el.getAttribute('src'))) {   // sitelerin kendine özgü tembel yükleme adları
            const at = [...el.attributes].find(a => /^data-/.test(a.name) && !/srcset/.test(a.name) && /^(https?:)?\/\/\S+\.(jpe?g|png|webp|avif)(\?\S*)?$/i.test(a.value.trim()));
            if (at) el.setAttribute('src', at.value.trim());
        }
        const dss = el.getAttribute('data-srcset') || el.getAttribute('data-lazy-srcset');
        if (dss) el.setAttribute('srcset', dss);
        el.removeAttribute('loading');
    });
    if (!interactive) {
        // Siteler CSS'i çoğunlukla preload + script ile yükler; scriptleri attığımız için stilleri elle etkinleştiriyoruz
        doc.querySelectorAll('link[rel="preload"][as="style"], link[rel="alternate stylesheet"]').forEach(l => l.setAttribute('rel', 'stylesheet'));
        doc.querySelectorAll('link[rel~="stylesheet"][media]').forEach(l => { if (/print|^$/i.test(l.getAttribute('media'))) l.setAttribute('media', 'all'); });
        doc.querySelectorAll('noscript').forEach(n => { try { const t = new DOMParser().parseFromString('<body>' + n.textContent + '</body>', 'text/html'); t.querySelectorAll('link[rel~="stylesheet"]').forEach(l => (doc.head || doc.documentElement).appendChild(doc.importNode(l, true))); } catch (e) {} });
        const vids = window.IS_TV ? [] : wvExtract(rawHtml, link);
        if (vids.length) {
            const idOf = u => { const x = u ? wvExtract('<iframe src="' + String(u).replace(/"/g, '&quot;') + '"></iframe>', link)[0] || wvExtract('<video src="' + String(u).replace(/"/g, '&quot;') + '"></video>', link)[0] : null; return x ? vids.findIndex(v => v.id === x.id) : -1; };
            doc.querySelectorAll('iframe, video').forEach(n => {
                const sr = n.querySelector && n.querySelector('source[src]');
                let i = idOf(n.getAttribute('src') || n.getAttribute('data-src') || n.getAttribute('data-lazy-src') || (sr && sr.getAttribute('src')));
                if (i < 0 && n.tagName === 'VIDEO') i = 0;
                if (i < 0) return;
                const y = /^yt(.+)/.exec(vids[i].id), im = y ? 'https://i.ytimg.com/vi/' + y[1] + '/hqdefault.jpg' : n.getAttribute('poster');
                const d = doc.createElement('div'); d.className = 'rdv'; d.setAttribute('data-rdv', i); d.setAttribute('role', 'button'); d.setAttribute('aria-label', 'Videoyu oynat');
                if (im) { const g = doc.createElement('img'); g.setAttribute('src', im); g.setAttribute('alt', ''); d.appendChild(g); }
                d.appendChild(doc.createElement('b')); n.replaceWith(d);
            });
            const vs = doc.createElement('style'); vs.textContent = '.rdv{position:relative!important;display:block!important;width:100%!important;height:auto!important;aspect-ratio:16/9;background:#0b1220;overflow:hidden;cursor:pointer;margin:0 0 14px}.rdv img{position:absolute!important;inset:0;width:100%!important;height:100%!important;object-fit:cover}.rdv b{position:absolute;left:50%;top:50%;width:68px;height:68px;margin:-34px 0 0 -34px;border-radius:50%;background:#e0305f}.rdv b:after{content:"";position:absolute;left:27px;top:21px;border:13px solid transparent;border-left:20px solid #fff;border-right:0}';
            (doc.head || doc.documentElement).appendChild(vs);
        }
        doc.querySelectorAll('noscript').forEach(n => { const im = n.querySelector('img[src]'); if (!im) return; const pv = n.previousElementSibling; if (pv && pv.tagName === 'IMG' && !/^data:|placeholder|blank|1x1/i.test(pv.getAttribute('src') || 'data:')) return; if (pv && pv.tagName === 'IMG') pv.remove(); n.replaceWith(im); });
        doc.querySelectorAll('script, iframe, object, embed, link[rel="preload"], link[rel="modulepreload"]').forEach(n => n.remove());
        doc.querySelectorAll('[class*="advert"], [class*="reklam"], [id*="advert"], [id*="reklam"], [class*="cookie"], [id*="cookie"], [class*="consent"], [id*="consent"]').forEach(n => n.remove());
    } else {
        doc.querySelectorAll('script').forEach(s => { const c = s.textContent; if (/window\.location|top\.location|document\.location/.test(c)) s.textContent = c.replace(/(window|top|document)\.location(\.href)?\s*=/g, 'void 0;//').replace(/location\.replace\(/g, 'void(').replace(/location\.assign\(/g, 'void('); });
    }
    const head = doc.head || doc.documentElement.insertBefore(doc.createElement('head'), doc.body);
    const base = doc.createElement('base'); base.setAttribute('href', link); base.setAttribute('target', '_blank');
    head.insertBefore(base, head.firstChild);
    // Mobil okuma için güvenli sıfırlama: devasa logo/görsel, yatay taşma, atla-bağlantıları, menü/alt bilgi
    if (!interactive && doc.documentElement) { doc.documentElement.className = (doc.documentElement.className || '').replace(/\bjs\b/g, '') + ' no-js'; }
    const vp = doc.createElement('meta'); vp.setAttribute('name', 'viewport'); vp.setAttribute('content', 'width=device-width,initial-scale=1'); head.insertBefore(vp, head.firstChild);
    const rf = doc.createElement('meta'); rf.setAttribute('name', 'referrer'); rf.setAttribute('content', 'no-referrer'); head.insertBefore(rf, head.firstChild);
    const rs = doc.createElement('style');
    const hide = ['a[href^="#"][class*="skip"]','a[href*="#main"]','a[href*="#content"]','a[href*="#footer"]','a[href*="#menu"]','.skip-link','.sr-only','.screen-reader-text','footer','aside',
        '[class*="newsletter"]','[class*="social-"]','[class*="share"]','[class*="breadcrumb"]','[class*="related"]','[class*="popular"]','[class*="most-read"]','[class*="cok-okunan"]']
        .map(s => s + ':not(body):not(html):not(main):not(article):not(#content)').join(',');
    // Scriptsiz ortamda JS'in açacağı içerikler gizli kalır: ön yükleyiciler, 'yükleniyor' perdeleri, opaklık 0 animasyonları
    const reveal = 'html,body{opacity:1!important;visibility:visible!important;display:block!important;height:auto!important;overflow-y:visible!important;position:static!important}' +
        '[class*="preloader"],[id*="preloader"],[class*="page-loader"],[class*="splash"],[class*="loading-screen"],[class*="modal-backdrop"],[class*="overlay"][class*="fixed"],[class*="paywall"],[class*="popup"],[id*="popup"],[class*="onesignal"]{display:none!important}' +
        '[data-aos],[class*="reveal"],[class*="fade-in"],[class*="lazy"],[class*="animate"],.js-hidden{opacity:1!important;visibility:visible!important;transform:none!important}';
    rs.textContent = 'html,body{max-width:100%;overflow-x:hidden}img,video,svg,canvas,table{max-width:100%!important;height:auto}svg:not([width]){max-height:3em}' +
        (interactive ? '' : reveal + hide + '{display:none!important}') + 'body{line-height:1.6;word-wrap:break-word}';
    head.appendChild(rs);
    if (!interactive) {
        // Siteler içeriği JS gelene kadar gizler (opacity:0, preloader...). Scriptleri attığımız için gösterimi zorluyoruz.
        rs.textContent += 'html,body{opacity:1!important;visibility:visible!important;display:block!important;height:auto!important;overflow:visible!important;position:static!important}' +
            '[class*="preloader"],[id*="preloader"],[class*="page-loader"],[id*="page-loader"],[class*="spinner"],[class*="skeleton"]{display:none!important}';
        [doc.documentElement, doc.body].forEach(el => { if (el) el.className = (el.className || '').replace(/\b(no-?scroll|loading|preload\w*|is-loading|js-loading|modal-open|overflow-hidden)\b/g, ''); });
        doc.querySelectorAll('*').forEach(el => { [...el.attributes].forEach(a => { if (/^on/i.test(a.name)) el.removeAttribute(a.name); }); });
        const chk = doc.createElement('script');
        chk.textContent = "addEventListener('load',function(){setTimeout(function(){try{var t=(document.body.innerText||'').replace(/\\s+/g,' ').trim().length;var h=document.documentElement.scrollHeight;parent.postMessage({rdBlank:t<250||h<400},'*')}catch(e){}},700)})";
        (doc.body || doc.documentElement).appendChild(chk);
        if (doc.querySelector('.rdv') || (!window.IS_TV && wvExtract(rawHtml, link).length)) { const vt = doc.createElement('script'); vt.textContent = '(' + rdVideoTap + ')(' + JSON.stringify(link.split('#')[0].replace(/\/$/, '')).replace(/</g, '\\u003c') + ')'; (doc.body || doc.documentElement).appendChild(vt); }
    }
    const textLen = (doc.body ? doc.body.textContent : '').replace(/\s+/g, ' ').trim().length;
    return { html: '<!DOCTYPE html>' + doc.documentElement.outerHTML, textLen };
}


// Sade önizleme boş çıkarsa (içerik JS ile çiziliyorsa) otomatik temiz metin görünümüne geç
window.addEventListener('message', async (e) => {
    if (!e.data || typeof e.data.rdBlank !== 'boolean') return;
    const f = $id('modalIframe');
    if (!f || e.source !== f.contentWindow) return;
    const st = originalState, art = st.art;
    if (!art || !e.data.rdBlank || !st.link || f.dataset.interactive === '1') return;
    if (await showCleanFallback(art, st.link)) return;
    setBanner('⚠️ Sayfa boş göründü — okuma modunu dene', { interactive: true, readerBtn: true });
});

// TV kumandası için: çerçevenin içi başka kökenli olduğundan kaydırma/yazı boyutu mesajla yapılır
const TV_FRAME_JS = '<script>addEventListener("message",function(e){var d=e.data||{};try{if(d.tvScroll)window.scrollBy(0,d.tvScroll);if(d.tvZoom)document.documentElement.style.zoom=d.tvZoom}catch(x){}})<\/script>';

function mountFrame(html, interactive) {
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => TV_FRAME_JS + '</body>') : html + TV_FRAME_JS;
    const old = $id('modalIframe');
    const iframe = document.createElement('iframe');
    iframe.id = 'modalIframe'; iframe.className = 'modal-iframe';
    // allow-same-origin YOK: yabancı scriptler uygulamanın verilerine (giriş, localStorage) erişemesin
    iframe.setAttribute('sandbox', interactive ? 'allow-scripts allow-forms allow-popups' : 'allow-scripts allow-popups');   // sade modda sitenin scriptleri atılmış olur; sadece bizim boşluk kontrolü çalışır
    if (interactive) iframe.dataset.interactive = '1';
    iframe.srcdoc = html;
    iframe.addEventListener('load', () => { if (window.tvApplyZoom) window.tvApplyZoom(); });
    old.parentNode.replaceChild(iframe, old);
    return iframe;
}

window.loadOriginalFrame = function () {
    const st = originalState;
    if (!st.art || st.loaded) return;
    clearTimeout(frameTimer);
    const mode = window.__frameMode; window.__frameMode = null;       // son kullanılan alt mod (sade / temiz / etkileşimli)
    const run = () => { st.forceClean = mode === 'web-clean'; doLoadOriginalFrame(mode === 'web-interactive'); };
    if (window.__frameNow) { window.__frameNow = false; run(); return; }   // doğrudan 'gömülü aç' seçildiyse bekleme yok
    frameTimer = setTimeout(run, 450);   // çift dokunuş gelirse yüklemeye hiç girme
};

window.reloadFrameInteractive = function () {
    setLastMode('web-interactive');
    if (!originalState.html) return;
    const { html } = prepareFrameHtml(originalState.html, originalState.link, true);
    mountFrame(html, true);
    setBanner('⚡ Etkileşimli mod', { mode: 'interactive' });
};

function buildCleanPage(art, paras, trans, title) {
    const e = escapeHtml;
    const body = trans
        ? paras.map((p, i) => trans[i] ? `<p>${e(trans[i])}</p><p class="o">${e(p)}</p>` : `<p>${e(p)}</p>`).join('')
        : paras.map(p => `<p>${e(p)}</p>`).join('');
    const bar = trans ? `<input type="checkbox" id="so"><label for="so">🌐 Orijinal metni de göster</label>` : '';
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank">` +
        `<style>body{font:18px/1.75 Georgia,serif;margin:0 auto;padding:18px 18px 40px;max-width:720px;color:#1e293b;background:#fff}h1{font:700 1.45rem/1.3 system-ui,sans-serif;margin:.3em 0 .6em}img{max-width:100%;border-radius:8px;margin:0 0 14px}.m{color:#64748b;font:.8rem system-ui,sans-serif}p{margin:0 0 1em}` +
        `.o{display:none;color:#64748b;font-size:.85em;border-left:3px solid #cbd5e1;padding-left:10px}#so:checked~.o,#so:checked~p.o{display:block}#so{display:none}label{display:inline-block;margin:6px 0 14px;padding:4px 10px;border:1px solid #cbd5e1;border-radius:14px;font:.78rem system-ui,sans-serif;color:#475569}#so:checked+label{background:#e0f2fe}</style></head><body>` +
        `<div class="m">${e(art.source)}</div><h1>${e(title || art.title)}</h1>${bar}${art.image ? `<img src="${e(art.image)}" alt="">` : ''}${body}</body></html>`;
}

// Site proxylere izin vermiyorsa: metni başka yoldan alıp temiz bir sayfa olarak göster (+ yapay zeka bağlamı)
async function showCleanFallback(art, link) {
    try {
        const hit = await obtainArticle(art, false);
        if (!hit) return false;
        if (originalState.art !== art) return true;
        originalState.mounted = true;
        mountFrame(buildCleanPage(art, hit.paras), false);
        if (window.nlTranslateParas) {   // ana dilde okuma modu: yabancı metin çevrilince sayfa yenilenir (orijinal metin açılır kapanır)
            setBanner('🌐 Metin ana dile çevriliyor…', { mode: 'clean', readerBtn: true });
            window.nlTranslateParas(hit.paras).then(tr => {
                if (!tr || originalState.art !== art) { if (originalState.art === art && tr === null) setBanner('📄 Site önizlemeyi engelledi — temiz metin görünümü', { mode: 'clean', readerBtn: true }); return; }
                mountFrame(buildCleanPage(art, hit.paras, tr, window.nlTitle ? window.nlTitle(art) : art.title), false);
                setBanner('🌐 Ana dile çevrildi — temiz metin görünümü', { mode: 'clean', readerBtn: true });
            });
        }
        if (typeof resetArticleChat === 'function') resetArticleChat(hit.paras.join('\n'), art.description);
        setBanner('📄 Site önizlemeyi engelledi — temiz metin görünümü', { mode: 'clean', readerBtn: true });
        return true;
    } catch (e) { return false; }
}

async function doLoadOriginalFrame(interactive) {
    const st = originalState;
    const art = st.art;
    if (!art || st.loaded) return;
    st.loaded = true;
    st.mounted = false; st.cleanForced = false;
    let link = art.link;
    let cleanTimer = null;
    // Google Haberler kaynaklı haber: bekletmeden doğrudan temiz metin görünümü.
    // Diğer siteler: 1,5 sn içinde sayfa pencerede çizilemezse temiz metin görünümüne düş.
    const isGoogle = /news\.google\.com/.test(link);
    const forceClean = !!st.forceClean; st.forceClean = false;
    const noAuto = !!st.noAutoClean; st.noAutoClean = false;   // kullanıcı bilerek sade önizlemeyi seçti
    if (!interactive && !noAuto) cleanTimer = setTimeout(async () => {
        if (st.art !== art || st.mounted) return;
        st.cleanForced = true;
        const ok = await showCleanFallback(art, art.link);
        if (!ok) {                                    // temiz metin çıkmadıysa normal akış sürsün
            st.cleanForced = false;
            if (st.html && st.link && !st.mounted && st.art === art) {   // sayfa zaten inmişse sade önizlemeyi şimdi göster
                let p = prepareFrameHtml(st.html, st.link, false), im = false;
                if (p.textLen < 300) { p = prepareFrameHtml(st.html, st.link, true); im = true; }
                st.mounted = true; mountFrame(p.html, im);
                setBanner(im ? '⚡ Etkileşimli mod' : '✅ Sade önizleme (reklamsız)', { mode: im ? 'interactive' : 'sade' });
            }
        }
    }, (isGoogle || forceClean) ? 0 : 1500);
    try {
        if (/news\.google\.com/.test(link)) {
            setBanner('⏳ Haber adresi çözülüyor…');
            link = await resolveGoogleNewsUrl(link, art);
            if (st.art !== art) return;
            if (!link) throw new Error('gn');
            refreshRealLinks(art);
        }
        setBanner('⏳ Sayfa indiriliyor…');
        const raw = await getHtmlShared(link);
        if (st.art !== art) return;
        st.html = raw; st.link = link;
        try { wvRender(wvExtract(raw, link)); } catch (e) {}
        // Orijinal sekmesindeki sayfa "gerçek" sayılır: okuma modunda metin yoksa, uyarı sayfasıysa ya da bu sayfadan çıkan metin belirgin biçimde daha uzunsa okuma metni bundan alınır
        if (!(art.content && art.content.length > 500)) {
            try {
                const paras = extractFromHtml(raw, art), len = parasLen(paras);
                const hs = hintWords(art), txt = paras.join(' ').toLocaleLowerCase('tr'); let near = 0; hs.forEach(w => { if (txt.includes(w)) near++; });
                // kısa haberler (110+ karakter) da başlıkla örtüşüyorsa geçerlidir
                if (len >= 350 || (len >= 110 && near >= Math.min(2, hs.size))) {
                    if (publishArticle(art, { paras, via: 'orijinal sayfa' })) {
                        if (typeof resetArticleChat === 'function') resetArticleChat(paras.join('\n'), art.description);
                        window.readerSyncFromCache();
                    }
                }
            } catch (e) {}
        }
        let prep = prepareFrameHtml(raw, link, interactive);
        let interactiveMode = interactive;
        if (!interactive && prep.textLen < 300) {            // sade modda boş görünüyorsa sayfa scriptle çiziliyordur
            prep = prepareFrameHtml(raw, link, true); interactiveMode = true;
        }
        clearTimeout(cleanTimer);
        if (st.cleanForced) {                       // temiz metin zaten açık; tam siteyi isteyen ⚡ ile açabilir
            st.html = raw; st.link = link;
            setBanner('📄 Temiz metin görünümü', { mode: 'clean', readerBtn: true });
            return;
        }
        st.mounted = true;
        mountFrame(prep.html, interactiveMode);
        setBanner(interactiveMode ? '⚡ Etkileşimli mod' : '✅ Sade önizleme (reklamsız)', { mode: interactiveMode ? 'interactive' : 'sade' });
    } catch (e) {
        clearTimeout(cleanTimer);
        if (st.art !== art) return;
        if (st.cleanForced && st.mounted) { setBanner('📄 Temiz metin görünümü', { mode: 'clean', readerBtn: true }); return; }
        const ok = link && !/news\.google\.com/.test(link) ? await showCleanFallback(art, link) : false;
        if (ok || st.art !== art) return;
        st.loaded = false;                           // tekrar basınca yeniden denesin
        const wt = window.siteWallInfo(art).type;
        setBanner(e && e.message === 'gn' ? '⚠️ Google Haberler adresi çözülemedi' : wt === 'onay' ? 'Site çerez onayı istiyor' : wt === 'abone' ? 'Bu haber abonelere özel' : '⚠️ Site önizlemeye izin vermedi', { readerBtn: true, siteBtn: !!wt });
        if (!st.mounted && !window.IS_TV) mountFrame('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:17px/1.6 system-ui;margin:0;padding:48px 24px;text-align:center;color:#334155;background:#fff"><p>' + escapeHtml(FAIL_TXT[wt](siteHost(realLinkOf(art)))[1]) + '</p></body>', false);
    }
}

// ---------- Ana giriş ----------
async function openModal(art) {
    const token = ++readerToken;
    $id('modalSource').innerText = art.source;
    refreshRealLinks(art);
    $id('modalTitle').innerText = art.title;
    $id('modalDesc').innerText = art.description;
    if (window.nlModalHook) window.nlModalHook(art);

    const chatInput = $id('aiChatInput');
    if (chatInput) chatInput.value = 'Bu haberi özetle';
    const aiModal = $id('aiInlineResult');
    if (aiModal) { aiModal.classList.remove('show'); aiModal.style.display = 'none'; }

    const imgEl = $id('modalImg'), body = $id('modalBodyArea');
    if (!art.image) { body.setAttribute('data-default-img', 'true'); imgEl.style.display = 'none'; }
    else { body.removeAttribute('data-default-img'); imgEl.src = art.image; imgEl.style.display = 'block'; imgEl.className = 'reader-image'; }

    initReaderFontControls(); applyReaderFont();
    switchTab('reader');
    openModalSafe('newsModal');
    body.scrollTop = 0;
    resetOriginalFrame(art);
    await loadReaderText(art, token);
}

document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $id('newsModal') && $id('newsModal').style.display === 'flex') closeModalSafe('newsModal');
});


// ---------- Google çözüm tanısı (Ayarlar'dan çalışır; ekran görüntüsü gönderilebilir) ----------
window.runGnDiagnostic = async function () {
    const out = $id('gnDiagOut');
    if (!out) return;
    const lines = [];
    const show = () => { out.textContent = lines.join('\n'); };
    const arts = (typeof allArticles !== 'undefined' ? allArticles : []);
    const a = arts.find(x => x && /news\.google\.com/.test(x.link));
    if (!a) { out.textContent = 'Akışta Google Haberler kaynaklı haber yok.'; return; }
    const id = gnId(a.link);
    delete gnCache[id]; READER_CACHE.delete(a.link);
    try { localStorage.removeItem('gnPageDownUntil'); const pm = pubFeedMap(), dd = artDomain(a); delete pm[dd]; delete pm[dd + '_t']; pubFeedSave(pm); delete PUB_FEED_MEM[dd]; } catch (e) {}
    lines.push('Haber: ' + a.title.slice(0, 60), 'Yayıncı adresi: ' + (a.pubUrl || 'YOK'), 'Worker: ' + (workerBase() || (workerDown() ? 'ulaşılamıyor' : 'kapalı')));
    show();
    let wb0 = ''; try { wb0 = (localStorage.getItem('workerUrl') || '').trim().replace(/\/+$/, ''); } catch (e) {}
    if (wb0) {
        const sec = t => ((Date.now() - t) / 1000).toFixed(1) + ' sn';
        let tw = Date.now();
        try { const x = await fetchWithTimeout(wb0 + '/', 6000); lines.push('Worker ana sayfa: ' + x.status + ' (' + sec(tw) + ')'); }
        catch (e) { lines.push('Worker ana sayfa: ULAŞILAMIYOR (' + sec(tw) + ', ' + ((e && e.message) || e) + ')'); }
        show(); tw = Date.now();
        try { const x = await fetchWithTimeout(wb0 + '/resolve?url=' + encodeURIComponent(a.link), 25000); const tx = await x.text(); lines.push('Worker /resolve: ' + x.status + ' (' + sec(tw) + ') ' + tx.replace(/\s+/g, ' ').slice(0, 110)); }
        catch (e) { lines.push('Worker /resolve: HATA (' + sec(tw) + ', ' + ((e && e.message) || e) + ')'); }
        show();
    }
    lines.push('⏳ çözülüyor…'); show();
    const t0 = Date.now();
    const real = await resolveGoogleNewsUrl(a.link, a);
    lines.pop();
    lines.push('Çözüm: ' + (real ? 'OK ' + real.slice(0, 70) : 'BAŞARISIZ') + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' sn)', '--- adımlar ---');
    GN_TRACE.forEach(s => lines.push('+' + (s.at / 1000).toFixed(1) + 's ' + s.step + ': ' + s.status + (s.ms ? ' ' + (s.ms / 1000).toFixed(1) + 'sn' : '') + (s.extra ? ' | ' + s.extra : '')));
    show();
    if (real) {
        lines.push('--- metin çıkarma ---'); show();
        const t1 = Date.now();
        try { const hit = await extractArticle(real, a, true); lines.push('OK: ' + hit.paras.length + ' paragraf, yol: ' + hit.via + ' (' + ((Date.now() - t1) / 1000).toFixed(1) + ' sn)'); }
        catch (e) { lines.push('HATA: ' + (e && e.message) + ' (' + ((Date.now() - t1) / 1000).toFixed(1) + ' sn)'); }
        show();
    }
};

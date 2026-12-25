// websearch.js v1 — Genel haber araması: izlenen kaynaklar dışında, web'de (Google Haberler + Bing Haberler) aranan haberler aynı kartlarla listelenir.
//  • Arama kutusuna yazıp "🌐 Web'de ara" → sonuçlar kartlarla gelir; üstteki çubuktan süre (1 saat / 24 saat / 7 gün / 30 gün / tümü) seçilir,
//    "✕ Akışa dön" ile normal listeye tek dokunuşla dönülür.
//  • Sesli komut: "<konu> ile ilgili son 1 saatteki haberleri ara", "son 3 günde <konu>", "internette <konu> ara", "akışa dön" vb.
// Mevcut akışa dokunmaz: yalnızca handleSearch başında window.wsActive kontrolü vardır.
(function () {
    'use strict';
    window.wsActive = false;
    window.wsArticles = [];
    let wsQuery = '', wsWin = (() => { try { const v = localStorage.getItem('wsWinPref'); return /^(\d+[hdw]|any)$/.test(v || '') ? v : 'any'; } catch (e) { return 'any'; } })(), wsToken = 0, wsLoading = false, bar = null;
    const WINS = [['1h', '1 saat'], ['6h', '6 saat'], ['24h', '24 saat'], ['7d', '7 gün'], ['30d', '30 gün'], ['any', 'Tümü']];

    const T = () => (typeof TRANSLATIONS !== 'undefined' && TRANSLATIONS[currentRegion]) || {};
    function esc(s) { return typeof escapeHtml === 'function' ? escapeHtml(s) : String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

    function winMs(w) {
        const m = /^(\d+)([hdw])$/.exec(w || '');
        if (!m) return 0;
        return parseInt(m[1], 10) * ({ h: 3600e3, d: 864e5, w: 7 * 864e5 }[m[2]]);
    }
    function winLabel(w) {
        const m = /^(\d+)([hdw])$/.exec(w || '');
        if (!m) return 'tüm zamanlar';
        const n = m[1], u = { h: 'saat', d: 'gün', w: 'hafta' }[m[2]];
        return 'son ' + n + ' ' + u;
    }
    function bingInterval(w) {
        const ms = winMs(w);
        if (!ms) return '';
        return ms <= 3600e3 ? '4' : ms <= 864e5 ? '7' : ms <= 7 * 864e5 ? '8' : '9';
    }
    function titleKey(t) { return String(t || '').toLowerCase().replace(/\s+-\s+[^-]{2,40}$/, '').replace(/[^a-z0-9ğüşıöç]+/gi, '').slice(0, 60); }

    function hostName(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return 'Web'; } }

    // ---------- Arama ----------
    const TERM_SEP = ' | ';      // birden çok favori kelime: "deprem | maden" → her biri ayrı aranıp birleştirilir
    async function fetchWeb(query, w) {
        const terms = String(query).split(TERM_SEP).map(s => s.trim()).filter(Boolean).slice(0, 6);
        if (terms.length <= 1) return fetchWeb1(terms[0] || query, w);
        const lists = await Promise.all(terms.map(t => fetchWeb1(t, w).catch(() => [])));
        const out = [], seenL = new Set(), seenT = new Set();
        lists.forEach(l => l.forEach(a => {
            const lk = typeof normLink === 'function' ? normLink(a.link) : a.link, tk = titleKey(a.title);
            if (seenL.has(lk) || (tk && seenT.has(tk))) return;
            seenL.add(lk); if (tk) seenT.add(tk); out.push(a);
        }));
        out.sort((x, y) => (y.timestamp || 0) - (x.timestamp || 0));
        return out.slice(0, 200);
    }
    async function fetchWeb1(query, w) {
        const q = query.trim();
        const gFeed = { id: 'ws_g', name: '🌐 Web', url: googleNewsFeedUrl(q + (winMs(w) ? ' when:' + w : '')), cat: 'News', lang: currentRegion };
        const l = searchLocale();
        const bUrl = `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&qft=sortbydate%3D%221%22${bingInterval(w) ? '+interval%3D%22' + bingInterval(w) + '%22' : ''}&form=PTFTNR&setlang=${l.hl}&cc=${l.gl}`;
        const bFeed = { id: 'ws_b', name: '🌐 Web', url: bUrl, cat: 'News', lang: currentRegion };
        const [g, b] = await Promise.all([
            fetchFeedData(gFeed).catch(() => []),
            fetchFeedData(bFeed).catch(() => [])
        ]);
        const out = [], seenL = new Set(), seenT = new Set();
        const add = (a, fromGoogle) => {
            if (!a || !a.link) return;
            if (fromGoogle) {   // Google başlığı "Başlık - Yayıncı" biçimindedir
                const m = /^(.*\S)\s+-\s+([^-]{2,50})$/.exec(a.title);
                if (m) { a.title = m[1]; a.source = m[2].trim(); }
                else a.source = a.pubUrl ? hostName(a.pubUrl) : 'Google Haberler';
            } else a.source = hostName(a.link);
            a.categories = [];
            const lk = typeof normLink === 'function' ? normLink(a.link) : a.link, tk = titleKey(a.title);
            if (seenL.has(lk) || (tk && seenT.has(tk))) return;
            seenL.add(lk); if (tk) seenT.add(tk);
            out.push(a);
        };
        g.forEach(a => add(a, true));
        b.forEach(a => add(a, false));
        let list = out;
        const ms = winMs(w);
        if (ms) {
            const lim = Date.now() - ms - 10 * 60000;
            const f = out.filter(a => !(a.timestamp > 0) || a.timestamp >= lim);
            list = f;
        }
        list.sort((x, y) => (y.timestamp || 0) - (x.timestamp || 0));
        return list.slice(0, 150);
    }

    // Sorgu ana dilde yazıldıysa, seçili haber dilinin (bölge) diline çevir: Google/Bing o dildeki haberleri bulur
    let wsTrQ = '', wsNoTr = false, wsTrFail = false;
    async function queryForRegion(q) {
        wsTrQ = '';
        if (wsNoTr || typeof getTranslation !== 'function') return q;
        const rc = String(currentRegion || '').toLowerCase();
        if (!rc) return q;
        const qLang = (window.detectLang && window.detectLang(q)) || (window.nativeLang ? window.nativeLang() : '');
        if (!qLang || qLang === rc) return q;
        wsTrFail = false;
        for (let i = 0; i < 2; i++) {                          // ücretsiz çeviri bazen ilk denemede düşer: bir kez daha dene
            try {
                const r = await getTranslation(q, rc, qLang);
                if (r && !r.startsWith('⚠️')) { if (r.trim().toLowerCase() !== q.toLowerCase() && r.length < 160) { wsTrQ = r.trim(); return wsTrQ; } return q; }
            } catch (e) {}
        }
        wsTrFail = true;
        return q;
    }
    window.wsFetchRaw = (q, win) => fetchWeb1(q, win || '7d');   // kart görseli doğrulaması için (kartfoto.js)
    window.wsToggleTranslate = function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        wsNoTr = !wsNoTr;
        if (wsQuery) window.wsSearch(wsQuery, wsWin);
    };

    window.wsSearch = async function (query, w) {
        query = String(query || '').replace(/\s+/g, ' ').trim();
        if (!query) { if (typeof showToastGlobal === 'function') showToastGlobal('🌐 Önce aranacak konuyu yazın', 2500); return []; }
        if (!navigator.onLine) { if (typeof showToastGlobal === 'function') showToastGlobal('📴 İnternet bağlantısı yok', 3000); return []; }
        wsQuery = query; wsWin = w || wsWin || 'any';
        const my = ++wsToken;
        try { currentCategory = ''; isArchiveView = false; document.querySelectorAll('.cat-btn').forEach((b, i) => b.classList.toggle('active', i === 0)); } catch (e) {}
        window.wsActive = true; wsLoading = true; window.wsArticles = [];
        const wrap = document.getElementById('controlsWrapper');
        if (wrap && !wrap.classList.contains('collapsed') && typeof toggleControls === 'function') toggleControls();
        window.scrollTo({ top: 0 });
        render();
        let list = [];
        let effQ;
        if (wsQuery.indexOf(TERM_SEP) > -1) {                   // çoklu kelime: her birini ayrı çevir
            const parts = wsQuery.split(TERM_SEP), tr = []; effQ = [];
            for (const pt of parts) { effQ.push(await queryForRegion(pt)); if (wsTrQ) tr.push(wsTrQ); }
            wsTrQ = tr.length ? tr.join(TERM_SEP) : ''; effQ = effQ.join(TERM_SEP);
        } else effQ = await queryForRegion(wsQuery);
        if (my !== wsToken || !window.wsActive) return [];
        if (wsTrQ) renderBar();                                 // çevrilen arama ifadesi hemen görünsün
        try { list = await fetchWeb(effQ, wsWin); } catch (e) { list = []; }
        if (my !== wsToken || !window.wsActive) return list;
        window.wsArticles = list; wsLoading = false;
        render();
        return list;
    };

    // ---------- Kaynağı ekle: web'de bulunan haberin yayıncısı listede yoksa tek dokunuşla RSS bulunup eklenir ----------
    const alnum = x => String(x || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    function domKey(h) { const p = String(h || '').replace(/^www\./, '').split('.'); if (p.length <= 2) return p.join('.'); const sl = p[p.length - 2]; return (['co', 'com', 'org', 'net', 'gov', 'edu'].includes(sl) && p[p.length - 1].length === 2 ? p.slice(-3) : p.slice(-2)).join('.'); }
    function artHost(a) {
        const f = u => { try { const h = new URL(u).hostname; return /(^|\.)(google|bing|duckduckgo|msn)\./i.test(h) && !/msn\.com$/i.test(h) ? '' : h.replace(/^www\./, ''); } catch (e) { return ''; } };
        return f(a.pubUrl) || f(a.link) || '';
    }
    window.wsCanAdd = function (a) {
        try {
            if (!window.wsActive || !a || !a.source || typeof RSS_FEEDS === 'undefined') return false;
            const sk = alnum(a.source), host = artHost(a), dk = host ? domKey(host) : '';
            return !RSS_FEEDS.some(f => alnum(f.name) === sk || (dk && (() => { try { return domKey(new URL(f.url).hostname) === dk; } catch (e) { return false; } })()));
        } catch (e) { return false; }
    };
    let wsAdding = false;
    window.wsAddSource = async function (ev, link) {
        if (ev) { ev.stopPropagation(); ev.preventDefault(); }
        const art = (window.wsArticles || []).find(a => a.link === link); if (!art || wsAdding) return;
        const btn = ev && ev.currentTarget; wsAdding = true;
        const say = (m, ms) => { if (typeof showToastGlobal === 'function') showToastGlobal(m, ms || 3500); };
        try {
            if (btn) btn.textContent = '⏳ ' + (art.source || '');
            let host = artHost(art);
            if (!host && typeof resolveGoogleNewsUrl === 'function') { try { const r = await resolveGoogleNewsUrl(art.link); host = r ? new URL(r).hostname.replace(/^www\./, '') : ''; } catch (e) {} }
            if (!host) { say('⚠️ ' + art.source + ' sitesinin adresi bulunamadı. Kaynak Ekle sekmesinden adres yazabilirsin', 5000); return; }
            const origin = 'https://' + host, probe = async u => { try { return (await fetchFeedData({ name: host, url: u, cat: '' }, { fast: true })).length; } catch (e) { return 0; } };
            const found = new Map();
            const direct = probe(origin).then(n => { if (n) found.set(origin, n); });
            const disc = (async () => {
                try {
                    const doc = new DOMParser().parseFromString(await fetchHtmlRace(origin), 'text/html');
                    await Promise.all([...doc.querySelectorAll('link[type*="rss"], link[type*="atom"]')].slice(0, 5).map(async l => {
                        let h = l.getAttribute('href'); if (!h) return;
                        try { h = new URL(h, origin).href; } catch (e) { return; }
                        const n = await probe(h); if (n && !found.has(h)) found.set(h, n);
                    }));
                } catch (e) {}
            })();
            await Promise.all([direct, disc]);
            if (!found.size) await Promise.all(['/feed', '/rss', '/rss.xml', '/feed.xml'].map(async p => { const n = await probe(origin + p); if (n) found.set(origin + p, n); }));
            let url = '', n = 0;
            found.forEach((c, u) => { if (c > n) { n = c; url = u; } });
            if (!url) {                                           // açık RSS yok: Bing Haberler'den bu siteye ait haberler
                const bu = bingNewsFeedUrl('site:' + host), bn = await probe(bu);
                if (bn) { url = bu; n = bn; }
            }
            if (!url) { say('⚠️ ' + host + ' için RSS bulunamadı. Kaynak Ekle sekmesinden deneyebilirsin', 5000); return; }
            await addDiscoveredRss(art.source || host, url);
        } catch (e) { say('⚠️ Kaynak eklenemedi', 3500); }
        finally { wsAdding = false; if (typeof handleSearch === 'function') handleSearch(true); }
    };

    // ---------- Favori aramalar: kaydedilir, üst çubuktan tek dokunuşla web'de aranır ----------
    const FAV_KEY = 'wsFavs';
    const favs = () => { try { const a = JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 20) : []; } catch (e) { return []; } };
    const saveFavs = a => { try { localStorage.setItem(FAV_KEY, JSON.stringify(a.slice(0, 20))); localStorage.setItem('wsFavsT', String(Date.now())); } catch (e) {} renderFavs(); try { if (typeof syncToCloud === 'function') syncToCloud(); } catch (e) {} };
    window.wsRenderFavs = () => renderFavs();
    // Çoklu seçim: Hepsi · uzun bas = seçim modu (sonra dokunarak ekle/çıkar) · "Ara" = seçilenleri birlikte ara
    let selMode = false; const sel = new Set();
    const clearSel = () => { selMode = false; sel.clear(); renderFavs(); };
    function runSel() {
        const a = favs().filter(q => sel.has(q));
        if (!a.length) { clearSel(); return; }
        selMode = false; renderFavs();
        window.wsSearch(a.slice(0, 6).join(TERM_SEP));
    }
    function mkChip(txt, cls, fn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ws-fav-chip ' + (cls || ''); b.textContent = txt; b.onclick = e => { e.stopPropagation(); fn(e); }; return b; }
    function longPress(btn, onLong) {
        let t = null, x0 = 0, y0 = 0;
        btn.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; btn._lp = false; clearTimeout(t); t = setTimeout(() => { btn._lp = true; if (navigator.vibrate) { try { navigator.vibrate(15); } catch (er) {} } onLong(); }, 450); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => btn.addEventListener(ev, () => clearTimeout(t)));
        btn.addEventListener('pointermove', e => { if (Math.abs(e.clientX - x0) > 8 || Math.abs(e.clientY - y0) > 8) clearTimeout(t); });
        btn.addEventListener('contextmenu', e => e.preventDefault());
    }
    function renderFavs() {
        const chips = document.getElementById('wsFavChips'), list = document.getElementById('wsFavList'), a = favs();
        [...sel].forEach(q => { if (!a.includes(q)) sel.delete(q); });
        if (!a.length) selMode = false;
        if (chips) {
            chips.innerHTML = '';
            if (a.length > 1) {
                const allOn = selMode && sel.size === a.length;
                chips.appendChild(mkChip(allOn ? '☑ Hepsi' : '☐ Hepsi', 'all' + (allOn ? ' sel' : ''), () => {
                    if (allOn) { clearSel(); return; }                        // ikinci dokunuş: tüm seçim kalkar, seçim modundan çıkılır
                    selMode = true; a.forEach(q => sel.add(q)); renderFavs();   // hepsi seçili; "Ara" ile birlikte aranır
                }));
            }
            if (selMode) {
                chips.appendChild(mkChip('🔍 Ara (' + sel.size + ')', 'go', runSel));
                chips.appendChild(mkChip('✕', 'cancel', clearSel));
            }
            a.forEach(q => {
                const b = mkChip((selMode ? (sel.has(q) ? '☑ ' : '☐ ') : '⭐ ') + q, sel.has(q) ? 'sel' : '', () => {
                    if (b._lp) { b._lp = false; return; }                      // uzun basış zaten işlendi
                    if (selMode) { if (sel.has(q)) sel.delete(q); else sel.add(q); renderFavs(); return; }
                    sel.clear(); window.wsSearch(q);
                });
                b.title = q; longPress(b, () => { if (!selMode) { selMode = true; sel.clear(); } sel.add(q); renderFavs(); });
                chips.appendChild(b);
            });
        }
        if (list) {
            list.innerHTML = '';
            a.forEach((q, i) => {
                const w = document.createElement('span'); w.className = 'ws-fav-item';
                const go = document.createElement('button'); go.type = 'button'; go.textContent = '⭐ ' + q; go.onclick = e => { e.stopPropagation(); window.wsSearch(q); };
                const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '✕'; x.title = 'Favoriden çıkar'; x.onclick = e => { e.stopPropagation(); const n = favs(); n.splice(i, 1); saveFavs(n); };
                w.appendChild(go); w.appendChild(x); list.appendChild(w);
            });
        }
    }
    window.wsFavAdd = function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        const si = document.getElementById('searchInput');
        const q = String((si && si.value) || (window.wsActive ? wsQuery : '') || '').replace(/\s+/g, ' ').trim();
        if (!q) { if (typeof showToastGlobal === 'function') showToastGlobal('⭐ Önce aramak istediğin kelimeyi yaz', 2500); return; }
        const a = favs();
        if (a.some(x => x.toLowerCase() === q.toLowerCase())) { if (typeof showToastGlobal === 'function') showToastGlobal('⭐ Zaten favorilerde', 2200); return; }
        a.unshift(q); saveFavs(a);
        if (typeof showToastGlobal === 'function') showToastGlobal('⭐ Favorilere eklendi: ' + q, 2500);
    };
    document.addEventListener('DOMContentLoaded', renderFavs); if (document.readyState !== 'loading') renderFavs();

    window.wsSetWindow = function (w) {
        try { localStorage.setItem('wsWinPref', w); } catch (e) {}      // son seçilen süre hatırlanır
        if (window.wsActive && wsQuery) window.wsSearch(wsQuery, w); else wsWin = w;
    };

    window.wsExit = function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        wsToken++; window.wsActive = false; wsLoading = false; window.wsArticles = [];
        if (bar) bar.style.display = 'none';
        const si = document.getElementById('searchInput'); if (si) si.value = '';
        window.scrollTo({ top: 0 });
        if (typeof handleSearch === 'function') handleSearch();
    };

    window.wsSearchFromBox = function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        const si = document.getElementById('searchInput');
        window.wsSearch(si ? si.value : '');
    };

    // ---------- Çizim (handleSearch bunu çağırır) ----------
    function ensureBar() {
        if (bar) return bar;
        const grid = document.getElementById('newsGrid'); if (!grid || !grid.parentNode) return null;
        bar = document.createElement('div');
        bar.id = 'wsBar'; bar.className = 'ws-bar'; bar.style.display = 'none';
        grid.parentNode.insertBefore(bar, grid);
        return bar;
    }
    function renderBar() {
        const b = ensureBar(); if (!b) return;
        const info = wsLoading ? '⏳ Web\'de aranıyor…' : `${window.wsArticles.length} sonuç`;
        b.innerHTML =
            `<div class="ws-top"><div class="ws-info"><b>🌐 “${esc(wsQuery)}”${wsTrQ ? ' → “' + esc(wsTrQ) + '” (' + esc(String(currentRegion)) + ')' : ''}</b><span>${info} • ${winLabel(wsWin)}${wsTrFail ? ' • ⚠️ sorgu çevrilemedi, yazdığın gibi arandı' : ''}${(wsTrQ || wsNoTr) ? ` • <a href="#" onclick="wsToggleTranslate(event);return false;" style="color:var(--accent);">${wsNoTr ? 'haber diline çevirerek ara' : 'çevirmeden ara'}</a>` : ''}</span></div>` +
            `<button class="ws-back" onclick="wsExit(event)">✕ Akışa dön</button></div>` +
            `<div class="ws-win">${WINS.map(([k, n]) => `<button class="${k === wsWin ? 'on' : ''}" onclick="wsSetWindow('${k}')">${n}</button>`).join('')}</div>`;
        b.style.display = 'flex';
    }
    function render() {
        renderBar();
        const grid = document.getElementById('newsGrid'); if (!grid) return;
        grid.innerHTML = ''; displayedCount = 0;
        filteredArticles = window.wsArticles.slice();
        // Web sonuçları da normal akıştaki gibi tasnif edilir: Son Dakika (yeni + tekrarsız) veya Gündem (çok kaynaklı olay kümeleri)
        if (!wsLoading) {
            try {
                if (window.sdActive && window.sdApply) filteredArticles = window.sdApply(filteredArticles);
                else if (window.gdActive && window.gdApply) { const ms = winMs(wsWin); filteredArticles = window.gdApply(filteredArticles, { noHistory: true, hours: ms ? Math.max(6, Math.ceil(ms / 3600000)) : 720 }); }
            } catch (e) {}
        }
        if (wsLoading) { grid.innerHTML = '<div class="status-msg"><div style="font-size:3rem; margin-bottom:15px;">⏳</div>Web\'de haberler aranıyor…</div>'; return; }
        if (!filteredArticles.length) {
            grid.innerHTML = '<div class="status-msg"><div style="font-size:3rem; margin-bottom:15px;">🔍</div>' + (window.wsArticles.length && (window.sdActive || window.gdActive) ? 'Web sonuçları arasında ' + (window.sdActive ? 'Son Dakika' : 'Gündem') + ' ölçütüne uyan haber yok.<br><br>Süreyi uzatmayı veya ' + (window.sdActive ? '⚡ Son Dk' : '🔥 Gündem') + ' düğmesini kapatmayı deneyin.' : 'Bu konuda ' + winLabel(wsWin) + ' içinde haber bulunamadı.<br><br>Süreyi uzatmayı ya da “Tümü”nü deneyin.') + '</div>';
            return;
        }
        renderNextBatch();
    }
    window.wsRender = render;

    // ---------- Sesli komut ayrıştırma ----------
    const NUM = { bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, 'on beş': 15, yirmi: 20, otuz: 30, kırk: 40, elli: 50, altmış: 60 };
    function norm(s) { return String(s).toLowerCase().replace(/[.,!?;:"“”'’()]/g, ' ').replace(/\s+/g, ' ').trim(); }
    function num(x) { if (/^\d+$/.test(x)) return parseInt(x, 10); return NUM[x] || 0; }

    window.wsParseTime = function (t) {
        // [{win, rest}] — süre ifadesini bulur ve metinden çıkarır
        const numRe = '(\\d+|on beş|yirmi|otuz|kırk|elli|altmış|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on)';
        let m = new RegExp('(?:^| )son ' + numRe + ' (saat|gün|hafta|ay)\\w*', '').exec(t);
        if (m) {
            const n = num(m[1]) || 1;
            const u = m[2];
            const win = u === 'saat' ? n + 'h' : u === 'gün' ? n + 'd' : u === 'hafta' ? (n * 7) + 'd' : (n * 30) + 'd';
            return { win, rest: t.replace(m[0], ' ') };
        }
        if (/(^| )son (saat|saatte|saatteki|saatlik)( |$)/.test(t)) return { win: '1h', rest: t.replace(/(^| )son saat\w*/, ' ') };
        if (/(^| )(son|bu) (gün|günde|günkü|güne)\w*( |$)|(^| )(bugün\w*|günlük|24 saat\w*)( |$)/.test(t)) return { win: '24h', rest: t.replace(/(^| )(son |bu )?(gün\w*|bugün\w*|günlük)/, ' ') };
        if (/(^| )(son|bu|geçen) hafta\w*( |$)|(^| )haftalık( |$)/.test(t)) return { win: '7d', rest: t.replace(/(^| )(son |bu |geçen )?haft\w*/, ' ') };
        if (/(^| )(son|bu|geçen) ay\w*( |$)|(^| )aylık( |$)/.test(t)) return { win: '30d', rest: t.replace(/(^| )(son |bu |geçen )?(ay\w*)/, ' ') };
        return null;
    }

    const STOP = new Set(['haber', 'haberi', 'haberler', 'haberleri', 'haberlerini', 'ara', 'arar', 'mısın', 'misin', 'araştır', 'araştırır', 'araştırabilir', 'ilgili', 'ile', 'hakkında', 'hakkındaki', 'için', 'konusunda', 'konusundaki', 'ilişkin', 'dair', 'son', 'bul', 'bulur', 'getir', 'göster', 'listele', 'bana', 'lütfen', 'olan', 'var', 'mı', 'mi', 'de', 'da', 'internette', 'internetten', 'webde', 'web', 'webden', 'googleda', 'google', 'gündem', 'gelişmeleri', 'gelişme', 'ne', 'neler', 'yaşandı', 'bak', 'bakar', 'bakabilir', 'oku', 'okur']);
    window.wsParseVoice = function (raw) {
        const t = norm(raw);
        if (!t) return null;
        if (/^(tamam )?(akışa dön|akışa geri dön|normal(e| habere| akışa| listeye)? dön|normal liste|ana akışa dön|aramayı kapat|web aramasını kapat|web aramasından çık|aramadan çık)$/.test(t)) return { intent: 'web_exit', ui_message: 'Akışa dönüyorum' };
        const webWord = /(^| )(internette|internetten|webde|web'de|webden|googleda|google'da)( |$)/.test(t.replace(/’/g, "'"));
        const tm = window.wsParseTime(t);
        if (!tm && !webWord) return null;
        if (!/(ara|araştır|bul|getir|göster|listele|haber|gelişme|bak)/.test(t)) return null;
        let rest = (tm ? tm.rest : t);
        const words = norm(rest).split(' ').filter(w => w && !STOP.has(w) && !/^(saatteki|saatlik|günkü|günlük|haftalık|aylık|içindeki|içinde|boyunca|geçen|bu)$/.test(w));
        const q = words.join(' ').trim();
        if (q.length < 2) return null;
        return { intent: 'web_search', search_query: q, time_window: tm ? tm.win : 'any', ui_message: '🌐 ' + q + ' • ' + (tm ? winLabel(tm.win) : 'tümü') };
    };

    // Dışarıdan (sesli asistan) kullanım için
    window.wsWindowLabel = winLabel;
})();

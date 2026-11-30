// gundem.js v1 — "🔥 Gündem": birçok kaynağın kısa sürede yazdığı, kamuoyunda ilgi/tepki çeken haberleri öne çıkarır.
// Yapay zeka KULLANMAZ (kota harcamaz), ağ isteği yapmaz; yalnızca çekilmiş haberlerin başlıklarına bakar:
//   1) Aynı olayı anlatan haberler kümelenir (benzer başlık).
//   2) Puan = kaç FARKLI kaynak yazdı + son 3 saatte kaç kaynak yazdı (ivme) + başlıktaki tepki/ciddiyet kelimeleri, zamanla sönümlenir.
//   3) En az 3 farklı kaynak (ya da 2 kaynak + tepki/ciddiyet kelimesi) şartı aranır; tek kaynaklı "bomba" başlıklar girmez.
(function () {
    'use strict';
    const WIN_KEY = 'gdWindowH', WINDOWS = [6, 24, 72];
    window.gdActive = false;

    const winH = () => { let v = 24; try { v = parseInt(localStorage.getItem(WIN_KEY) || '24', 10); } catch (e) {} return WINDOWS.includes(v) ? v : 24; };

    // Tepki/infial kelimeleri (ağırlık 1) ve ciddiyet kelimeleri (ağırlık .5). Başlıkta kök olarak aranır.
    const REACT = /(infial|tepki|öfke|isyan|skandal|rezalet|tartışma|polemik|kepaze|şok|outrage|backlash|scandal|furor|uproar|indignaci|escándalo|empörung|skandal|colère|polémique|скандал|возмущ|غضب)/i;
    const SEVERE = /(patlama|yangın|deprem|sel felaketi|saldırı|katliam|cinayet|hayatını kaybet|öldü|ölü|yaralı|istifa|gözaltı|tutuklan|soruşturma|zam geldi|rekor|çöktü|kaza|protesto|boykot|explosion|attack|killed|dead|resign|arrest|crisis|record|collapse|earthquake|tote|angriff|rücktritt|explosión|muertos|attentat|morts|взрыв|погиб|زلزال|انفجار)/i;

    const norm = s => String(s || '').toLocaleLowerCase('tr').replace(/\s[-–|]\s[^-–|]{2,40}$/, '').replace(/[^\p{L}\p{N}\s]+/gu, ' ');
    function tokens(a) {
        const s = new Set();
        norm(a.title).split(/\s+/).forEach(w => { if (w.length >= 4) s.add(w.slice(0, 5)); else if (/^\d{2,}$/.test(w)) s.add(w); });
        return s;
    }
    function similar(x, y) {
        let inter = 0; x.forEach(w => { if (y.has(w)) inter++; });
        const min = Math.min(x.size, y.size), union = x.size + y.size - inter;
        return (inter >= 3 && inter / min >= 0.6) || (inter >= 2 && union > 0 && inter / union >= 0.5);
    }
    const srcKey = a => String(a.source || '').toLocaleLowerCase('tr').replace(/\s[-–|].*$/, '').replace(/[^\p{L}\p{N}]+/gu, '');

    // Saf hesaplama (test edilebilir): list -> [{ art, n, kw, score, hot }]
    window.gdScore = function (list, now, hours) {
        now = now || Date.now(); const winMs = (hours || winH()) * 3600000;
        const items = list.filter(a => a && a.title && isFinite(a.timestamp) && a.timestamp <= now + 5 * 60000 && now - a.timestamp <= winMs)
            .sort((x, y) => x.timestamp - y.timestamp);
        const cl = [];
        items.forEach(a => {
            const tk = tokens(a); if (tk.size < 2) return;
            const hit = cl.find(c => similar(c.tk, tk));
            if (hit) { hit.arts.push(a); }
            else cl.push({ tk, arts: [a] });
        });
        const out = [];
        cl.forEach(c => {
            const srcs = new Set(c.arts.map(srcKey).filter(Boolean));
            const n = srcs.size; if (n < 2) return;
            const recent = new Set(c.arts.filter(a => now - a.timestamp <= 3 * 3600000).map(srcKey)).size;
            const words = new Set(); let kw = 0;
            c.arts.forEach(a => {
                const t = norm(a.title);
                const r = t.match(REACT), s = t.match(SEVERE);
                if (r && !words.has('r' + r[0])) { words.add('r' + r[0]); kw += 1; }
                if (s && !words.has('s' + s[0])) { words.add('s' + s[0]); kw += 0.5; }
            });
            kw = Math.min(2, kw);
            if (!(n >= 3 || (n >= 2 && kw >= 1))) return;
            const newest = Math.max(...c.arts.map(a => a.timestamp));
            const ageH = (now - newest) / 3600000;
            const score = ((n - 1) + 0.6 * recent + 0.8 * kw) * Math.exp(-ageH / 20);
            const rep = c.arts.find(a => a.image && !a.isDefaultImage) || c.arts[0];
            out.push({ art: rep, n, kw, recent, score, hot: words.size > 0 && [...words].some(w => w[0] === 'r') });
        });
        return out.sort((a, b) => b.score - a.score).slice(0, 40);
    };

    const L = {
        TR: { btn: 'Gündem', title: 'Gündem: çok kaynağın yazdığı, ilgi çeken haberler', bar: n => `🔥 Gündem · ${n} konu`, sub: 'Birden çok kaynağın yazdığı haberler', h: 'sa', d: 'gün', empty: 'Bu sürede birden çok kaynağın yazdığı bir konu bulunamadı. Daha uzun süre seçmeyi dene 🔥', src: n => `🔥 ${n} kaynak`, hot: 'tepki' },
        EN: { btn: 'Trending', title: 'Trending: stories many sources are covering', bar: n => `🔥 Trending · ${n} topics`, sub: 'Stories covered by several sources', h: 'h', d: 'd', empty: 'No story is being covered by several sources in this period. Try a longer range 🔥', src: n => `🔥 ${n} sources`, hot: 'reaction' }
    };
    const T = () => L[(typeof currentRegion !== 'undefined' && currentRegion) || 'EN'] || L.EN;
    window.gdSrcText = (n, hot) => { const t = T(); return t.src(n) + (hot ? ' · ' + t.hot : ''); };
    window.gdEmptyText = () => T().empty;

    let bar = null;
    function ensureBar() {
        if (bar) return bar;
        const grid = document.getElementById('newsGrid'); if (!grid || !grid.parentNode) return null;
        bar = document.createElement('div'); bar.id = 'gdBar'; bar.className = 'sd-bar'; bar.style.display = 'none';
        grid.parentNode.insertBefore(bar, grid); return bar;
    }
    function renderBar(count) {
        const b = ensureBar(); if (!b) return;
        const t = T(), cur = winH();
        b.innerHTML = `<div class="sd-bar-info"><b>${t.bar(count)}</b><span>${t.sub}</span></div>` +
            `<div class="sd-bar-win">${WINDOWS.map(h => `<button class="${h === cur ? 'on' : ''}" onclick="gdSetWindow(${h})">${h >= 24 ? (h / 24) + t.d : h + t.h}</button>`).join('')}</div>`;
        b.style.display = window.gdActive ? 'flex' : 'none';
    }

    window.gdApply = function (list) {
        const res = window.gdScore(list, Date.now(), winH());
        renderBar(res.length);
        return res.map(r => Object.assign({}, r.art, { _gd: { n: r.n, hot: r.hot } }));
    };
    window.gdSetWindow = function (h) { try { localStorage.setItem(WIN_KEY, String(h)); } catch (e) {} if (typeof handleSearch === 'function') handleSearch(); };

    function setActive(on, silent) {
        window.gdActive = on;
        const btn = document.getElementById('gdBtn'); if (btn) btn.classList.toggle('active', on);
        if (on) {
            if (window.sdSetActive) window.sdSetActive(false, true);
            currentCategory = ''; isArchiveView = false;
            document.querySelectorAll('.cat-btn').forEach((b, i) => b.classList.toggle('active', i === 0));
            const w = document.getElementById('controlsWrapper');
            if (w && !w.classList.contains('collapsed') && typeof toggleControls === 'function') toggleControls();
            window.scrollTo({ top: 0 });
        } else if (bar) bar.style.display = 'none';
        if (!silent && typeof handleSearch === 'function') handleSearch();
    }
    window.gdToggle = function (e) { if (e) e.stopPropagation(); setActive(!window.gdActive); };
    window.gdSetActive = function (on, silent) { if (window.gdActive !== on) setActive(on, silent); };

    // Son Dakika açılınca Gündem kapansın
    const origSd = window.sdToggle;
    if (origSd) window.sdToggle = function (e) { if (!window.sdActive && window.gdActive) setActive(false, true); return origSd(e); };

    function labels() {
        const t = T(), txt = document.getElementById('gdBtnTxt'), btn = document.getElementById('gdBtn');
        if (txt) txt.textContent = t.btn; if (btn) btn.title = t.title;
        if (window.gdActive && typeof handleSearch === 'function') handleSearch(true);
    }
    window.gdRefreshLabels = labels;
    document.addEventListener('DOMContentLoaded', () => { const txt = document.getElementById('gdBtnTxt'); if (txt) txt.textContent = T().btn; });
})();

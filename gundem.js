// gundem.js v1 — "🔥 Gündem": birçok kaynağın kısa sürede yazdığı, kamuoyunda ilgi/tepki çeken haberleri öne çıkarır.
// Yapay zeka KULLANMAZ (kota harcamaz), ağ isteği yapmaz; yalnızca çekilmiş haberlerin başlıklarına bakar:
//   1) Aynı olayı anlatan haberler kümelenir (benzer başlık).
//   2) Puan = kaç FARKLI kaynak yazdı + son 3 saatte kaç kaynak yazdı (ivme) + başlıktaki tepki/ciddiyet kelimeleri, zamanla sönümlenir.
//   3) En az 3 farklı kaynak (ya da 2 kaynak + tepki/ciddiyet kelimesi) şartı aranır; tek kaynaklı "bomba" başlıklar girmez.
(function () {
    'use strict';
    const WIN_KEY = 'gdWindowH', WINDOWS = [6, 24, 72, 168, 720];
    window.gdActive = false;

    const winH = () => { let v = 24; try { v = parseInt(localStorage.getItem(WIN_KEY) || '24', 10); } catch (e) {} return WINDOWS.includes(v) ? v : 24; };

    // Tepki/infial kelimeleri (ağırlık 1) ve ciddiyet kelimeleri (ağırlık .5). Başlıkta kök olarak aranır.
    const REACT = /(infial|tepki|öfke|isyan|skandal|rezalet|tartışma|polemik|kepaze|şok|outrage|backlash|scandal|furor|uproar|indignaci|escándalo|empörung|skandal|colère|polémique|скандал|возмущ|غضب)/i;
    const SEVERE = /(patlama|yangın|deprem|sel felaketi|saldırı|katliam|cinayet|hayatını kaybet|öldü|ölü|yaralı|istifa|gözaltı|tutuklan|soruşturma|zam geldi|rekor|çöktü|kaza|protesto|boykot|explosion|attack|killed|dead|resign|arrest|crisis|record|collapse|earthquake|tote|angriff|rücktritt|explosión|muertos|attentat|morts|взрыв|погиб|زلزال|انفجار)/i;

    const HIST_KEY = 'gdHistoryV1', HIST_MAX = 6500, HIST_TTL = 32 * 86400000, LOOSE_KEY = 'gdLoose';
    let HIST = null, histTimer = null, HIST_ARR = null;   // HIST_ARR: geçmişten üretilmiş haber nesneleri (her açılışta 6000 nesne üretmemek için önbellek)
    function hLoad() { if (!HIST) { try { HIST = JSON.parse(localStorage.getItem(HIST_KEY)) || {}; } catch (e) { HIST = {}; } } return HIST; }
    // Uygulamanın bellekteki 600 haber sınırından bağımsız, hafif bir geçmiş: yalnızca Gündem 3 günlük görünüm için
    window.gdRecord = function (arts) {
        try {
            const h = hLoad(), now = Date.now(); let ch = false;
            (arts || []).forEach(a => {
                if (!a || !a.link || !a.title || !isFinite(a.timestamp) || now - a.timestamp > HIST_TTL) return;
                const k = typeof normLink === 'function' ? normLink(a.link) : a.link;
                if (!h[k]) { h[k] = [a.title, a.source, a.link, a.timestamp, (a.image && a.image.length < 220 && !a.isDefaultImage) ? a.image : '']; ch = true; }
            });
            if (ch) { HIST_ARR = null; clearTimeout(histTimer); histTimer = setTimeout(hSave, 1500); }
        } catch (e) {}
    };
    function hSave() {
        try {
            const h = hLoad(), now = Date.now();
            let keys = Object.keys(h);
            keys.forEach(k => { if (now - h[k][3] > HIST_TTL) delete h[k]; });
            keys = Object.keys(h);
            if (keys.length > HIST_MAX) keys.sort((a, b) => h[a][3] - h[b][3]).slice(0, keys.length - HIST_MAX).forEach(k => delete h[k]);
            HIST_ARR = null;
            localStorage.setItem(HIST_KEY, JSON.stringify(h));
        } catch (e) {}
    }
    const loose = () => { try { return localStorage.getItem(LOOSE_KEY) !== '0'; } catch (e) { return true; } };
    const STOP = new Set(['yarın', 'bugün', 'işte', 'büyük', 'yeni', 'flaş', 'açıkl', 'canlı', 'video', 'haber', 'nedir', 'sonra', 'neden', 'nasıl', 'son d', 'gelen', 'olan', 'kadar', 'daha', 'tüm', 'dünya', 'türki',
        // İngilizce / Almanca / Fransızca / İspanyolca / Rusça sık haber kelimeleri (kök: ilk 5 harf)
        'after', 'about', 'their', 'would', 'could', 'says', 'said', 'with', 'from', 'that', 'this', 'have', 'been', 'will', 'over', 'into', 'amid', 'news', 'live', 'watch', 'what', 'when', 'where', 'more', 'than', 'first', 'latest', 'break', 'updat', 'video',
        'nach', 'über', 'sich', 'wird', 'sind', 'eine', 'einen', 'neue', 'heute', 'jetzt', 'aktue', 'meldu',
        'dans', 'pour', 'avec', 'plus', 'sont', 'cette', 'après', 'nouve', 'derni', 'direc',
        'para', 'como', 'sobre', 'tras', 'esta', 'este', 'entre', 'nuevo', 'ahora', 'última', 'direc',
        'после', 'этого', 'будет', 'новый', 'сегод', 'сейча', 'видео']);

    // Her dil kendi kuralıyla işlenir: Türkçe karakter varsa Türkçe küçük harf (İ/I), yoksa düz küçük harf; birleşik işaretler (Hintçe, Arapça) korunur
    const norm = s => { s = String(s || ''); s = (/[ğüşöçıİ]/i.test(s) ? s.toLocaleLowerCase('tr') : s.toLowerCase()); return s.replace(/\s[-–|]\s[^-–|]{2,40}$/, '').replace(/[^\p{L}\p{M}\p{N}\s]+/gu, ' '); };
    function tokens(a) {
        const s = new Set();
        norm(a.title).split(/\s+/).forEach(w => {
            const minLen = /^[\p{Script=Latin}]+$/u.test(w) ? 4 : 3;       // Kiril/Arapça/Devanagari kelimeler daha kısa olabilir
            if (w.length >= minLen) s.add(w.slice(0, 5)); else if (/^\d{2,}$/.test(w)) s.add(w);
        });
        return s;
    }
    function similar(x, y) {
        let inter = 0; x.forEach(w => { if (y.has(w)) inter++; });
        const min = Math.min(x.size, y.size), union = x.size + y.size - inter;
        return (inter >= 3 && inter / min >= 0.6) || (inter >= 2 && union > 0 && inter / union >= 0.5);
    }
    // Zamanı yakın (≤2 sa) haberlerde 2 "kilit" kelime ortaksa aynı konu sayılır. Kilit kelime = genel olmayan (çok haberde geçmeyen) kelime.
    function keyShared(x, y, common) {
        let n = 0; x.forEach(w => { if (y.has(w) && !STOP.has(w) && !common.has(w) && !/^(19|20)\d\d$/.test(w)) n++; });
        return n;
    }
    const srcKey = a => String(a.source || '').toLocaleLowerCase('tr').replace(/\s[-–|].*$/, '').replace(/[^\p{L}\p{N}]+/gu, '');

    // Saf hesaplama (test edilebilir): list -> [{ art, n, kw, score, hot }]
    window.gdScore = function (list, now, hours) {
        now = now || Date.now(); const winMs = (hours || winH()) * 3600000;
        const items = list.filter(a => a && a.title && isFinite(a.timestamp) && a.timestamp <= now + 5 * 60000 && now - a.timestamp <= winMs)
            .sort((x, y) => x.timestamp - y.timestamp);
        const cl = [], idx = new Map();
        // Genel kelimeler: toplam haberin %4'ünden fazlasında (en az 6) geçen kökler kilit sayılmaz
        const df = new Map(), tkOf = new Map(), times = new Map();
        items.forEach(a => { const t = tokens(a); tkOf.set(a, t); t.forEach(w => { df.set(w, (df.get(w) || 0) + 1); (times.get(w) || times.set(w, []).get(w)).push(a.timestamp); }); });
        const lim = Math.max(6, Math.round(items.length * 0.04)), common = new Set();
        // Genel kelime = çok haberde geçen VE zamana yayılmış olan ("başkan", "açıklama"). Kısa sürede yığılan kelime bir olayın kelimesidir, genel sayılmaz.
        df.forEach((c, w) => {
            if (c <= lim) return;
            const ts = times.get(w); let best = 0, j = 0;                    // ts zaten zamana göre sıralı
            for (let i = 0; i < ts.length; i++) { while (ts[i] - ts[j] > 3 * 3600000) j++; best = Math.max(best, i - j + 1); }
            if (best / c < 0.6) common.add(w);
        });
        items.forEach(a => {
            const tk = tkOf.get(a); if (tk.size < 2) return;
            const lo = loose();
            const cand = new Set(); tk.forEach(w => { if (STOP.has(w) || common.has(w)) return; const g = idx.get(w); if (g) g.forEach(c => cand.add(c)); });   // yalnızca ortak kelimesi olan kümeler aday (hız)
            const hit = [...cand].sort((p, q) => p.i - q.i).find(c => (similar(c.tk, tk) && keyShared(c.tk, tk, common) >= (Math.min(c.tk.size, tk.size) <= 4 ? 2 : 3)) || (lo && a.timestamp - c.last <= 2 * 3600000 && c.tks.some(t => keyShared(t, tk, common) >= 3)));   // esnek: tek bir haberle 3 kilit kelime (küme birleşimiyle değil → zincirleme sürüklenme yok)
            if (hit) { hit.arts.push(a); hit.tks.push(tk); hit.last = a.timestamp; tk.forEach(w => { hit.tku.add(w); if (!STOP.has(w) && !common.has(w)) (idx.get(w) || idx.set(w, new Set()).get(w)).add(hit); }); }
            else { const c = { i: cl.length, tk, tku: new Set(tk), tks: [tk], arts: [a], last: a.timestamp }; cl.push(c); tk.forEach(w => { if (!STOP.has(w) && !common.has(w)) (idx.get(w) || idx.set(w, new Set()).get(w)).add(c); }); }
        });
        // İkinci geçiş: sonradan oluşan kümeler ortak 3 kilit kelimede buluşuyorsa birleştir
        if (loose()) {
            let changed = true;
            while (changed) {
                changed = false;
                for (let i = 0; i < cl.length && !changed; i++) for (let j = i + 1; j < cl.length; j++) {
                    if (Math.abs(cl[i].last - cl[j].last) <= 2 * 3600000 && cl[i].tks.some(p => cl[j].tks.some(q => keyShared(p, q, common) >= 3))) {
                        cl[i].arts = cl[i].arts.concat(cl[j].arts).sort((x, y) => x.timestamp - y.timestamp);
                        cl[j].tku.forEach(w => cl[i].tku.add(w)); cl[i].tks = cl[i].tks.concat(cl[j].tks); cl[i].last = Math.max(cl[i].last, cl[j].last);
                        cl.splice(j, 1); changed = true; break;
                    }
                }
            }
        }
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
            const bySrc = new Map();
            c.arts.forEach(a => { const k = srcKey(a); if (k && !bySrc.has(k)) bySrc.set(k, a); });
            out.push({ art: rep, n, kw, recent, score, hot: words.size > 0 && [...words].some(w => w[0] === 'r'), members: [...bySrc.values()].sort((a, b) => b.timestamp - a.timestamp) });
        });
        // En çok kaynak yazandan en aza; eşitlikte tepki/ivme puanı
        return out.sort((a, b) => (b.n - a.n) || (b.score - a.score)).slice(0, 60);
    };


    // Aynı olayı anlatan (benzer başlık, ±3 saat) ve gerçek fotoğrafı olan başka bir haber bul (fotoğrafsız kartlara görsel için)
    window.gdSiblingImage = function (art) {
        try {
            if (!art || !art.title || !isFinite(art.timestamp)) return '';
            const tk = tokens(art); if (tk.size < 3) return '';
            const pool = (window.allArticles || (typeof allArticles !== 'undefined' ? allArticles : [])).slice().concat(window.wsArticles || []);
            Object.keys(window.__gdMembers || {}).forEach(k => (window.__gdMembers[k] || []).forEach(m => pool.push(m)));
            const h = hLoad(); Object.keys(h).forEach(k => { const e = h[k]; if (e[4]) pool.push({ title: e[0], source: e[1], link: e[2], timestamp: e[3], image: e[4] }); });
            let best = '', bestN = 0, bestDt = 1e18;
            pool.forEach(b => {
                if (!b || !b.image || b.isDefaultImage || b.link === art.link || !isFinite(b.timestamp)) return;
                const dt = Math.abs(b.timestamp - art.timestamp); if (dt > 3 * 3600000) return;
                if (/favicon|logo|1x1|pixel|placeholder|default/i.test(b.image) || b.image.length > 400) return;
                const tb = tokens(b); let n = 0; tk.forEach(w => { if (tb.has(w) && !STOP.has(w) && !/^(19|20)\d\d$/.test(w)) n++; });
                const need = Math.min(tk.size, tb.size) <= 4 ? 2 : 3;
                if (n >= need && (n > bestN || (n === bestN && dt < bestDt))) { best = b.image; bestN = n; bestDt = dt; }
            });
            return best;
        } catch (e) { return ''; }
    };


    // İki başlık arasında ortak "kilit" kelime sayısı (kart görseli doğrulaması için)
    window.gdKeyShared = function (t1, t2) {
        try {
            const a = tokens({ title: t1 }), b = tokens({ title: t2 }); let n = 0;
            a.forEach(w => { if (b.has(w) && !STOP.has(w) && !/^(19|20)\d\d$/.test(w)) n++; });
            return { n, need: Math.min(a.size, b.size) <= 4 ? 2 : 3 };
        } catch (e) { return { n: 0, need: 3 }; }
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
            `<div class="sd-bar-win"><button class="${loose() ? 'on' : ''}" title="Zamanı yakın haberlerde daha esnek eşleştirme" onclick="gdSetLoose(${!loose()})">🔗</button>${WINDOWS.map(h => `<button class="${h === cur ? 'on' : ''}" onclick="gdSetWindow(${h})">${h >= 24 ? (h / 24) + t.d : h + t.h}</button>`).join('')}</div>`;
        b.style.display = window.gdActive ? 'flex' : 'none';
    }

    let GD_MEMO = null;
    window.gdApply = function (list, opts) {
        // Geçmişi (3 güne kadar) mevcut listeyle birleştir: kaynak/okunmuş filtrelerine uyanlar
        const seen = new Set(list.map(a => (typeof normLink === 'function' ? normLink(a.link) : a.link)));
        const merged = list.slice();
        if (!(opts && opts.noHistory)) try {      // web aramasında geçmiş karıştırılmaz
            if (!HIST_ARR) { const h = hLoad(); HIST_ARR = Object.keys(h).map(k => { const e = h[k]; return { _k: k, title: e[0], source: e[1], link: e[2], timestamp: e[3], date: new Date(e[3]), image: e[4], description: '', categories: [] }; }); }
            const act = (typeof activeSources !== 'undefined' && activeSources) ? new Set(activeSources) : null;
            for (let i = 0; i < HIST_ARR.length; i++) { const e = HIST_ARR[i]; if (seen.has(e._k) || (act && !act.has(e.source))) continue; merged.push(e); }
        } catch (e) {}
        const hours = (opts && opts.hours) || winH();
        // Aynı girdi (liste, süre, mod) için sonuç yeniden hesaplanmaz: Gündem ⇄ Son Dk geçişi ve tekrar açma anında olur
        let sig = merged.length + '|' + hours + '|' + (loose() ? 1 : 0), ts = 0;
        for (let i = 0; i < merged.length; i++) ts = (ts + (merged[i].timestamp | 0) + merged[i].title.length * 31) % 1000000007;
        sig += '|' + ts;
        let res;
        if (GD_MEMO && GD_MEMO.sig === sig) res = GD_MEMO.res; else { res = window.gdScore(merged, Date.now(), hours); GD_MEMO = { sig, res }; }
        renderBar(res.length);
        window.__gdMembers = {}; window.__gdPick = window.__gdPick || {};
        return res.map(r => {
            window.__gdMembers[r.art.link] = r.members;
            const pick = r.members.find(m => m.link === window.__gdPick[r.art.link]);   // kullanıcının seçtiği kaynak yenilemede de korunur
            return Object.assign({}, pick || r.art, { _gd: { n: r.n, hot: r.hot, key: r.art.link } });
        });
    };
    // Rozete dokununca: konuyu yazan tüm kaynaklar listelenir, her biri tek dokunuşla açılır
    window.gdToggleList = function (ev, link) {
        if (ev) { ev.stopPropagation(); ev.preventDefault(); }
        const card = ev && ev.target && ev.target.closest('.news-card'); if (!card) return;
        const old = card.querySelector('.gd-list'); if (old) { old.remove(); card.classList.remove('gd-open'); return; }
        const members = (window.__gdMembers || {})[link] || []; if (!members.length) return;
        const box = document.createElement('div'); box.className = 'gd-list';
        ['click', 'dblclick', 'pointerup', 'pointerdown', 'touchend'].forEach(t => box.addEventListener(t, e => e.stopPropagation()));
        const rows = [];
        members.forEach(m => {
            const row = document.createElement('button'); row.type = 'button'; row.className = 'gd-row';
            const ago = Math.max(0, Math.round((Date.now() - m.timestamp) / 60000));
            const when = ago < 60 ? ago + ' dk' : ago < 1440 ? Math.floor(ago / 60) + ' sa' : Math.floor(ago / 1440) + ' gün';
            row.innerHTML = '<b></b><span></span><i></i>';
            row.children[0].textContent = m.source; row.children[1].textContent = window.nlTitle ? window.nlTitle(m) : m.title; row.children[2].textContent = when;
            row.children[1].title = m.title;
            if (m.link === (card.dataset.gdCur || link)) row.classList.add('on');
            row.onclick = e => { e.stopPropagation(); swapCard(card, link, m, box); };
            box.appendChild(row); rows.push([m, row]);
        });
        box.__row = mm => (rows.find(x => x[0] === mm) || [])[1];
        card.querySelector('.news-content').appendChild(box); card.classList.add('gd-open');
        // Ana dilde okuma modu: yabancı başlıklar toplu çevrilir, satırlar güncellenir (tıklayınca kart da ana dilde görünür)
        if (window.nlTitleBatch) window.nlTitleBatch(members).then(() => {
            box.querySelectorAll('.gd-row').forEach((row, i) => { if (members[i] && row.isConnected) row.children[1].textContent = window.nlTitle(members[i]); });
        });
    };
    // Seçilen kaynağın haberi kartın yerine geçer (başlık, kaynak, görsel, saat) ve kartın arkasında o kaynağın içeriği özetlenir
    function swapCard(card, key, m, box) {
        try {
            const wrapper = card.closest('.swipe-wrapper');
            const art = (typeof filteredArticles !== 'undefined' ? filteredArticles : []).find(a => a._gd && a._gd.key === key);
            if (!wrapper || !art) { if (typeof runTapAction === 'function') runTapAction(m, 'last'); return; }
            if (art.link !== m.link) {
                wrapper.classList.remove('flipped'); const bk = wrapper.querySelector('.card-back'); if (bk) bk.remove();   // eski haberin özeti kalmasın
                const keep = art._gd;
                Object.keys(art).forEach(k => { delete art[k]; });          // eski kaynağın hiçbir alanı (içerik, çözülmüş link, görsel…) kalmasın
                Object.assign(art, m, { _gd: keep });
                window.__gdPick = window.__gdPick || {}; window.__gdPick[key] = m.link;
                wrapper.dataset.link = art.link; card.dataset.gdCur = art.link;
                card.classList.toggle('read-article', typeof readArticles !== 'undefined' && readArticles.includes(art.link));
                const h3 = card.querySelector('.news-content h3'); if (h3) h3.textContent = window.nlTitle ? window.nlTitle(art) : art.title;
                const badge = card.querySelector('.source-badge'); if (badge) badge.textContent = art.source;
                const when = card.querySelector('.meta span'); if (when) { const ago = Math.max(0, Math.round((Date.now() - art.timestamp) / 60000)); when.textContent = (document.documentElement.classList.contains('ui2') ? '' : '🕒 ') + (ago < 60 ? ago + ' dk önce' : ago < 1440 ? Math.floor(ago / 60) + ' sa önce' : Math.floor(ago / 1440) + ' gün önce'); }
                // görsel: yalnızca bu kaynağın görseli; yoksa eski görsel kalmasın, kartfoto başlığa göre yenisini arasın
                const wrap = card.querySelector('.card-img-wrapper');
                let img = card.querySelector('img.main-img');
                if (art.image) {
                    if (!img && wrap) { img = document.createElement('img'); img.className = 'main-img'; wrap.appendChild(img); }
                    if (img) { img.style.display = ''; img.style.opacity = 1; img.src = art.image; }
                } else if (img) { img.remove(); if (wrap) wrap.setAttribute('data-default-img', 'true'); }
                if (window.nlCardHook) window.nlCardHook(wrapper, art);
                if (window.cardPhotoHook && !art.image) window.cardPhotoHook(wrapper, art);
            }
            box.querySelectorAll('.gd-row').forEach(r => r.classList.toggle('on', r === box.__row(m)));
            // Kart yalnızca bu kaynağa geçer; karta dokununca arka yüzde bu kaynağın özeti, çift dokunuşta bu kaynağın haberi açılır
        } catch (e) {}
    }
    window.gdSetLoose = function (on) { try { localStorage.setItem(LOOSE_KEY, on ? '1' : '0'); } catch (e) {} if (typeof handleSearch === 'function') handleSearch(); };
    window.gdSetWindow = function (h) { try { localStorage.setItem(WIN_KEY, String(h)); } catch (e) {} if (typeof handleSearch === 'function') handleSearch(); };

    function setActive(on, silent) {
        window.gdActive = on;
        const btn = document.getElementById('gdBtn'); if (btn) btn.classList.toggle('active', on);
        if (on) {
            if (window.sdSetActive && !window.wsActive) window.sdSetActive(false, true);   // web aramasında Gündem + Son Dakika birlikte kullanılabilir
            currentCategory = ''; isArchiveView = false;
            document.querySelectorAll('.cat-btn').forEach((b, i) => b.classList.toggle('active', i === 0));
            const w = document.getElementById('controlsWrapper');
            if (w && !w.classList.contains('collapsed') && typeof toggleControls === 'function') toggleControls();
            window.scrollTo({ top: 0 });
        } else if (bar) bar.style.display = 'none';
        if (!silent) window.deferSearch();
    }
    // Düğme hemen tepki versin: önce "hazırlanıyor" göster ve ekranı boyatıp, ağır hesaplamayı sonraki karede yap
    window.deferSearch = function () {
        if (typeof handleSearch !== 'function') return;
        const grid = document.getElementById('newsGrid');
        if (grid && !window.wsActive) grid.innerHTML = '<div class="status-msg"><div style="font-size:2.4rem; margin-bottom:12px;">⏳</div>' + (window.gdActive ? '🔥' : window.sdActive ? '⚡' : '') + '</div>';
        const tok = window.__dsTok = (window.__dsTok || 0) + 1;
        requestAnimationFrame(() => setTimeout(() => { if (tok === window.__dsTok) handleSearch(); }, 0));
    };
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

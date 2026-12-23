// ui.js
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
        .then(registration => { console.log('ServiceWorker başarıyla kaydedildi:', registration.scope); })
        .catch(err => { console.log('ServiceWorker kaydı başarısız oldu:', err); });
    });
}

const ptrEl = document.getElementById('pullToRefresh');
const ptrIcon = document.getElementById('ptrIcon');
const ptrText = document.getElementById('ptrText');

function detectUserRegion() {
    const savedRegion = localStorage.getItem('scrollaryRegion'); 
    if (savedRegion) return savedRegion;
    const shortLang = (navigator.language || navigator.userLanguage).substring(0, 2).toUpperCase();
    return ['TR', 'EN', 'ES', 'DE', 'FR', 'RU', 'AR', 'HI'].includes(shortLang) ? shortLang : 'EN';
}

window.onload = () => {
    currentRegion = detectUserRegion(); 
    document.getElementById('regionSelect').value = currentRegion;
    applyTranslations(currentRegion, true); 
    loadCustomFeeds(); 
    changeTheme(currentTheme);
    applyViewMode();
    applyAccent();
    applyPerfMode();
    setGridSize(currentLayout, null, true);

    const cached = JSON.parse(localStorage.getItem('savedNewsArticles')) || [];
    if(cached.length > 0) {
        allArticles = interlaceArticles(cached);
        if (window.gdRecord) gdRecord(allArticles);
        handleSearch(true); 
        fetchAllRSS(true, true); 
    } else {
        fetchAllRSS(false);
    }
  loadGroqKeys(); 
};

function openModalSafe(modalId) {
    document.getElementById(modalId).style.display = 'flex';
    document.body.style.overflow = 'hidden';
    history.pushState({ modal: modalId }, '');
}

window.addEventListener('popstate', (e) => {
    if (window.gramPop && window.gramPop()) return;   // Dilbilgisi Sor penceresi açıksa geri tuşu yalnızca onu kapatır
    document.getElementById('newsModal').style.display = 'none';
    document.getElementById('settingsModal').style.display = 'none';
    document.getElementById('sourceFilterModal').style.display = 'none';
    document.getElementById('guideModal').style.display = 'none';
    document.getElementById('voiceModal').style.display = 'none';

    // EKSİK OLAN HAYATİ TEMİZLİK (Geri tuşuna basınca sesin ve arka plan videolarının susması için)
    window.speechSynthesis.cancel();
    
    const aiModal = document.getElementById('aiInlineResult');
    if(aiModal) aiModal.classList.remove('show');

    const oldIframe = document.getElementById('modalIframe');
    if(oldIframe) {
        const newIframe = document.createElement('iframe');
        newIframe.id = 'modalIframe';
        newIframe.className = 'modal-iframe';
        newIframe.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups');
        oldIframe.parentNode.replaceChild(newIframe, oldIframe);
    }

    const wrapper = document.getElementById('controlsWrapper');
    if (wrapper && !wrapper.classList.contains('collapsed')) {
        wrapper.classList.add('collapsed');
        document.getElementById('toggleIcon').innerText = '▼';
    }

    document.body.style.overflow = '';
    healTouchState();
});

function closeModalSafe(modalId) {
    // 1. ŞARTSIZ ŞURTSUZ ÖNCE EKRANI KAPAT VE TEMİZLİĞİ YAP
    document.getElementById(modalId).style.display = 'none';
    document.body.style.overflow = '';

    if(modalId === 'newsModal') {
        window.speechSynthesis.cancel();
        
        const aiModal = document.getElementById('aiInlineResult');
        if(aiModal) aiModal.classList.remove('show');

        const oldIframe = document.getElementById('modalIframe');
        if(oldIframe) {
            const newIframe = document.createElement('iframe');
            newIframe.id = 'modalIframe';
            newIframe.className = 'modal-iframe';
        newIframe.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups');
            oldIframe.parentNode.replaceChild(newIframe, oldIframe);
        }
    }

    // 2. EĞER TARAYICI GEÇMİŞİNDE BİZİM MODAL VARSA, ONU DA SİL 
    // (Iframe tuzağı yaşansa bile ekran zaten kapandığı için kullanıcı sorunu hissetmez)
    if(history.state && history.state.modal === modalId) {
        history.back();
    }
}

function applyTranslations(regionCode, skipRender = false) {
    const t = TRANSLATIONS[regionCode] || TRANSLATIONS['EN'];
    document.querySelectorAll('[data-i18n]').forEach(el => { 
        const key = el.getAttribute('data-i18n'); 
        const val = t[key] || (regionCode !== 'TR' && TRANSLATIONS['EN'] && TRANSLATIONS['EN'][key]);
        if(val) el.innerText = val; 
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => { 
        const key = el.getAttribute('data-i18n-ph'); 
        if(t[key]) el.placeholder = t[key]; 
    });
    const tWrap = document.getElementById('themeBtnsWrapper'); 
    tWrap.innerHTML = '';
    for (const [key, val] of Object.entries(t.themes)) { 
        tWrap.innerHTML += `<button class="view-btn theme-btn ${currentTheme === key ? 'active' : ''}" onclick="changeTheme('${key}', this)">${val}</button>`;
    }
    
    const lWrap = document.getElementById('layoutBtnsWrapper'); 
    lWrap.innerHTML = '';
    for (const [key, val] of Object.entries(t.layouts)) { 
        lWrap.innerHTML += `<button class="view-btn ${currentLayout === key ? 'active' : ''}" onclick="setGridSize('${key}', this, true)">${val}</button>`;
    }
    
    const cWrap = document.getElementById('catWrapper'); 
    cWrap.innerHTML = '';
    for (const [key, val] of Object.entries(t.cats)) { 
        const isArc = key === 'Arşiv';
        cWrap.innerHTML += `<button class="cat-btn ${isArc ? 'cat-btn-archive' : ''} ${currentCategory === key ? 'active' : ''}" onclick="filterCategory('${key}', this)">${val}</button>`;
    }
    
    if(initialFetchDone && !skipRender) renderNextBatch(true);
}

function switchGlobalRegion(regionCode) {
    currentRegion = regionCode; 
    document.getElementById('regionSelect').value = regionCode; 
    localStorage.setItem('scrollaryRegion', regionCode);
    applyTranslations(currentRegion, true); 
    localStorage.removeItem('activeSourcesList'); 
    loadCustomFeeds();
    allArticles = []; 
    document.getElementById('newsGrid').innerHTML = '';
    fetchAllRSS(false); 
}

function toggleControls(event) { 
    if(event) event.stopPropagation(); 
    const wrapper = document.getElementById('controlsWrapper'); 
    const icon = document.getElementById('toggleIcon');
    if (wrapper.classList.contains('collapsed')) { 
        wrapper.classList.remove('collapsed'); 
        if(icon) icon.innerText = '▲';
        history.pushState({ menu: 'controls' }, '');
    } else { 
        wrapper.classList.add('collapsed');
        if(icon) icon.innerText = '▼'; 
        if(history.state && history.state.menu === 'controls') history.back();
    } 
}

function changeTheme(themeName, btnElement) { 
    document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
    if(btnElement) {
        btnElement.classList.add('active');
    } else { 
        Array.from(document.querySelectorAll('.theme-btn')).find(b => b.getAttribute('onclick').includes(themeName))?.classList.add('active');
    } 
    let shown = themeName;   // 'oto': telefonun açık/koyu ayarına uyar
    if (themeName === 'oto') { try { shown = matchMedia('(prefers-color-scheme: light)').matches ? 'gunduz' : 'radar'; } catch (e) { shown = 'radar'; } }
    document.body.setAttribute('data-theme', shown); 
    currentTheme = themeName; 
    localStorage.setItem('appTheme', themeName); 
    // Durum çubuğu / PWA başlık rengi temayla uyumlu olsun
    try {
        const m = document.querySelector('meta[name="theme-color"]');
        const bg = getComputedStyle(document.body).getPropertyValue('--bg-dark').trim();
        if (m && bg) m.setAttribute('content', bg);
    } catch (e) {}
    syncToCloud();
}

/* ===== Görünüm modu: Otomatik / Mobil / PC (TV modunda hiçbir şey yapmaz) ===== */
function applyViewMode() {
    const b = document.body;
    b.classList.remove('view-mobile', 'view-pc');
    if (!window.IS_TV && (viewMode === 'mobile' || viewMode === 'pc')) b.classList.add('view-' + viewMode);
    document.querySelectorAll('#viewModeBtns .vm-btn').forEach(el => el.classList.toggle('active', el.dataset.mode === viewMode));
}

function setViewMode(mode) {
    if (mode !== 'mobile' && mode !== 'pc') mode = 'auto';
    viewMode = mode;
    try { localStorage.setItem('viewMode', mode); } catch (e) {}
    applyViewMode();
    const names = { auto: 'Otomatik', mobile: 'Mobil görünüm', pc: 'PC görünümü' };
    showToastGlobal('🖥️ ' + names[mode], 1500);
}

/* ===== Vurgu rengi (temadan bağımsız; boş = temanın kendi rengi) ===== */
function applyAccent() {
    const b = document.body;
    if (!window.IS_TV && accentColor) {
        b.style.setProperty('--primary', accentColor);
        let hover = accentColor;
        try { if (CSS.supports('color', 'color-mix(in srgb, red, black)')) hover = 'color-mix(in srgb, ' + accentColor + ' 80%, black)'; } catch (e) {}
        b.style.setProperty('--primary-hover', hover);
    } else {
        b.style.removeProperty('--primary');
        b.style.removeProperty('--primary-hover');
    }
    document.querySelectorAll('#accentBtns .accent-dot').forEach(el => el.classList.toggle('active', (el.dataset.color || '') === accentColor));
}

function setAccent(color) {
    accentColor = color || '';
    try { if (accentColor) localStorage.setItem('accentColor', accentColor); else localStorage.removeItem('accentColor'); } catch (e) {}
    applyAccent();
}

function toggleReadVisibility(show) { 
    showReadArticles = show; 
    document.getElementById('showReadMain').checked = show; 
    handleSearch();
}

function markAsRead(link, fromSwipe = false) { 
    if (!readArticles.includes(link)) { 
        readArticles.push(link);
        localStorage.setItem('readArticlesList', JSON.stringify(readArticles)); 
        syncToCloud(); 
        if (!fromSwipe && !showReadArticles) handleSearch(true); 
        else if (!fromSwipe) handleSearch(true);
    } 
}

function archiveArticleByLink(link) { 
    const art = allArticles.find(a => a.link === link) || archivedArticles.find(a => a.link === link); 
    if(!art) return; 
    if(!archivedArticles.find(a => a.link === link)) { 
        archivedArticles.push(art);
        localStorage.setItem('archivedArticlesList', JSON.stringify(archivedArticles)); 
        syncToCloud(); 
    } 
    showToastGlobal(TRANSLATIONS[currentRegion].swipeArchived); 
}

function setGridSize(size, btnElement, skipSave = false) { 
    document.querySelectorAll('#layoutBtnsWrapper .view-btn').forEach(b => b.classList.remove('active'));   // yalnızca boyut düğmeleri (eskiden görünüm/performans seçimlerinin işareti de siliniyordu)
    if(btnElement) {
        btnElement.classList.add('active');
    } else { 
        Array.from(document.querySelectorAll('#layoutBtnsWrapper .view-btn')).find(b => b.getAttribute('onclick').includes(size))?.classList.add('active');
    } 
    const grid = document.getElementById('newsGrid'); 
    grid.className = 'news-grid grid-' + size; 
    if (size === 'shorts') document.body.classList.add('shorts-mode');
    else document.body.classList.remove('shorts-mode'); 
    if(!skipSave) { 
        currentLayout = size; 
        localStorage.setItem('appLayout', size);
    } 
}

function filterCategory(catKey, btnElement) {
    if (window.sdSetActive) sdSetActive(false, true);   // Son Dakika modundan çık
    if (window.gdSetActive) gdSetActive(false, true);   // Gündem modundan çık
    isArchiveView = (catKey === 'Arşiv' || catKey === 'Archive');
    document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active')); 
    if(btnElement) btnElement.classList.add('active'); 
    currentCategory = catKey; 
    handleSearch(); 
}

function openSourceFilterModal(event) { 
    if(event) event.stopPropagation(); 
    openModalSafe('sourceFilterModal');
    document.getElementById('popupSearchInput').value = document.getElementById('searchInput').value; 
    loadCustomFeeds(); 
}

function syncSearchInputs(val) { 
    document.getElementById('searchInput').value = val; 
    handleSearch();
}

function popupRefresh() { 
    document.getElementById('popupFilterList').innerHTML = '🔄...'; 
    fetchAllRSS(true); 
    setTimeout(() => { loadCustomFeeds(); }, 1500);
}

function loadCustomFeeds() {
    const builtin = GLOBAL_RSS_DB[currentRegion] || GLOBAL_RSS_DB['EN'];
    const savedAll = JSON.parse(localStorage.getItem('customRSSFeeds')) || [];
    // Eski kayıtlarda dil etiketi yok: ilk açılışta o an seçili dile etiketlenir
    let tagged = false;
    savedAll.forEach(f => { if (f && !f.lang) { f.lang = currentRegion; tagged = true; } });
    if (tagged) localStorage.setItem('customRSSFeeds', JSON.stringify(savedAll));
    // Eklenen kaynak yalnızca eklendiği dilde görünür
    const saved = savedAll.filter(f => f && f.lang === currentRegion);
    const builtinUrls = new Set(builtin.map(f => normFeedUrl(f.url)));
    RSS_FEEDS = [...builtin, ...saved.filter(f => f.url && !builtinUrls.has(normFeedUrl(f.url)))];
    const savedActive = JSON.parse(localStorage.getItem('activeSourcesList'));
    activeSources = (savedActive && savedActive.length > 0) ? savedActive : RSS_FEEDS.map(f => f.name);
    renderChips();
}

function saveActiveSources() { 
    localStorage.setItem('activeSourcesList', JSON.stringify(activeSources)); 
    syncToCloud();
}

// Aynı habere ait kopyaları yakalamak için başlık anahtarı (" - yayıncı" eki atılır)
function titleKey(a) {
    let t = (a.title || '').toLocaleLowerCase('tr');
    const m = t.match(/^(.*\S)\s[-–|]\s[^-–|]{2,40}$/);
    if (m) t = m[1];
    return t.replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 70);
}

// Kronolojik sıra korunur ama aynı kaynak art arda dizilmez:
// son 3 öğede geçen kaynak, son 3 saat içindeki başka bir kaynak varsa ona yer verir.
function interlaceArticles(articles) {
    const sorted = [...articles].sort((x, y) => y.timestamp - x.timestamp);
    const keys = new Set();
    const rest = sorted.filter(a => {
        const k = titleKey(a);
        if (k.length < 20) return true;
        if (keys.has(k)) return false;
        keys.add(k); return true;
    });
    const COOL = 3, WINDOW = 3 * 3600 * 1000, LOOK = 40;
    const out = [];
    while (rest.length) {
        const recent = out.slice(-COOL);
        let idx = 0;
        if (recent.some(x => x.source === rest[0].source)) {
            const limit = rest[0].timestamp - WINDOW;
            for (let k = 1; k < rest.length && k < LOOK && rest[k].timestamp >= limit; k++) {
                if (!recent.some(x => x.source === rest[k].source)) { idx = k; break; }
            }
        }
        out.push(rest.splice(idx, 1)[0]);
    }
    return out;
}

// ===== Kaynak ekleme / silme (v3.2) =====
function normFeedUrl(u) {
    u = (u || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try { return new URL(u).href.replace(/\/$/, ''); } catch (e) { return ''; }
}

function uniqueFeedName(name) {
    const base = ((name || '').trim().substring(0, 30)) || 'Yeni Kaynak';
    const taken = new Set(RSS_FEEDS.map(f => f.name));
    let n = base, i = 2;
    while (taken.has(n)) n = `${base} (${i++})`;
    return n;
}

// Haber dili (bölge) -> Google/Bing yerel ayarı. Ülke kodu dille aynı olmak zorunda değil (AR → Arjantin olurdu, HI geçersizdi).
const REGION_LOCALE = { TR: ['tr', 'TR'], EN: ['en-US', 'US'], ES: ['es', 'ES'], DE: ['de', 'DE'], FR: ['fr', 'FR'], RU: ['ru', 'RU'], AR: ['ar', 'SA'], HI: ['hi', 'IN'] };
function regionLocale() {
    const r = REGION_LOCALE[currentRegion];
    return r ? { hl: r[0], gl: r[1] } : { hl: currentRegion.toLowerCase(), gl: currentRegion.toUpperCase() };
}
function googleNewsFeedUrl(q) {
    const { hl, gl } = regionLocale();
    return `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=${hl}&gl=${gl}&ceid=${gl}:${hl.split('-')[0]}`;
}

function searchLocale() {
    const { hl, gl } = regionLocale();
    return { hl, gl, kl: gl.toLowerCase() + '-' + hl.split('-')[0] };
}
function bingNewsFeedUrl(q) { const l = searchLocale(); return `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&qft=sortbydate%3D%221%22&setlang=${l.hl}&cc=${l.gl}`; }
function ddgFeedUrl(q) { const l = searchLocale(); return `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}&df=d&kl=${l.kl}`; }

function highlightFeedChip(name) {
    const fl = document.getElementById('filterList');
    if (fl) fl.classList.add('show');
    requestAnimationFrame(() => {
        document.querySelectorAll('.chip').forEach(c => {
            if (c.dataset.name !== name) return;
            c.classList.add('chip-new');
            c.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            setTimeout(() => c.classList.remove('chip-new'), 4000);
        });
    });
}

async function addDiscoveredRss(name, url) {
    const feedUrl = normFeedUrl(url);
    const result = document.getElementById('rssSearchResults');
    if (!feedUrl) { showToastGlobal('⚠️ Geçerli bir adres girin', 3000); return; }

    loadCustomFeeds(); // RSS_FEEDS güncel olsun
    const saved = JSON.parse(localStorage.getItem('customRSSFeeds')) || [];
    const exists = saved.find(f => f.lang === currentRegion && normFeedUrl(f.url) === feedUrl) || RSS_FEEDS.find(f => normFeedUrl(f.url) === feedUrl);
    if (exists) {
        if (!activeSources.includes(exists.name)) { activeSources.push(exists.name); saveActiveSources(); }
        renderChips(); highlightFeedChip(exists.name); handleSearch(true);
        showToastGlobal('ℹ️ Bu kaynak zaten ekli, filtrede aktif edildi', 3000);
        return;
    }

    const feed = { id: 'custom_' + Date.now(), name: uniqueFeedName(name), url: feedUrl, isCustom: true, lang: currentRegion, cat: 'News' };
    saved.push(feed);
    localStorage.setItem('customRSSFeeds', JSON.stringify(saved));
    if (!activeSources.includes(feed.name)) activeSources.push(feed.name);
    saveActiveSources();          // yerel kayıt + bulut senkronu
    loadCustomFeeds();            // RSS_FEEDS ve filtre çipleri hemen yenilenir
    highlightFeedChip(feed.name);

    // Kategori filtresi yeni kaynağı gizlemesin
    currentCategory = '';
    document.querySelectorAll('.cat-btn').forEach((b, i) => b.classList.toggle('active', i === 0));

    if (result) result.innerHTML = '<span style="color:#10b981;font-weight:bold;margin-top:10px;display:block;">⏳ Haberler çekiliyor...</span>';
    let arts = await fetchFeedData(feed);
    if (window.sdAssess) arts = window.sdAssess(feed, arts);
    if (arts.length) {
        const seen = new Set(allArticles.map(a => normLink(a.link)));
        let added = 0;
        arts.forEach(a => { const k = normLink(a.link); if (!seen.has(k)) { seen.add(k); allArticles.push(a); added++; } });
        allArticles = interlaceArticles(allArticles).slice(0, MAX_ARTICLES);
        saveToLocalMemory();
        handleSearch(true);
        if (result) result.innerHTML = '';
        showToastGlobal(`✅ ${feed.name} eklendi • ${added} haber`, 3500);
    } else {
        if (result) result.innerHTML = '<span style="color:#f59e0b;display:block;margin-top:10px;">⚠️ Kaynak kaydedildi ama şu an haber alınamadı. Adres bir RSS/Atom akışı olmayabilir; filtredeki ✕ ile silebilirsiniz.</span>';
        showToastGlobal(`⚠️ ${feed.name} eklendi, haber alınamadı`, 4500);
    }
}

async function findRssFromUrl() {
    const raw = document.getElementById('searchRssUrl').value.trim();
    if (!raw) return;
    const out = document.getElementById('rssSearchResults');
    out.innerHTML = '';
    const note = (txt, color) => { const d = document.createElement('div'); d.textContent = txt; d.style.cssText = `font-size:.85rem;margin-top:6px;color:${color || 'var(--text-muted)'};`; out.appendChild(d); return d; };
    const addBtn = (label, name, url) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'rss-result-btn'; b.textContent = '➕ ' + label;
        b.addEventListener('click', () => { b.disabled = true; addDiscoveredRss(name, url); });
        out.appendChild(b);
    };

    // Arama tabanlı kaynaklar: önce hangisi haber getiriyor sına, gerçek linkli olanları (Bing, DuckDuckGo) öne al, Google en sonda
    const offerSearchFeeds = async (q, name) => {
        const st = note('⏳ Haber taraması deneniyor...');
        const count = async (url) => { try { return (await fetchFeedData({ name, url, cat: '' }, { fast: true })).length; } catch (e) { return 0; } };
        const bingQs = q.startsWith('site:') ? [q, q.slice(5)] : [q];       // site: işe yaramazsa alan adının kendisiyle ara
        const bingTry = await Promise.all(bingQs.map(x => count(bingNewsFeedUrl(x))));
        const bi = bingTry.findIndex(n => n > 0);
        const cands = [
            { label: 'Bing Haberler (gerçek linkler)', url: bingNewsFeedUrl(bingQs[Math.max(bi, 0)]), n: bi >= 0 ? bingTry[bi] : 0 },
            { label: 'DuckDuckGo (gerçek linkler)', url: ddgFeedUrl(q), n: await count(ddgFeedUrl(q)) },
            { label: 'Google Haberler (yönlendirmeli link, geç açılır)', url: googleNewsFeedUrl(q), n: await count(googleNewsFeedUrl(q)) }
        ];
        st.remove();
        const ok = cands.filter(c => c.n > 0);
        if (ok.length) ok.forEach(c => addBtn(`${c.label} • ${c.n} haber`, name, c.url));
        else { note('⚠️ Haber alınamadı. Yine de eklenebilir:', '#f59e0b'); addBtn('Google Haberler: ' + q, name, cands[2].url); }
    };

    // Konu araması
    if (!(raw.includes('.') && !/\s/.test(raw))) {
        note('✅ Konu araması:', '#10b981');
        await offerSearchFeeds(raw, raw);
        return;
    }

    const target = normFeedUrl(raw);
    if (!target) { note('⚠️ Geçerli bir adres girin', '#f59e0b'); return; }
    const host = new URL(target).hostname.replace(/^www\./, '');
    const status = note('⏳ Aranıyor...');

    const probe = async (u) => { const a = await fetchFeedData({ name: host, url: u, cat: '' }, { fast: true }); return a.length ? a.length : 0; };
    const found = new Map(); // url -> {label, count}

    // 1) Yapıştırılan adres zaten RSS mi?  2) Sayfadaki <link rel=alternate> akışları  (paralel)
    const directP = probe(target).then(n => { if (n) found.set(target, { label: `${host} (RSS doğrulandı • ${n} haber)`, n }); }).catch(() => {});
    const discoverP = (async () => {
        try {
            const html = await fetchHtmlRace(target);
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const links = [...doc.querySelectorAll('link[type*="rss"], link[type*="atom"]')];
            await Promise.all(links.slice(0, 5).map(async l => {
                let href = l.getAttribute('href'); if (!href) return;
                try { href = new URL(href, target).href; } catch (e) { return; }
                const n = await probe(href);
                if (n && !found.has(href)) found.set(href, { label: `${(l.getAttribute('title') || host).substring(0, 40)} (${n} haber)`, n });
            }));
        } catch (e) {}
    })();
    await Promise.all([directP, discoverP]);

    // 3) Hâlâ yoksa yaygın yolları dene
    if (!found.size) {
        const origin = new URL(target).origin;
        await Promise.all(['/feed', '/rss', '/rss.xml', '/feed.xml'].map(async p => {
            try { const n = await probe(origin + p); if (n) found.set(origin + p, { label: `${host}${p} (${n} haber)`, n }); } catch (e) {}
        }));
    }

    status.remove();
    if (found.size) {
        note('✅ Kaynak bulundu:', '#10b981');
        [...found.entries()].forEach(([u, v]) => addBtn(v.label, host, u));
    } else {
        note('⚠️ Sitede açık RSS bulunamadı.', '#f59e0b');
        note('✅ Alternatif haber taraması:', '#10b981');
        await offerSearchFeeds('site:' + host, host);
    }
}

function addCustomRSSManual() {
    const nameInput = document.getElementById('newRssName');
    const urlInput = document.getElementById('newRssUrl');
    const name = nameInput.value.trim();
    const url = urlInput.value.trim();
    if (!name || !url) { showToastGlobal('⚠️ Ad ve adres gerekli', 2500); return; }
    if (!normFeedUrl(url)) { showToastGlobal('⚠️ Geçerli bir adres girin', 2500); return; }
    addDiscoveredRss(name, url);
    nameInput.value = '';
    urlInput.value = '';
    document.getElementById('manualAddSection').classList.remove('show');
}

function deleteCustomRSS(id, event) {
    if (event) { event.preventDefault(); event.stopPropagation(); }
    let saved = JSON.parse(localStorage.getItem('customRSSFeeds')) || [];
    const feed = saved.find(f => f.id === id);
    if (!feed) return;
    if (!confirm(`"${feed.name}" kaynağı silinsin mi?`)) return;
    saved = saved.filter(f => f.id !== id);
    localStorage.setItem('customRSSFeeds', JSON.stringify(saved));
    activeSources = activeSources.filter(s => s !== feed.name);
    saveActiveSources();
    allArticles = allArticles.filter(a => a.source !== feed.name);
    saveToLocalMemory();
    loadCustomFeeds();
    handleSearch(true);
}

function toggleSourceState(sourceName) { 
    if(activeSources.includes(sourceName)) { 
        activeSources = activeSources.filter(s => s !== sourceName);
    } else { 
        activeSources.push(sourceName); 
    } 
    saveActiveSources(); 
    renderChips(); 
    handleSearch();
}

function toggleAllSourcesState(event) { 
    event.stopPropagation(); 
    if(activeSources.length === RSS_FEEDS.length) { 
        activeSources = [];
    } else { 
        activeSources = RSS_FEEDS.map(f => f.name);
    } 
    saveActiveSources(); 
    renderChips(); 
    handleSearch(); 
}

function renderChips() {
    const ordered = [...RSS_FEEDS].sort((a, b) => (b.isCustom ? 1 : 0) - (a.isCustom ? 1 : 0)); // eklediklerin başta görünsün
    ['filterList', 'popupFilterList'].forEach(id => {
        const list = document.getElementById(id);
        if (!list) return;
        const frag = document.createDocumentFragment();
        ordered.forEach(feed => {
            const active = activeSources.includes(feed.name);
            const chip = document.createElement('label');
            chip.className = 'chip' + (active ? ' active' : '');
            chip.dataset.name = feed.name;
            const cb = document.createElement('input');
            cb.type = 'checkbox'; cb.style.display = 'none'; cb.checked = active;
            cb.addEventListener('change', () => toggleSourceState(feed.name));
            chip.appendChild(cb);
            chip.appendChild(document.createTextNode(' ' + feed.name + ' '));
            if (feed.isCustom) {
                const del = document.createElement('span');
                del.className = 'chip-delete'; del.textContent = '✕';
                del.addEventListener('click', e => deleteCustomRSS(feed.id, e));
                chip.appendChild(del);
            }
            frag.appendChild(chip);
        });
        list.replaceChildren(frag);
    });
}

function saveToLocalMemory() { 
    try {
        if (window.gdRecord) gdRecord(allArticles);   // Gündem için 3 günlük hafif geçmiş
        const toSave = allArticles.slice(0, 300); 
        localStorage.setItem('savedNewsArticles', JSON.stringify(toSave));
    } catch(e) {} 
}

function showToastGlobal(message, duration = 3000) {
    const toast = document.getElementById('toastNotification');
    document.getElementById('toastText').innerText = message;
    toast.classList.add('show');
    setTimeout(() => { toast.classList.remove('show'); }, duration);
}

function handleToastClick() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    handleSearch(true);
    document.getElementById('toastNotification').classList.remove('show');
}

function handleSearch(isSilentRefresh = false) {
    if (window.wsActive && window.wsRender) { window.wsRender(); return; }   // websearch.js: Web arama sonuçları görünümü
    const searchText = (document.getElementById('searchInput').value.trim()).toLowerCase();
    const searchTerms = searchText.split(' ').filter(t => t.length > 0);
    let sourceArray = isArchiveView ? archivedArticles : allArticles;
    const readSet = new Set(readArticles);
    filteredArticles = sourceArray.filter(art => {
        if (!isArchiveView && !showReadArticles && readSet.has(art.link)) return false;
        const sourceMatch = isArchiveView ? true : activeSources.includes(art.source); 
        if(!sourceMatch) return false;
        if (currentCategory && currentCategory !== 'Arşiv' && currentCategory !== 'Archive') { 
            let hasCat = art.categories && art.categories.includes(currentCategory); 
            if (!hasCat) return false; 
        }
        const searchSpace = (art.title + " " + art.description + " " + (art.categories ? art.categories.join(' ') : "") + " " + art.source).toLowerCase();
        return searchTerms.length === 0 || searchTerms.every(term => searchSpace.includes(term)); 
    });
    if (window.sdActive && window.sdApply) filteredArticles = sdApply(filteredArticles);   // Son Dakika: yeni + tekrarsız
    else if (window.gdActive && window.gdApply) filteredArticles = gdApply(filteredArticles);   // Gündem: çok kaynağın yazdığı haberler
    if (!isSilentRefresh) {
        document.getElementById('newsGrid').innerHTML = '';
        displayedCount = 0;
    } else { 
        document.getElementById('newsGrid').innerHTML = ''; 
        displayedCount = 0;
    }
    
    if (filteredArticles.length === 0) { 
        const t = TRANSLATIONS[currentRegion];
        const statusMsg = isFetchingRefresh ? t.waitingText : (window.sdActive && window.sdEmptyText ? sdEmptyText() : (window.gdActive && window.gdEmptyText ? gdEmptyText() : t.notFoundText));
        const icon = isFetchingRefresh ? '⏳' : '🔍';
        const _wsq = (document.getElementById('searchInput').value || '').trim();
        const _wsBtn = (!isFetchingRefresh && _wsq && window.wsSearchFromBox) ? `<br><button class="ws-empty-btn" onclick="wsSearchFromBox(event)">🌐 “${escapeHtml(_wsq)}” için web'de ara</button>` : '';
        document.getElementById('newsGrid').innerHTML = `<div class="status-msg"><div style="font-size:3rem; margin-bottom:15px;">${icon}</div>${statusMsg}${_wsBtn}</div>`; 
        return; 
    }
    renderNextBatch();
}

function renderNextBatch(forceClear = false) {
    const grid = document.getElementById('newsGrid');
    if(forceClear) { 
        grid.innerHTML = ''; 
        displayedCount = 0;
    }
    const nextBatch = filteredArticles.slice(displayedCount, displayedCount + ITEMS_PER_PAGE); 
    const t = TRANSLATIONS[currentRegion];
    
    nextBatch.forEach((art, i) => {
        // REKLAM KODU BURADAN SİLİNDİ! Artık araya SCROLLARY AdMob kartı girmeyecek.

        const wrapper = document.createElement('div'); 
        wrapper.className = 'swipe-wrapper'; 
        wrapper.dataset.link = art.link;
        const isRead = readArticles.includes(art.link); 
        const isArchived = !!archivedArticles.find(a=> a.link === art.link);
        const dateObj = new Date(art.date); 
        const today = new Date();
        let dateStr = (dateObj.getDate() === today.getDate() && dateObj.getMonth() === today.getMonth() && dateObj.getFullYear() === today.getFullYear()) ? dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : (dateObj.getFullYear() !== today.getFullYear() ? '📅 ' + dateObj.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' }) : dateObj.toLocaleDateString([], { day: '2-digit', month: 'short' }) + " " + dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        if (window.sdActive && window.sdRelTime) dateStr = sdRelTime(art, dateStr);   // Son Dakika'da "12 dk önce"
        let catText = "";
        if(art.categories && art.categories.length > 0) {
            let rawCat = art.categories[0];
            catText = t.cats[rawCat] || rawCat; 
        }

        let isDefault = !art.image;
        let safeImgUrl = art.image ? art.image.replace(/"/g, '&quot;') : '';
        let imgHtml = !isDefault ? `<img class="main-img" src="${safeImgUrl}" onload="this.style.opacity=1; this.parentElement.classList.remove('img-skeleton');" onerror="this.onerror=null; this.style.display='none'; this.parentElement.insertAdjacentHTML('beforeend', '<img src=\\'icon.png\\' class=\\'fallback-logo\\'>'); this.parentElement.setAttribute('data-default-img', 'true'); this.parentElement.classList.remove('img-skeleton');">` : '<img src="icon.png" class="fallback-logo">';

        wrapper.innerHTML = `
            <div class="swipe-bg swipe-bg-left">${isArchived ? t.swipeArchived : t.swipeArchive}</div><div class="swipe-bg swipe-bg-right">${t.swipeHide}</div>
            <div class="news-card ${isRead && !isArchiveView ? 'read-article' : ''}">
                <div class="card-img-wrapper ${isDefault ? '' : 'img-skeleton'}" ${isDefault ? 'data-default-img="true"' : ''}>
                    <div class="source-badge" onclick="openSourceFilterModal(event)">${escapeHtml(art.source)} ${catText ? '• '+escapeHtml(catText) : ''}</div>
                    ${imgHtml}
                </div>
                <div class="news-content"><h3>${escapeHtml(window.nlTitle ? nlTitle(art) : art.title)}</h3><div class="meta"><span>🕒 ${dateStr}</span>${(window.wsActive && window.wsCanAdd && wsCanAdd(art)) ? `<span class="sd-also ws-add" onclick="wsAddSource(event, '${art.link.replace(/'/g, "\\'")}')">➕ Kaynağı ekle</span>` : ''}${art._gd ? `<span class="sd-also gd-also" onclick="gdToggleList(event, '${art.link.replace(/'/g, "\\'")}')">${gdSrcText(art._gd.n, art._gd.hot)} ▾</span>` : (art._also ? `<span class="sd-also">${sdAlsoText(art._also)}</span>` : '')}${/news\.google\.com/.test(art.link || '') ? '<span class="gn-hint"></span>' : ''}<span class="read-more">${t.readMore || 'Oku →'}</span></div></div>
            </div>
        `;

        const card = wrapper.querySelector('.news-card'); 
        // Dokunma anında indirmeyi başlat (kaydırmada iptal): haber açıldığında metin çoktan yolda olur
        let pfTimer = null;
        card.addEventListener('pointerdown', () => { pfTimer = setTimeout(() => window.prefetchArticle && prefetchArticle(art), 150); }, { passive: true });
        card.addEventListener('pointerup', () => { clearTimeout(pfTimer); window.prefetchArticle && prefetchArticle(art); }, { passive: true });
        ['pointermove', 'pointercancel'].forEach(ev => card.addEventListener(ev, () => clearTimeout(pfTimer), { passive: true }));
        let lastTap = 0, tapTimer = null;
        card.onclick = (e) => {
            if (e.target.tagName === 'A' || e.target.closest('.source-badge') || e.target.closest('.gd-list, .gd-also')) return;   // Gündem kaynak listesi/rozeti kartı çevirmez
            const single = getTapAction('single'), dbl = getTapAction('double');
            if (dbl === 'off') { runTapAction(art, single, wrapper); return; }   // çift dokunuş kapalıysa bekleme yok
            const now = Date.now();
            if (now - lastTap < 350) { clearTimeout(tapTimer); lastTap = 0; runTapAction(art, dbl, wrapper); return; }
            lastTap = now;
            tapTimer = setTimeout(() => { lastTap = 0; runTapAction(art, single, wrapper); }, 300);
        };
        const gh = wrapper.querySelector('.gn-hint'); if (gh) gh.textContent = gnHintText();
        if (window.uiCardHook) uiCardHook(wrapper, art);         // yeni arayüz: kart düzeni ve eylemler (arayuz.js)
        grid.appendChild(wrapper);
        if (window.nlCardHook) nlCardHook(wrapper, art);          // ana dilde okuma modu: yabancı başlığı çevir (anadil.js)
        if (window.cardPhotoHook) cardPhotoHook(wrapper, art);   // fotoğrafı olmayan karta başlığa göre görsel bul (kartfoto.js)
    }); 
    displayedCount += nextBatch.length;
    try { if (window.cardPhotoPrefetch) cardPhotoPrefetch(filteredArticles.slice(displayedCount, displayedCount + 14)); } catch (e) {}   // sıradaki kartların görselleri ekrana gelmeden hazırlansın
}

// ===== Kart dokunuş ayarları =====
// reader   = okuma modu + yapay zeka cümle inceleme
// embedded = uygulama içinde (gömülü pencerede) orijinal site
// browser  = tarayıcıda orijinal site
// off      = (sadece çift dokunuş için) kapalı
// last     = pencerede en son seçilen mod (okuma / orijinal sade / temiz metin / etkileşimli)
const TAP_DEFAULTS = { single: 'last', double: 'browser' };
if (!localStorage.getItem('tapMigrated_v36')) {            // bir kerelik: tek dokunuş "son mod", çift dokunuş "tarayıcı"
    localStorage.setItem('tapAction_single', 'last'); localStorage.setItem('tapAction_double', 'browser'); localStorage.setItem('tapMigrated_v36', '1');
}
function getTapAction(kind) {
    const v = localStorage.getItem('tapAction_' + kind);
    return ['last', 'reader', 'embedded', 'browser', 'flip', 'off'].includes(v) && !(kind === 'single' && v === 'off') ? v : TAP_DEFAULTS[kind];
}
if (!window.IS_TV && !localStorage.getItem('tapMigrated_flip1')) {   // bir kerelik: tek dokunuş = kartı çevir (özet), çift dokunuş = son kullanılan mod
    localStorage.setItem('tapAction_single', 'flip'); localStorage.setItem('tapAction_double', 'last'); localStorage.setItem('tapMigrated_flip1', '1');
}
// Google linkine dayanan kartlarda, ayarlardaki 'orijinal haber' (tarayıcıda aç) dokunuş sayısını ipucu olarak göster
function gnHintText() {
    if (getTapAction('double') === 'browser') return '👆👆 Çift dokun: orijinal haber';
    if (getTapAction('single') === 'browser') return '👆 Dokun: orijinal haber';
    return '';
}
function refreshGnHints() { const t = gnHintText(); document.querySelectorAll('.gn-hint').forEach(el => { el.textContent = t; }); }
window.setTapAction = function (kind, value) {
    localStorage.setItem('tapAction_' + kind, value);
    refreshGnHints();
    showToastGlobal('✔️ Kaydedildi', 1500);
};
function runTapAction(art, mode, wrapper) {
    if (mode === 'flip') {                  // kartı çevir: özet + soru-cevap (kartcevir.js); okundu işaretlenmez, liste yeniden çizilmez
        if (window.cardFlipToggle && wrapper) { cardFlipToggle(wrapper, art); return; }
        mode = 'last';
    }
    markAsRead(art.link);
    if (mode === 'browser') { window.open(realLinkOf(art), '_blank', 'noopener'); return; }
    const last = (window.getLastMode && getLastMode()) || 'reader';
    if (mode === 'last') mode = last === 'reader' ? 'reader' : 'embedded';
    openModal(art);                         // openModal ilk await'e kadar senkron: sekme hemen değiştirilebilir
    if (mode === 'embedded') {
        window.__frameNow = true;
        window.__frameMode = (window.getLastWebSub && getLastWebSub()) || 'web-sade';   // sade / temiz metin / etkileşimli
        switchTab('web');
    }
}
['single', 'double'].forEach(k => { const el = document.getElementById('tapPref_' + k); if (el) el.value = getTapAction(k); });

function switchTab(tab) { 
    document.getElementById('tabReader').classList.remove('active');
    document.getElementById('tabWeb').classList.remove('active'); 
    
    const aiStickyBar = document.getElementById('aiStickyBar');
    if(tab === 'reader') { 
        document.getElementById('tabReader').classList.add('active'); 
        document.getElementById('readerView').style.display = 'block'; 
        document.getElementById('iframeView').style.display = 'none';
        if (aiStickyBar) aiStickyBar.style.display = 'flex'; 
        document.getElementById('iframeView').style.height = '';
        if (window.readerSyncFromCache) window.readerSyncFromCache();   // Orijinal sekmesinde çekilen metin burada da görünsün
    } else { 
        document.getElementById('tabWeb').classList.add('active');
        document.getElementById('readerView').style.display = 'none'; 
        document.getElementById('iframeView').style.display = 'flex'; 
        // AI çubuğu orijinal sitede de görünür; iframe kalan yüksekliği doldurur
        if (aiStickyBar) { aiStickyBar.style.display = 'flex'; document.getElementById('iframeView').style.height = `calc(100% - ${aiStickyBar.offsetHeight || 0}px)`; }
        if (window.loadOriginalFrame) window.loadOriginalFrame();
    } 
}





// openModal ve haber metni çıkarma artık reader.js içinde

let tapCount = 0; 
let tapTimeout;
document.getElementById('modalBodyArea').addEventListener('click', (e) => { 
    if(e.target.tagName === 'A' || e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT') return; 
    tapCount++; 
    clearTimeout(tapTimeout); 
    if(tapCount >= 3) { 
        closeModalSafe('newsModal'); 
        tapCount = 0; 
    } else { 
        tapTimeout = setTimeout(() => { tapCount = 0; }, 600); 
    } 
});

let touchStartX = 0; 
let touchStartY = 0; 
let pullDistance = 0; 
let swipingCard = null; 
let swipeCurrentX = 0;
let isVerticalScroll = false;

function handleDragStart(clientX, clientY, target) { 
    if (target && target.closest && target.closest('.gd-list')) { touchStartY = 0; return; }   // Gündem kaynak listesinde kaydırma: kart kaydırma/yenileme hareketi başlamasın
    if (window.scrollY <= 5) touchStartY = clientY;
    const card = (window.uiSwipeTabs && uiSwipeTabs()) ? null : target.closest('.news-card'); 
    if(card) { 
        swipingCard = card; 
        touchStartX = clientX;
        touchStartY = clientY; 
        swipeCurrentX = 0; 
        isVerticalScroll = false; 
        card.classList.add('swiping');
    } 
}

function handleDragMove(clientX, clientY) {
    if (window.scrollY <= 5 && touchStartY > 0 && !swipingCard) { 
        pullDistance = clientY - touchStartY;
        if (pullDistance > 0 && pullDistance < 150) { 
            ptrEl.style.opacity = Math.min(pullDistance / 80, 1);
            ptrEl.style.transform = `translateX(-50%) translateY(${pullDistance * 0.5}px)`; 
            if (pullDistance > 80) { 
                ptrIcon.innerText = "🔄";
                ptrText.innerText = "..."; 
            } else { 
                ptrIcon.innerText = "⬇️";
                ptrText.innerText = TRANSLATIONS[currentRegion].pullToRefresh; 
            } 
        } 
    }
    if (swipingCard) { 
        const diffX = clientX - touchStartX;
        const diffY = clientY - touchStartY; 
        if(!isVerticalScroll && Math.abs(diffY) > Math.abs(diffX) && Math.abs(diffY) > 10) { 
            isVerticalScroll = true;
            swipingCard.style.transform = `translateX(0px)`; 
            swipingCard.classList.remove('swiping'); 
            swipingCard = null; 
            return; 
        } 
        if(isVerticalScroll) return;
        swipeCurrentX = diffX; 
        swipingCard.style.transform = `translateX(${swipeCurrentX}px)`; 
    }
}

function handleDragEnd() {
    if (pullDistance > 80 && !isFetchingRefresh && !swipingCard) { 
        ptrIcon.innerText = "⏳";
        ptrText.innerText = "..."; 
        fetchAllRSS(true); 
    } else { 
        resetPullToRefresh();
    }
    if (swipingCard) { 
        const wrapper = swipingCard.closest('.swipe-wrapper');
        const link = wrapper.dataset.link; 
        swipingCard.classList.remove('swiping'); 
        if(swipeCurrentX > 100) { 
            swipingCard.style.transform = `translateX(100%)`;
            setTimeout(() => { archiveArticleByLink(link); wrapper.style.display = 'none'; if (window.uiSwiped) uiSwiped(link, wrapper, 'save'); }, 300); 
        } else if(swipeCurrentX < -100) { 
            swipingCard.style.transform = `translateX(-100%)`;
            setTimeout(() => { markAsRead(link, true); wrapper.style.display = 'none'; if (window.uiSwiped) uiSwiped(link, wrapper, 'hide'); }, 300);
        } else { 
            swipingCard.style.transform = `translateX(0px)`;
        } 
        swipingCard = null; 
    }
}

document.addEventListener('touchstart', e => handleDragStart(e.touches[0].clientX, e.touches[0].clientY, e.target), {passive: true});
document.addEventListener('touchmove', e => handleDragMove(e.touches[0].clientX, e.touches[0].clientY), {passive: true}); 
document.addEventListener('touchend', e => handleDragEnd());

document.addEventListener('mousedown', e => { 
    const card = e.target.closest('.news-card'); 
    if(card) { 
        this.isDragging = true; 
        handleDragStart(e.clientX, e.clientY, e.target); 
    } 
});

document.addEventListener('mousemove', e => { 
    if (!this.isDragging) return; 
    handleDragMove(e.clientX, e.clientY); 
});

document.addEventListener('mouseup', e => { 
    if (!this.isDragging) return; 
    this.isDragging = false; 
    handleDragEnd(); 
});

function resetPullToRefresh() { 
    ptrEl.style.transform = `translateX(-50%) translateY(0)`; 
    ptrEl.style.opacity = 0; 
    touchStartY = 0; 
    pullDistance = 0;
    setTimeout(() => { 
        ptrIcon.innerText = "⬇️"; 
        ptrText.innerText = TRANSLATIONS[currentRegion].pullToRefresh; 
    }, 300);
}

let _scrollTick = false, _loadingMore = false;
window.addEventListener('scroll', () => {
    if (_scrollTick) return;                       // saniyede onlarca scroll olayı yerine kare başına en fazla 1 işlem
    _scrollTick = true;
    requestAnimationFrame(() => {
        _scrollTick = false;
        const cWrap = document.getElementById('controlsWrapper');
        if (window.scrollY > 60) { 
            cWrap.classList.add('is-scrolled'); 
        } else { 
            cWrap.classList.remove('is-scrolled'); 
        }
        if ((window.innerHeight + window.scrollY) >= document.body.offsetHeight - 400) { 
            if (displayedCount < filteredArticles.length) { 
                if (_loadingMore) return;          // önceden her scroll olayı ayrı bir parti kart basıyordu (5-6 parti birden)
                _loadingMore = true;
                const spinner = document.getElementById('scrollSpinner'); 
                spinner.style.display = 'block'; 
                setTimeout(() => { try { renderNextBatch(); } catch (e) { console.error(e); } finally { spinner.style.display = 'none'; _loadingMore = false; } }, 100); 
            } else if (filteredArticles.length > 0 && !isFetchingRefresh && Date.now() - lastFetchAt > 60000) { 
                fetchAllRSS(true); 
            } 
        } 
    });
}, { passive: true });

function copyPapara() {
    const paparaInput = document.getElementById("paparaInput");
    const numberOnly = paparaInput.value.replace("Papara No: ", "");
    navigator.clipboard.writeText(numberOnly).then(() => {
        showToastGlobal("Papara Numarası Kopyalandı! ✔️", 3000);
    });
}

function switchControlTab(tabId) {
    document.querySelectorAll('.c-tab').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.c-pane').forEach(pane => pane.classList.remove('active'));
    document.getElementById('tabBtn_' + tabId).classList.add('active');
    document.getElementById('pane_' + tabId).classList.add('active');
    setTimeout(() => {
        const wrapper = document.getElementById('controlsWrapper');
        const rect = wrapper.getBoundingClientRect();
        if (rect.top < 0 || rect.bottom > window.innerHeight) {
            wrapper.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, 100);
}

const layoutOrder = ['akis', 'list', 'small', 'medium', 'large'];
document.addEventListener('keydown', function(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if ((e.ctrlKey && (e.key === '+' || e.key === '-' || e.key === '=')) || (!e.ctrlKey && (e.key === '+' || e.key === '-'))) {
        e.preventDefault(); 
        let direction = (e.key === '+' || e.key === '=') ? 1 : -1;
        let currentIndex = layoutOrder.indexOf(currentLayout);
        if (currentIndex === -1) currentIndex = 2; 

        let newIndex = currentIndex + direction;
        if (newIndex < 0) newIndex = 0;
        if (newIndex >= layoutOrder.length) newIndex = layoutOrder.length - 1;

        if (newIndex !== currentIndex) {
            setGridSize(layoutOrder[newIndex], null);
            showToastGlobal("🔍 Görünüm: " + TRANSLATIONS[currentRegion].layouts[layoutOrder[newIndex]], 1500);
        }
    }

    if (!e.ctrlKey && e.key === 'ArrowDown') {
        e.preventDefault();
        window.scrollBy({ top: 300, left: 0, behavior: 'smooth' });
    }
    if (!e.ctrlKey && e.key === 'ArrowUp') {
        e.preventDefault();
        window.scrollBy({ top: -300, left: 0, behavior: 'smooth' });
    }
}, { passive: false });

document.getElementById('modalBodyArea').addEventListener('scroll', () => { hideTooltip(); }, {passive: true});

function hardRefreshApp() {
    if(confirm("Tüm uygulama önbelleği temizlenip güncel versiyon çekilecek. Emin misiniz?")) {
        localStorage.removeItem('savedNewsArticles');
        if ('caches' in window) {
            caches.keys().then(function(names) {
                for (let name of names) caches.delete(name);
            });
        }
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistrations().then(function(registrations) {
                for(let registration of registrations) {
                    registration.unregister();
                }
                window.location.reload(true); 
            });
        } else {
            window.location.reload(true);
        }
    }
}


// 🌟 ORTAK YARDIMCI: Metni paragraflar halinde dinleme/çevirme simgeleriyle ekrana çizer.
// Hem extracted metin için hem de AI'ın bulduğu metin için kullanılır.
window.formatTextWithControls = function(paragraphsArray, containerElement) {
    const gram = !!(window.gramOn && window.gramOn());   // dil öğrenme modunda 🎓 Dilbilgisi Sor düğmesi
    containerElement.innerHTML = paragraphsArray.map((txt, idx) => {
        const words = txt.split(' ').map(w => `<span class="t-word" onclick="translateSingleWord(this, event)">${escapeHtml(w)}</span>`).join(' ');
        return `<div class="p-container"><p><span class="p-text" id="p_${idx}">${words}</span><span class="p-tools"><button type="button" class="btn-action-p" onclick="listenParagraph(${idx}, this)" title="Dinle" aria-label="Dinle">🔊</button><button type="button" class="btn-action-p" onclick="translateParagraph(${idx}, this)" title="Çevir" aria-label="Çevir">🌐</button>${gram ? `<button type="button" class="btn-action-p" onclick="gramAskPara(${idx})" title="Dilbilgisi sor" aria-label="Dilbilgisi sor">🎓</button>` : ''}</span></p><div class="translated-text" id="trans_${idx}"></div></div>`;
    }).join('');
};


/* ===== Performans modu: ağır efektleri kapatır (APK/WebView ve zayıf telefonlarda kaydırma donmasını önler) =====
   auto (varsayılan): uygulama (APK) içinde veya zayıf cihazda (<=4 GB RAM / <=4 çekirdek) açık; diğer durumda kapalı.
   TV modunda hiçbir şey yapmaz. */
function perfModePref() { try { return localStorage.getItem('perfMode') || 'auto'; } catch (e) { return 'auto'; } }
function perfShouldBeOn() {
    const pref = perfModePref();
    if (pref === 'on') return true;
    if (pref === 'off') return false;
    const inApp = /ScrollaryApp/i.test(navigator.userAgent);
    const weak = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
    return !!(inApp || weak);
}
function applyPerfMode() {
    document.body.classList.toggle('lite-fx', !window.IS_TV && perfShouldBeOn());
    const pref = perfModePref();
    document.querySelectorAll('#perfModeBtns .vm-btn').forEach(el => el.classList.toggle('active', el.dataset.mode === pref));
}
function setPerfMode(mode) {
    if (mode !== 'on' && mode !== 'off') mode = 'auto';
    try { localStorage.setItem('perfMode', mode); } catch (e) {}
    applyPerfMode();
    showToastGlobal('⚡ Performans: ' + ({ auto: 'Otomatik', on: 'Açık (hafif efektler)', off: 'Kapalı (tüm efektler)' })[mode], 1800);
}


/* ===== Dokunma/kaydırma durumu onarımı (özellikle Android WebView için) =====
   Sistem bir dokunuşu iptal ederse (geri hareketi, uygulama değişimi, tarayıcıdan dönüş) 'touchend' hiç gelmez;
   yarım kalan kart kaydırma / çekip yenile durumu ve gövde kilidi kalıntısı temizlenir. */
const _MODAL_IDS = ['newsModal', 'settingsModal', 'sourceFilterModal', 'guideModal', 'voiceModal'];
function anyModalOpen() {
    return _MODAL_IDS.some(id => { const e = document.getElementById(id); return e && e.style.display !== 'none' && getComputedStyle(e).display !== 'none'; });
}
function healTouchState(nudge) {
    try {
        if (swipingCard) { swipingCard.classList.remove('swiping'); swipingCard.style.transform = 'translateX(0px)'; swipingCard = null; }
        isVerticalScroll = false; swipeCurrentX = 0; touchStartY = 0; pullDistance = 0;
        if (typeof resetPullToRefresh === 'function') resetPullToRefresh();
        if (!anyModalOpen() && document.body.style.overflow) document.body.style.overflow = '';
        if (nudge && !document.hidden && !anyModalOpen()) {
            // WebView geri geldiğinde kaydırma katmanını yeniden uyandırmak için 1 px'lik gidip gelme
            requestAnimationFrame(() => { const y = window.scrollY; window.scrollTo(0, y + 1); window.scrollTo(0, y); });
        }
    } catch (e) {}
}
document.addEventListener('touchcancel', () => healTouchState(), { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) healTouchState(true); });
window.addEventListener('pageshow', () => healTouchState(true));
window.addEventListener('focus', () => healTouchState(true));
// Herhangi bir modal açık değilken gövde kilitli kaldıysa, kullanıcının ilk dokunuşunda çözülür
document.addEventListener('touchstart', () => {
    if (document.body.style.overflow === 'hidden' && !anyModalOpen()) document.body.style.overflow = '';
}, { passive: true, capture: true });


// Ayarlar sekmeleri: Görünüm / Okuma & Dil / Anahtarlar / Destek & Hakkında
function setSettingsTab(k) {
    const tabs = document.querySelectorAll('.set-tab-btn'), panes = document.querySelectorAll('.set-pane');
    if (!tabs.length) return;
    if (![...panes].some(p => p.dataset.pane === k)) k = panes[0].dataset.pane;
    tabs.forEach(b => b.classList.toggle('on', b.dataset.tab === k));
    panes.forEach(p => p.classList.toggle('on', p.dataset.pane === k));
    try { localStorage.setItem('settingsTab', k); } catch (e) {}
    const body = document.querySelector('#settingsModal .modal-body'); if (body) body.scrollTop = 0;
}
window.setSettingsTab = setSettingsTab;
document.addEventListener('DOMContentLoaded', () => { let k = 'gorunum'; try { k = localStorage.getItem('settingsTab') || k; } catch (e) {} setSettingsTab(k); });

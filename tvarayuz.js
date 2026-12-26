/* tvarayuz.js — Yeni TV görünümü: üst satır, sol menü, radyo ve ayar ekranları.
   Haber akışı, otomatik geçiş, radyo motoru ve kumanda tuşları tv.js'tedir ve AYNEN çalışır.
   Ayarlar › TV görünümü › Klasik seçilirse bu dosya hiç devreye girmez. Simgeler: Lucide (ISC). */
(function () {
    const root = document.documentElement;
    if (!window.IS_TV || !window.TV) { root.classList.remove('tv2'); return; }
    if (window.gdRefreshLabels) setTimeout(() => { try { gdRefreshLabels(); } catch (e) {} }, 1500);   // "Trending" yerine "Gündem"
    if (!root.classList.contains('tv2')) return;
    const IC = {"news":"<path d=\"M15 18h-5\" /><path d=\"M18 14h-8\" /><path d=\"M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2\" /><rect width=\"8\" height=\"4\" x=\"10\" y=\"6\" rx=\"1\" />","zap":"<path d=\"M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z\" />","flame":"<path d=\"M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4\" />","tags":"<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\" /><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\" /><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\" /><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\" />","rss":"<path d=\"M4 11a9 9 0 0 1 9 9\" /><path d=\"M4 4a16 16 0 0 1 16 16\" /><circle cx=\"5\" cy=\"19\" r=\"1\" />","radio":"<path d=\"M16.247 7.761a6 6 0 0 1 0 8.478\" /><path d=\"M19.075 4.933a10 10 0 0 1 0 14.134\" /><path d=\"M4.925 19.067a10 10 0 0 1 0-14.134\" /><path d=\"M7.753 16.239a6 6 0 0 1 0-8.478\" /><circle cx=\"12\" cy=\"12\" r=\"2\" />","search":"<path d=\"m21 21-4.34-4.34\" /><circle cx=\"11\" cy=\"11\" r=\"8\" />","gear":"<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\" /><circle cx=\"12\" cy=\"12\" r=\"3\" />","check":"<path d=\"M20 6 9 17l-5-5\" />"};
    const $ = id => document.getElementById(id);
    const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
    const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const svg = n => { const t = document.createElement('template'); t.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || '') + '</svg>'; return t.content.firstChild; };
    const plain = s => String(s || '').replace(/^(?:[\p{Extended_Pictographic}\p{Emoji_Component}\u2190-\u2BFF\u{1F1E6}-\u{1F1FF}](?<![0-9#*])\s*)+/u, '').trim();

    /* ---------- Bildirimler: sade metin, altta ---------- */
    const toast0 = window.showToastGlobal;
    if (toast0) window.showToastGlobal = (m, ms) => toast0(plain(m) || m, ms);

    /* ---------- Üst satır ---------- */
    const top = mk('div'); top.id = 'tvTop';
    top.innerHTML = '<span class="src"><img src="icon.png" alt=""><span></span></span><span class="dim ago"></span><span class="view" hidden></span><span class="r"><span class="rad" hidden><span></span></span><span class="dim day"></span><span class="clk"></span></span>';
    top.querySelector('.rad').prepend(svg('radio')); document.body.appendChild(top);
    const T = s => top.querySelector(s), put = (e, s) => { if (e.textContent !== s) e.textContent = s; };
    function ago(d) {
        const min = Math.round((Date.now() - new Date(d).getTime()) / 60000); if (!isFinite(min)) return '';
        return min < 1 ? 'şimdi' : min < 60 ? min + ' dk önce' : min < 1440 ? Math.floor(min / 60) + ' saat önce' : min < 2880 ? 'dün' : new Date(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
    }
    const catName = k => { const c = (TRANSLATIONS[currentRegion] || TRANSLATIONS.EN).cats || {}; return k === 'News' && currentRegion === 'TR' ? 'Genel' : plain(c[k] || k); };
    const view = () => window.sdActive ? 'now' : window.gdActive ? 'hot' : isArchiveView ? 'c:Arşiv' : 'c:' + currentCategory;
    window.tvTopUpdate = function () {
        const a = window.TV.currentArticle(), now = new Date();
        put(T('.src span'), a ? a.source : 'Scrollary'); put(T('.ago'), a ? ago(a.date) : '');
        const v = view(), vt = v === 'now' ? 'Son dakika' : v === 'hot' ? 'Gündem' : v === 'c:' ? '' : catName(v.slice(2));
        put(T('.view'), vt); T('.view').hidden = !vt;
        const st = window.TV.station(), on = st && st.id !== 'off'; T('.rad').hidden = !on; if (on) put(T('.rad span'), st.shortName);
        put(T('.day'), now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }));
        put(T('.clk'), now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }));
    };

    /* ---------- Alt ipuçları: 12 sn sonra çekilir, tuşa basınca döner ---------- */
    Object.assign(window.TV.BAR, {
        feed: '<span><b>▲▼</b>Haber</span><span><b>OK</b>Oku</span><span><b>OK OK</b>Özet</span><span><b>◄</b>Ayarlar</span><span><b>►</b>Menü</span><span><b>◄◄ ►►</b>Radyo</span><span id="tvCount"></span>',
        news: '<span><b>▲▼</b>Kaydır</span><span><b>◄</b>Okuma</span><span><b>►</b>Orijinal site</span><span><b>OK</b>Yazı boyutu</span><span><b>OK OK</b>Özet</span><span><b>Geri</b>Kapat</span>',
        ai: '<span><b>▲▼</b>Kaydır</span><span><b>OK</b>Yazı boyutu</span><span><b>Geri</b>Özeti kapat</span>',
        menu: '<span><b>▲▼◄►</b>Gez</span><span><b>OK</b>Seç</span><span><b>Geri</b>Kapat</span>'
    });
    let hintT = 0;
    const hint = () => { const b = $('tvBar'); if (!b) return; b.classList.remove('tv-bar-hidden'); clearTimeout(hintT); hintT = setTimeout(() => { if (!window.TV.overlay() && !window.TV.aiOpen()) b.classList.add('tv-bar-hidden'); }, 12000); };
    document.addEventListener('keydown', () => { if (!window.TV.overlay()) hint(); }, true);

    /* ---------- Menü ---------- */
    const menu = mk('div'); menu.id = 'tvMenu'; menu.style.display = 'none';
    const rail = mk('div', 'tm-rail'), pane = mk('div', 'tm-pane');
    rail.innerHTML = '<div class="tm-brand"><img src="icon.png" alt="">Scrollary</div>';
    menu.append(rail, pane); document.body.appendChild(menu);
    new MutationObserver(window.TV.scheduleSync).observe(menu, { attributes: true, attributeFilter: ['style'] });
    const RAIL = [['tumu', 'news', 'Tümü'], ['now', 'zap', 'Son dakika'], ['hot', 'flame', 'Gündem'], ['konular', 'tags', 'Konular'], ['kaynaklar', 'rss', 'Kaynaklar'], ['radyo', 'radio', 'Radyo'], ['ara', 'search', 'Ara ve ekle'], ['ayarlar', 'gear', 'Ayarlar']];
    let cur = 'tumu', sub = null, lastIn = {};
    const railBtn = id => rail.querySelector('[data-r="' + id + '"]');
    RAIL.forEach(([id, ic, name]) => { const b = mk('button', 'tm-r'); b.type = 'button'; b.dataset.r = id; b.append(svg(ic), mk('span', '', name)); b.onclick = () => railGo(id); rail.appendChild(b); });

    const card = (label, small, fn, on) => { const b = mk('button', 'tm-b' + (on ? ' on' : '')); b.type = 'button'; const s = mk('span'); s.append(mk('span', 'tl', label)); if (small) s.appendChild(mk('small', '', small)); b.append(s); const c = svg('check'); c.classList.add('ck'); b.append(c); b.onclick = () => fn(b); return b; };
    const box = (cls, items) => { const g = mk('div', cls); g.append(...items); return g; };
    const head = (h, p) => { pane.append(mk('h2', '', h)); if (p) pane.append(mk('p', 'lead', p)); };
    function leave(fn) { window.TV.restart(); fn(); window.TV.close(); window.scrollTo(0, 0); }
    function setCat(k) { leave(() => { const s = $('searchInput'); if (s) s.value = ''; if (window.wsActive && window.wsExit) wsExit(); filterCategory(k, null); }); }
    function setMode(m) { leave(() => { if (window.wsActive && window.wsExit) wsExit(); if (m === 'now' && !window.sdActive) sdToggle(); if (m === 'hot' && !window.gdActive) gdToggle(); }); }

    function headlines() {
        pane.append(mk('h3', '', 'Sıradaki haberler'));
        const now = window.TV.currentArticle();
        pane.append(box('tm-list', filteredArticles.slice(0, 20).map(a => { const b = card(a.title, a.source + ', ' + ago(a.date), () => { const ok = window.TV.goLink(a.link); window.TV.close(); if (!ok) showToastGlobal('Bu haber okunduğu için akışta gizli', 2200); }, now && now.link === a.link); b.classList.add('head'); return b; })));
    }
    const RG = [['Türkü ve deyiş', ['turku', 'yol_radyo', 'erzincan', 'ahmet_kaya', 'turku_radyo']], ['Yabancı slow ve sakin', ['turkce_slow', 'yabanci_mellow', 'yabanci_akustik']], ['Fransız', ['fr_fip', 'fr_jazz', 'fr_groove', 'fr_chill']], ['Türkçe', ['turkce_slow_tr', 'tsm', 'turkce_pop']], ['Enstrümantal ve caz', ['piano', 'classical', 'jazz', 'study', 'ambient']], ['Pop ve nostalji', ['foreign_pop', 'foreign_retro']]];
    const stName = s => { const n = plain(s.name), m = n.match(/^([^(]+)\((.*)\)\s*$/); return m ? [m[1].trim(), m[2].replace(/\s*•\s*/g, ', ')] : [n, '']; };
    let radT = 0, radAt = 0;
    function radioState() {
        const p = pane.querySelector('.rad-state'); if (!p) return clearInterval(radT);
        const s = window.TV.station();
        put(p, !s || s.id === 'off' ? 'Radyo kapalı. Haber okurken arka planda çalar.' : window.TV.radioPlaying() && Date.now() - radAt > 1500 ? stName(s)[0] + ' çalıyor.' : Date.now() - radAt < 14000 ? stName(s)[0] + ' bağlanıyor…' : stName(s)[0] + ' yayınına ulaşılamadı. Başka bir istasyon dene.');
    }
    function radioPane() {
        const st = window.TV.station(); pane.append(mk('h2', '', 'Radyo'), mk('p', 'lead rad-state'));
        const vol = parseFloat(get('tvRadioVolume', '0.45'));
        const play = id => b => { radAt = Date.now(); window.TV.playRadio(id, false); pane.querySelectorAll('[data-st]').forEach(x => x.classList.toggle('on', x.dataset.st === id)); radioState(); window.tvTopUpdate(); };
        const off = card('Radyoyu kapat', '', play('off'), st.id === 'off'); off.dataset.st = 'off';
        const vb = card('Ses: %' + Math.round(vol * 100), 'Değiştirmek için OK', b => { const L = [.2, .45, .7, 1], v = parseFloat(get('tvRadioVolume', '0.45')), n = L[(L.findIndex(x => Math.abs(x - v) < .05) + 1) % 4]; tvSetRadioVolume(n); b.querySelector('.tl').textContent = 'Ses: %' + Math.round(n * 100); });
        pane.append(box('tm-grid two', [off, vb]));
        const used = new Set(['off']), all = window.TV.stations;
        const group = (name, list) => { if (!list.length) return; pane.append(mk('h3', '', name), box('tm-grid two', list.map(s => { used.add(s.id); const [a, d] = stName(s), b = card(a, d, play(s.id), s.id === st.id); b.dataset.st = s.id; return b; }))); };
        RG.forEach(([n, ids]) => group(n, ids.map(i => all.find(s => s.id === i)).filter(Boolean)));
        group('Diğer', all.filter(s => !used.has(s.id)));
        radioState(); clearInterval(radT); radT = setInterval(radioState, 1000);
    }

    const pct = l => l.map(v => [String(v), '%' + Math.round(v * 100)]);
    const SET = [
        ['Kartta akan metin', 'tvCardContentMode', 'ai', [['ai', 'Kısa özet, yapay zeka', () => window.TV.hasKey() ? '' : 'Anahtar eklenmemiş'], ['hizli', 'Hızlı özet, yapay zekasız', () => window.TV.hasKey() ? 'Anahtar ve kota kullanmaz' : 'Önerilen: anahtar gerekmez'], ['full', 'Haberin tamamı']], v => tvSetCardContentMode(v)],
        ['Akış yönü', 'tvTickerDir', 'vertical', [['vertical', 'Aşağıdan yukarı'], ['horizontal', 'Sağdan sola bant']], v => tvSetTickerDir(v)],
        ['Akış hızı', 'tvTickerSpeed', '1.0', [['0.6', 'Çok yavaş'], ['0.8', 'Yavaş'], ['1.0', 'Normal'], ['1.3', 'Hızlı'], ['1.6', 'Çok hızlı'], ['2.0', '2 kat'], ['2.5', '2,5 kat'], ['3.2', '3 kat'], ['4.0', '4 kat']], v => tvSetTickerSpeed(v)],
        ['Akan metin boyutu', 'tvTickerScale', '1.0', pct([.4, .5, .6, .7, .8, .9, 1, 1.2, 1.4, 1.6]), v => tvSetTickerScale(v)],
        ['Başlık boyutu', 'tvTitleScale', '1.0', pct([.45, .6, .75, .9, 1, 1.15, 1.3, 1.5]), v => tvSetTitleScale(v)],
        ['Kendiliğinden sonraki habere geç', 'tvAutoAdvance', '1', [['1', 'Açık'], ['0', 'Kapalı']], v => tvSetAutoAdvance(v)],
        ['Okunan haberleri gizle', 'tvHideReadPref', '1', [['1', 'Açık'], ['0', 'Kapalı']], v => tvSetHideRead(v)]
    ];
    const same = (a, b) => a === b || (parseFloat(a) === parseFloat(b) && !isNaN(parseFloat(a)));
    const row = (label, val, fn) => { const b = mk('button', 'tm-b'); b.type = 'button'; b.append(mk('span', '', label)); if (val) b.append(mk('span', 'val', val)); b.onclick = () => fn(b); return b; };
    function openSub(name, build) { lastIn.ayarlar = focusIdx(); sub = { name, build }; draw(); enter(true); }
    function options(name, list, isOn, pick) { openSub(name, () => { head(name); pane.append(box('tm-grid two', list.map(([v, l, small]) => card(l, small ? small() : '', () => { pick(v); sub = null; draw(); enter(); }, isOn(v))))); }); }
    const KEYS = [['▲ ▼', 'Önceki ya da sonraki haber'], ['OK', 'Haberi aç'], ['OK, iki kez', 'Yapay zeka özeti'], ['OK, basılı tut', 'Akan metni 2 kat hızlandır'], ['►', 'Menü'], ['◄', 'Ayarlar'], ['◄◄ ya da ►►', 'Radyo istasyonunu değiştir'], ['▲ ▲, ilk haberde', 'Haberleri yenile'], ['Geri', 'Açık ekranı kapat']];
    function settingsPane() {
        if (sub) return sub.build();
        head('Ayarlar'); const rs = $('regionSelect');
        pane.append(mk('h3', '', 'Haber akışı'), box('tm-list', SET.map(([l, k, d, o, fn]) => { const v = get(k, d), c = o.find(x => same(x[0], v)); return row(l, c ? c[1] : '%' + Math.round(v * 100), () => options(l, o, x => same(x, get(k, d)), fn)); })));
        const langs = [...rs.options].map(o => [o.value, plain(o.textContent)]);
        pane.append(mk('h3', '', 'Uygulama'), box('tm-list', [
            row('Haber dili', (langs.find(x => x[0] === currentRegion) || [])[1] || '', () => options('Haber dili', langs, v => v === currentRegion, v => { window.TV.restart(); rs.value = v; rs.dispatchEvent(new Event('change', { bubbles: true })); })),
            row('Haberleri şimdi yenile', '', () => leave(() => { fetchAllRSS(true); showToastGlobal('Haberler yenileniyor', 2000); })),
            row('Hesap ve yapay zeka anahtarları', '', () => { window.TV.close(); setTimeout(() => { window.TV.guard(); setSettingsTab('anahtar'); clean(); const h = document.querySelector('#settingsModal .modal-header h3'); if (h) h.textContent = 'Hesap ve anahtarlar'; openModalSafe('settingsModal'); }, 60); }),
            row('Kumanda tuşları', '', () => openSub('Kumanda tuşları', () => { head('Kumanda tuşları'); const d = mk('dl', 'tm-keys'); KEYS.forEach(([a, b]) => d.append(mk('dt', '', a), mk('dd', '', b))); pane.append(d); const k = card('Ayarlara dön', '', () => tvMenuBack()); k.style.marginTop = '24px'; pane.append(k); })),
            row('TV görünümü', 'Yeni', () => options('TV görünümü', [['yeni', 'Yeni'], ['klasik', 'Klasik']], v => v === 'yeni', v => { if (v === 'klasik') setUiStyle('klasik'); })),
            row('Önbelleği temizle ve hızlandır', '', () => tvClearAllCaches())
        ]));
    }
    function draw() {
        pane.textContent = ''; pane.scrollTop = 0; const v = view();
        rail.querySelectorAll('.tm-r').forEach(b => { b.classList.toggle('on', b.dataset.r === cur); b.classList.toggle('live', b.dataset.r === (v === 'c:' ? 'tumu' : v === 'now' || v === 'hot' ? v : 'konular')); });
        if (cur === 'tumu') { if (v === 'c:') { head('Tüm haberler', filteredArticles.length ? filteredArticles.length + ' haber var. Birini seçersen akış oradan devam eder.' : 'Haberler henüz gelmedi.'); headlines(); } else { head('Tüm haberler', 'Seçtiğin kaynakların bütün haberleri.'); pane.append(box('tm-grid two', [card('Tüm haberlere dön', '', () => setCat(''))])); } }
        else if (cur === 'now' || cur === 'hot') {
            const n = cur === 'now'; head(n ? 'Son dakika' : 'Gündem', n ? 'Son saatlerin haberleri. Tekrar gönderilen eski haberler elenir.' : 'Birden çok kaynağın aynı anda yazdığı konular, en çok yazılandan başlayarak.');
            if (v === cur) headlines(); else pane.append(box('tm-grid two', [card(n ? 'Son dakikayı aç' : 'Gündemi aç', '', () => setMode(cur))]));
        } else if (cur === 'konular') {
            head('Konular', 'Seçtiğin konu akışa gelir.'); const cats = (TRANSLATIONS[currentRegion] || TRANSLATIONS.EN).cats, have = new Set(RSS_FEEDS.map(f => f.cat));
            pane.append(box('tm-grid', Object.keys(cats).filter(k => !k || k === 'Arşiv' || have.has(k)).map(k => card(k === 'Arşiv' ? 'Kayıtlı haberler' : k ? catName(k) : 'Tümü', '', () => setCat(k), v === 'c:' + k))));
        } else if (cur === 'kaynaklar') {
            const feeds = [...RSS_FEEDS].sort((a, b) => (b.isCustom ? 1 : 0) - (a.isCustom ? 1 : 0)), names = [...new Set(feeds.map(f => f.name))];
            pane.append(mk('h2', '', 'Kaynaklar')); const p = mk('p', 'lead'), cnt = () => put(p, names.filter(n => activeSources.includes(n)).length + ' / ' + names.length + ' kaynak açık. Kapattığın kaynağın haberleri gelmez.'); pane.append(p); cnt();
            const paint = () => { pane.querySelectorAll('[data-src]').forEach(b => { const on = activeSources.includes(b.dataset.src); b.classList.toggle('on', on); b.classList.toggle('off', !on); }); cnt(); };
            pane.append(box('tm-grid', [card('Hepsini aç', '', () => { activeSources = names.slice(); saveActiveSources(); renderChips(); handleSearch(); paint(); })].concat(names.map(n => { const b = card(n, '', () => { toggleSourceState(n); paint(); }); b.dataset.src = n; return b; })))); paint();
        } else if (cur === 'radyo') radioPane();
        else if (cur === 'ara') { head('Ara ve ekle', 'Haberlerde ya da web\'de ara, yeni haber kaynağı ekle. Yazı için ekran klavyesi açılır.'); pane.append(box('tm-grid two', [['search', 'Haber ara'], ['add', 'Kaynak ekle']].map(([tab, l]) => card(l, '', () => { window.TV.close(); setTimeout(() => { window.TV.openPanel(); setTimeout(() => { switchControlTab(tab); clean(); setTimeout(() => { const i = [...document.querySelectorAll('#pane_' + tab + ' input:not([type=checkbox])')].find(window.TV.visible); if (i) window.TV.setFocus(i); }, 90); }, 20); }, 60); })))); }
        else settingsPane();
    }
    const items = () => [...pane.querySelectorAll('button')].filter(window.TV.visible);
    const focusIdx = () => items().indexOf(window.TV.curFocus(menu));
    function enter(fresh) { const l = items(); if (!l.length) return false; const i = fresh ? -1 : lastIn[cur]; window.TV.setFocus((i >= 0 && l[i]) || pane.querySelector('.tm-b.on') || l[0]); return true; }
    function select(id) { if (cur !== id) { cur = id; sub = null; draw(); } }
    function railGo(id) { select(id); const v = view(); if ((id === 'now' || id === 'hot') && v !== id) return setMode(id); if (id === 'tumu' && v !== 'c:') return setCat(''); enter(); }

    // Eski ekranlardaki yazı başı emojileri
    const clean = () => document.querySelectorAll('.sticky-tabs button, #pane_add :is(div, a, button, span, label), #pane_search :is(button, label), #settingsModal summary').forEach(e => { const n = e.firstChild; if (n && n.nodeType === 3 && n.nodeValue.trim()) { const x = plain(n.nodeValue); if (x && x !== n.nodeValue.trim()) n.nodeValue = x + ' '; } });
    let wantInside = false;
    window.tvMenuOpen = function (id) {
        window.TV.stopTicker(); window.TV.guard();
        cur = id; sub = null; lastIn = {}; draw(); wantInside = true;
        menu.style.display = 'flex'; enter(true); window.TV.sync();
    };
    window.tvMenuFocus = () => { const f = window.TV.curFocus(menu); if (f) window.TV.setFocus(f); else { if (!(wantInside && enter(true))) window.TV.setFocus(railBtn(cur)); } };
    window.tvMenuKey = function (dir) {
        const f = window.TV.curFocus(menu);
        if (!f) return window.TV.setFocus(railBtn(cur));
        if (rail.contains(f)) {
            const l = [...rail.querySelectorAll('.tm-r')], i = l.indexOf(f);
            if (dir === 'right') enter();
            else if (dir !== 'left') { const n = l[i + (dir === 'down' ? 1 : -1)]; if (n) { select(n.dataset.r); window.TV.setFocus(n); } }
            return;
        }
        if (dir === 'left') {                      // aynı satırda solda öğe yoksa sol menüye dön
            const a = f.getBoundingClientRect(), n = items().filter(b => { const r = b.getBoundingClientRect(); return r.right <= a.left + 2 && Math.abs(r.top - a.top) < a.height / 2; }).pop();
            if (n) return window.TV.setFocus(n);
            lastIn[cur] = focusIdx(); return window.TV.setFocus(railBtn(cur));
        }
        if (!window.TV.move(dir, pane) && dir !== 'right') pane.scrollBy({ top: dir === 'down' ? 200 : -400 });
        if (dir === 'up' && focusIdx() <= 0) pane.scrollTop = 0;
    };
    window.tvMenuBack = function () { if (!sub || menu.style.display === 'none') return false; sub = null; draw(); enter(); return true; };

    // Yapay zeka anahtarı yoksa hızlı özeti bir kez önerir; 25 saniye içinde seçim yapılmazsa kapanır, akış sürer
    function offerQuick(tries) {
        if (get('tvQuickOffer', null) || get('tvCardContentMode', 'ai') !== 'ai' || window.TV.hasKey()) return;
        if (document.hidden || window.TV.overlay() || window.TV.aiOpen() || !filteredArticles.length) { if (tries < 20) setTimeout(() => offerQuick(tries + 1), 6000); return; }
        try { localStorage.setItem('tvQuickOffer', '1'); } catch (e) {}
        const done = m => { clearTimeout(t); sub = null; window.TV.close(); if (m) setTimeout(() => tvSetCardContentMode(m), 250); };
        const t = setTimeout(() => { if (sub && sub.name === 'Hızlı özet' && window.TV.overlay() === menu) done(); }, 25000);
        tvMenuOpen('ayarlar');
        openSub('Hızlı özet', () => { head('Hızlı özeti açalım mı?', 'Yapay zeka anahtarı eklenmemiş. Hızlı özet, haberin en önemli cümlelerini anahtarsız ve kotasız seçer.'); pane.append(box('tm-grid two', [card('Hızlı özeti aç', 'Önerilen', () => done('hizli')), card('Şimdi değil', 'Sonra Ayarlar, Kartta akan metin', () => done())])); });
    }
    setTimeout(() => offerQuick(0), 12000);

    window.TV.resetBar(); hint(); window.tvTopUpdate();
    if (!get('tv2Init', null)) { try { localStorage.setItem('tv2Init', '1'); } catch (e) {} setTimeout(() => showToastGlobal('Yeni TV görünümü: menü için sağ oka bas', 6000), 4000); }
})();

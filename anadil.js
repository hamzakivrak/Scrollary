/* anadil.js v1 — Ana dil + kullanım amacı.
   Ayarlar > "Ana Dil ve Kullanım Amacı":
     • Ana dil: kullanıcının kendi dili (çeviriler hep bu dile yapılır).
     • Amaç "Dil öğrenme": mevcut davranış (haber orijinal dilde, cümle/kelime çevirisi isteğe bağlı).
     • Amaç "Haberleri kendi dilimde oku": ana dilden farklı dildeki haberlerin kart başlıkları, okuma metni ve özeti ana dile çevrilir
       (orijinal metin tek dokunuşla gösterilebilir).
   Çeviri motoru mevcut ücretsiz zincirdir (getTranslation: Google → Google2 → MyMemory → vekil); sonuçlar yerelde önbelleğe alınır.
   TV modunda hiçbir şey yapmaz. */
(function () {
    'use strict';
    if (window.__anaDilInit) return;
    window.__anaDilInit = true;

    const LANGS = {
        tr: '🇹🇷 Türkçe', en: '🇬🇧 English', de: '🇩🇪 Deutsch', es: '🇪🇸 Español', fr: '🇫🇷 Français', it: '🇮🇹 Italiano', pt: '🇵🇹 Português',
        nl: '🇳🇱 Nederlands', ru: '🇷🇺 Русский', ar: '🇦🇪 العربية', hi: '🇮🇳 हिन्दी', ja: '🇯🇵 日本語', ko: '🇰🇷 한국어'
    };
    const NAMES = { tr: 'Türkçe', en: 'İngilizce', de: 'Almanca', es: 'İspanyolca', fr: 'Fransızca', it: 'İtalyanca', pt: 'Portekizce', nl: 'Felemenkçe', ru: 'Rusça', ar: 'Arapça', hi: 'Hintçe', ja: 'Japonca', ko: 'Korece' };

    const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

    window.nativeLang = () => { const v = lsGet('nativeLang', 'tr'); return LANGS[v] ? v : 'tr'; };
    window.nativeLangName = () => NAMES[window.nativeLang()] || 'Türkçe';
    window.langMode = () => (lsGet('langMode', 'learn') === 'read' ? 'read' : 'learn');
    const active = () => !window.IS_TV && window.langMode() === 'read';

    /* ---------- Dil tespiti (kelime listesi + yazı sistemi; ağ gerekmez) ---------- */
    const SW = {
        tr: 'bir ve bu için ile de da çok daha olarak gibi kadar ama ise ancak değil sonra göre yeni oldu var yok ne mi mı',
        en: 'the and of to in is that for with on as are was by from at this be or an it has have not but after over new says will',
        de: 'der die das und ist nicht mit von für auf den dem ein eine zu im auch sich wird sind nach bei über aus wie noch',
        fr: 'le la les des une un est et en du que pour dans pas sur au avec qui par plus sont ce se il elle été aux',
        es: 'el la los las de que y en un una es por con para del se su al lo como más pero sus fue han ser este',
        it: 'il lo la gli le di che e in un una è per con non del della dei si da al come più ma sono anche',
        pt: 'o os as de que e em um uma é para com não do da dos se por mais como mas foi são ao também',
        nl: 'de het een en van in is dat op te voor met niet zijn aan ook als bij maar naar werd om door'
    };
    const SWSET = {}; Object.keys(SW).forEach(k => { SWSET[k] = new Set(SW[k].split(' ')); });
    window.detectLang = function (text) {
        const s = String(text || '').slice(0, 900);
        if (s.replace(/\s/g, '').length < 12) return '';
        const cnt = re => (s.match(re) || []).length;
        const letters = cnt(/\p{L}/gu) || 1;
        if (cnt(/[Ѐ-ӿ]/g) / letters > 0.4) return 'ru';
        if (cnt(/[؀-ۿ]/g) / letters > 0.4) return 'ar';
        if (cnt(/[ऀ-ॿ]/g) / letters > 0.4) return 'hi';
        if (cnt(/[぀-ヿ]/g) / letters > 0.2) return 'ja';
        if (cnt(/[가-힯]/g) / letters > 0.4) return 'ko';
        if (cnt(/[一-鿿]/g) / letters > 0.4) return 'ja';
        const words = (/[ışğİŞĞ]/.test(s) ? s.toLocaleLowerCase('tr') : s.toLowerCase()).match(/[\p{L}']+/gu) || [];
        if (words.length < 3) return '';
        let best = '', bestN = 0, second = 0;
        for (const k in SWSET) {
            let n = 0; for (const w of words) if (SWSET[k].has(w)) n++;
            if (k === 'tr' && /[çğıöşü]/i.test(s)) n += 1.5;      // Türkçe'ye özgü harfler
            if (k === 'de' && /[äöüß]/i.test(s)) n += 1;
            if (k === 'fr' && /[àâçéèêëîïôûù]/i.test(s)) n += 0.5;
            if (k === 'es' && /[ñ¿¡]/i.test(s)) n += 1.5;
            if (n > bestN) { second = bestN; bestN = n; best = k; } else if (n > second) second = n;
        }
        if (bestN < 2 || bestN - second < 0.8) return '';        // emin değilsek çevirme
        return best;
    };

    /* ---------- Önbellek ---------- */
    let TR = {};
    try { TR = JSON.parse(lsGet('titleTrV1', '{}')) || {}; } catch (e) { TR = {}; }
    let saveT = null;
    function saveCache() {
        clearTimeout(saveT);
        saveT = setTimeout(() => {
            const keys = Object.keys(TR);
            if (keys.length > 1500) keys.slice(0, keys.length - 1200).forEach(k => delete TR[k]);
            lsSet('titleTrV1', JSON.stringify(TR));
        }, 800);
    }
    const ckey = t => window.nativeLang() + '|' + t;

    function isForeign(art) {
        if (!art) return false;
        if (art._nlForeign !== undefined && art._nlFor === window.nativeLang()) return art._nlForeign;
        const l = window.detectLang(art.title + '. ' + (art.description || '').replace(/<[^>]*>/g, ' '));
        art._nlFor = window.nativeLang();
        art._nlForeign = !!l && l !== window.nativeLang();
        art._nlLang = l;
        return art._nlForeign;
    }

    // Kart oluşturulurken eşzamanlı çağrılır: önbellekte çevirisi varsa onu döndürür (yeniden çizimde titreme olmaz)
    window.nlTitle = function (art) {
        if (!art || !active()) return art ? art.title : '';
        if (!isForeign(art)) return art.title;
        return TR[ckey(art.title)] || art.title;
    };

    // Verilen haberlerin yabancı başlıklarını tek istekte çevirip önbelleğe yazar (Gündem kaynak listesi için)
    window.nlTitleBatch = async function (arts) {
        try {
            if (!active() || !arts || !arts.length) return;
            const need = arts.filter(a => a && isForeign(a) && !TR[ckey(a.title)]);
            if (!need.length) return;
            const titles = need.map(a => String(a.title).replace(/\s*\n\s*/g, ' '));
            let parts = [];
            try { const r = await getTranslation(titles.join('\n'), window.nativeLang()); if (r && !r.startsWith('⚠️')) parts = r.split(/\n/).map(x => x.trim()).filter(Boolean); } catch (e) {}
            if (parts.length === need.length) { need.forEach((a, i) => { TR[ckey(a.title)] = parts[i]; }); saveCache(); return; }
            for (const a of need) {           // satır sayısı tutmadıysa tek tek
                try { const r = await getTranslation(a.title, window.nativeLang()); if (r && !r.startsWith('⚠️')) TR[ckey(a.title)] = r; } catch (e) {}
            }
            saveCache();
        } catch (e) {}
    };

    /* ---------- Kart başlıklarını toplu çevirme ---------- */
    const QUEUE = [];
    let running = false, timer = null;
    window.nlCardHook = function (wrapper, art) {
        try {
            if (!active() || !wrapper || !art || !isForeign(art)) return;
            const h3 = wrapper.querySelector('.news-content h3');
            if (!h3) return;
            const k = ckey(art.title);
            if (TR[k]) { mark(h3, art); return; }
            QUEUE.push({ art, h3, k });
            clearTimeout(timer); timer = setTimeout(pump, 150);
        } catch (e) {}
    };
    function mark(h3, art) {
        const tr = TR[ckey(art.title)];
        if (!tr) return;
        h3.textContent = tr;
        h3.title = art.title;                    // basılı tutunca/üzerine gelince orijinal başlık
        h3.setAttribute('data-orig-title', art.title);
        art.titleTr = tr;
    }
    async function pump() {
        if (running || !QUEUE.length) return;
        running = true;
        try {
            const batch = QUEUE.splice(0, 8).filter(j => j.h3.isConnected && !TR[j.k]);
            if (batch.length) {
                const titles = batch.map(j => j.art.title.replace(/\s*\n\s*/g, ' '));
                let outs = null;
                try {
                    const r = await getTranslation(titles.join('\n'), window.nativeLang());
                    if (r && !r.startsWith('⚠️')) { const parts = r.split(/\n/).map(x => x.trim()).filter(Boolean); if (parts.length === titles.length) outs = parts; }
                } catch (e) {}
                if (!outs) {                                    // toplu çeviri satır sayısını bozduysa tek tek
                    outs = [];
                    for (const t of titles) {
                        let r = ''; try { r = await getTranslation(t, window.nativeLang()); } catch (e) {}
                        outs.push(r && !r.startsWith('⚠️') ? r : '');
                    }
                }
                batch.forEach((j, i) => { if (outs[i]) { TR[j.k] = outs[i]; mark(j.h3, j.art); } });
                saveCache();
            }
        } catch (e) {}
        running = false;
        if (QUEUE.length) timer = setTimeout(pump, 120);
    }

    /* ---------- Okuma penceresi: başlık, açıklama ve tüm metin ---------- */
    window.nlModalHook = function (art) {
        try {
            document.body.classList.toggle('nl-readmode', active());   // ana dilde okuma modunda çeviri/seslendirme düğmeleri gizlenir
            if (!active() || !isForeign(art)) { document.body.classList.remove('nl-read'); return; }
            document.body.classList.add('nl-read');
            const t = $id('modalTitle'); if (t && TR[ckey(art.title)]) t.innerText = TR[ckey(art.title)];
            const d = $id('modalDesc');
            const desc = String(art.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
            if (d && desc) {
                const k = ckey('D' + desc);
                if (TR[k]) d.innerText = TR[k];
                else getTranslation(desc, window.nativeLang()).then(r => { if (r && !r.startsWith('⚠️')) { TR[k] = r; saveCache(); if (d.isConnected) d.innerText = r; } }).catch(() => {});
            }
        } catch (e) {}
    };

    function $id(i) { return document.getElementById(i); }

    window.nlReaderHook = async function (paras, art) {
        try {
            const box = $id('fullTextContainer');
            if (!box) return;
            box.classList.remove('nl-translated', 'nl-show-orig');
            const old = $id('nlBar'); if (old) old.remove();
            if (!active()) return;
            const l = window.detectLang(paras.join(' '));
            if (!l || l === window.nativeLang()) return;
            const sel = $id('targetLangSelect'); if (sel) sel.value = window.nativeLang();
            box.classList.add('nl-translated');
            const bar = document.createElement('div');
            bar.id = 'nlBar'; bar.className = 'nl-bar';
            bar.innerHTML = '<span class="nl-status">🌐 ' + (NAMES[l] || l) + ' → ' + window.nativeLangName() + ' çevriliyor…</span><button type="button" class="nl-toggle">Orijinali göster</button>';
            const meta = box.querySelector('.reader-meta');
            box.insertBefore(bar, meta ? meta.nextSibling : box.firstChild);
            const tgl = bar.querySelector('.nl-toggle'), st = bar.querySelector('.nl-status');
            tgl.onclick = () => { const on = box.classList.toggle('nl-show-orig'); tgl.textContent = on ? 'Yalnızca çeviriyi göster' : 'Orijinali göster'; };

            const token = box.dataset.nlToken = String(Date.now());
            let done = 0, failed = 0, next = 0;
            const worker = async () => {
                while (next < paras.length) {
                    const idx = next++;
                    if (box.dataset.nlToken !== token) return;
                    const pEl = $id('p_' + idx), tDiv = $id('trans_' + idx);
                    if (!pEl || !tDiv) continue;
                    let r = '';
                    try { r = await getTranslation(paras[idx], window.nativeLang()); } catch (e) {}
                    if (box.dataset.nlToken !== token) return;
                    if (!r || r.startsWith('⚠️')) { failed++; continue; }
                    tDiv.style.display = 'block';
                    tDiv.dataset.lang = window.nativeLang(); tDiv.dataset.done = r; tDiv.dataset.ai = '0';
                    if (typeof renderTrans === 'function') renderTrans(tDiv, idx, r, false); else tDiv.textContent = r;
                    const btn = pEl.closest('.p-container') && pEl.closest('.p-container').querySelector('.btn-action-p[onclick^="translateParagraph"]');
                    if (btn) btn.classList.add('on');
                    done++;
                }
            };
            await Promise.all([worker(), worker(), worker()]);
            if (box.dataset.nlToken !== token) return;
            if (failed && !done) {              // hiçbiri çevrilemediyse orijinal metin görünsün
                box.classList.remove('nl-translated');
                st.textContent = '⚠️ Çeviri alınamadı (bağlantı). Orijinal metin gösteriliyor.';
                tgl.style.display = 'none';
            } else {
                st.textContent = '🌐 ' + (NAMES[l] || l) + ' → ' + window.nativeLang().toUpperCase() + (failed ? ' (' + failed + ' paragraf çevrilemedi)' : '');
            }
        } catch (e) {}
    };

    // Orijinal sekmesindeki temiz metin için: paragrafları ana dile çevirir. Çevrilecek bir şey yoksa / çeviri alınamadıysa null.
    window.nlTranslateParas = async function (paras) {
        try {
            if (!active() || !paras || !paras.length) return null;
            const l = window.detectLang(paras.join(' '));
            if (!l || l === window.nativeLang()) return null;
            const out = new Array(paras.length).fill(''); let next = 0, ok = 0;
            const worker = async () => {
                while (next < paras.length) {
                    const i = next++;
                    try { const r = await getTranslation(paras[i], window.nativeLang()); if (r && !r.startsWith('⚠️')) { out[i] = r; ok++; } } catch (e) {}
                }
            };
            await Promise.all([worker(), worker(), worker()]);
            return ok ? out : null;
        } catch (e) { return null; }
    };

    /* ---------- Özet / soru-cevap için yapay zeka dili ---------- */
    window.nlSummaryLangName = () => window.nativeLangName();
    // Yerel (yapay zekasız) özet cümleleri yabancı dildeyse ana dile çevirir
    window.nlTranslateLines = async function (lines) {
        try {
            if (!active() || !lines || !lines.length) return lines;
            const l = window.detectLang(lines.join(' '));
            if (!l || l === window.nativeLang()) return lines;
            const r = await getTranslation(lines.join('\n'), window.nativeLang());
            if (!r || r.startsWith('⚠️')) return lines;
            const parts = r.split(/\n/).map(x => x.trim()).filter(Boolean);
            return parts.length === lines.length ? parts : lines;
        } catch (e) { return lines; }
    };

    /* ---------- Ayarlar ---------- */
    function fillSelects() {
        const ns = $id('nativeLangSel');
        if (ns && !ns.options.length) { ns.innerHTML = Object.keys(LANGS).map(k => '<option value="' + k + '">' + LANGS[k] + '</option>').join(''); }
        if (ns) ns.value = window.nativeLang();
        const ms = $id('langModeSel'); if (ms) ms.value = window.langMode();
        // Okuma ekranındaki "Hedef Dil" seçicisi de aynı dil listesini kullansın; varsayılanı ana dil olsun
        const ts = $id('targetLangSelect');
        if (ts) {
            if (ts.options.length < Object.keys(LANGS).length) ts.innerHTML = Object.keys(LANGS).map(k => '<option value="' + k + '">' + LANGS[k] + '</option>').join('');
            ts.value = window.nativeLang();
        }
        const hint = $id('langModeHint');
        if (hint) hint.textContent = window.langMode() === 'read'
            ? 'Ana dilinden farklı dildeki haberlerin kart başlıkları, özeti ve okuma metni ' + window.nativeLangName() + ' diline çevrilir. Orijinal metin tek dokunuşla görünür.'
            : 'Haberler orijinal dilinde kalır; istediğin cümleyi, paragrafı ya da kelimeyi ' + window.nativeLangName() + ' diline çevirebilirsin. Paragraf sonundaki 🎓 ve seçtiğin kelime/cümledeki "AI\'a sor" ile dilbilgisi soruları sorabilirsin; kart özeti öğrendiğin dilde hazırlanır.';
    }
    function rerender() {
        document.body.classList.toggle('nl-read-mode', active());
        try { if (typeof handleSearch === 'function') handleSearch(); } catch (e) {}
    }
    window.setNativeLang = function (v) {
        if (!LANGS[v]) return;
        lsSet('nativeLang', v);
        fillSelects(); rerender();
        if (typeof showToastGlobal === 'function') showToastGlobal('🌍 Ana dil: ' + LANGS[v], 1800);
    };
    window.setLangMode = function (v) {
        v = v === 'read' ? 'read' : 'learn';
        lsSet('langMode', v);
        fillSelects(); rerender();
        if (typeof showToastGlobal === 'function') showToastGlobal(v === 'read' ? '📰 Haberler ana dilinde okunacak' : '🎓 Dil öğrenme modu', 2200);
    };

    function init() { fillSelects(); document.body.classList.toggle('nl-read-mode', active()); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

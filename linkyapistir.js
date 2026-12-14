/* linkyapistir.js v1 — "Linki yapıştır, okuma modunda aç".
   Bazı siteler okuma modunu engeller ya da uyarı verir. Okuma penceresinde:
     • Üst çubukta 🔗 düğmesi: yapıştırma alanını açar/kapatır (her zaman erişilebilir).
     • Alanda: "📋 Panodan yapıştır", "📖 Okuma modunda aç" ve "↗️ Orijinal sayfaya git".
     • Orijinal sayfaya gidip (↗️) uygulamaya dönünce yapıştırma alanı kendiliğinden açılır;
       pano okunabiliyorsa kopyalanan link hazır gelir (okunamazsa alana uzun basıp yapıştırılır).
     • Yapıştırılan link, haberin metnini çekmek için kullanılır (loadReaderText) ve başarılıysa bu haber için hatırlanır.
   Metin içinde başka yazılar da olsa linki ayıklar ("Bak: https://… " gibi). TV'de etkisizdir. */
(function () {
    'use strict';
    if (window.__lpInit) return;
    window.__lpInit = true;

    const $ = id => document.getElementById(id);
    const toast = (m, ms) => { try { if (typeof showToastGlobal === 'function') showToastGlobal(m, ms || 2500); } catch (e) {} };
    const modalOpen = () => { const m = $('newsModal'); return !!m && m.style.display === 'flex'; };

    // Metinden ilk web adresini ayıklar; "www.site.com/x" gibi şemasız adresi de kabul eder
    function pickUrl(s) {
        s = String(s || '').trim();
        if (!s) return '';
        let m = s.match(/https?:\/\/[^\s<>"'`]+/i);
        if (m) return m[0].replace(/[)\]}.,;:!?'"»”’]+$/, '');
        m = s.match(/(?:^|\s)((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s<>"'`]*)?)(?:\s|$)/i);
        if (m && /\.[a-z]{2,}(\/|$)/i.test(m[1])) return 'https://' + m[1].replace(/[)\]}.,;:!?'"»”’]+$/, '');
        return '';
    }
    window.lpPickUrl = pickUrl;

    async function readClip() {
        try { if (navigator.clipboard && navigator.clipboard.readText) return (await navigator.clipboard.readText()) || ''; } catch (e) {}
        return '';
    }

    let bar = null, inp = null, goBtn = null, leftToOriginal = 0;

    function build() {
        const content = document.querySelector('#newsModal .modal-content');
        const header = content && content.querySelector('.modal-header');
        if (!content || !header) return false;

        // 🔗 düğmesi (üst çubuk, ↗️'nin yanında)
        const actions = header.querySelector('.modal-actions');
        const btn = document.createElement('button');
        btn.type = 'button'; btn.id = 'modalPasteBtn'; btn.className = 'btn-icon';
        btn.title = 'Linki yapıştır, okuma modunda aç'; btn.setAttribute('aria-label', 'Linki yapıştır, okuma modunda aç');
        btn.textContent = '🔗';
        if (actions) actions.insertBefore(btn, actions.firstChild); else header.appendChild(btn);

        bar = document.createElement('div');
        bar.id = 'linkPasteBar'; bar.className = 'lp-bar'; bar.style.display = 'none';
        bar.innerHTML =
            '<div class="lp-hint">Orijinal sayfada linki kopyala, buraya dön ve yapıştır: haber okuma modunda açılır.</div>' +
            '<div class="lp-row"><input type="url" id="linkPasteInput" placeholder="https://… (haber linki)" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">' +
            '<button type="button" id="linkPasteGo" class="lp-go">📖 Aç</button></div>' +
            '<div class="lp-row lp-row2"><button type="button" id="linkPasteClip">📋 Panodan yapıştır</button>' +
            '<button type="button" id="linkPasteOrig">↗️ Orijinal sayfaya git</button>' +
            '<button type="button" id="linkPasteX" aria-label="Kapat">✕</button></div>';
        header.insertAdjacentElement('afterend', bar);
        inp = $('linkPasteInput'); goBtn = $('linkPasteGo');

        btn.onclick = () => toggle();
        $('linkPasteX').onclick = () => show(false);
        goBtn.onclick = () => openPasted(inp.value);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); openPasted(inp.value); } });
        // Alana yapıştırınca otomatik aç (başka yazı varsa da linki ayıklar)
        inp.addEventListener('paste', e => {
            let t = ''; try { t = (e.clipboardData || window.clipboardData).getData('text') || ''; } catch (x) {}
            const u = pickUrl(t);
            if (u) { e.preventDefault(); inp.value = u; setTimeout(() => openPasted(u), 60); }
        });
        $('linkPasteClip').onclick = async () => {
            const t = await readClip();
            const u = pickUrl(t);
            if (u) { inp.value = u; openPasted(u); }
            else { inp.focus(); toast(t ? '⚠️ Panoda web adresi bulunamadı' : '📋 Pano okunamadı: alana uzun basıp "Yapıştır" de', 3200); }
        };
        $('linkPasteOrig').onclick = () => {
            const a = $('modalLinkExt');
            if (!a || !a.href || a.href.endsWith('#')) return;
            a.click();   // ↗️ düğmesiyle aynı yol (uygulama/tarayıcı davranışı aynı kalır); dönüş algısı yakalayıcıdan kurulur
        };
        // Orijinal siteye giden mevcut düğmeler: dönünce yapıştırma alanı açılsın
        ['modalLinkExt', 'stickyOpenLink'].forEach(id => { const a = $(id); if (a) a.addEventListener('click', () => { leftToOriginal = Date.now(); }, true); });
        return true;
    }

    function show(on, focus) {
        if (!bar) return;
        bar.style.display = on ? 'block' : 'none';
        const b = $('modalPasteBtn'); if (b) b.classList.toggle('on', !!on);
        if (on && focus) setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) {} }, 60);
    }
    function toggle() {
        if (!bar) return;
        const on = bar.style.display === 'none';
        show(on, on);
        if (on) prefillFromClipboard();
    }

    // Panoda web adresi varsa alana koyar (sessiz; izin yoksa hiçbir şey olmaz)
    async function prefillFromClipboard() {
        const u = pickUrl(await readClip());
        if (u && inp && !inp.value.trim()) inp.value = u;
        return u;
    }

    function openPasted(raw) {
        const url = pickUrl(raw);
        if (!url) { toast('⚠️ Geçerli bir web adresi bulunamadı', 2800); return; }
        const art = (typeof originalState !== 'undefined' && originalState) ? originalState.art : null;
        if (!art) { toast('Önce bir haber aç', 2500); return; }
        show(false);
        if (inp) inp.value = '';
        try { if (typeof switchTab === 'function') switchTab('reader'); } catch (e) {}
        ['modalLinkExt', 'stickyOpenLink'].forEach(id => { const a = $(id); if (a) a.href = url; });
        const body = $('modalBodyArea'); if (body) body.scrollTop = 0;
        const token = ++readerToken;        // önceki yüklemeyi iptal eder
        let host = ''; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (e) {}
        toast('📖 ' + host + ' okuma modunda açılıyor…', 2200);
        try { loadReaderText(art, token, url, true); } catch (e) { toast('⚠️ Açılamadı: ' + String((e && e.message) || e).slice(0, 80), 3500); }
    }
    window.lpOpenPasted = openPasted;

    // Orijinal sayfadan dönünce: alanı aç, kopyalanan link hazırsa koy
    async function onReturn() {
        if (!leftToOriginal || document.hidden || !bar || !modalOpen()) return;
        if (Date.now() - leftToOriginal > 30 * 60 * 1000) { leftToOriginal = 0; return; }
        leftToOriginal = 0;
        show(true, false);
        const u = pickUrl(await readClip());
        if (u) inp.value = u;                 // yeni kopyalanan link eski yazının yerine geçer
        if (u) toast('📋 Kopyaladığın link hazır: "Aç"a bas', 3500);
        else { toast('📋 Linki kopyaladıysan alana yapıştır', 3500); try { inp.focus(); } catch (e) {} }
    }

    function init() {
        if (window.IS_TV) return;
        if (!build()) return;
        document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(onReturn, 250); });
        window.addEventListener('focus', () => setTimeout(onReturn, 250));
        window.addEventListener('pageshow', () => setTimeout(onReturn, 250));
        // Haber penceresi kapanınca / başka habere geçilince alan kapalı başlasın
        const m = $('newsModal');
        if (m) new MutationObserver(() => { if (m.style.display !== 'flex') { show(false); leftToOriginal = 0; } }).observe(m, { attributes: true, attributeFilter: ['style'] });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

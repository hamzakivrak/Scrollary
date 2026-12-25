/* native-page.js — Yalnızca Android APK'da (ScrollaryNative.fetchPage varken) çalışır.
   Haber sayfasını APK içinde görünmeyen bir WebView'de, telefonun kendi internetiyle ve gerçek tarayıcı motoruyla açar;
   Google Haberler yönlendirmesini tarayıcı kendisi çözer, sayfa yüklenince HTML'i web uygulamasına verir.
   Ücretsiz proxy / Worker / CORS gerekmez. Başka yerde (tarayıcı, TV) hiçbir şey yapmaz. */
(function () {
    'use strict';
    const N = window.ScrollaryNative;
    window.nativePageAvailable = () => !!(N && typeof N.fetchPage === 'function');
    if (!window.nativePageAvailable()) return;

    const pending = new Map();
    let chain = Promise.resolve(), seq = 0;
    window.__nvPage = {
        ev: function (id, url, html, err) {
            const p = pending.get(id);
            if (!p) return;
            pending.delete(id); clearTimeout(p.t);
            if (err) p.rej(new Error(err)); else p.res({ url: url, html: html });
        }
    };

    // Aynı anda tek sayfa (telefonu yormamak için) sırayla açılır
    window.nativeFetchPage = function (url, ms) {
        ms = ms || 18000;
        const run = () => new Promise((res, rej) => {
            const id = 'pg' + (++seq);
            const t = setTimeout(() => { pending.delete(id); try { N.cancelFetch(id); } catch (e) {} rej(new Error('zaman aşımı')); }, ms + 3000);
            pending.set(id, { res, rej, t });
            try { N.fetchPage(id, url, ms); } catch (e) { pending.delete(id); clearTimeout(t); rej(e); }
        });
        const p = chain.then(run, run);
        chain = p.catch(() => {});
        return p;
    };

    // Görünen site penceresi: kullanıcı çerez onayını / girişini kendisi yapar, sonra sayfa okuma moduna aktarılır (yeni APK gerekir)
    window.nativeOpenSiteAvailable = () => typeof N.openSite === 'function';
    let siteRes = null;
    window.__nvSite = { ev: (url, html) => { const r = siteRes; siteRes = null; if (r) r({ url, html }); } };
    window.nativeOpenSite = url => new Promise(res => { if (siteRes) siteRes({ url: '', html: '' }); siteRes = res; try { N.openSite(url); } catch (e) { siteRes = null; res({ url: '', html: '' }); } });
    window.nativeForgetShared = host => { [...SHARED.keys()].forEach(k => { try { if (new URL(k).hostname.endsWith(host)) SHARED.delete(k); } catch (e) {} }); };

    // Aynı adres için tek açılış (okuma modu, özet ve ön yükleme paylaşır)
    const SHARED = new Map();
    window.nativeFetchPageShared = function (url, ms) {
        const hit = SHARED.get(url);
        if (hit && Date.now() - hit.t < 300000) return hit.p;
        const p = window.nativeFetchPage(url, ms);
        SHARED.set(url, { t: Date.now(), p });
        p.catch(() => { const h = SHARED.get(url); if (h && h.p === p) SHARED.delete(url); });
        if (SHARED.size > 12) SHARED.delete(SHARED.keys().next().value);
        return p;
    };
})();

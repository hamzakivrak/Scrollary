// ghsync.js — Yol hafızasını GitHub'daki "data" dalında routes.json olarak saklar/çeker.
// Anahtar (token) yalnızca bu cihazın localStorage'ında durur; hiçbir yere gönderilmez (yalnızca api.github.com'a yetki başlığı olarak).
// Okuma anahtarsız da çalışır (açık depo): raw.githubusercontent.com. Yazma için "Contents: read/write" yetkili, yalnızca bu depoya sınırlı bir token gerekir.
(function () {
    'use strict';
    const FILE = 'routes.json', BRANCH = 'data', MIN_GAP = 10 * 60000;
    const g = k => { try { return (localStorage.getItem(k) || '').trim(); } catch (e) { return ''; } };
    const repo = () => g('ghRepo') || 'hamzakivrak/Scrollary';
    const tok = () => g('ghToken');
    const setStatus = t => { const s = document.getElementById('ghStatus'); if (s) s.textContent = t; };
    const b64 = s => btoa(unescape(encodeURIComponent(s)));
    const unb64 = s => decodeURIComponent(escape(atob(s.replace(/\s/g, ''))));
    const hdr = () => ({ Authorization: 'Bearer ' + tok(), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });
    const api = (path, opt) => fetch('https://api.github.com/repos/' + repo() + path, Object.assign({ headers: hdr() }, opt || {}));

    function prune(m) { const lim = Date.now() - 30 * 86400000; Object.keys(m).forEach(k => { Object.keys(m[k] || {}).forEach(n => { const e = m[k][n]; if (Math.max(e.t || 0, e.ft || 0) < lim) delete m[k][n]; }); if (!Object.keys(m[k] || {}).length) delete m[k]; }); return m; }
    const localMem = () => { try { return JSON.parse(localStorage.getItem('routeMem2') || '{}'); } catch (e) { return {}; } };

    async function pull() {   // anahtarsız okuma
        try {
            const r = await fetch('https://raw.githubusercontent.com/' + repo() + '/' + BRANCH + '/' + FILE + '?t=' + Math.floor(Date.now() / 300000), { cache: 'no-store' });
            if (!r.ok) return null; const t = await r.text(); if (window.memMergeRemote) window.memMergeRemote(t); return t;
        } catch (e) { return null; }
    }
    async function errOf(res) { let m = ''; try { m = (await res.json()).message || ''; } catch (e) {} return res.status + (m ? ' – ' + m : ''); }
    async function ensureBranch() {
        const r = await api('/branches/' + BRANCH); if (r.ok) return;
        if (r.status !== 404) throw new Error('Depo erişimi: ' + await errOf(r));
        const ri = await api(''); if (!ri.ok) throw new Error('Depo bulunamadı/erişilemiyor (depo adı ve token\'ın seçili deposu?): ' + await errOf(ri));
        const info = await ri.json(); const def = info.default_branch || 'main';
        const rr = await api('/git/ref/heads/' + def); if (!rr.ok) throw new Error('Ana dal okunamadı: ' + await errOf(rr));
        const ref = await rr.json();
        const c = await api('/git/refs', { method: 'POST', body: JSON.stringify({ ref: 'refs/heads/' + BRANCH, sha: ref.object.sha }) });
        if (!c.ok) throw new Error('"' + BRANCH + '" dalı oluşturulamadı: ' + await errOf(c) + ' → token\'da Contents: Read and write olmalı');
    }
    window.ghSync = async function (manual) {
        if (!tok()) { if (manual) setStatus('⚠️ Önce GitHub token girin'); await pull(); return false; }
        if (!navigator.onLine) return false;
        try {
            setStatus('⏳ Eşitleniyor…');
            await ensureBranch();
            let sha = null, remoteTxt = null;
            const r = await api('/contents/' + FILE + '?ref=' + BRANCH + '&t=' + Date.now());
            if (r.ok) { const j = await r.json(); sha = j.sha; remoteTxt = unb64(j.content || ''); }
            else if (r.status !== 404) throw new Error('okuma: ' + await errOf(r));
            if (remoteTxt && window.memMergeRemote) window.memMergeRemote(remoteTxt);
            const out = JSON.stringify(prune(localMem()));
            if (remoteTxt && JSON.stringify(prune(JSON.parse(remoteTxt))) === out) { localStorage.setItem('ghLastSync', String(Date.now())); setStatus('✅ Güncel (' + new Date().toLocaleTimeString() + ')'); return true; }
            const body = { message: 'Yol hafızası güncellendi', content: b64(out), branch: BRANCH }; if (sha) body.sha = sha;
            const w = await api('/contents/' + FILE, { method: 'PUT', body: JSON.stringify(body) });
            if (!w.ok) throw new Error('yazma: ' + await errOf(w));
            localStorage.setItem('ghLastSync', String(Date.now()));
            setStatus('✅ Eşitlendi (' + new Date().toLocaleTimeString() + ')'); return true;
        } catch (e) { setStatus('⚠️ ' + (e && e.message || e)); return false; }
    };
    window.ghSaveSettings = function () {
        const t = document.getElementById('ghTokenInput'), r = document.getElementById('ghRepoInput');
        try { if (t) localStorage.setItem('ghToken', t.value.trim()); if (r) { const v = r.value.trim(); if (v) localStorage.setItem('ghRepo', v); else localStorage.removeItem('ghRepo'); } } catch (e) {}
        setStatus(tok() ? '✅ Kaydedildi' : 'Kapalı (yalnızca okuma)');
    };
    window.ghLoadTokenFile = function (inp) {
        const f = inp && inp.files && inp.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
            const m = String(rd.result || '').match(/(github_pat_[\w]+|gh[pousr]_[\w]+)/);      // dosyada başka yazı olsa da token'ı ayıkla
            const t = m ? m[1] : String(rd.result || '').trim().split(/\s+/)[0];
            if (!t || t.length < 20) { setStatus('⚠️ Dosyada geçerli bir token bulunamadı'); inp.value = ''; return; }
            try { localStorage.setItem('ghToken', t); } catch (e) {}
            const ti = document.getElementById('ghTokenInput'); if (ti) ti.value = t;
            inp.value = ''; setStatus('✅ Token dosyadan yüklendi'); window.ghSync(true);
        };
        rd.readAsText(f);
    };
    // Otomatik: açılışta 20 sn sonra bir kez; sonra yol hafızası değiştikçe en fazla 10 dakikada bir
    function schedule() {
        const last = +g('ghLastSync') || 0;
        if (Date.now() - last > MIN_GAP) window.ghSync(false); else pull();
    }
    document.addEventListener('DOMContentLoaded', () => {
        const t = document.getElementById('ghTokenInput'), r = document.getElementById('ghRepoInput');
        if (t) t.value = g('ghToken'); if (r) r.value = g('ghRepo');
        setStatus(tok() ? '✅ Token kayıtlı' : 'Kapalı (yalnızca okuma)');
        setTimeout(schedule, 20000);
    });
    window.ghAutoPush = function () { if (tok() && Date.now() - (+g('ghLastSync') || 0) > MIN_GAP) window.ghSync(false); };
})();

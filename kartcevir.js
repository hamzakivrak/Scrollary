// kartcevir.js v1 — Kartı çevir: tek dokunuşta kartın arka yüzü açılır (özet + habere özel soru-cevap).
//  • Özet: önce RSS özeti anında; sonra haber metninden yapay zeka özeti. Anahtar yoksa / kota doluysa / hata varsa yerel özet (ozet-yerel.js).
//  • Soru-cevap: yalnızca bu haberin metnine dayanır; yapay zeka yoksa haberdeki ilgili cümleler gösterilir.
//  • Haberi açmak için "Haberi aç" ya da çift dokunuş (ayarlardaki seçime göre) kullanılır.
// Kart akışına dokunmaz: ui.js yalnızca runTapAction içinden cardFlipToggle çağırır. TV modunda etkin değildir (tv.js dokunuşları zaten 'reader' yapar).
(function () {
    'use strict';
    const SUM_KEY = 'cardSumV2';   // V1'de metin alınamadığında RSS'ten çıkan zayıf özetler de kalıcı saklanıyordu
    let sumCache = new Map();
    try { (JSON.parse(localStorage.getItem(SUM_KEY)) || []).forEach(([k, v]) => sumCache.set(k, v)); } catch (e) {}
    function saveSum() { try { localStorage.setItem(SUM_KEY, JSON.stringify(Array.from(sumCache.entries()).slice(-80))); } catch (e) {} }

    const aiOn = () => { try { return typeof allAIKeys === 'function' && allAIKeys().length > 0 && typeof groqChat === 'function'; } catch (e) { return false; } };
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    const short = e => String((e && e.message) || e || '').replace(/\s+/g, ' ').slice(0, 70);

    const SUM_PROMPT_T = 'Sen bir haber editörüsün. Verilen haberi Türkçe, tarafsız ve en fazla 4 kısa madde halinde özetle. Her madde tek cümle olsun ve "- " ile başlasın. Markdown başlık, kalın yazı ve HTML kullanma. Metinde olmayan bilgi ekleme.';
    const QA_PROMPT_T = 'Sen bir haber asistanısın. SADECE verilen haber metnine dayanarak Türkçe, kısa (en çok 3-4 cümle) ve net yanıtla. Metinde yoksa "Haberde bu bilgi yer almıyor." de. Markdown ve HTML kullanma.';
    const nlName = () => (window.nativeLangName ? window.nativeLangName() : 'Türkçe');   // ana dil (anadil.js)
    const SUM_PROMPT = { toString: () => SUM_PROMPT_T.replace('Türkçe', nlName()) };
    // Dil öğrenme modu: kart özeti öğrenilen dilde (sade, öğrenciye uygun) hazırlanır (dilbilgisi.js)
    const learnOn = () => { try { return !!(window.gramOn && window.gramOn()); } catch (e) { return false; } };
    const learnCode = art => { try { return window.gramLearnLang(strip(art.title + '. ' + art.description)); } catch (e) { return 'en'; } };
    const learnName = c => (window.gramLangName ? window.gramLangName(c) : c);
    const learnSumPrompt = c => 'Sen bir haber editörüsün. Verilen haberi ' + learnName(c) + ' dilinde, dil öğrenen biri için sade ve anlaşılır cümlelerle, en fazla 4 kısa madde halinde özetle. Her madde tek cümle olsun ve "- " ile başlasın. Markdown başlık, kalın yazı ve HTML kullanma. Metindeki bilgiler dışında bilgi ekleme.';
    const QA_PROMPT = { toString: () => QA_PROMPT_T.replace('Türkçe', nlName()) };

    function closeOthers(except) {
        document.querySelectorAll('.swipe-wrapper.flipped').forEach(w => { if (w !== except) unflip(w); });
    }
    function unflip(w) {
        w.classList.remove('flipped');
        const b = w.querySelector('.card-back'); if (b) b.classList.remove('cb-anim');
    }

    function build(wrapper, art) {
        const st = { textP: null, text: '', hasFull: false, history: [], sumStarted: false, busy: false };
        const back = el('div', 'card-back');
        const head = el('div', 'cb-head');
        head.appendChild(el('div', 'cb-title', art.title));
        const x = el('button', 'cb-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Kartı kapat');
        x.onclick = e => { e.stopPropagation(); unflip(wrapper); };
        head.appendChild(x);
        const sum = el('div', 'cb-sum');
        const chat = el('div', 'cb-chat');
        const ask = el('div', 'cb-ask');
        const inp = document.createElement('input');
        inp.type = 'text'; inp.placeholder = 'Bu habere soru sor…'; inp.setAttribute('enterkeyhint', 'send'); inp.autocomplete = 'off';
        const send = el('button', 'cb-send', '↑'); send.type = 'button'; send.setAttribute('aria-label', 'Gönder');
        ask.appendChild(inp); ask.appendChild(send);
        const act = el('div', 'cb-actions');
        const open = el('button', 'cb-open', '📖 Haberi aç'); open.type = 'button';
        open.onclick = e => { e.stopPropagation(); if (typeof runTapAction === 'function') runTapAction(art, 'last'); };
        const flipBack = el('button', 'cb-flip', '↩ Kartı çevir'); flipBack.type = 'button';
        flipBack.onclick = e => { e.stopPropagation(); unflip(wrapper); };
        act.appendChild(open); act.appendChild(flipBack);
        back.appendChild(head); back.appendChild(sum); back.appendChild(chat); back.appendChild(ask); back.appendChild(act);
        // Arka yüzde boş alana/özete/başlığa: tek dokunuş = kartı geri çevir, çift dokunuş = haberi aç (ayardaki çift dokunuş modu).
        // Soru-cevap alanı, giriş kutusu ve düğmeler hariçtir; metin seçerken ve kaydırırken tetiklenmez.
        let lastTap = 0, tapTimer = null;
        back.addEventListener('click', e => {
            e.stopPropagation();
            if (e.target.closest('input,button,a,.cb-chat,.cb-ask')) return;
            const now = Date.now();
            const isDbl = now - lastTap < 350;   // çift dokunuş kelime seçer; seçim yalnızca tekil dokunuşta engel sayılır
            const sel = window.getSelection ? String(window.getSelection()) : '';
            if (!isDbl && sel && sel.length > 0) return;
            clearTimeout(tapTimer);
            if (isDbl) {
                try { window.getSelection().removeAllRanges(); } catch (x) {}
                lastTap = 0;
                let m = typeof getTapAction === 'function' ? getTapAction('double') : 'last';
                if (m === 'flip' || m === 'off') m = 'last';
                if (typeof runTapAction === 'function') runTapAction(art, m);
                return;
            }
            lastTap = now;
            tapTimer = setTimeout(() => { lastTap = 0; unflip(wrapper); }, 300);
        });

        // Haber metni: bir kez çekilir, özet ve sorular paylaşır (en fazla 15 sn; olmazsa RSS özeti)
        const getText = () => {
            if (!st.textP) {
                const tryOnce = ms => Promise.race([window.fetchArticleParas ? window.fetchArticleParas(art) : Promise.resolve(null), new Promise(r => setTimeout(() => r(null), ms))]).catch(() => null);
                st.textP = (async () => {
                    let paras = await tryOnce(25000);
                    if (!(paras && paras.length)) {   // ilk deneme boş: okuma/orijinal sekmesi veya arka plan işi çekmiş olabilir, bir kez daha dene
                        const c = window.READER_CACHE && window.READER_CACHE.get ? window.READER_CACHE.get(art.link) : null;
                        paras = c && c.paras && c.paras.length ? c.paras : await tryOnce(20000);
                    }
                    if (paras && paras.length) { st.text = paras.join('\n').slice(0, 7000); st.hasFull = true; }
                    else { st.text = strip(art.description); st.hasFull = false; }
                    return st.text;
                })().catch(() => { st.text = strip(art.description); return st.text; });
            }
            return st.textP;
        };
        const hint = { title: art.title, description: strip(art.description) };

        function renderSum(label, items, note) {
            sum.textContent = '';
            try { sum.dataset.rt = localStorage.getItem('readerTheme') || 'sepya'; } catch (e) { sum.dataset.rt = 'sepya'; }   // okuma temasıyla aynı renkler
            sum.appendChild(el('div', 'cb-label', window.uiNoEmoji ? uiNoEmoji(label) : label));
            if (items.length === 1) sum.appendChild(el('p', 'cb-p', items[0]));
            else { const ul = el('ul', 'cb-list'); items.forEach(i => ul.appendChild(el('li', null, i))); sum.appendChild(ul); }
            if (note) sum.appendChild(el('div', 'cb-note', note));
            const wi = /alınamadı/.test(note || '') && window.siteWallInfo ? window.siteWallInfo(art) : null;
            if (wi && wi.type) {                       // neden alınamadığını söyle, çözümü tek dokunuşa indir
                sum.lastChild.textContent = wi.type === 'onay' ? 'Tam metin alınamadı: ' + wi.host + ' önce çerez onayı istiyor.' : wi.type === 'abone' ? 'Haberin tamamı abonelere özel; özet açık bölüme dayanır.' : 'Site metni vermedi; özet kısa açıklamaya dayanır.';
                const b = el('button', 'cb-site', wi.type === 'onay' ? 'Siteyi aç ve onayla' : wi.type === 'abone' ? 'Giriş yap' : 'Siteyi aç'); b.type = 'button';
                b.onclick = e => { e.stopPropagation(); window.openSiteForArticle(art); }; sum.appendChild(b);
            }
            try { if (window.gramDecorate) window.gramDecorate(sum, art); } catch (e) {}   // dil öğrenme: 🔊 🌐 🎓
            try { if (window.artikelColor) window.artikelColor(sum); } catch (e) {}          // Almanca isimler: der/die/das renkleri
        }

        async function startSummary() {
            if (st.sumStarted) return; st.sumStarted = true;
            const LM = learnOn(), LC = LM ? learnCode(art) : '';
            const ckey = LM ? art.link + '|L:' + LC : art.link;
            const aiLabel = '🤖 Yapay zeka özeti' + (LM ? ' (' + learnName(LC) + ')' : '');
            const cached = sumCache.get(ckey);
            if (cached) { renderSum(aiLabel, cached, ''); return; }
            const rss = strip(art.description);
            if (rss) renderSum('📰 Haber özeti (RSS)', [rss], '⏳ Haber metni alınıyor…');
            else { sum.textContent = ''; sum.appendChild(el('div', 'cb-label', '⏳ Haber metni alınıyor…')); }
            const text = await getText();
            const noFull = !st.hasFull;
            if (aiOn() && text.length > 60) {
                if (rss) renderSum('📰 Haber özeti (RSS)', [rss], '🤖 Yapay zeka özeti hazırlanıyor…');
                try {
                    const out = await groqChat([{ role: 'system', content: LM ? learnSumPrompt(LC) : String(SUM_PROMPT) }, { role: 'user', content: 'Başlık: ' + art.title + '\n\nMetin:\n' + text }], { temperature: 0.3, maxTokens: 450 });
                    const items = out.split('\n').map(l => l.replace(/^\s*(?:[-•*–]|\d+[.)])\s*/, '').replace(/\*\*/g, '').trim()).filter(l => l.length > 8).slice(0, 5);
                    if (!items.length) throw new Error('boş yanıt');
                    if (!noFull) { sumCache.set(ckey, items); saveSum(); }
                    renderSum(aiLabel, items, noFull ? 'Not: haber metni alınamadı, RSS özetine dayanır.' : '');
                    return;
                } catch (e) {
                    localSummary(text, 'yapay zeka kullanılamadı: ' + short(e), noFull);
                    return;
                }
            }
            localSummary(text, aiOn() ? '' : 'API anahtarı tanımlı değil', noFull);
        }
        async function localSummary(text, why, noFull) {
            let items = window.localSummarize ? window.localSummarize(text, hint) : [];
            if (items.length && window.nlTranslateLines) items = await window.nlTranslateLines(items);   // ana dilde okuma modunda yabancı haber özeti çevrilir
            if (!items.length) { renderSum('📰 Haber özeti', [strip(art.description) || 'Özet çıkarılamadı.'], why); return; }
            renderSum('📝 Yerel özet' + (why ? ' (' + why + ')' : ''), items, noFull ? 'Not: haber metni alınamadı, RSS özetine dayanır.' : 'Yapay zeka kullanılmadı: haberdeki en önemli cümleler seçildi.');
        }

        async function doAsk() {
            const q = inp.value.trim();
            if (!q || st.busy) return;
            st.busy = true; inp.value = ''; send.disabled = true;
            chat.appendChild(el('div', 'cb-msg user', q));
            const a = el('div', 'cb-msg bot', '🤖 Düşünüyor…'); chat.appendChild(a);
            a.scrollIntoView({ block: 'nearest' });
            const text = await getText();
            let ans = '', note = '';
            if (aiOn()) {
                try {
                    const msgs = [{ role: 'system', content: String(QA_PROMPT) }, { role: 'user', content: '[HABER]\nBaşlık: ' + art.title + '\n' + text }].concat(st.history.slice(-6), [{ role: 'user', content: q }]);
                    ans = (await groqChat(msgs, { temperature: 0.3, maxTokens: 500 })).replace(/\*\*/g, '').trim();
                    st.history.push({ role: 'user', content: q }, { role: 'assistant', content: ans });
                } catch (e) { note = 'Yapay zeka şu an kullanılamadı (' + short(e) + ').'; }
            } else note = 'API anahtarı tanımlı değil.';
            if (!ans) {
                const loc = window.localAnswer ? window.localAnswer(q, text) : '';
                ans = loc ? loc : 'Haberde bu soruyla eşleşen bir cümle bulamadım.';
                if (note) ans += '\n\n' + note + (loc ? ' Haberdeki en ilgili cümleler gösterildi.' : '');
            }
            if (window.nlTranslateLines && ans) { try { ans = (await window.nlTranslateLines([ans]))[0] || ans; } catch (e) {} }
            a.textContent = ans;
            st.busy = false; send.disabled = false;
            a.scrollIntoView({ block: 'nearest' });
        }
        send.onclick = e => { e.stopPropagation(); doAsk(); };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doAsk(); } });
        inp.addEventListener('focus', () => { getText(); });   // soru yazarken metin hazırlansın

        const again = () => { st.textP = null; st.hasFull = false; st.sumStarted = false; };
        back._start = async () => { if (st.sumStarted && st.textP && !st.hasFull && !st.running) again(); if (st.sumStarted) return; st.running = true; try { await startSummary(); } finally { st.running = false; } };   // metin alınamadıysa kart yeniden çevrilince bir daha dener
        window.addEventListener('scrollary-site', e => { if (!wrapper.isConnected || !st.textP || st.hasFull) return; let h = ''; try { h = window.siteWallInfo(art).host; } catch (x) {} if (h !== e.detail.host) return; again(); if (wrapper.classList.contains('flipped')) back._start(); });
        wrapper.appendChild(back);
        return back;
    }

    // Özet açılınca kartın BAŞI görünür kalsın: üst çubuğun altında değilse sayfayı o kadar kaydır
    function keepTopVisible(w) {
        const run = () => {
            try {
                if (!w.isConnected || !w.classList.contains('flipped')) return;
                const hd = document.getElementById('uiTabs') || document.querySelector('.controls-wrapper'), lim = (hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0) + 10;
                const top = w.getBoundingClientRect().top;
                if (top < lim) window.scrollBy({ top: top - lim, behavior: 'smooth' });
                else if (top > window.innerHeight - 140) window.scrollBy({ top: top - lim, behavior: 'smooth' });
            } catch (e) {}
        };
        requestAnimationFrame(() => requestAnimationFrame(run));
        setTimeout(run, 380);   // diğer kart kapanınca/yerleşim oturunca bir kez daha
    }

    window.cardFlipToggle = function (wrapper, art) {
        if (!wrapper || !art) return;
        if (!wrapper.isConnected) {   // dokunuş ile çevirme arasında liste yeniden çizildiyse aynı haberin yeni kartını bul
            wrapper = Array.from(document.querySelectorAll('.swipe-wrapper')).find(w => w.dataset.link === art.link);
            if (!wrapper) return;
        }
        if (window.IS_TV) { if (typeof runTapAction === 'function') runTapAction(art, 'last'); return; }   // TV'de kart çevirme yok
        if (wrapper.classList.contains('flipped')) { unflip(wrapper); return; }
        closeOthers(wrapper);
        const card = wrapper.querySelector('.news-card');
        let back = wrapper.querySelector('.card-back');
        if (!back) back = build(wrapper, art);
        back.style.minHeight = Math.max(card ? card.offsetHeight : 0, 240) + 'px';
        wrapper.classList.add('flipped');
        back.classList.remove('cb-anim'); void back.offsetWidth; back.classList.add('cb-anim');
        back._start();
        keepTopVisible(wrapper);
    };
})();

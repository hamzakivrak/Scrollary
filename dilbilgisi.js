/* dilbilgisi.js v1 — Dil öğrenme modu: "Dilbilgisi Sor" penceresi.
   Yalnızca Ayarlar > "Dil öğrenme" seçiliyken ve TV dışında çalışır.
     • Okuma ekranında her paragrafın sonunda 🔊 🌐 yanında 🎓: o paragrafa dair soru-cevap penceresi.
     • Kelime / cümle seçince çıkan balonda "🎓 AI'a sor": seçilen ifade (ve geçtiği paragraf) üzerine soru-cevap.
     • Kartı çevirince özetin her maddesinde 🔊 🌐 🎓 (kart üstünden dinle / çevir / sor).
   Cevaplar ana dilde, örnekler öğrenilen dilde verilir; tablo istenirse gerçek tablo olarak çizilir.
   Geri tuşu yalnızca bu pencereyi kapatır (tarayıcı geçmişine kayıt eklenir; ui.js popstate'i gramPop()'a sorar). Yapay zeka anahtarı (Groq/Gemini) gerekir: groqChat() kullanılır.
   Çeviri için mevcut getTranslation(), seslendirme için tarayıcının speechSynthesis'i kullanılır. */
(function () {
    'use strict';
    if (window.__gramInit) return;
    window.__gramInit = true;

    const LNAMES = { tr: 'Türkçe', en: 'İngilizce', de: 'Almanca', es: 'İspanyolca', fr: 'Fransızca', it: 'İtalyanca', pt: 'Portekizce', nl: 'Felemenkçe', ru: 'Rusça', ar: 'Arapça', hi: 'Hintçe', ja: 'Japonca', ko: 'Korece' };
    const TTS = { tr: 'tr-TR', en: 'en-US', de: 'de-DE', es: 'es-ES', fr: 'fr-FR', it: 'it-IT', pt: 'pt-PT', nl: 'nl-NL', ru: 'ru-RU', ar: 'ar-SA', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
    const REGION = { EN: 'en', TR: 'tr', ES: 'es', DE: 'de', FR: 'fr', RU: 'ru', AR: 'ar', HI: 'hi' };

    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const short = e => String((e && e.message) || e || '').replace(/\s+/g, ' ').slice(0, 80);

    /* ---------- Mod ve dil ---------- */
    window.gramOn = function () {
        try { return !window.IS_TV && (typeof window.langMode === 'function' ? window.langMode() === 'learn' : true); } catch (e) { return false; }
    };
    const native = () => { try { return window.nativeLang ? window.nativeLang() : 'tr'; } catch (e) { return 'tr'; } };
    const regionLang = () => { try { return REGION[typeof currentRegion !== 'undefined' ? currentRegion : 'EN'] || ''; } catch (e) { return ''; } };
    window.gramLangName = c => LNAMES[c] || c;

    // Öğrenilen dil: metnin dili (ana dilden farklıysa), değilse seçili bölgenin dili
    window.gramLearnLang = function (text) {
        const nat = native();
        let l = '';
        try { l = window.detectLang ? window.detectLang(text || '') : ''; } catch (e) {}
        const reg = regionLang();
        if (l && l !== nat) return l;
        if (reg && reg !== nat) return reg;
        return l || reg || 'en';
    };

    /* ---------- Seslendirme ve çeviri (kart ve pencere ortak) ---------- */
    let speakBtn = null;
    function speak(text, lang, btn) {
        try {
            const ss = window.speechSynthesis; if (!ss || !text) return;
            const was = speakBtn === btn;
            ss.cancel();
            if (speakBtn) { speakBtn.textContent = '🔊'; speakBtn.classList.remove('playing'); speakBtn = null; }
            if (was) return;
            const u = new SpeechSynthesisUtterance(text);
            u.lang = TTS[lang] || 'en-US';
            const done = () => { if (speakBtn === btn) { btn.textContent = '🔊'; btn.classList.remove('playing'); speakBtn = null; } };
            u.onend = done; u.onerror = done;
            speakBtn = btn; btn.textContent = '⏹️'; btn.classList.add('playing');
            ss.speak(u);
        } catch (e) {}
    }
    async function translate(text, box) {
        box.style.display = 'block';
        if (box.dataset.done) return;
        box.textContent = '⏳ …';
        try {
            const r = await getTranslation(text, native());
            if (!r || r.startsWith('⚠️')) { box.textContent = r || '⚠️ Çeviri alınamadı'; return; }
            box.dataset.done = '1'; box.textContent = r;
        } catch (e) { box.textContent = '⚠️ Çeviri alınamadı: ' + short(e); }
    }
    function toolBtn(label, title) {
        const b = el('button', 'btn-action-p gr-b', label); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title);
        return b;
    }

    /* ---------- Soru önerileri ---------- */
    function chipsFor(kind, lang) {
        const para = kind === 'para';
        const c = para ? [
            ['🧩 Cümle cümle analiz', 'Bu paragrafı cümle cümle analiz et: her cümlede özne, fiil, zaman ve dikkat çeken yapıyı kısaca açıkla.', 1],
            ['⏱️ Zaman bilgisi', 'Bu paragraftaki fiillerin zamanını ve kipini söyle; her biri neden bu zamanda kullanılmış?'],
            ['📚 Önemli ifadeler', 'Bu paragraftaki önemli ifade, deyim ve kalıpların anlamını açıkla.'],
            ['🔁 Cümle yapısı', 'Bu paragraftaki cümle yapısını ve sözcük sırasını açıkla; neden bu sırada?']
        ] : [
            ['🔍 Tam analiz', 'Seçili ifadeyi tam analiz et: anlamı, türü, kökü/biçimi, dilbilgisel özellikleri ve cümledeki işlevi.', 1],
            ['💬 Anlamı ne?', 'Seçili ifade bu bağlamda ne anlama geliyor? Deyim ya da kalıpsa belirt.'],
            ['❓ Neden bu biçimde?', 'Seçili ifade neden bu biçimde? Çekim, ek, artikel, hal, sıra gibi nedenleri kuralıyla açıkla.'],
            ['✍️ Örnek cümleler', 'Seçili ifadeyi kullanan 3 basit örnek cümle ver ve çevirilerini yaz.']
        ];
        c.push(para
            ? ['📊 Tablo olarak göster', 'Bu paragraftaki önemli kelimeleri tablo olarak göster: sözcük | türü | biçimi (hal, zaman, artikel vb.) | anlamı.', 1]
            : ['📊 Çekim tablosu', 'Seçili ifadenin ya da kelimenin çekim/hal tablosunu göster (fiilse zamanlar ve kişiler, isimse hal ve sayı).', 1]);
        const T = para ? 'Metindeki' : 'Seçili ifadedeki';
        if (lang === 'de') {
            c.splice(2, 0,
                ['🔤 Artikel & hal', T + ' isimlerin artikelini (der/die/das) ve halini (Nominativ, Akkusativ, Dativ, Genitiv) söyle; neden bu halde? Varsa edatın ya da fiilin etkisini belirt.'],
                ['✏️ Sıfat çekimi', T + ' sıfatların neden bu sonlarla çekildiğini açıkla (artikel türü, cinsiyet, hal, tekil/çoğul).']);
        } else if (lang === 'fr') {
            c.splice(2, 0, ['⚧️ Cinsiyet & uyum', T + ' isimlerin cinsiyetini, sıfat ve fiil uyumunu (accord) açıkla; neden bu biçimde?']);
        } else if (lang === 'es') {
            c.splice(2, 0, ['🔀 Fiil kipi', T + ' fiillerin zaman ve kipini (indicativo/subjuntivo vb.) açıkla; neden bu kip seçilmiş?']);
        } else if (lang === 'ru') {
            c.splice(2, 0, ['📐 Haller & çekim', T + ' isim ve sıfatların hâlini (падеж) ve neden o halde olduğunu açıkla.']);
        } else if (lang !== 'tr') {
            c.splice(2, 0, ['✏️ Çekim / ek nedeni', T + ' sözcüklerin çekim ve ek biçimlerinin nedenini açıkla.']);
        }
        return c;
    }

    function sysPrompt(kind, lang) {
        const nat = LNAMES[native()] || 'Türkçe', learn = LNAMES[lang] || lang;
        return 'Sen sabırlı, deneyimli bir dil öğretmenisin. Öğrencinin ana dili ' + nat + ', öğrendiği dil ' + learn + '.\n' +
            'Öğrenci bir haberdeki ' + (kind === 'para' ? 'paragraf' : 'seçili ifade') + ' hakkında soru soruyor. Soruyu SADECE ' + nat + ' dilinde yanıtla; örnekleri ve metinden alıntıları ' + learn + ' dilinde ver, yanına kısa ' + nat + ' karşılığını yaz.\n' +
            'KURALLAR:\n' +
            '- Önce kısa ve net cevabı ver, sonra "Neden?" sorusunu kuralıyla ve metinden aldığın somut kelimeyle açıkla.\n' +
            '- Yalnızca verilen metne ve gerçek dilbilgisi kurallarına dayan. Emin olmadığın şeyi uydurma; "emin değilim" de.\n' +
            (lang === 'de' ? '- Almanca: artikel (der/die/das), hal (Nominativ/Akkusativ/Dativ/Genitiv), edat + hal, sıfat çekimi (zayıf/karışık/güçlü), fiil zamanı, yan cümlede fiilin sonda olması gibi nedenleri belirt.\n' : '') +
            '- Markdown (**, ##, `) ve HTML kullanma. Kısa satırlar yaz, madde için "• " kullan.\n' +
            '- TABLO: Öğrenci tablo isterse ya da çekim/hal/zaman gibi içerik tabloyla daha net olacaksa tablo ver. Tabloyu her satırı "|" ile başlayıp biten ayrı satırlar olarak yaz; ilk satır başlıklar, ikinci satır "|---|---|" biçiminde ayraç olsun; hücreleri kısa tut; açıklamayı tablonun içine değil altına yaz.\n' +
            '- Cevap en fazla yaklaşık 250 kelime olsun (cümle cümle analizde biraz daha uzun olabilir).';
    }

    /* ---------- Pencere ---------- */
    let sheet = null, S = null;
    const ansCache = new Map();

    /* ---------- Tablo çizimi: "|" ile yazılmış satırları gerçek tabloya çevirir ---------- */
    const isRow = l => /^\s*\|.*\|\s*$/.test(l) && (l.match(/\|/g) || []).length >= 2;
    const isSep = l => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.indexOf('-') >= 0;
    const cellsOf = l => { let t = l.trim(); if (t[0] === '|') t = t.slice(1); if (t.slice(-1) === '|') t = t.slice(0, -1); return t.split('|').map(c => c.replace(/\*\*|__/g, '').trim()); };
    function renderAnswer(node, text) {
        node.textContent = '';
        let buf = [], rows = null, hasTable = false;
        const flush = () => { const t = buf.join('\n').trim(); if (t) node.appendChild(el('div', 'gr-txt', t)); buf = []; };
        const endTable = () => {
            if (!rows) return;
            const data = rows.filter(r => r.some(c => c)), cols = Math.max.apply(null, data.map(r => r.length).concat([1]));
            rows = null;
            if (!data.length) return;
            hasTable = true;
            const wrap = el('div', 'gr-tblwrap'), tb = el('table', 'gr-tbl');
            data.forEach((r, i) => {
                const tr = document.createElement('tr');
                for (let k = 0; k < cols; k++) tr.appendChild(el(i === 0 ? 'th' : 'td', null, r[k] || ''));
                (i === 0 ? tb.appendChild(el('thead')) : (tb.tBodies[0] || tb.appendChild(el('tbody')))).appendChild(tr);
            });
            wrap.appendChild(tb); node.appendChild(wrap);
        };
        String(text).split('\n').forEach(l => {
            if (isRow(l)) { if (!rows) { flush(); rows = []; } if (!isSep(l)) rows.push(cellsOf(l)); return; }
            if (rows) endTable();
            buf.push(l);
        });
        endTable(); flush();
        node.classList.toggle('has-table', hasTable);
    }

    /* ---------- Geri tuşu: pencere tarayıcı geçmişine bir kayıt olarak eklenir ---------- */
    let histPushed = false, skipPop = 0;
    // ui.js popstate'te çağırır: true dönerse geri hareketi bu pencereye aittir, okuma ekranı kapanmaz
    window.gramPop = function () {
        if (skipPop > 0) { skipPop--; return true; }
        if (sheet && sheet.classList.contains('on')) { close(true); return true; }
        return false;
    };

    function build() {
        sheet = el('div', 'gr-sheet'); sheet.id = 'gramSheet';
        sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Dilbilgisi sor');
        const back = el('div', 'gr-backdrop');
        const panel = el('div', 'gr-panel');
        const head = el('div', 'gr-head');
        head.appendChild(el('div', 'gr-title', '🎓 Dilbilgisi Sor'));
        const x = el('button', 'gr-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Kapat');
        head.appendChild(x);

        const focus = el('div', 'gr-focus');
        const flabel = el('div', 'gr-flabel');
        const ftext = el('div', 'gr-ftext');
        const ftools = el('div', 'gr-ftools');
        const bSpeak = toolBtn('🔊', 'Dinle'), bTr = toolBtn('🌐', 'Çevir');
        ftools.appendChild(bSpeak); ftools.appendChild(bTr);
        const ftr = el('div', 'gr-tr');
        focus.appendChild(flabel); focus.appendChild(ftext); focus.appendChild(ftools); focus.appendChild(ftr);

        const chips = el('div', 'gr-chips');
        const chat = el('div', 'gr-chat');
        const ask = el('div', 'gr-ask');
        const inp = document.createElement('input');
        inp.type = 'text'; inp.autocomplete = 'off'; inp.setAttribute('enterkeyhint', 'send');
        const send = el('button', 'gr-send', '↑'); send.type = 'button'; send.setAttribute('aria-label', 'Gönder');
        ask.appendChild(inp); ask.appendChild(send);

        panel.appendChild(head); panel.appendChild(focus); panel.appendChild(chips); panel.appendChild(chat); panel.appendChild(ask);
        sheet.appendChild(back); sheet.appendChild(panel);
        document.body.appendChild(sheet);

        sheet._r = { flabel, ftext, ftr, chips, chat, inp, send, bSpeak, bTr };
        const stop = e => e.stopPropagation();
        ['click', 'mousedown', 'touchstart'].forEach(ev => panel.addEventListener(ev, stop, { passive: true }));
        back.addEventListener('click', () => close());
        x.onclick = () => close();
        bSpeak.onclick = () => S && speak(S.text, S.lang, bSpeak);
        bTr.onclick = () => { if (!S) return; if (ftr.dataset.done && ftr.style.display === 'block') { ftr.style.display = 'none'; return; } translate(S.text, ftr); };
        send.onclick = () => submit(inp.value);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(inp.value); } });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('on')) close(); });
    }

    function close(fromPop) {
        if (!sheet) return;
        sheet.classList.remove('on');
        try { window.speechSynthesis.cancel(); } catch (e) {}
        if (speakBtn) { speakBtn.textContent = '🔊'; speakBtn.classList.remove('playing'); speakBtn = null; }
        if (histPushed) {
            histPushed = false;
            if (!fromPop) { skipPop++; try { history.back(); } catch (e) { skipPop--; } }   // ✕ / dışarı dokunma: kendi kaydımızı geri al
        }
    }

    function open(o) {
        const text = String(o.text || '').replace(/\s+/g, ' ').trim();
        if (!text) return;
        if (!sheet) build();
        const ctx = String(o.ctx || '').replace(/\s+/g, ' ').trim();
        const kind = o.kind === 'para' ? 'para' : 'sel';
        const lang = window.gramLearnLang(ctx || text);
        S = { kind, text, ctx: kind === 'sel' && ctx && ctx !== text ? ctx : '', lang, history: [], busy: false };
        const r = sheet._r;
        try { if (typeof hideTooltip === 'function') hideTooltip(); window.getSelection().removeAllRanges(); } catch (e) {}
        r.flabel.textContent = (kind === 'para' ? '📄 Paragraf' : '✂️ Seçili ifade') + ' • ' + (LNAMES[lang] || lang);
        r.ftext.textContent = text;
        r.ftext.classList.toggle('gr-long', text.length > 220);
        r.ftr.style.display = 'none'; r.ftr.textContent = ''; delete r.ftr.dataset.done;
        r.bSpeak.textContent = '🔊'; r.bSpeak.classList.remove('playing');
        r.chat.textContent = '';
        r.inp.value = ''; r.inp.placeholder = kind === 'para' ? 'Bu paragrafla ilgili bir soru yaz…' : 'Bu ifadeyle ilgili bir soru yaz…';
        r.send.disabled = false;
        r.chips.textContent = '';
        chipsFor(kind, lang).forEach(([label, q, long]) => {
            const b = el('button', 'gr-chip', label); b.type = 'button';
            b.onclick = () => submit(q, label, !!long);
            r.chips.appendChild(b);
        });
        if (!histPushed) { try { history.pushState({ gram: 1 }, ''); histPushed = true; } catch (e) {} }
        sheet.classList.add('on');
        r.chips.scrollLeft = 0;   // pencere görünürken sıfırlanır (gizliyken işe yaramaz)
        try { r.chat.scrollTop = 0; r.ftext.scrollTop = 0; } catch (e) {}
    }
    window.gramOpen = open;

    async function submit(q, shown, long) {
        q = String(q || '').trim();
        if (!q || !S || S.busy) return;
        const r = sheet._r;
        r.inp.value = '';
        const my = S;
        my.busy = true; r.send.disabled = true;
        r.chat.appendChild(el('div', 'gr-msg user', shown || q));
        const a = el('div', 'gr-msg bot', '🤖 Düşünüyor…');
        r.chat.appendChild(a);
        a.scrollIntoView({ block: 'nearest' });

        let out = '';
        const ck = my.lang + '|' + my.kind + '|' + my.text + '|' + q;
        try {
            if (ansCache.has(ck)) out = ansCache.get(ck);
            else {
                if (typeof allAIKeys === 'function' && !allAIKeys().length) throw new Error('Ayarlardan Groq veya Gemini anahtarı ekleyin (ücretsiz).');
                const ctxMsg = my.kind === 'para' ? '[PARAGRAF]\n' + my.text : (my.ctx ? '[PARAGRAF]\n' + my.ctx + '\n\n' : '') + '[SEÇİLİ İFADE]\n' + my.text;
                const msgs = [{ role: 'system', content: sysPrompt(my.kind, my.lang) }, { role: 'user', content: ctxMsg.slice(0, 4000) }]
                    .concat(my.history.slice(-6), [{ role: 'user', content: q }]);
                out = (await groqChat(msgs, { temperature: 0.3, maxTokens: (long || /tablo/i.test(q)) ? 1300 : 750 })).replace(/\*\*|__|^#+\s*/gm, '').trim();
                if (!out) throw new Error('boş yanıt');
                if (ansCache.size > 60) ansCache.clear();
                ansCache.set(ck, out);
            }
            my.history.push({ role: 'user', content: q }, { role: 'assistant', content: out });
            renderAnswer(a, out);
        } catch (e) {
            a.textContent = '⚠️ Yanıt alınamadı: ' + short(e);
            a.classList.add('err');
        }
        my.busy = false;
        if (S === my) r.send.disabled = false;
        a.scrollIntoView({ block: 'nearest' });
    }

    /* ---------- Okuma ekranı: paragraf düğmesi ---------- */
    window.gramAskPara = function (idx) {
        const p = document.getElementById('p_' + idx);
        if (p) open({ kind: 'para', text: p.innerText });
    };

    /* ---------- Seçim balonu: bağlam + "AI'a sor" ---------- */
    // Seçilen kelime/cümlenin geçtiği paragraf (okuma ekranı ya da kart özeti)
    window.gramCtx = function () {
        try {
            const sel = window.getSelection && window.getSelection();
            let node = sel && sel.rangeCount && String(sel).trim() ? sel.anchorNode : null;
            if (!node) node = document.querySelector('.t-word.highlighted');
            if (!node) return '';
            const e = node.nodeType === 3 ? node.parentNode : node;
            const box = e && e.closest ? (e.closest('.p-text') || e.closest('.gr-item')) : null;
            return box ? (box.dataset.grText || box.innerText || '') : '';
        } catch (e) { return ''; }
    };
    window.gramTooltipBtn = function (tip, text, ctx) {
        if (!window.gramOn() || !tip) return;
        const b = el('button', 'gr-ask-pill', "🎓 AI'a sor"); b.type = 'button';
        const stop = e => e.stopPropagation();
        b.onmousedown = stop; b.ontouchstart = stop;
        b.onclick = e => { e.stopPropagation(); e.preventDefault(); open({ kind: 'sel', text, ctx }); };
        tip.appendChild(b);
    };

    /* ---------- Kart arka yüzü: özet maddelerine 🔊 🌐 🎓 ---------- */
    window.gramDecorate = function (sum, art) {
        try {
            if (!sum || !window.gramOn()) return;
            const items = sum.querySelectorAll('.cb-p, .cb-list > li');
            items.forEach(it => {
                if (it.querySelector('.gr-tools')) return;
                const txt = it.textContent.trim();
                if (txt.length < 8) return;
                it.classList.add('gr-item'); it.dataset.grText = txt;
                const lang = window.gramLearnLang(txt + ' ' + (art ? art.title : ''));
                const tools = el('span', 'p-tools gr-tools');
                const bS = toolBtn('🔊', 'Dinle'), bT = toolBtn('🌐', 'Çevir'), bG = toolBtn('🎓', 'Dilbilgisi sor');
                const tr = el('div', 'gr-tr');
                bS.onclick = e => { e.stopPropagation(); speak(txt, lang, bS); };
                bT.onclick = e => {
                    e.stopPropagation();
                    if (tr.style.display === 'block') { tr.style.display = 'none'; bT.classList.remove('on'); return; }
                    bT.classList.add('on'); translate(txt, tr);
                };
                bG.onclick = e => { e.stopPropagation(); open({ kind: 'para', text: txt }); };
                tools.appendChild(bS); tools.appendChild(bT); tools.appendChild(bG);
                it.appendChild(tools); it.appendChild(tr);
            });
        } catch (e) {}
    };
})();

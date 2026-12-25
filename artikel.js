/* artikel.js — Almanca metinde isimleri cinsine göre renklendirir: der mavi, die pembe, das yeşil.
   Yapay zeka kullanmaz, kota harcamaz: artikel-de.txt sözlüğü yalnızca Almanca metin açılınca bir kez yüklenir.
   Sözlük: "german-nouns" (Gregor Weichbrodt), Almanca Vikisözlük'ten derlenmiştir, CC BY-SA 4.0; biçimi sıkıştırıldı, belirsiz kelimelere varsayılan cins eklendi.
   TV'de çalışmaz. */
(function (root) {
    'use strict';
    /* ---------- Sözlük ve cins bulma (tarayıcı dışında da test edilir) ---------- */
    // Kod: m f n | '-' özel ad / tekil cinsi yok | M F N ? A + "m0f f33": iki cinsli; biçimin geçebildiği hâller (alt 4 bit tekil, üst 4 bit çoğul: yalın, -in, -e, -i)
    const START = new Set(('ab aber ach acht alle allem allen aller alles als alt alte alten alter am an andere anderen anders ans arbeiten auch auf aus außer bald bei beide beiden beim bereits besondere besten bestimmte bis bitte bleiben da dabei dafür daher damals damit danach dank dann daran darauf daraus darin darum darunter das dass davon davor dazu dein deine dem den denen denken denn dennoch der deren derzeit des deshalb dessen deutlich dich die dies diese diesem diesen dieser dieses dir direkt doch dort drei dritte dritten du durch dürfen eben ebenso eigentlich ein eine einem einen einer eines einfach einige einmal eins einzelne ende endlich entscheidend er erst erste ersten erster es essen etwa etwas euch euer fahren falls fast fest folgen folgende fort früh früher führen fünf für ganz gar geben gefallen gegen gegenüber gehen gemeinsam genau genug gerade gern gestern gewinnen gibt gilt gleich gleiche groß große großen großer gut gute guten guter habe haben hallo halt halten hart hat hatte hatten heiß heute hier hinter hoch hohe hundert ich ihm ihn ihnen ihr ihre ihrem ihren ihrer im immer in innerhalb ins inzwischen irgendwann ist ja je jede jedem jeden jeder jedes jedoch jene jetzt jung junge kann kaum kein keine keinen keiner klar klein kleine kommen kommt können könnte könnten kurz lange langsam lassen laufen laut leben leider letzte letzten letzter lieber liegen links los machen macht mal man manche manchmal mehr mein meine meist meiste meisten mit möchte möglich morgen muss müssen nach nachdem nah nahe natürlich neben nehmen nein neu neue neuen neuer neues neun nicht nichts nie niemand noch null nun nur ob oben obwohl oder offen offenbar oft ohne paar plus positiv rechts rot rund sagen schaffen schauen schlecht schließen schließlich schnell schon schreiben schwarz schwer schön sechs sehen sehr sei seien sein seine seinem seinen seiner seit seitdem selbst sicher sie sieben sind sitzen so sobald sogar solange solche soll sollen sollte sollten somit sondern sonst sowie sowohl spielen sprechen spät später stand statt stehen stehlen still stolz suchen tausend teils tief total tragen treffen trotz trotzdem tun über überall um und uns unser unsere unten unter vergessen vergleichen verlassen versuchen viel viele vielen vieler vielleicht vier voll vom von vor vorher wahr während wahrscheinlich wann war waren warm warten warum was wegen weil weiß weit weiter weitere weiteren welche wem wen wenig wenige weniger wenn wer werden weshalb wie wieder wieso will wir wird wirklich wissen wo wobei wochenlang woher wohin wohl wollen wollte worden worum wozu wünschen würde würden zehn zu zuerst zufolge zugleich zuletzt zum zumindest zunächst zur zurück zusammen zwar zwei zweite zweiten zwischen zwölf').split(' '));
    const NEVER = new Set('reuters bloomberg sie ihr ihre ihren ihrem ihrer ihres ihnen euch du dich dir'.split(' '));   // saygı zamirleri cümle ortasında da büyük yazılır
    // Hem isim hem çok yaygın soyadı: belirleyicisiz geçiyorsa kişidir ("Weber sagte")
    const SUR = new Set('weber fischer schneider müller becker wagner koch wolf schäfer krüger vogel fuchs kaiser jäger zimmermann schmied schuster köhler busch bergmann winter sommer schulze winkler pfeiffer kraft stein berg beck baum haas ziegler sauer habeck merz'.split(' '));
    // Cümle başında büyük yazılan ama isim olmayan kelimeler
    'angesichts mangels zwecks mittels namens anfangs abends morgens nachts mittags montags dienstags mittwochs donnerstags freitags samstags sonntags vormittags nachmittags rings anhand anstelle infolge zugunsten zulasten entgegen entsprechend samt diesmal ehe immerhin mehrfach mitten mittlerweile überhaupt überdies unmittelbar weiterhin weitgehend wenngleich wiederum wonach zeitgleich laufend zahlreiche zahlreichen gemeinsame gemeinsamen dagegen nationale nationalen internationale internationalen weg mehrere sämtliche verschiedene ähnliche bekannt aktuelle vergangene vergangenen'.split(' ').forEach(w => START.add(w));
    const ADV = /(weise|falls|dings|mals|dessen|deswegen|erseits|erorts|stens|wärts|halber|zufolge)$/, ADJ = /(isch|lich|ig|reich|sam|bar|haft|los|iv|ell)(e|en|er|es|em)$/;
    const HEADS = new Set('haupt groß klein neu alt ober unter über vor nach mit rück um aus ein auf ab an zu bei gegen zwischen innen außen hoch tief schnell sonder spezial super mega mini multi inter anti ex vize elektro öko bio geo auto foto video online digital landes bundes regierungs lebens arbeits miet wohn bau fahr flug kauf verkauf spiel sport schul grund kern schwer leicht früh spät fern nah heim welt nord süd ost west mittel eigen fremd frei halb voll doppel einzel gesamt teil zwei drei vier strom wärme klima umwelt corona trump putin merkel us eu un it'.split(' '));
    const SFX = [[/(ung|ungen|heit|heiten|keit|keiten|schaft|schaften|tät|täten|tion|tionen|enz|enzen)$/, 'f'], [/(chen|chens|lein|leins)$/, 'n'], [/(ismus|ling|linge|lings|lingen)$/, 'm']];
    let D = null;
    function parse(txt) {
        const m = new Map(); let p = '';
        for (const l of txt.split('\n')) {
            if (!l || l[0] === '#') continue;
            const n = l.charCodeAt(0) - 48, i = l.indexOf(' ');
            p = p.slice(0, n) + l.slice(1, i); m.set(p, l.slice(i + 1));
        }
        return m;
    }
    const strip = h => { const o = [h]; for (const e of ['s', 'es', 'n', 'en', 'er', 'e', 'ens']) if (h.length > e.length + 2 && h.endsWith(e)) o.push(h.slice(0, -e.length)); o.push(h + 'e', h + 'en'); return o; };
    function knownHead(h, depth) { return HEADS.has(h) || strip(h).some(x => HEADS.has(x) || D.has(x) || (depth < 3 && x.length > 6 && compound(x, depth + 1))); }
    function compound(w, depth) {          // birleşik ismin cinsi son parçanınkidir: Klimaschutz|gesetz → das
        for (let i = 2; i <= w.length - 3; i++) {
            const t = w.slice(i), c = D.get(t); if (!c || c[0] === 'A') continue;
            if (knownHead(w.slice(0, i), depth || 0)) return c === '-' ? null : c;
            if (t.length >= 7 && i >= 4 && c !== '-') return c;
        }
        return null;
    }
    const memo = new Map();
    function code(w) {
        let k = w.toLowerCase(); if (memo.has(k)) return memo.get(k);
        let c = D.get(k) || null;
        if (!c && /-/.test(k)) { const last = w.split('-').pop(); if (last.length > 1 && /^\p{Lu}/u.test(last)) c = code(last); }
        else if (!c && k.endsWith('s') && D.get(k.slice(0, -1)) === '-') c = '-';      // Russlands, Serbiens
        else if (!c && k.length >= 6) { c = compound(k); if (!c && k.length >= 8) { const s = SFX.find(x => x[0].test(k)); if (s) c = s[1]; } }
        memo.set(k, c); return c;
    }
    // Cümledeki belirleyici hangi cins + hâle izin veriyor? (hâl numaraları: 0-3 tekil, 4-7 çoğul)
    const DET = { der: 'm0 f1 f2 p5', die: 'f0 f3 p4 p7', das: 'n0 n3', dem: 'm2 n2', den: 'm3 p6', des: 'm1 n1', im: 'm2 n2', am: 'm2 n2', vom: 'm2 n2', zum: 'm2 n2', beim: 'm2 n2', ins: 'n3', ans: 'n3', aufs: 'n3', fürs: 'n3', zur: 'f2' };
    const EIN = { '': 'm0 n0 n3', e: 'f0 f3 p4 p7', en: 'm3 p6', em: 'm2 n2', er: 'f1 f2 p5', es: 'm1 n1' }, DIES = { er: 'm0 f1 f2 p5', e: 'f0 f3 p4 p7', es: 'n0 n3', em: 'm2 n2', en: 'm3 p6' };
    function det(w) {
        if (DET[w]) return DET[w];
        let m = /^(ein|kein|mein|dein|sein|ihr|unser|euer|eur)(e|en|em|er|es)?$/.exec(w);
        if (m) return m[1] === 'ein' ? EIN[m[2] || ''].replace(/ p\d/g, '') : EIN[m[2] || ''];
        m = /^(dies|jed|jen|welch|manch|solch)(e|en|em|er|es)$/.exec(w); return m ? DIES[m[2]] : null;
    }
    const PREP_DAT = new Set('von aus bei mit nach seit zu gegenüber in an auf unter über vor hinter neben zwischen'.split(' ')), PREP = new Set([...PREP_DAT, ...'für durch gegen ohne um wegen während trotz statt innerhalb außerhalb'.split(' ')]);
    const clean = t => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/[’'].*$/, '');
    const CAP = /^\p{Lu}/u;
    /* Sözcük dizisi → her sözcük için 'm' | 'f' | 'n' | '' */
    function genders(tokens) {
        const w = tokens.map(clean), out = new Array(w.length).fill('');
        const caps = w.filter(x => x.length > 3), upper = caps.filter(x => x === x.toUpperCase()).length; if (caps.length > 3 && upper / caps.length > .6) return out;   // tamamı büyük harfli başlık
        for (let i = 0; i < w.length; i++) {
            const x = w[i]; if (x.length < 2 || !CAP.test(x) || /\d/.test(x)) continue;
            const k = x.toLowerCase(); if (NEVER.has(k)) continue;
            const prevRaw = i ? tokens[i - 1] : '', start = !i || /[.!?:…]["“”»«')\]]*$/.test(prevRaw) || /^["„“»«‚'(]/.test(tokens[i]) || !w[i - 1];
            const lead = i && !/[,;.!?:)"“”»]$/.test(prevRaw) ? w[i - 1] : '';
            if (start && START.has(k)) continue;
            const nx = w[i + 1] && CAP.test(w[i + 1]) && !/[,;.!?:)"“”»«]$/.test(tokens[i]);
            if (start && ((ADV.test(k) && !/^(kreise|preise|reise|speise|verweise|hinweise|ausweise|beweise)$/.test(k)) || (nx && (ADJ.test(k) || /(e|en|es)$/.test(k))))) continue;
            const c = code(x); if (!c || c === '-') continue;
            if (SUR.has(k) && !(i && /(^(im|am|vom|zum|beim|ins|ans|zur)$)|(e|en|em|er|es|as|in|ein)$/.test(w[i - 1].toLowerCase()) && !CAP.test(w[i - 1]) || i === 1 && det(w[0].toLowerCase()))) continue;
            // "Thomas Müller", "Angela Merkel": tanınmayan / özel addan hemen sonra gelen kelime soyadıdır
            if (!start && CAP.test(lead) && !START.has(lead.toLowerCase()) && !det(lead.toLowerCase())) { const pc = code(lead), gen = /s$/.test(lead) && code(lead.slice(0, -1)) === '-';   // "Serbiens Regierung" soyadı değildir
                if (!gen && (!pc || pc === '-')) continue; if (/^(Herr|Herrn|Frau)$/.test(lead)) continue; }
            if (/^[mfn]$/.test(c)) { out[i] = c; continue; }
            const kind = c[0], opts = [...c.slice(1).matchAll(/([mfn])([0-9a-f]{2})/g)].map(m => [m[1], parseInt(m[2], 16)]);
            if (kind === 'A' && w[i + 1] && CAP.test(w[i + 1]) && !/[,;.!?:]$/.test(tokens[i])) continue;      // "Große Koalition": burada sıfat
            let al = null;
            if (!start || i) for (let j = i - 1; j >= 0 && j >= i - 4; j--) {
                if (/[,;.!?:]$/.test(tokens[j])) break;
                const d = w[j].toLowerCase(), a = det(d); if (a) {
                    const q = j && !/[,;.!?:]$/.test(tokens[j - 1]) ? w[j - 1] : '', ql = q.toLowerCase();
                    al = PREP.has(ql) ? a.replace(/[mfn]0 ?|p4 ?/g, '').trim() : a;            // edatdan sonra yalın hâl olmaz: "von der Leiter" → die
                    if (d === 'der' && PREP_DAT.has(ql)) al = 'f2';
                    else if (d === 'den' && kind === 'A') al = 'm3';
                    else if (d === 'der' && kind === '?') al = CAP.test(q) && j > 1 ? 'f1 p5' : 'm0';
                    break; }
                if (CAP.test(w[j]) || !/(e|en|er|es|em|\d)$/.test(d)) break;
            }
            let hit = [];
            if (al) { const set = al.split(' '); hit = opts.filter(([g, s]) => set.some(q => (q[0] === g || q[0] === 'p') && (s >> +q[1]) & 1)).map(o => o[0]); }
            if (hit.length === 1) out[i] = hit[0];
            else if (/[MFN]/.test(kind) && (!hit.length || hit.includes(kind.toLowerCase()))) out[i] = kind.toLowerCase();
        }
        return out;
    }
    const api = { load: t => { D = parse(t); memo.clear(); }, setMap: m => { D = m; memo.clear(); }, code, compound: w => compound(w, 0), genders };
    if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
    if (root.IS_TV) return;

    /* ---------- Ekran ---------- */
    const $ = id => document.getElementById(id);
    const on = () => { try { return localStorage.getItem('artikelRenk') !== 'kapali'; } catch (e) { return true; } };
    let loading = null;
    const need = () => loading || (loading = fetch('artikel-de.txt?v=1').then(r => { if (!r.ok) throw new Error('sözlük'); return r.text(); }).then(t => api.load(t)).catch(e => { loading = null; throw e; }));
    // Zemin açık mı koyu mu? Yazı renginin parlaklığından anlaşılır (bütün temalarda çalışır)
    function tone(el) { const c = (getComputedStyle(el).color.match(/[\d.]+/g) || [0, 0, 0]).map(Number); el.dataset.ag = c[0] * .299 + c[1] * .587 + c[2] * .114 > 140 ? 'koyu' : 'acik'; }
    function paintSpans(spans) { const g = genders(spans.map(s => s.textContent)); spans.forEach((s, i) => { s.classList.remove('ag-m', 'ag-f', 'ag-n'); if (g[i]) s.classList.add('ag-' + g[i]); }); }
    function paintText(el) {               // düz yazı: yalnızca isimler span içine alınır, metin değişmez
        if (!el || el.children.length || !el.textContent.trim()) return;
        const parts = el.textContent.split(/(\s+)/), words = parts.filter((_, i) => i % 2 === 0), g = genders(words);
        if (!g.some(Boolean)) return;
        const f = document.createDocumentFragment();
        parts.forEach((p, i) => { const k = i % 2 === 0 ? g[i / 2] : ''; if (!k) return f.append(p); const m = p.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u), s = document.createElement('span'); s.className = 'ag-' + k; s.textContent = m[2]; f.append(m[1], s, m[3]); });
        el.replaceChildren(f);
    }
    const german = t => !!(root.detectLang && root.detectLang(t) === 'de');
    function reader() {
        const box = $('fullTextContainer'), rv = $('readerView'); if (!box || !rv) return;
        const ps = [...box.querySelectorAll('.p-text')], isDe = ps.length && german(ps.slice(0, 4).map(p => p.textContent).join(' '));
        const row = legend(); if (row) row.hidden = !isDe;
        if (!isDe) return;
        need().then(() => {
            if (!box.isConnected || !ps[0].isConnected) return;
            ps.forEach(p => { const s = [...p.querySelectorAll('.t-word')]; if (s.length) paintSpans(s); });
            [$('modalTitle'), $('modalDesc')].forEach(e => { if (e && german(e.textContent + ' ' + ps[0].textContent)) paintText(e); });
            tone(rv);
        }).catch(() => {});
    }
    // kart arkası özeti (öğrenme modunda Almanca)
    root.artikelColor = function (sum) {
        const it = [...sum.querySelectorAll('.cb-p, .cb-list > li')]; if (!it.length || !german(it.map(x => x.textContent).join(' '))) return;
        need().then(() => { if (!sum.isConnected) return; it.forEach(li => { if (li.children.length) { const n = li.firstChild; if (n && n.nodeType === 3 && n.nodeValue.trim()) { const s = document.createElement('span'); s.textContent = n.nodeValue; n.replaceWith(s); paintText(s); } } else paintText(li); }); tone(it[0]); sum.dataset.ag = it[0].dataset.ag; }).catch(() => {});
    };
    function legend() {
        let r = $('artikelRow'); const rc = $('readerControls'); if (r || !rc) return r;
        r = document.createElement('div'); r.id = 'artikelRow'; r.className = 'ag-row'; r.dataset.ag = 'acik';
        r.innerHTML = '<span class="ag-k">Artikel renkleri <b class="ag-m">der</b> <b class="ag-f">die</b> <b class="ag-n">das</b></span><button type="button" role="switch"></button>';
        const b = r.lastChild, p = () => { const o = on(); document.documentElement.classList.toggle('ag-on', o); b.textContent = o ? 'Açık' : 'Kapalı'; b.setAttribute('aria-checked', o); b.classList.toggle('on', o); };
        b.onclick = () => { try { localStorage.setItem('artikelRenk', on() ? 'kapali' : 'acik'); } catch (e) {} p(); };
        rc.appendChild(r); p(); return r;
    }
    function init() {
        document.documentElement.classList.toggle('ag-on', on());
        const box = $('fullTextContainer'); if (!box) return;
        let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(reader, 60); }).observe(box, { childList: true });
        const again = () => { const rv = $('readerView'), l = $('artikelRow'); if (rv.dataset.ag) tone(rv); document.querySelectorAll('.cb-sum[data-ag]').forEach(tone); if (l) tone(l); };
        const o = new MutationObserver(() => setTimeout(again, 30)); o.observe($('readerView'), { attributes: true, attributeFilter: ['data-rt'] }); o.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
        const rc = $('readerControls'); if (rc) document.addEventListener('click', e => { if (e.target.closest('.modal-actions')) setTimeout(() => { const l = $('artikelRow'); if (l) tone(l); }, 0); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);

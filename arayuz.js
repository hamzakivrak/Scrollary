/* arayuz.js — Yeni arayüz katmanı (telefon + bilgisayar).
   Haber çekme, yapay zeka, okuma motoru ve TV kodu AYNEN kalır; bu dosya yalnızca görünümü ve gezinmeyi kurar.
   Yalnızca <html class="ui2"> varken çalışır. Ayarlar › Arayüz stili › Klasik seçilirse hiç devreye girmez.
   Simgeler: Lucide (ISC lisansı). */
(function () {
    // Stil değiştirme iki görünümde de çalışmalı
    const root = document.documentElement;
    const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
    window.setUiStyle = function (v) {
        if (window.IS_TV) {     // TV'nin kendi stil anahtarı var; telefon temasına dokunmaz
            if ((v === 'klasik') !== root.classList.contains('tv2')) return;
            set('tvStyle', v === 'klasik' ? 'klasik' : 'yeni'); location.reload(); return;
        }
        if ((v === 'klasik') !== root.classList.contains('ui2')) return;   // zaten bu görünümde
        if (v === 'klasik') {   // eski tema ve yerleşimi geri ver
            set('uiStyle', 'klasik'); set('uiTheme', currentTheme); set('uiLayout', currentLayout);
            set('appTheme', get('uiOldTheme') || 'animated'); set('appLayout', get('uiOldLayout') || 'medium');
        } else {
            set('uiStyle', 'yeni'); set('uiOldTheme', currentTheme); set('uiOldLayout', currentLayout);
            set('appTheme', get('uiTheme') || 'radar'); set('appLayout', get('uiLayout') || 'akis');
        }
        location.reload();
    };
    const styleBtns = () => document.querySelectorAll('#uiStyleBtns .vm-btn').forEach(b => b.classList.toggle('active', (b.dataset.mode === 'yeni') === root.classList.contains(window.IS_TV ? 'tv2' : 'ui2')));
    styleBtns();
    if (window.IS_TV) { root.classList.remove('ui2'); return; }
    if (!root.classList.contains('ui2')) return;

    const IC = {"home":"<path d=\"M15 18h-5\" /><path d=\"M18 14h-8\" /><path d=\"M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2\" /><rect width=\"8\" height=\"4\" x=\"10\" y=\"6\" rx=\"1\" />","search":"<path d=\"m21 21-4.34-4.34\" /><circle cx=\"11\" cy=\"11\" r=\"8\" />","mic":"<path d=\"M12 19v3\" /><path d=\"M19 10v2a7 7 0 0 1-14 0v-2\" /><rect x=\"9\" y=\"2\" width=\"6\" height=\"13\" rx=\"3\" />","save":"<path d=\"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z\" />","saved":"<path d=\"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z\" /><path d=\"m9 10 2 2 4-4\" />","gear":"<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\" /><circle cx=\"12\" cy=\"12\" r=\"3\" />","spark":"<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\" /><path d=\"M20 2v4\" /><path d=\"M22 4h-4\" /><circle cx=\"4\" cy=\"20\" r=\"2\" />","share":"<circle cx=\"18\" cy=\"5\" r=\"3\" /><circle cx=\"6\" cy=\"12\" r=\"3\" /><circle cx=\"18\" cy=\"19\" r=\"3\" /><line x1=\"8.59\" x2=\"15.42\" y1=\"13.51\" y2=\"17.49\" /><line x1=\"15.41\" x2=\"8.59\" y1=\"6.51\" y2=\"10.49\" />","book":"<path d=\"M12 5v16\" /><path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\" />","back":"<path d=\"m12 19-7-7 7-7\" /><path d=\"M19 12H5\" />","ext":"<path d=\"M15 3h6v6\" /><path d=\"M10 14 21 3\" /><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\" />","link":"<path d=\"m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13\" /><path d=\"m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11\" /><path d=\"m9 15 6-6\" />","x":"<path d=\"M18 6 6 18\" /><path d=\"m6 6 12 12\" />","type":"<path d=\"m15 16 2.536-7.328a1.02 1.02 1 0 1 1.928 0L22 16\" /><path d=\"M15.697 14h5.606\" /><path d=\"m2 16 4.039-9.69a.5.5 0 0 1 .923 0L11 16\" /><path d=\"M3.304 13h6.392\" />","help":"<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5\" /><path d=\"M12 17h.01\" />","sound":"<path d=\"M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z\" /><path d=\"M16 9a5 5 0 0 1 0 6\" /><path d=\"M19.364 18.364a9 9 0 0 0 0-12.728\" />","stop":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" />","lang":"<path d=\"m5 8 6 6\" /><path d=\"m4 14 6-6 2-3\" /><path d=\"M2 5h12\" /><path d=\"M7 2h1\" /><path d=\"m22 22-5-10-5 10\" /><path d=\"M14 18h6\" />","grad":"<path d=\"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z\" /><path d=\"M22 10v6\" /><path d=\"M6 12.5V16a6 3 0 0 0 12 0v-3.5\" />","palette":"<path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\" /><circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\" /><circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\" /><circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\" /><circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" />","grid":"<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\" /><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\" /><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\" /><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\" />","device":"<path d=\"M10 14v4\" /><path d=\"M18 5a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h7\" /><path d=\"M7 18h4\" /><rect x=\"15\" y=\"9\" width=\"7\" height=\"12\" rx=\"2\" />","gauge":"<path d=\"m12 14 4-4\" /><path d=\"M3.34 19a10 10 0 1 1 17.32 0\" />","image":"<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\" /><circle cx=\"9\" cy=\"9\" r=\"2\" /><path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\" />","globe":"<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\" /><path d=\"M2 12h20\" />","tap":"<path d=\"M22 14a8 8 0 0 1-8 8\" /><path d=\"M18 11v-1a2 2 0 0 0-2-2 2 2 0 0 0-2 2\" /><path d=\"M14 10V9a2 2 0 0 0-2-2 2 2 0 0 0-2 2v1\" /><path d=\"M10 9.5V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v10\" /><path d=\"M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15\" />","key":"<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\" /><circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" />","user":"<circle cx=\"12\" cy=\"8\" r=\"5\" /><path d=\"M20 21a8 8 0 0 0-16 0\" />","brain":"<path d=\"M12 18V5\" /><path d=\"M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4\" /><path d=\"M17.707 6.294A3 3 0 1 0 12 5a3 3 0 1 0-5.707 1.294\" /><path d=\"M17.996 5.125a4 4 0 0 1 2.526 5.77\" /><path d=\"M18 18a4 4 0 0 0 2-7.465\" /><path d=\"M19.967 17.482a4 4 0 1 1-7.967.517 4 4 0 1 1-7.967-.517\" /><path d=\"M6 18a4 4 0 0 1-2-7.465\" /><path d=\"M6.004 5.125a4 4 0 0 0-2.526 5.77\" />","cloud":"<path d=\"M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9\" />","server":"<rect width=\"20\" height=\"8\" x=\"2\" y=\"2\" rx=\"2\" ry=\"2\" /><rect width=\"20\" height=\"8\" x=\"2\" y=\"14\" rx=\"2\" ry=\"2\" /><line x1=\"6\" x2=\"6.01\" y1=\"6\" y2=\"6\" /><line x1=\"6\" x2=\"6.01\" y1=\"18\" y2=\"18\" />","heart":"<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\" />","info":"<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"M12 16v-4\" /><path d=\"M12 8h.01\" />","down":"<path d=\"m6 9 6 6 6-6\" />","right":"<path d=\"m9 18 6-6-6-6\" />","refresh":"<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\" /><path d=\"M21 3v5h-5\" /><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\" /><path d=\"M8 16H3v5\" />","send":"<path d=\"m5 12 7-7 7 7\" /><path d=\"M12 19V5\" />","filter":"<path d=\"M2 5h20\" /><path d=\"M6 12h12\" /><path d=\"M9 19h6\" />","star":"<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z\" />","plus":"<path d=\"M5 12h14\" /><path d=\"M12 5v14\" />","diag":"<path d=\"M11 2v2\" /><path d=\"M5 2v2\" /><path d=\"M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1\" /><path d=\"M8 15a6 6 0 0 0 12 0v-3\" /><circle cx=\"20\" cy=\"10\" r=\"2\" />","wand":"<path d=\"m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72\" /><path d=\"m14 7 3 3\" /><path d=\"M5 6v4\" /><path d=\"M19 14v4\" /><path d=\"M10 2v2\" /><path d=\"M7 8H3\" /><path d=\"M21 16h-4\" /><path d=\"M11 3H9\" />","up":"<path d=\"m5 12 7-7 7 7\" /><path d=\"M12 19V5\" />","flip":"<path d=\"M9 14 4 9l5-5\" /><path d=\"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11\" />","check":"<path d=\"M20 6 9 17l-5-5\" />","radar":"<path d=\"M19.07 4.93A10 10 0 0 0 6.99 3.34\" /><path d=\"M4 6h.01\" /><path d=\"M2.29 9.62a10 10 0 1 0 19.02-1.27\" /><path d=\"M16.24 7.76a6 6 0 1 0-8.01 8.91\" /><path d=\"M12 18h.01\" /><path d=\"M17.99 11.66a6 6 0 0 1-2.22 5.01\" /><circle cx=\"12\" cy=\"12\" r=\"2\" /><path d=\"m13.41 10.59 5.66-5.66\" />","swipe":"<path d=\"m18 8 4 4-4 4\" /><path d=\"M2 12h20\" /><path d=\"m6 8-4 4 4 4\" />","off":"<path d=\"M12 20h.01\" /><path d=\"M8.5 16.429a5 5 0 0 1 7 0\" /><path d=\"M5 12.859a10 10 0 0 1 5.17-2.69\" /><path d=\"M19 12.859a10 10 0 0 0-2.007-1.523\" /><path d=\"M2 8.82a15 15 0 0 1 4.177-2.643\" /><path d=\"M22 8.82a15 15 0 0 0-11.288-3.764\" /><path d=\"m2 2 20 20\" />"};
    const svg = n => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || '') + '</svg>';
    window.uiNoEmoji = s => noEmoji(s);
    const $ = id => document.getElementById(id);
    const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
    const btn = (cls, icon, label, fn, text) => {
        const b = mk('button', cls, svg(icon) + (text ? '<span>' + text + '</span>' : ''));
        b.type = 'button'; b.setAttribute('aria-label', label); b.title = label;
        b.addEventListener('click', e => { e.stopPropagation(); fn(e, b); });
        return b;
    };
    const noEmoji = s => String(s || '').replace(/^(?:[\p{Extended_Pictographic}\p{Emoji_Component}\u2190-\u2BFF\u{1F1E6}-\u{1F1FF}≣⌕](?<![0-9#*])\s*)+/u, '').trim();

    /* ---------- Metinler ---------- */
    const TXT = {
        TR: { feed: 'Akış', search: 'Ara', voice: 'Sesli', saved: 'Kayıtlar', settings: 'Ayarlar', all: 'Tümü', now: 'Son dakika', hot: 'Gündem', sum: 'Özet', read: 'Oku', save: 'Kaydet', unsave: 'Kayıttan çıkar', share: 'Paylaş',
            savedMsg: 'Kaydedildi', unsavedMsg: 'Kayıtlardan çıkarıldı', hidden: 'Haber gizlendi', undo: 'Geri al', copied: 'Link kopyalandı', show: 'Göster', fresh: n => n + ' yeni haber', results: n => n ? n + ' haberi göster' : 'Eşleşen haber yok', showAll: 'Akışa dön',
            sheet: 'Ara ve filtrele', savedT: 'Kayıtlı haberler', savedE: 'Henüz kayıtlı haber yok', savedH: 'Haberdeki yer imi simgesine dokun; burada saklanır.', none: 'Bu görünümde haber yok', noneH: 'Kaynak ya da konu filtresi haberleri gizliyor olabilir.', clear: 'Filtreleri temizle', off: 'Kaynaklara ulaşılamadı', offH: 'Bağlantını kontrol edip yeniden dene.', retry: 'Yeniden dene',
            showRead: 'Okuduğum haberleri de göster', theme: 'Sayfa rengi', size: 'Yazı boyutu', face: 'Yazı tipi', book: 'Kitap', plain: 'Düz', target: 'Çeviri dili', back: 'Geri', look: 'Yazı ve sayfa ayarları', paste: 'Haber linki yapıştır', open: 'Tarayıcıda aç', ask: 'Haberi özetle ya da soru sor', refresh: 'Haberleri yenile', lang: 'Haber dili', help: 'Kullanım rehberi', gdName: 'Genel' },
        EN: { feed: 'Feed', search: 'Search', voice: 'Voice', saved: 'Saved', settings: 'Settings', all: 'All', now: 'Breaking', hot: 'Trending', sum: 'Summary', read: 'Read', save: 'Save', unsave: 'Remove from saved', share: 'Share',
            savedMsg: 'Saved', unsavedMsg: 'Removed from saved', hidden: 'Story hidden', undo: 'Undo', copied: 'Link copied', show: 'Show', fresh: n => n + ' new stories', results: n => n ? 'Show ' + n + ' stories' : 'No matching stories', showAll: 'Back to feed',
            sheet: 'Search and filter', savedT: 'Saved stories', savedE: 'No saved stories yet', savedH: 'Tap the bookmark on a story to keep it here.', none: 'No stories in this view', noneH: 'A source or topic filter may be hiding them.', clear: 'Clear filters', off: 'Could not reach the sources', offH: 'Check your connection and try again.', retry: 'Try again',
            showRead: 'Also show stories I have read', theme: 'Page color', size: 'Text size', face: 'Typeface', book: 'Book', plain: 'Plain', target: 'Translate to', back: 'Back', look: 'Text and page settings', paste: 'Paste a story link', open: 'Open in browser', ask: 'Summarize or ask about this story', refresh: 'Refresh stories', lang: 'News language', help: 'User guide', gdName: 'General' },
        DE: { feed: 'Feed', search: 'Suche', voice: 'Sprache', saved: 'Gemerkt', settings: 'Optionen', all: 'Alle', now: 'Eilmeldung', hot: 'Im Trend', sum: 'Kurzfassung', read: 'Lesen', save: 'Merken', share: 'Teilen', undo: 'Rückgängig' },
        FR: { feed: 'Fil', search: 'Chercher', voice: 'Voix', saved: 'Gardés', settings: 'Réglages', all: 'Tout', now: 'Direct', hot: 'Tendances', sum: 'Résumé', read: 'Lire', save: 'Garder', share: 'Partager', undo: 'Annuler' },
        ES: { feed: 'Inicio', search: 'Buscar', voice: 'Voz', saved: 'Guardado', settings: 'Ajustes', all: 'Todo', now: 'Última hora', hot: 'Tendencias', sum: 'Resumen', read: 'Leer', save: 'Guardar', share: 'Compartir', undo: 'Deshacer' },
        RU: { feed: 'Лента', search: 'Поиск', voice: 'Голос', saved: 'Архив', settings: 'Опции', all: 'Все', now: 'Срочно', hot: 'В тренде', sum: 'Кратко', read: 'Читать', save: 'Сохранить', share: 'Поделиться', undo: 'Отменить' },
        AR: { feed: 'الأخبار', search: 'بحث', voice: 'صوت', saved: 'المحفوظ', settings: 'الإعدادات', all: 'الكل', now: 'عاجل', hot: 'رائج', sum: 'ملخص', read: 'اقرأ', save: 'حفظ', share: 'مشاركة', undo: 'تراجع' },
        HI: { feed: 'फ़ीड', search: 'खोज', voice: 'आवाज़', saved: 'सहेजे', settings: 'सेटिंग', all: 'सभी', now: 'ताज़ा', hot: 'ट्रेंडिंग', sum: 'सारांश', read: 'पढ़ें', save: 'सहेजें', share: 'साझा करें', undo: 'वापस लें' }
    };
    const t = k => (TXT[currentRegion] || {})[k] || TXT.EN[k];

    /* ---------- Yeni tema ve yerleşim adları ---------- */
    Object.keys(TRANSLATIONS).forEach(k => {
        const tr = k === 'TR', T = TRANSLATIONS[k];
        T.themes = Object.assign({ oto: tr ? 'Telefona göre' : 'Match device', gunduz: tr ? 'Gündüz' : 'Daylight', bulut: tr ? 'Bulut' : 'Cloud', gokyuzu: tr ? 'Gökyüzü' : 'Sky', nane: tr ? 'Nane' : 'Mint', krem: tr ? 'Krem' : 'Cream', seftali: tr ? 'Şeftali' : 'Peach', gul: tr ? 'Gül' : 'Rose', lavanta: tr ? 'Lavanta' : 'Lavender', limon: tr ? 'Limon' : 'Lemon', tas: tr ? 'Taş' : 'Stone', radar: 'Radar' }, T.themes);
        T.layouts = Object.assign({ akis: tr ? 'Gazete' : 'Newspaper' }, T.layouts);
        if (T.cats) T.cats.News = '📰 ' + ((TXT[k] || {}).gdName || (tr ? 'Genel' : noEmoji(T.cats.News)));   // "Gündem" adı çok kaynaklı konulara ait; aynı isim iki sekmede olmasın
    });
    // İlk açılışta bir kez yeni tema/yerleşime geç; eskisi saklanır (Klasik'e dönünce geri gelir)
    let firstRun = false;
    if (!get('ui2Init')) {
        firstRun = true;
        set('uiOldTheme', currentTheme); set('uiOldLayout', currentLayout);
        currentTheme = 'radar'; currentLayout = 'akis';
        set('appTheme', 'radar'); set('appLayout', 'akis'); set('ui2Init', '1'); set('ui2KeepTheme', '1');
    }
    // Buluttaki eski tema, yeni görünümü ilk girişte ezmesin (auth.js sorar)
    window.uiKeepTheme = () => { if (get('ui2KeepTheme') !== '1') return false; set('ui2KeepTheme', '0'); return true; };

    /* ---------- Kısa bildirim (geri alınabilir) ---------- */
    const snack = mk('div', 'ui-snack'); snack.setAttribute('role', 'status'); document.body.appendChild(snack);
    let snackT = 0;
    window.uiSnack = function (msg, act, fn, ms) {
        snack.textContent = '';
        snack.appendChild(mk('span')).textContent = msg;
        if (act) { const b = mk('button'); b.type = 'button'; b.textContent = act; b.onclick = () => { snack.classList.remove('on'); fn(); }; snack.appendChild(b); }
        snack.classList.add('on'); clearTimeout(snackT);
        snackT = setTimeout(() => snack.classList.remove('on'), ms || (act ? 5000 : 2600));
    };
    window.showToastGlobal = function (msg, ms) {
        const m = String(msg).match(/(\d+)\s+Yeni Haber Düştü/);
        if (m) return uiSnack(t('fresh')(m[1]), t('show'), () => handleToastClick(), 6000);
        uiSnack(noEmoji(msg) || String(msg), null, null, ms);
    };

    /* ---------- Üst çubuk + sekmeler ---------- */
    const container = document.querySelector('.container');
    const top = mk('div', 'ui-top');
    const brand = mk('button', 'ui-brand', '<span class="ui-logo"><img src="icon.png" alt=""><i></i></span><b>Scrollary</b><small id="uiScan"></small>');
    brand.type = 'button'; brand.onclick = () => home(true);
    const topActs = mk('div', 'ui-top-acts');
    const langBox = mk('label', 'ui-lang', '<span></span>' + svg('down'));
    const rs = $('regionSelect'); langBox.appendChild(rs);
    topActs.appendChild(langBox);
    topActs.appendChild(btn('ui-ib', 'refresh', t('refresh'), () => refresh()));
    top.append(brand, topActs);
    const tabs = mk('nav', 'ui-tabs'); tabs.id = 'uiTabs';
    const strip = mk('div', 'ui-strip'); tabs.append(strip, mk('i', 'ui-prog'));
    container.prepend(top, tabs);
    const favs = $('wsFavChips');

    function refresh() { if (!isFetchingRefresh) { window.scrollTo({ top: 0, behavior: 'smooth' }); fetchAllRSS(true); } }
    const curTab = () => window.wsActive ? '' : window.sdActive ? '#now' : window.gdActive ? '#hot' : isArchiveView ? '#saved' : 'c:' + currentCategory;
    const catBtn = k => [...document.querySelectorAll('.cat-btn')].find(b => (b.getAttribute('onclick') || '').includes("('" + k + "'"));
    function goCat(k) {
        if (window.wsActive && window.wsExit) wsExit();
        $('searchInput').value = '';
        filterCategory(k, catBtn(k)); window.scrollTo({ top: 0 }); sync();
    }
    function home(fromBrand) {
        closeSheet();
        if (curTab() === 'c:' && !$('searchInput').value) { if (window.scrollY > 60) window.scrollTo({ top: 0, behavior: 'smooth' }); else refresh(); return; }
        goCat('');
    }
    let sig = '';
    function buildTabs() {
        const cats = (TRANSLATIONS[currentRegion] || TRANSLATIONS.EN).cats, have = new Set(RSS_FEEDS.map(f => f.cat));
        const keys = Object.keys(cats).filter(k => k && k !== 'Arşiv' && have.has(k));
        const s = currentRegion + '|' + keys.join();
        if (s === sig) return; sig = s;
        strip.textContent = '';
        const add = (id, label, fn) => { const b = mk('button', 'ui-tab'); b.type = 'button'; b.dataset.t = id; b.textContent = label; b.onclick = fn; strip.appendChild(b); };
        add('c:', t('all'), () => home());
        add('#now', t('now'), () => { if (window.wsActive) wsExit(); if (!window.sdActive) sdToggle(); else goCat(''); sync(); });
        add('#hot', t('hot'), () => { if (window.wsActive) wsExit(); if (!window.gdActive) gdToggle(); else goCat(''); sync(); });
        keys.forEach(k => add('c:' + k, noEmoji(cats[k]), () => goCat(k)));
        if (favs) strip.appendChild(favs);
    }
    let lastTab = null;
    function sync() {
        buildTabs();
        const c = curTab();
        strip.querySelectorAll('.ui-tab').forEach(b => { const on = b.dataset.t === c; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
        const on = strip.querySelector('.ui-tab.on');
        if (on && c !== lastTab) strip.scrollTo({ left: on.offsetLeft - strip.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' });
        lastTab = c;
        nav.querySelectorAll('[data-n]').forEach(b => b.classList.toggle('on', b.dataset.n === (isArchiveView ? 'saved' : 'feed')));
        langBox.firstChild.textContent = currentRegion; rs.title = t('lang'); rs.setAttribute('aria-label', t('lang'));
        savedHead.hidden = !isArchiveView;
        const n = $('uiShow'); if (n) n.textContent = window.wsActive ? t('showAll') : t('results')(filteredArticles.length);
        root.dir = 'ltr';
    }

    /* ---------- Alt gezinme (geniş ekranda sol şerit) ---------- */
    const nav = mk('nav', 'ui-nav');
    const nb = (id, icon, fn) => { const b = btn('ui-nb', icon, t(id), fn, t(id)); b.dataset.k = id; if (id === 'feed' || id === 'saved') b.dataset.n = id; nav.appendChild(b); return b; };
    nb('feed', 'home', () => home());
    nb('search', 'search', () => openSheet('search'));
    const mic = $('micFab'); if (mic) { mic.innerHTML = svg('mic'); mic.setAttribute('aria-label', t('voice')); mic.title = t('voice'); nav.appendChild(mic); }
    nb('saved', 'save', () => { closeSheet(); if (window.wsActive) wsExit(); filterCategory('Arşiv', catBtn('Arşiv')); window.scrollTo({ top: 0 }); sync(); });
    nb('settings', 'gear', () => { closeSheet(); openModalSafe('settingsModal'); vals(); });
    document.body.appendChild(nav);
    const savedHead = mk('h2', 'ui-h'); savedHead.hidden = true;
    $('newsGrid').before(savedHead);

    /* ---------- Ara / filtrele sayfası ---------- */
    const cw = $('controlsWrapper');
    const isOpen = () => !cw.classList.contains('collapsed');
    function openSheet(tab) { switchControlTab(tab); if (!isOpen()) toggleControls(); if (tab === 'search') setTimeout(() => $('searchInput').focus({ preventScroll: true }), 60); sync(); }
    function closeSheet() { if (isOpen()) toggleControls(); }
    new MutationObserver(() => { const o = isOpen(); if (document.body.classList.contains('ui-sheet') !== o) { document.body.classList.toggle('ui-sheet', o); if (!o) document.activeElement && document.activeElement.blur && document.activeElement.blur(); } }).observe(cw, { attributes: true, attributeFilter: ['class'] });
    const show = mk('button', 'ui-show'); show.type = 'button'; show.id = 'uiShow'; show.onclick = () => { if (window.wsActive) wsExit(); closeSheet(); window.scrollTo({ top: 0 }); };
    cw.appendChild(show);
    const si = $('searchInput'); si.setAttribute('enterkeyhint', 'search'); si.setAttribute('type', 'search');
    // Tarama ilerlemesi: "6/12" → ince çizgi + logodaki radar
    const fb = $('fetchBtn');
    if (fb) new MutationObserver(() => {
        const m = fb.textContent.match(/(\d+)\/(\d+)/), busy = isFetchingRefresh && !!m && m[1] !== m[2];
        root.classList.toggle('ui-scan', busy);
        tabs.style.setProperty('--p', busy ? m[1] / m[2] : 0);
        $('uiScan').textContent = busy ? m[1] + '/' + m[2] : '';
    }).observe(fb, { childList: true, characterData: true, subtree: true });

    /* ---------- Kartlar ---------- */
    const isSaved = art => archivedArticles.some(a => a.link === art.link);
    const paintSave = (b, on) => { b.innerHTML = svg(on ? 'saved' : 'save'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.title = t(on ? 'unsave' : 'save'); b.setAttribute('aria-label', b.title); };
    function repaintSaved(link) { document.querySelectorAll('.uc-save').forEach(b => { if (b._art && b._art.link === link) paintSave(b, isSaved(b._art)); }); if (rdSave && rdArt) paintSave(rdSave, isSaved(rdArt)); }
    function toggleSave(art) {
        const was = isSaved(art);
        const flip = on => {
            if (on) { if (!isSaved(art)) archivedArticles.push(art); } else archivedArticles = archivedArticles.filter(a => a.link !== art.link);
            set('archivedArticlesList', JSON.stringify(archivedArticles)); syncToCloud(); repaintSaved(art.link);
            if (isArchiveView && !modalOpen()) handleSearch(true);
        };
        flip(!was); uiSnack(t(was ? 'unsavedMsg' : 'savedMsg'), t('undo'), () => flip(was));
    }
    async function share(art) {
        const url = realLinkOf(art);
        if (navigator.share) { try { await navigator.share({ title: art.title, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
        try { await navigator.clipboard.writeText(url); }
        catch (e) { const i = mk('textarea'); i.value = url; i.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); } catch (x) {} i.remove(); }
        uiSnack(t('copied'));
    }
    function ago(d) {
        const min = Math.round((Date.now() - new Date(d).getTime()) / 60000), lg = { TR: 'tr', EN: 'en', DE: 'de', FR: 'fr', ES: 'es', RU: 'ru', AR: 'ar', HI: 'hi' }[currentRegion] || 'en';
        if (!isFinite(min)) return '';
        if (currentRegion === 'TR') return min < 1 ? 'şimdi' : min < 60 ? min + ' dk önce' : min < 1440 ? Math.floor(min / 60) + ' sa önce' : min < 2880 ? 'dün' : new Date(d).toLocaleDateString('tr', { day: 'numeric', month: 'short' });
        try { const f = new Intl.RelativeTimeFormat(lg, { numeric: 'auto', style: 'short' }); return min < 60 ? f.format(-Math.max(0, min), 'minute') : min < 1440 ? f.format(-Math.floor(min / 60), 'hour') : min < 10080 ? f.format(-Math.floor(min / 1440), 'day') : new Date(d).toLocaleDateString(lg, { day: 'numeric', month: 'short' }); } catch (e) { return new Date(d).toLocaleTimeString(); }
    }
    // ui.js her kartı kurunca çağırır: kaynak + zaman üstte, başlık, altta açık eylemler
    window.uiCardHook = function (w, art) {
        const c = w.querySelector('.news-content'), meta = c && c.querySelector('.meta'), badge = w.querySelector('.source-badge');
        if (!c || !meta || !badge) return;
        badge.textContent = art.source;
        const bl = w.querySelector('.swipe-bg-left'), br = w.querySelector('.swipe-bg-right'); if (bl) bl.textContent = t('save'); if (br) br.textContent = noEmoji(br.textContent);
        const time = meta.querySelector('span'); if (time && !window.sdActive) time.textContent = ago(art.date); else if (time) time.textContent = noEmoji(time.textContent);
        if (time) time.classList.add('uc-time');
        meta.prepend(badge); c.prepend(meta);
        const act = mk('div', 'uc-act');
        const s = btn('uc-ib uc-save', 'save', t('save'), () => toggleSave(art)); s._art = art; paintSave(s, isSaved(art));
        act.append(btn('uc-t', 'spark', t('sum'), () => cardFlipToggle(w, art), t('sum')), btn('uc-t', 'book', t('read'), () => runTapAction(art, 'last', w), t('read')), s, btn('uc-ib', 'share', t('share'), () => share(art)));
        c.appendChild(act);
        const card = w.querySelector('.news-card'); card.tabIndex = 0; card.setAttribute('aria-label', art.title);
        card.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === card) runTapAction(art, 'last', w); });
    };
    // Kaydırarak gizleme / kaydetme geri alınabilir (ui.js çağırır)
    window.uiSwiped = function (link, w, kind) {
        repaintSaved(link);
        const card = w.querySelector('.news-card');
        uiSnack(t(kind === 'save' ? 'savedMsg' : 'hidden'), t('undo'), () => {
            if (kind === 'save') { archivedArticles = archivedArticles.filter(a => a.link !== link); set('archivedArticlesList', JSON.stringify(archivedArticles)); }
            else { readArticles = readArticles.filter(l => l !== link); set('readArticlesList', JSON.stringify(readArticles)); }
            syncToCloud(); repaintSaved(link); w.style.display = ''; if (card) { card.style.transform = 'translateX(0px)'; card.classList.remove('read-article'); }
        });
    };

    /* ---------- Sağa sola kaydırma: varsayılan sekme değiştirir; ayardan "kaydet / gizle" seçilebilir ---------- */
    window.uiSwipeTabs = () => get('uiSwipe') !== 'kart';   // ui.js sorar: true ise kart kaydırma devre dışı
    const paintSwipe = () => document.querySelectorAll('#uiSwipeBtns .vm-btn').forEach(b => b.classList.toggle('active', (b.dataset.mode === 'sekme') === uiSwipeTabs()));
    window.setUiSwipe = m => { set('uiSwipe', m === 'kart' ? 'kart' : 'sekme'); paintSwipe(); guideFor = ''; labels(); };
    (function () {
        const g = $('newsGrid'); let x0 = 0, y0 = 0, dx = 0, on = false, lock = false, t0 = 0;
        const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
        const put = (x, ms, o) => { g.style.transition = ms ? 'transform ' + ms + 'ms ease-out, opacity ' + ms + 'ms' : 'none'; g.style.transform = x ? 'translateX(' + x + 'px)' : ''; g.style.opacity = o == null ? '' : o; };
        const next = dir => { const all = [...strip.querySelectorAll('.ui-tab')], i = all.findIndex(b => b.classList.contains('on')); return i < 0 ? null : all[i + dir] || null; };
        g.addEventListener('touchstart', e => {
            on = uiSwipeTabs() && e.touches.length === 1 && !isArchiveView && !window.wsActive && !e.target.closest('input, textarea, .gd-list, .cb-chat, .gr-tblwrap');
            if (!on) return;
            x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; lock = false; t0 = Date.now();
        }, { passive: true });
        g.addEventListener('touchmove', e => {
            if (!on) return;
            if (e.touches.length > 1) { on = false; put(0, 150); return; }
            const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
            if (!lock) {
                if (Math.abs(my) > 10 && Math.abs(my) >= Math.abs(mx)) { on = false; return; }      // dikey kaydırma
                if (Math.abs(mx) < 14 || Math.abs(mx) < Math.abs(my) * 1.4) return;
                const sel = window.getSelection && String(getSelection()); if (sel) { on = false; return; }   // metin seçiliyor
                lock = true;
            }
            touchStartY = 0; pullDistance = 0;                                                     // aynı hareket yenilemeyi tetiklemesin
            dx = mx; put(next(dx < 0 ? 1 : -1) ? dx * .6 : dx * .15, 0, 1 - Math.min(.35, Math.abs(dx) / 700));
        }, { passive: true });
        const end = cancel => {
            if (!on || !lock) { on = false; return; }
            on = lock = false;
            const dir = dx < 0 ? 1 : -1, b = next(dir), go = !cancel && b && (Math.abs(dx) > 70 || (Math.abs(dx) > 35 && Date.now() - t0 < 250));
            if (!go) { put(0, 180); return; }
            const w = calm() ? 0 : 60; b.click();
            put(dir * w, 0, .3); void g.offsetWidth; put(0, 200, 1); setTimeout(() => put(0, 0), 230);
        };
        g.addEventListener('touchend', () => end(false)); g.addEventListener('touchcancel', () => end(true));
    })();

    /* ---------- Boş ve yükleniyor ekranları ---------- */
    const SKEL = '<div class="ui-skel"><i></i><b></b><b></b><b class="k"></b></div>' + '<div class="ui-skel row"><b></b><b></b><b class="k"></b><i></i></div>'.repeat(4);
    function emptyState() {
        const g = $('newsGrid');
        if (!g.querySelector(':scope > .status-msg') || filteredArticles.length) return;
        if (isFetchingRefresh && !isArchiveView && !window.wsActive && !allArticles.length) { g.innerHTML = SKEL; return; }
        if (window.wsActive || window.sdActive || window.gdActive) { const e = g.querySelector('.status-msg > div'); if (e) e.innerHTML = svg('radar'); return; }
        const q = si.value.trim(), box = mk('div', 'ui-empty'), noNet = !allArticles.length && !isArchiveView;
        box.innerHTML = svg(isArchiveView ? 'save' : noNet ? 'off' : 'radar') + '<h3></h3><p></p>';
        box.children[1].textContent = isArchiveView ? t('savedE') : noNet ? t('off') : t('none');
        box.children[2].textContent = isArchiveView ? t('savedH') : noNet ? t('offH') : t('noneH');
        const add = (label, fn, cls) => { const b = mk('button', 'ui-pill ' + (cls || '')); b.type = 'button'; b.textContent = label; b.onclick = fn; box.appendChild(b); };
        if (q && !isArchiveView) add('“' + q + '” · ' + (currentRegion === 'TR' ? "web'de ara" : 'search the web'), e => wsSearchFromBox(e));
        if (isArchiveView) add(t('showAll'), () => goCat(''));
        else if (noNet) add(t('retry'), refresh);
        else add(t('clear'), () => { si.value = ''; activeSources = RSS_FEEDS.map(f => f.name); saveActiveSources(); renderChips(); goCat(''); }, q ? 'sub' : '');
        g.replaceChildren(box);
    }
    const after = (name, fn) => { const o = window[name]; if (typeof o === 'function') window[name] = function () { const r = o.apply(this, arguments); try { fn.apply(this, arguments); } catch (e) { console.error(e); } return r; }; };
    after('openModalSafe', id => { if (id === 'settingsModal') vals(); });
    after('cardFlipToggle', w => { if (w) w.querySelectorAll('.cb-actions button').forEach(b => { b.textContent = noEmoji(b.textContent); }); });
    after('gramOpen', () => { document.querySelectorAll('#gramSheet .gr-title, #gramSheet .gr-flabel, #gramSheet .gr-chip').forEach(e => { if (!e.children.length) { const x = noEmoji(e.textContent); if (x !== e.textContent) e.textContent = x; } }); });
    after('handleSearch', () => { emptyState(); sync(); document.querySelectorAll('.sd-bar-info b, .ws-info b').forEach(e => { const x = noEmoji(e.textContent); if (x !== e.textContent) e.textContent = x; }); });
    after('fetchAllRSS', () => { if (!$('newsGrid').querySelector('.swipe-wrapper')) emptyState(); });
    after('applyTranslations', () => { sig = ''; labels(); if (window.gdRefreshLabels) gdRefreshLabels(); sync(); });
    after('loadCustomFeeds', sync);
    after('wsRender', () => { emptyState(); sync(); });
    if ($('newsGrid').querySelector('.status-msg')) $('newsGrid').innerHTML = SKEL;

    /* ---------- Okuma ekranı ---------- */
    const modal = $('newsModal'), body = $('modalBodyArea');
    const modalOpen = () => modal.style.display === 'flex';
    let rdArt = null, rdSave = null;
    function buildReader() {
        const row = modal.querySelector('.modal-top-row'), acts = row.querySelector('.modal-actions');
        row.prepend(btn('ui-ib ui-back', 'back', t('back'), () => closeModalSafe('newsModal')));
        const ext = $('modalLinkExt'); ext.innerHTML = svg('ext'); ext.title = t('open'); ext.setAttribute('aria-label', t('open'));
        const paste = $('modalPasteBtn'); if (paste) { paste.innerHTML = svg('link'); paste.title = t('paste'); }
        rdSave = btn('btn-icon', 'save', t('save'), () => rdArt && toggleSave(rdArt));
        const aa = btn('btn-icon', 'type', t('look'), () => { panel.hidden = !panel.hidden; aa.classList.toggle('on', !panel.hidden); });
        acts.prepend(aa, rdSave, btn('btn-icon', 'share', t('share'), () => rdArt && share(rdArt)));
        const panel = mk('div', 'ui-aa'); panel.hidden = true;
        const rc = $('readerControls'); panel.appendChild(rc);
        const face = mk('div', 'ui-face', '<span></span><button type="button" data-f="kitap"></button><button type="button" data-f="duz"></button>');
        rc.appendChild(face);
        const paintFace = () => { const f = get('uiReaderFace') === 'duz' ? 'duz' : 'kitap'; root.dataset.face = f; face.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.f === f)); };
        face.addEventListener('click', e => { const f = e.target.dataset.f; if (f) { set('uiReaderFace', f); paintFace(); } });
        paintFace();
        modal.querySelector('.modal-header').appendChild(panel);
        const bar = mk('i', 'ui-read'); modal.querySelector('.modal-header').after(bar);
        const closeAa = () => { panel.hidden = true; aa.classList.remove('on'); };
        body.addEventListener('pointerdown', closeAa, { passive: true });
        body.addEventListener('scroll', () => { const h = body.scrollHeight - body.clientHeight; bar.style.transform = 'scaleX(' + (h > 40 && $('readerView').style.display !== 'none' ? Math.min(1, body.scrollTop / h) : 0) + ')'; }, { passive: true });
        $('modalTitle').after(mk('div', 'ui-rmeta', '<b></b><span></span>'));
        $('aiFab').innerHTML = svg('spark'); $('aiFab').title = t('ask'); $('aiFab').setAttribute('aria-label', t('ask'));
        const o = window.openModal;
        window.openModal = function (art) {
            rdArt = art; closeAa(); bar.style.transform = 'scaleX(0)'; paintSave(rdSave, isSaved(art));
            const r = o.apply(this, arguments);
            const m = modal.querySelector('.ui-rmeta'); m.children[0].textContent = art.source; m.children[1].textContent = ago(art.date);
            labels(); return r;
        };
    }

    /* ---------- Ayarlar ---------- */
    const SET_IC = { gorunum: ['wand', 'palette', 'grid', 'device', 'gauge', 'image'], okuma: ['lang', 'tap', 'swipe', 'mic'], anahtar: ['user', 'key', 'brain', 'server', 'cloud', 'diag'], destek: ['heart', 'info'] };
    const TAB_IC = { gorunum: 'palette', okuma: 'book', anahtar: 'key', destek: 'info' };
    const SW = { radar: ['#0a162f', '#f0386b', '#4aa3ff'], gunduz: ['#ffffff', '#d11a54', '#1f6fe0'], bulut: ['#e8edf4', '#c2184f', '#1a5bb5'], gokyuzu: ['#dcebf9', '#0a62ad', '#a8324a'], nane: ['#def0e6', '#0d7146', '#1b5fae'], krem: ['#f8f0dc', '#a63a12', '#1d5f86'], seftali: ['#fde6d6', '#b8380f', '#7a3aa0'], gul: ['#fae3e9', '#b81e52', '#6f3fb0'], lavanta: ['#e9e4f8', '#6a3cc0', '#a82d6d'], limon: ['#faf4bf', '#8a4b00', '#1c6470'], tas: ['#e6e4df', '#20605f', '#a13a1c'], oto: ['linear-gradient(105deg,#fff 50%,#0a162f 50%)', '#f0386b', '#4aa3ff'], default: ['#0f172a', '#e11d48', '#3b82f6'], glass: ['#111a30', '#e11d48', '#8fb7ff'], metallic: ['#232323', '#e11d48', '#9a9a9a'], hologram: ['#1b1742', '#ff0080', '#00e5ff'], animated: ['#101a36', '#e11d48', '#9333ea'], cyber: ['#101014', '#ff2bd6', '#00f0ff'], amoled: ['#000', '#e11d48', '#3b82f6'], ocean: ['#06223b', '#0ea5e9', '#2dd4bf'], forest: ['#0d2116', '#22c55e', '#a3e635'], sunset: ['#2a121d', '#f97316', '#f472b6'], royal: ['#1a1238', '#8b5cf6', '#e879f9'] };
    function vals() {
        document.querySelectorAll('#settingsModal .setting-item').forEach(d => {
            const v = d.querySelector('.us-val'); if (!v) return;
            const a = d.querySelector('.setting-detail .view-btn.active'), s = d.querySelector('.setting-detail select');
            v.textContent = a ? noEmoji(a.textContent) : s && s.options.length ? noEmoji((s.selectedOptions[0] || s.options[0]).textContent).split(/[(:]/)[0].trim() : '';
        });
    }
    function buildSettings() {
        const tr = currentRegion === 'TR', sw = mk('details', 'setting-item', '<summary></summary><div class="setting-detail"><div class="view-controls" id="uiSwipeBtns"><button type="button" class="view-btn vm-btn" data-mode="sekme" onclick="setUiSwipe(\'sekme\')"></button><button type="button" class="view-btn vm-btn" data-mode="kart" onclick="setUiSwipe(\'kart\')"></button></div><p style="color:var(--text-muted);margin:0"></p></div>');
        sw.querySelector('summary').textContent = tr ? 'Sağa Sola Kaydırma' : 'Swipe Left or Right';
        const sb = sw.querySelectorAll('button'); sb[0].textContent = tr ? 'Sekme değiştir' : 'Switch tabs'; sb[1].textContent = tr ? 'Kaydet ya da gizle' : 'Save or hide';
        sw.querySelector('p').textContent = tr ? 'Sekme değiştir: Tümü, Son dakika, Gündem ve konular arasında geçer. Kaydet ya da gizle: haberi sağa çekince kaydeder, sola çekince gizler.' : 'Switch tabs moves between All, Breaking, Trending and topics. Save or hide: swipe a story right to save it, left to hide it.';
        const tapItem = $('tapPref_single').closest('.setting-item'); tapItem.after(sw); paintSwipe();
        document.querySelectorAll('.set-pane').forEach(p => p.querySelectorAll('.setting-item > summary').forEach((s, i) => {
            const label = s.textContent, key = s.dataset.i18n; s.removeAttribute('data-i18n'); s.textContent = '';
            s.innerHTML = svg((SET_IC[p.dataset.pane] || [])[i] || 'gear') + '<span class="us-name"></span><span class="us-val"></span>' + svg('down');
            const n = s.children[1]; n.textContent = noEmoji(label); if (key) { n.dataset.i18n = key; n.dataset.strip = '1'; }
        }));
        document.querySelectorAll('.set-tab-btn').forEach(b => { b.innerHTML = svg(TAB_IC[b.dataset.tab] || 'gear') + '<span>' + noEmoji(b.textContent) + '</span>'; });
        $('settingsModal').addEventListener('click', () => setTimeout(vals, 0)); $('settingsModal').addEventListener('change', () => setTimeout(vals, 0));
        const head = document.querySelector('#settingsModal .modal-top-row');
        head.insertBefore(btn('ui-ib', 'help', t('help'), () => { closeModalSafe('settingsModal'); setTimeout(() => openModalSafe('guideModal'), 120); }), head.lastElementChild);
        // Doldurulmamış örnek ödeme bilgileri gösterilmesin (gerçek link yazılınca kendiliğinden görünür)
        document.querySelectorAll('#supportSection a[href*="SENIN_LINKIN"]').forEach(a => { a.hidden = true; a.style.display = 'none'; });
        const pp = $('paparaInput'); if (pp && /1234567890/.test(pp.value)) pp.parentElement.style.display = 'none';
        if (![...document.querySelectorAll('#supportSection a[target]')].some(a => !a.hidden) && pp && pp.parentElement.style.display === 'none') { const d = document.querySelector('#supportSection .setting-detail'); [0, 1, 2].forEach(i => { d.children[i].style.display = 'none'; }); const hr = d.querySelector('hr'); if (hr) hr.style.display = 'none'; const sm = document.querySelector('#supportSection .us-name'); if (sm) sm.textContent = currentRegion === 'TR' ? 'Geri bildirim' : 'Feedback'; }
        document.querySelectorAll('.modal-top-row h3, #voiceTitle').forEach(h => { h.dataset.strip = '1'; h.textContent = noEmoji(h.textContent); });
        document.querySelectorAll('.btn-close').forEach(b => { b.innerHTML = svg('x'); });
    }
    function buildGuide() {
        const G = currentRegion === 'TR' ? [
            ['Haber akışı', [['tap', 'Karta dokun', 'Kart döner; arkasında özet ve soru kutusu çıkar.'], ['book', 'Oku ya da çift dokun', 'Haber reklamsız okuma ekranında açılır.'], uiSwipeTabs() ? ['swipe', 'Sağa sola kaydır', 'Tümü, Son dakika, Gündem ve konular arasında geçersin. Ayarlardan "Kaydet ya da gizle" olarak değiştirebilirsin.'] : ['swipe', 'Sağa kaydır: kaydet, sola kaydır: gizle', 'Yanlış yaparsan alttaki "Geri al" yeter.'], ['refresh', 'Ekranı aşağı çek', 'Yeni haberler taranır. "Akış" düğmesi de en başa döndürür.']]],
            ['Haber bulma', [['radar', 'Son dakika', 'Son saatlerin haberleri, tekrarlar elenmiş olarak.'], ['home', 'Gündem', 'Birden çok kaynağın aynı anda yazdığı konular.'], ['search', 'Ara', "Akışta ve web'de ara, konu ya da kaynağa göre süz, yeni kaynak ekle."]]],
            ['Okuma ekranı', [['type', 'Aa', 'Yazı boyutu, yazı tipi ve sayfa rengi.'], ['lang', 'Dil öğrenme', 'Paragraf sonundan çevir, dinle ya da dilbilgisi sor. Kelimeye dokunup da sorabilirsin.'], ['spark', 'Yıldız düğmesi', 'Haberi özetletir, soru sordurur.'], ['link', 'Link yapıştır', 'Açılmayan haberin linkini kopyalayıp burada okuma modunda aç.']]],
            ['Ayarlar', [['globe', 'Kendi dilinde oku', 'Okuma ve dil bölümünden ana dilini seç; yabancı haberler çevrilir.'], ['wand', 'Arayüz stili', 'Eski görünüme istediğin an dönebilirsin.']]]
        ] : [
            ['Feed', [['tap', 'Tap a card', 'It flips to show a summary and a question box.'], ['book', 'Read, or double tap', 'Opens the story in the ad-free reader.'], uiSwipeTabs() ? ['swipe', 'Swipe left or right', 'Moves between tabs. You can change this to save or hide in settings.'] : ['swipe', 'Swipe right to save, left to hide', 'Undo appears at the bottom.'], ['refresh', 'Pull down', 'Scans for new stories.']]],
            ['Finding stories', [['radar', 'Breaking', 'The last few hours, repeats removed.'], ['home', 'Trending', 'Topics several sources are covering.'], ['search', 'Search', 'Search the feed or the web, filter, add sources.']]],
            ['Reader', [['type', 'Aa', 'Text size, typeface and page color.'], ['lang', 'Language learning', 'Translate, listen or ask about grammar after each paragraph.'], ['spark', 'Sparkle button', 'Summarize or ask questions.'], ['link', 'Paste a link', 'Open any story link in the reader.']]]
        ];
        const b = document.querySelector('#guideModal .modal-body'); b.className = 'modal-body ui-guide'; b.textContent = '';
        G.forEach(([h, items]) => { const s = mk('section', '', '<h4></h4>'); s.firstChild.textContent = h; items.forEach(([i, a, d]) => { const r = mk('div', 'ug', svg(i) + '<div><b></b><p></p></div>'); r.querySelector('b').textContent = a; r.querySelector('p').textContent = d; s.appendChild(r); }); b.appendChild(s); });
    }

    /* ---------- Dil değişince yazılar ---------- */
    let guideFor = '';
    function labels() {
        ['tabBtn_search', 'tabBtn_filter', 'tabBtn_add', 'tabReader', 'tabWeb', 'catTitle', 'sourceTitle', 'hideReadText'].forEach(id => { const e = $(id); if (e) e.textContent = noEmoji(e.textContent); });
        document.querySelectorAll('[data-strip]').forEach(e => { const s = noEmoji(e.textContent); if (s !== e.textContent) e.textContent = s; });
        const st = $('sourceTitle'); if (st) st.textContent = st.textContent.replace(/\s*\(.*\)$/, '');
        const mt = $('menuTitle'); if (mt) mt.textContent = t('sheet');
        ['hideReadText'].concat([]).forEach(id => { const e = $(id); if (e) e.textContent = t('showRead'); });   // kutu işaretlenince okunanlar GÖSTERİLİYOR; eski etiket tersini söylüyordu
        const hp = document.querySelector('[data-i18n="hideReadPopup"]'); if (hp) hp.textContent = t('showRead');
        savedHead.textContent = t('savedT');
        nav.querySelectorAll('[data-k]').forEach(b => { const s = t(b.dataset.k); b.lastElementChild.textContent = s; b.title = s; b.setAttribute('aria-label', s); });
        const tw = $('themeBtnsWrapper');
        if (tw && !tw.querySelector('.ui-thh')) [['gunduz', 'Açık temalar', 'Light themes'], ['radar', 'Koyu temalar', 'Dark themes']].forEach(([k, a, b]) => {
            const at = [...tw.querySelectorAll('.theme-btn')].find(x => (x.getAttribute('onclick') || '').includes("'" + k + "'"));
            if (at) { const h = mk('div', 'ui-thh'); h.textContent = currentRegion === 'TR' ? a : b; at.before(h); }
        });
        document.querySelectorAll('.rt-dot[data-rt="gece"]').forEach(d => { d.title = currentRegion === 'TR' ? 'Uygulama temasıyla aynı' : 'Same as app theme'; d.setAttribute('aria-label', d.title); });
        document.querySelectorAll('.theme-btn').forEach(b => {
            const k = ((b.getAttribute('onclick') || '').match(/'(\w+)'/) || [])[1], c = SW[k] || SW.default; if (b.querySelector('.sw')) return;
            b.innerHTML = '<span class="sw" style="--a:' + c[0] + ';--b:' + c[1] + ';--c:' + c[2] + '"></span><span></span>'; b.lastChild.textContent = noEmoji(TRANSLATIONS[currentRegion].themes[k]);
        });
        document.querySelectorAll('#layoutBtnsWrapper .view-btn, #viewModeBtns .view-btn, #perfModeBtns .view-btn, #cardPhotoBtns .view-btn, .cat-btn').forEach(b => { b.textContent = noEmoji(b.textContent); });
        const f = $('fontCtl'), L = (el, k) => { if (el && el.dataset.l !== t(k)) el.dataset.l = t(k); };
        if (f) { L(f.querySelector('.rt-dots'), 'theme'); L(f, 'size'); }
        const face = document.querySelector('.ui-face'); if (face) { face.children[0].textContent = t('face'); face.children[1].textContent = t('book'); face.children[2].textContent = t('plain'); }
        const tl = document.querySelector('#readerControls > div:first-child > span'); if (tl) tl.textContent = t('target');
        cleanStatic();
        if (guideFor !== currentRegion) { guideFor = currentRegion; buildGuide(); }
    }

    // Telefonun açık/koyu ayarı değişince "Telefona göre" teması uyum sağlasın
    try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (currentTheme === 'oto') changeTheme('oto'); }); } catch (e) {}

    // Paragraf araçlarındaki emojiler yerine aynı simge ailesi
    const mask = n => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + IC[n] + '</svg>') + '")';
    document.head.appendChild(mk('style', '', 'html.ui2{' + ['sound', 'stop', 'lang', 'grad', 'x', 'send', 'down', 'search', 'image'].map(n => '--ic-' + n + ':' + mask(n)).join(';') + '}'));

    // Menüdeki sabit yazıların başındaki emojiler
    function cleanStatic() {
        document.querySelectorAll('#linkPasteBar button:not(#linkPasteX), #aiInlineResult > div:first-child :is(span, a), #pane_add div, #pane_search button, #pane_add button, .setting-detail :is(h4, button, label, option, div, p)').forEach(e => { const n = e.firstChild; if (n && n.nodeType === 3 && n.nodeValue.trim()) { const s = noEmoji(n.nodeValue); if (s && s !== n.nodeValue.trim()) n.nodeValue = s + ' '; } });
    }
    function init() {
        buildReader(); buildSettings(); cleanStatic(); labels(); sync(); styleBtns();
        if (firstRun) setTimeout(() => { if (!modalOpen()) uiSnack(currentRegion === 'TR' ? 'Yeni görünüme hoş geldin' : 'Welcome to the new look', currentRegion === 'TR' ? 'Rehberi aç' : 'Open guide', () => openModalSafe('guideModal'), 9000); }, 2500);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0)); else init();
})();

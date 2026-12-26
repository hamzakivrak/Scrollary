// sw.js v30 — ağ öncelikli: güncellemeler anında gelir, internet yoksa önbellekten açılır
const CACHE = 'scrollary-shell-v93';
const SHELL = ['./', './index.html', './style.css', './arayuz.css', './arayuz.js', './artikel.js', './artikel.css', './tvarayuz.css', './tvarayuz.js', './fonts/schibsted-grotesk-latin-wght-normal.woff2', './fonts/schibsted-grotesk-latin-ext-wght-normal.woff2', './fonts/literata-latin-wght-normal.woff2', './fonts/literata-latin-ext-wght-normal.woff2', './config.js', './auth.js', './api.js', './ai.js', './ui.js', './kartfoto.js', './native-voice.js', './websearch.js', './kartcevir.js', './anadil.js', './dilbilgisi.js', './linkyapistir.js', './native-page.js', './ozet-yerel.js', './sondakika.js', './gundem.js', './reader.js', './ghsync.js', './sesli-asistan.js', './manifest.json', './icon.png', './splash.png'];

self.addEventListener('install', e => {
    self.skipWaiting();
    // Tek dosya 404 verse bile kurulum bozulmasın (eski sürümde script.js yoktu ve SW hiç kurulamıyordu)
    e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))));
});

self.addEventListener('activate', e => {
    e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return; // RSS, proxy, Firebase vb. dokunulmaz
    e.respondWith(networkFirst(req));
});

async function networkFirst(req) {
    const cache = await caches.open(CACHE);
    try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4000);
        const res = await fetch(req, { signal: ctrl.signal, cache: 'no-cache' });
        clearTimeout(timer);
        if (res.ok) cache.put(req, res.clone());
        return res;
    } catch (err) {
        return (await cache.match(req, { ignoreSearch: true })) ||
               (req.mode === 'navigate' ? await cache.match('./index.html') : Response.error());
    }
}

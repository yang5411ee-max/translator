// Offline support for 擴視機.
// The page itself: take the newest copy when the network answers quickly, otherwise the copy saved on the phone.
// Everything else (icons, manifest, small scripts): answer from the saved copy at once and refresh it in the background.
// The recognition models (ocr/*.onnx, *.wasm, dict.txt, about 33 MB): downloaded the first time someone asks for
// 唸出來, then kept for good in their own cache and never fetched again. A changed model gets a new file name.
const CACHE = 'kuoshiji-v3';
const BIG = 'kuoshiji-ocr-1';
const FILES = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
const OFFLINE = () => new Response('離線中，而且這個檔案還沒有存到手機。', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('kuoshiji-') && k !== CACHE && k !== BIG).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const key = url.origin + url.pathname;          // one saved copy per file, whatever is after the "?"
  const isPage = req.mode === 'navigate';
  if (/\/ocr\/[^/]+\.(onnx|wasm|txt)$/.test(url.pathname)) {
    e.respondWith((async () => {
      const cache = await caches.open(BIG);
      const saved = await cache.match(key);
      if (saved) return saved;
      const res = await fetch(key);
      if (res && res.ok) e.waitUntil(cache.put(key, res.clone()));
      return res;
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(key);
    const fresh = fetch(key, isPage ? { cache: 'no-cache' } : {}).then(res => {
      if (res && res.ok) cache.put(key, res.clone());
      return res;
    }).catch(() => null);
    e.waitUntil(fresh);
    if (isPage) {
      const quick = await Promise.race([fresh, new Promise(r => setTimeout(() => r(null), saved ? 2500 : 20000))]);
      if (quick && quick.ok) return quick;
    }
    return saved || (await fresh) || OFFLINE();
  })());
});

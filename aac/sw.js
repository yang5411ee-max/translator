// Offline support for 我想說溝通板. A child may need it to speak where there is no signal, so the board must open without a network.
// The page itself: take the newest copy when the network answers quickly, otherwise the copy saved on the device.
// Everything else (icons, manifest): answer from the saved copy at once and refresh it in the background.
// Boards, photos and recordings are not here: they are in IndexedDB (aac-board) and this file never touches them.
const CACHE = 'aac-v1';
const FILES = ['./', 'index.html', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
const OFFLINE = () => new Response('離線中，而且這個檔案還沒有存到這台裝置。', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('aac-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const key = url.origin + url.pathname;          // one saved copy per file, whatever is after the "?"
  const isPage = req.mode === 'navigate';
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

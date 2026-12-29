const CACHE_NAME = 'blokoria-pwa-v2-0-lab-release-94-fullscreen-fixed';
const ASSETS = ['./','./index.html','./combat-geometry.js','./sound-bank.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME && key.startsWith('blokoria-pwa-')).map(key => caches.delete(key)))), self.clients.claim()]));
});
// The cached game can show its menu while the server is waking. Only use
// assets from this worker's installation, never a cached health response.
async function navigation(req) {
  const cache = await caches.open(CACHE_NAME);
  const saved = await cache.match('./index.html');
  if (!saved) return fetch(req);
  // A starting host can reply with an HTML splash page and HTTP 200.
  const network = fetch(req).then(async response => {
    if (!response.ok) return saved;
    const html = await response.clone().text();
    return html.includes('name="application-name" content="BLOKORIA"') ? response : saved;
  });
  let timer;
  try {
    return await Promise.race([
      network,
      new Promise(resolve => { timer = setTimeout(() => resolve(saved), 3000); })
    ]);
  } catch {
    return saved;
  } finally {
    clearTimeout(timer);
  }
}
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate' && ['/', '/index.html'].includes(url.pathname)) {
    event.respondWith(navigation(req));
  } else if (ASSETS.slice(2).some(asset => new URL(asset, self.registration.scope).pathname === url.pathname)) {
    event.respondWith(caches.open(CACHE_NAME).then(async cache =>
      (await cache.match(url.pathname)) || fetch(req)));
  }
});

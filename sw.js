/* ChinarNet offline worker: keeps the app and the last news available without a connection. */
const CACHE = 'chinarnet-v27';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/logo.svg?v=5', './icons/logo-winter.svg?v=5', './icons/logo-spring.svg?v=5', './icons/logo-summer.svg?v=5', './icons/app-icon.svg?v=9', './icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;               // YouTube, Supabase, maps: always live
  const home = new URL('./', self.registration.scope).pathname;
  if (r.mode === 'navigate' && (u.pathname === home || u.pathname === home + 'index.html')) {
    // The app itself: the saved page opens at once; a newer one is fetched behind it and used next time.
    const net = fetch('./index.html', { cache: 'no-cache' }).then(res => {
      if (!res.ok) return res;
      const cp = res.clone();
      return caches.open(CACHE).then(c => c.put('./index.html', cp)).then(() => res);
    });
    e.waitUntil(net.catch(() => {}));
    e.respondWith(caches.open(CACHE).then(c => c.match('./index.html')).then(hit => hit || net));
    return;
  }
  const fresh = r.mode === 'navigate' || /\.(json|geojson|html)$/.test(u.pathname) || u.pathname.endsWith('/');
  if (fresh) {
    // Newest first; the saved copy only when offline.
    e.respondWith(fetch(r).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(u.origin + u.pathname, cp)); }
      return res;
    }).catch(() => caches.match(u.origin + u.pathname)));
  } else {
    // Logos, icons and photos: saved copy at once, refreshed in the background.
    e.respondWith(caches.match(r).then(hit => {
      const net = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});

/* Push notifications */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'ChinarNet', {
    body: d.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/favicon-32.png',
    image: d.image || undefined,
    tag: d.tag || undefined,
    data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) { if (w.url.startsWith(self.registration.scope) && 'focus' in w) { w.navigate(url); return w.focus(); } }
    return self.clients.openWindow(url);
  }));
});
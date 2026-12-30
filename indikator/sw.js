// Internet uzilganda sahifa qayta ochilishi uchun: avval tarmoq, bo'lmasa saqlangan nusxa
const N = 'portret-10';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('portret-') && k !== N) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.pathname.includes('/kuy/') || !(u.origin === location.origin || u.hostname === 'fonts.gstatic.com' || u.hostname === 'fonts.googleapis.com')) return;
  e.respondWith((async () => {
    const c = await caches.open(N);
    try { const r = await fetch(e.request); if (r.status === 200) c.put(e.request, r.clone()); return r; } catch (x) { const r = await c.match(e.request, { ignoreSearch: true }); if (r) return r; throw x; }
  })());
});

// Minimal service worker: makes the app installable and keeps the shell available offline.
// It never caches data requests (Supabase) or signed-in pages, so nobody sees stale or someone else's data.
const CACHE = 'qe-shell-v1'
const SHELL = ['/login', '/manifest.webmanifest', '/icon-192.png', '/logo.png']
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())) })
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return
  if (url.pathname.startsWith('/_next/static/') || /\.(png|svg|ttf|webmanifest)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res })))
    return
  }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/login').then((r) => r || new Response('You are offline. Open QuoteEase again when you have internet.', { status: 503 }))))
  }
})

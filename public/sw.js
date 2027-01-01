// Fa funzionare il simulatore anche senza rete. Con la rete si usa sempre la versione del sito; la copia serve solo quando manca.
const COPIA = 'vela-1', BASE = ['/', '/sim.js', '/account.js', '/app.js', '/account.css', '/font.css', '/vendor/three.min.js', '/icona.svg', '/app.webmanifest', '/manuale.html', '/pagine.css'];
self.addEventListener('install', e => e.waitUntil(caches.open(COPIA).then(c => Promise.allSettled(BASE.map(u => c.add(new Request(u, { cache: 'reload' }))))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== COPIA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  // accesso, tempi e regate in compagnia passano sempre e solo dalla rete
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/.netlify/') || u.pathname.endsWith('.pdf')) return;
  e.respondWith((async () => {
    const c = await caches.open(COPIA), chiave = r.mode === 'navigate' && (u.pathname === '/' || u.pathname === '/index.html') ? '/' : u.pathname;
    try { const p = r.mode === 'navigate' ? await fetch(r) : await fetch(r, { cache: 'no-cache' }); if (p.ok && p.type === 'basic' && !p.redirected) e.waitUntil(c.put(chiave, p.clone())); return p; }
    catch (err) { const q = await c.match(chiave); if (q) return q; throw err; }
  })());
});

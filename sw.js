// Guarda la app en el teléfono para que funcione sin conexión
const CACHE = 'paso-3';
const ARCHIVOS = ['./', 'style.css', 'app.js', 'logic.js', 'store.js', 'avisos.js', 'manifest.webmanifest', 'icono-180.png', 'icono-192.png', 'icono-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('paso-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request, { ignoreSearch: true })) ?? fetch(e.request)));
});

// El aviso llega vacío. El texto lo dejó escrito la app en este teléfono (avisos.js)
async function mostrar() {
  const d = new Date(Date.now() - 4 * 3600e3), dos = n => String(n).padStart(2, '0'); // el día acaba a las 4:00
  const dia = `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  let a;
  try { a = (await (await (await caches.open('datos-paso')).match('avisos.json')).json())[dia]; } catch { /* sin datos */ }
  a ??= { titulo: 'Paso', texto: 'Mira cómo va tu semana.' };
  await self.registration.showNotification(a.titulo, { body: a.texto, icon: 'icono-192.png', tag: 'paso' });
}
self.addEventListener('push', e => e.waitUntil(mostrar()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});

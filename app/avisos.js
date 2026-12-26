// Avisos en el iPhone. GitHub envía un toque vacío (envio/enviar.mjs) y sw.js enseña
// el texto que la app ha dejado escrito aquí. Los datos no salen del teléfono.
import * as L from './logic.js';

const CLAVE_PUBLICA = 'BBghWfRFcpqaau8m1QogVLzaziskte6Vqr_ZG9e9S21uxw1O6oep7q9gdb13A9PF96B-Re78Sf9QrReL06JxR4c';
export const enWeb = !window.claude;

export const disponibles = () => enWeb && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const bloqueados = () => Notification.permission === 'denied';

// Deja escritos los textos de los próximos días para que sw.js los encuentre
let cola = Promise.resolve();
export function dejar(docs) {
  if (!enWeb || !('caches' in window)) return;
  cola = cola.then(async () => {
    const c = await caches.open('datos-paso');
    await c.put('avisos.json', new Response(JSON.stringify(L.avisos(docs, L.hoy()))));
  }).catch(() => {});
}

// El código es la dirección de avisos de este teléfono
export async function codigo() {
  if (!disponibles() || Notification.permission !== 'granted') return null;
  const s = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  return s ? JSON.stringify(s) : null;
}
export async function activar() {
  if (await Notification.requestPermission() !== 'granted') return null;
  const r = await navigator.serviceWorker.ready;
  const s = await r.pushManager.getSubscription() ?? await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: CLAVE_PUBLICA });
  return JSON.stringify(s);
}

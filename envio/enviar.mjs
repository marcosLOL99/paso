// Envía un toque vacío al iPhone. El texto lo pone la propia app (app/sw.js).
import { createPrivateKey, sign } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const b64 = x => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');

export function autorizacion(endpoint, jwk, ahora = Date.now()) {
  const datos = b64({ typ: 'JWT', alg: 'ES256' }) + '.' + b64({ aud: new URL(endpoint).origin, exp: Math.floor(ahora / 1000) + 3600, sub: 'https://marcoslol99.github.io/paso/' });
  const firma = sign('sha256', Buffer.from(datos), { key: createPrivateKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }).toString('base64url');
  const publica = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url');
  return `vapid t=${datos}.${firma}, k=${publica}`;
}

// GitHub programa en hora UTC. Cada aviso tiene dos horarios, el de invierno y el de
// verano, y solo vale el que corresponde a la hora actual de España.
export const VERANO = ['47 15 * * 1-6', '47 16 * * 0'], INVIERNO = ['47 16 * * 1-6', '47 17 * * 0'];
export function toca(horario, ahora = new Date()) {
  if (!horario) return true; // lanzado a mano
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(ahora));
  const desfase = (h - ahora.getUTCHours() + 24) % 24;
  return (desfase === 2 ? VERANO : INVIERNO).includes(horario) && h >= 17 && h < 23; // muy tarde ya no sirve
}

export async function enviar(suscripcion, jwk) {
  const r = await fetch(suscripcion.endpoint, { method: 'POST', headers: { Authorization: autorizacion(suscripcion.endpoint, jwk), TTL: '10800', Urgency: 'normal', 'Content-Length': '0' } });
  if (!r.ok) throw new Error(`El servicio de avisos responde ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.status;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { HORARIO, SUSCRIPCION, CLAVE } = process.env;
  if (!toca(HORARIO)) console.log('Este horario no toca ahora.');
  else if (!SUSCRIPCION) console.log('Todavía no hay ningún iPhone apuntado.');
  else console.log('Enviado:', await enviar(JSON.parse(SUSCRIPCION), JSON.parse(CLAVE)));
}

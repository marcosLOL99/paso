import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { autorizacion, toca, VERANO, INVIERNO } from '../envio/enviar.mjs';

test('la firma es válida y va dirigida al servicio correcto', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const t = autorizacion('https://web.push.apple.com/abc', privateKey.export({ format: 'jwk' })).match(/^vapid t=(.+), k=(.+)$/)[1];
  const [a, b, f] = t.split('.');
  assert.ok(verify('sha256', Buffer.from(a + '.' + b), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(f, 'base64url')));
  assert.equal(JSON.parse(Buffer.from(b, 'base64url')).aud, 'https://web.push.apple.com');
});

test('cada día se envía un solo aviso, en invierno y en verano', () => {
  const inv = new Date('2026-12-28T16:50:00Z'), ver = new Date('2026-07-06T15:50:00Z');
  assert.deepEqual([toca(INVIERNO[0], inv), toca(VERANO[0], new Date('2026-12-28T15:50:00Z'))], [true, false]);
  assert.deepEqual([toca(VERANO[0], ver), toca(INVIERNO[0], new Date('2026-07-06T16:50:00Z'))], [true, false]);
  assert.equal(toca(INVIERNO[0], new Date('2026-12-28T23:30:00Z')), false);
  assert.equal(toca(''), true);
});

test('los horarios del envío son los mismos que en GitHub', () => {
  const yml = readFileSync(new URL('../.github/workflows/avisos.yml', import.meta.url), 'utf8');
  assert.deepEqual([...yml.matchAll(/cron: '(.+)'/g)].map(m => m[1]).sort(), [...VERANO, ...INVIERNO].sort());
});

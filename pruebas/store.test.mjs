import test from 'node:test';
import assert from 'node:assert/strict';

// Imitación de la base de datos de Claude, con respuestas congeladas y caché previa
function claudeFalso(datos, { sinBase = false } = {}) {
  const oyentes = [];
  const foto = fromCache => ({ metadata: { fromCache }, docs: Object.values(datos).map(d => ({ data: () => Object.freeze(structuredClone(d)) })) });
  const emitir = () => oyentes.forEach(f => f(foto(false)));
  const db = {
    collection: c => { assert.equal(c.split('/').length % 2, 1); return { onSnapshot: f => { oyentes.push(f); f({ metadata: { fromCache: true }, docs: [] }); setTimeout(() => f(foto(false))); } }; },
    doc: p => { assert.equal(p.split('/').length % 2, 0); return { set: async d => { datos[p] = structuredClone(d); emitir(); }, delete: async () => { delete datos[p]; emitir(); } }; },
  };
  return { use: async n => n === 'db' ? (sinBase ? null : db) : { id: async () => 'yo' } };
}
const { abrir } = await import('../app/store.js');

test('en Claude: ignora la caché, carga, guarda y borra en la zona privada', async () => {
  const datos = { 'data/users/yo/lists/semanas/a': { id: 'a' } }, vistos = [];
  globalThis.claude = claudeFalso(datos); globalThis.window = { claude };
  const s = await abrir(h => vistos.push(h.map(x => x.id)));
  assert.deepEqual(vistos, [['a']]);
  await s.guardar({ id: 'b' });
  assert.deepEqual(vistos.at(-1), ['a', 'b']);
  await s.borrar('a');
  assert.deepEqual(Object.keys(datos), ['data/users/yo/lists/semanas/b']);
});

test('en Claude sin base de datos: falla en vez de parecer vacío', async () => {
  globalThis.claude = claudeFalso({}, { sinBase: true }); globalThis.window = { claude };
  await assert.rejects(abrir(() => assert.fail('no debe enseñar una lista vacía')));
});

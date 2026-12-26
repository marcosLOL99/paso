import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../app/logic.js';

// 2026-12-07, 14, 21 y 28 son lunes
const a = (dia, h = 12) => { const d = L.fecha(dia); d.setHours(h); return d; };
const nuevo = (extra = {}, dia = '2026-12-07') => L.crear({ id: 'x', nombre: 'Hacer deporte', meta: 3, ...extra }, dia);
const marcar = (o, ...dias) => dias.reduce((x, d) => L.alternar(x, d), o);

test('la semana va de lunes a domingo y el día acaba a las 4', () => {
  assert.equal(L.lunes('2026-12-27'), '2026-12-21');
  assert.equal(L.lunes('2026-12-28'), '2026-12-28');
  assert.equal(L.quedan('2026-12-27'), 1);
  assert.equal(L.hoy(a('2026-12-28', 1)), '2026-12-27');
});

test('marcar dos veces el mismo día deshace', () => {
  const o = marcar(nuevo(), '2026-12-08');
  assert.equal(L.hechos(o, '2026-12-07'), 1);
  assert.equal(L.hechos(marcar(o, '2026-12-08'), '2026-12-07'), 0);
});

test('la primera semana, si está empezada, pide menos', () => {
  const o = nuevo({}, '2026-12-12');
  assert.equal(L.meta(o, '2026-12-07'), 1);
  assert.equal(L.meta(o, '2026-12-14'), 3);
  assert.equal(L.meta(nuevo(), '2026-12-07'), 3);
});

test('cambiar la meta no altera las semanas anteriores', () => {
  const o = L.cambiarMeta(nuevo(), '2026-12-21', 4);
  assert.equal(L.meta(o, '2026-12-14'), 3);
  assert.equal(L.meta(o, '2026-12-21'), 4);
  assert.equal(L.cambiarMeta(o, '2026-12-21', 5).metas.length, 2);
});

test('aconseja lo que menos margen tiene', () => {
  const dep = nuevo(), est = nuevo({ id: 'e', nombre: 'Estudiar', meta: 2 });
  const r = L.consejo([est, dep], a('2026-12-11'));
  assert.deepEqual([r.objetivo.id, r.falta, r.dias, r.justo], ['x', 3, 3, true]);
  assert.equal(L.consejo([est, marcar(dep, '2026-12-11')], a('2026-12-11')).objetivo.id, 'e');
});

test('no aconseja lo que ya no cabe ni lo que tiene otro día preferido', () => {
  assert.equal(L.consejo([nuevo()], a('2026-12-13')).tipo, 'nada');
  const gastos = nuevo({ meta: 1, preferido: 0 });
  assert.equal(L.consejo([gastos], a('2026-12-09')).tipo, 'nada');
  assert.equal(L.consejo([gastos], a('2026-12-13')).tipo, 'hoy');
});

test('de noche recuerda la cama, también pasada la medianoche', () => {
  const cama = nuevo({ id: 'c', noche: true, meta: 5 });
  assert.equal(L.consejo([nuevo(), cama], a('2026-12-08', 20)).tipo, 'hoy');
  assert.equal(L.consejo([nuevo(), cama], a('2026-12-08', 23)).tipo, 'noche');
  assert.equal(L.consejo([nuevo(), cama], a('2026-12-09', 0)).tipo, 'noche');
});

test('con todo cumplido lo dice', () => {
  const o = marcar(nuevo({ meta: 1 }), '2026-12-08');
  assert.equal(L.consejo([o], a('2026-12-09')).tipo, 'completa');
});

test('el cierre sale el domingo por la tarde y espera si se olvida', () => {
  const o = nuevo();
  assert.equal(L.semanaPorCerrar([o], a('2026-12-13', 12)), null);
  assert.equal(L.semanaPorCerrar([o], a('2026-12-13', 18)), '2026-12-07');
  assert.equal(L.semanaPorCerrar([o], a('2026-12-16')), '2026-12-07');
  assert.equal(L.semanaPorCerrar([o, L.cerrar('2026-12-07', '')], a('2026-12-16')), null);
});

test('propone subir tras 4 semanas buenas y bajar tras 2 malas', () => {
  let o = nuevo({ meta: 2 }, '2026-11-02');
  for (const s of ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23']) o = marcar(o, s, L.sumar(s, 2));
  assert.equal(L.propuesta(o, '2026-11-16'), null);
  assert.equal(L.propuesta(o, '2026-11-23'), 'subir');
  assert.equal(L.propuesta(o, '2026-11-30'), null);
  assert.equal(L.propuesta(o, '2026-12-07'), 'bajar');
  assert.equal(L.propuesta(L.cambiarMeta(o, '2026-12-07', 1), '2026-12-07'), null);
});

test('la primera semana a medias no cuenta para bajar', () => {
  const o = nuevo({}, '2026-12-12');
  assert.equal(L.propuesta(o, '2026-12-14'), null);
  assert.equal(L.propuesta(o, '2026-12-21'), 'bajar');
});

test('la evolución trae 12 semanas y deja vacías las anteriores', () => {
  const h = L.historia(marcar(nuevo({ meta: 1 }), '2026-12-08'), '2026-12-16');
  assert.equal(h.length, 12);
  assert.equal(h[9].vacia, true);
  assert.equal(h[10].cumplida, true);
  assert.deepEqual([h[11].actual, h[11].cumplida], [true, false]);
});

test('la copia va y vuelve, y rechaza lo que no es', () => {
  const docs = [marcar(nuevo(), '2026-12-08'), L.cerrar('2026-12-07', 'Mucho trabajo')];
  assert.deepEqual(L.leerCopia(L.hacerCopia(docs)), docs);
  const malos = ['', 'hola', 'null', '{"app":"paso-semanas","docs":[{}]}', L.hacerCopia([{ ...docs[0], id: '"><img>' }]), L.hacerCopia([{ ...docs[0], metas: [{ desde: '2026-12-07', n: 99 }] }])];
  for (const m of malos) assert.equal(L.leerCopia(m), null);
});

test('el aviso de la tarde dice lo más urgente de ese día', () => {
  const o = nuevo({ nombre: 'Estudiar', meta: 2 });
  assert.deepEqual(L.aviso([o], '2026-12-09'), { titulo: 'Hoy te vendría bien: Estudiar', texto: 'Te faltan 2 veces y quedan 5 días de semana.' });
  assert.equal(L.aviso([marcar(o, '2026-12-07', '2026-12-08')], '2026-12-09').titulo, 'Semana conseguida');
  assert.equal(L.aviso([], '2026-12-09').titulo, 'Paso');
});

test('el domingo avisa del cierre, salvo que ya esté cerrada', () => {
  const o = marcar(nuevo({ meta: 1 }), '2026-12-08');
  assert.deepEqual(L.aviso([o], '2026-12-13'), { titulo: 'Toca cerrar la semana', texto: 'Has conseguido 1 de 1. Aún puedes marcar lo de hoy.' });
  assert.equal(L.aviso([o, L.cerrar('2026-12-07', '')], '2026-12-13').titulo, 'Semana conseguida');
});

test('deja escritos los próximos avisos, también los de semanas nuevas', () => {
  const t = L.avisos([marcar(nuevo({ meta: 1 }), '2026-12-08')], '2026-12-09');
  assert.equal(Object.keys(t).length, 90);
  assert.equal(t['2026-12-14'].titulo, 'Hoy te vendría bien: Hacer deporte');
});

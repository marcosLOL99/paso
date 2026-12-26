// Reglas de la app, sin nada de pantalla. Se prueban con: npm test
//
// Todo gira alrededor de la semana (de lunes a domingo). Un objetivo se marca
// como mucho una vez al día. Los de noche se marcan a la mañana siguiente, así
// que el domingo la semana ya está completa y se puede cerrar.

const INICIO_DIA = 4;   // hasta las 4:00 sigue siendo "ayer", para quien trasnocha
const HORA_CIERRE = 17; // el domingo, a partir de esta hora, se propone el cierre
const HORA_NOCHE = 22;  // desde esta hora se recuerdan los objetivos de noche

export const INICIALES = [
  { nombre: 'Hacer deporte', meta: 3 },
  { nombre: 'Estudiar', meta: 2 },
  { nombre: 'Revisar mis gastos', meta: 1, preferido: 0 },
  { nombre: 'Estar en la cama antes de la 1', meta: 5, noche: true },
];

/* ---------- fechas ---------- */

const dos = n => String(n).padStart(2, '0');
export const clave = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const fecha = k => { const [a, m, d] = k.split('-').map(Number); return new Date(a, m - 1, d, 12); };
export const sumar = (k, n) => { const d = fecha(k); d.setDate(d.getDate() + n); return clave(d); };

export function hoy(ahora = new Date()) {
  const k = clave(ahora);
  return ahora.getHours() < INICIO_DIA ? sumar(k, -1) : k;
}
export const hora = (ahora = new Date()) => ahora.getHours() < INICIO_DIA ? ahora.getHours() + 24 : ahora.getHours();
export function luz(ahora = new Date()) {
  const h = hora(ahora);
  return h < 12 ? 'manana' : h < 18 ? 'dia' : h < 21 ? 'tarde' : 'noche';
}
const posicion = k => (fecha(k).getDay() + 6) % 7; // lunes 0 ... domingo 6
export const lunes = k => sumar(k, -posicion(k));
export const quedan = k => 7 - posicion(k);        // días de semana, contando hoy

/* ---------- objetivos ---------- */

export const crear = ({ id, nombre, meta, porque = '', noche = false, preferido = null, orden = 0 }, dia) => ({
  clase: 'objetivo', id, nombre, porque, noche, preferido, orden, creado: dia,
  metas: [{ desde: lunes(dia), n: meta }], // cada cambio de meta vale desde un lunes
  registro: {},                            // fecha -> true
});
export const objetivos = docs => docs.filter(d => d.clase === 'objetivo').sort((a, b) => a.orden - b.orden || a.id.localeCompare(b.id));
export const cierres = docs => docs.filter(d => d.clase === 'cierre').sort((a, b) => b.semana.localeCompare(a.semana));

export const metaElegida = (o, semana) => (o.metas.findLast(m => m.desde <= semana) ?? o.metas[0]).n;
// La semana en que se crea un objetivo suele estar empezada: su meta se reduce en proporción
export function meta(o, semana) {
  const n = metaElegida(o, semana);
  return lunes(o.creado) === semana ? Math.max(1, Math.round(n * quedan(o.creado) / 7)) : n;
}
export const cambiarMeta = (o, semana, n) => ({ ...o, metas: [...o.metas.filter(m => m.desde < semana), { desde: semana, n }] });

export const hechos = (o, semana) => { let n = 0; for (let i = 0; i < 7; i++) if (o.registro[sumar(semana, i)]) n++; return n; };
export const cumplida = (o, semana) => hechos(o, semana) >= meta(o, semana);
export function alternar(o, dia) {
  const registro = { ...o.registro };
  if (registro[dia]) delete registro[dia]; else registro[dia] = true;
  return { ...o, registro };
}

// La frase de arriba: una sola cosa, la que menos margen tiene
export function consejo(objs, ahora = new Date()) {
  const dia = hoy(ahora), semana = lunes(dia), dias = quedan(dia);
  const falta = o => meta(o, semana) - hechos(o, semana);
  if (objs.every(o => falta(o) <= 0)) return { tipo: 'completa' };
  if (hora(ahora) >= HORA_NOCHE) {
    const noche = objs.find(o => o.noche);
    if (noche) return { tipo: 'noche', objetivo: noche };
  }
  const margen = o => dias - falta(o);
  const posibles = objs.filter(o => !o.noche && !o.registro[dia] && falta(o) > 0 && margen(o) >= 0
    && (o.preferido === null || (o.preferido + 6) % 7 <= posicion(dia)));
  if (!posibles.length) return { tipo: 'nada' };
  const o = posibles.reduce((a, b) => margen(b) < margen(a) ? b : a);
  return { tipo: 'hoy', objetivo: o, falta: falta(o), dias, justo: margen(o) === 0 };
}

// El consejo en palabras. Texto sin preparar para HTML.
export function frase(objs, ahora = new Date()) {
  const c = consejo(objs, ahora);
  if (c.tipo === 'completa') return { antes: '', titulo: 'Semana conseguida', despues: 'Lo que hagas de más es un regalo.' };
  if (c.tipo === 'noche') return { antes: 'Esta noche', titulo: c.objetivo.nombre, despues: '' };
  if (c.tipo === 'nada') return { antes: '', titulo: 'Por hoy, nada más', despues: 'No tienes nada pendiente para hoy.' };
  const falta = c.falta === 1 ? 'Te falta 1 vez' : `Te faltan ${c.falta} veces`;
  return {
    antes: c.justo ? 'Hoy toca' : 'Hoy te vendría bien', titulo: c.objetivo.nombre,
    despues: c.dias === 1 ? `${falta} y hoy acaba la semana.` : `${falta} y quedan ${c.dias} días de semana.`,
  };
}

/* ---------- cierre de semana ---------- */

export function semanaPorCerrar(docs, ahora = new Date()) {
  const dia = hoy(ahora), esta = lunes(dia), objs = objetivos(docs);
  const cerrada = s => cierres(docs).some(c => c.semana === s);
  const existia = s => objs.some(o => lunes(o.creado) <= s);
  if (posicion(dia) === 6 && hora(ahora) >= HORA_CIERRE) return existia(esta) && !cerrada(esta) ? esta : null;
  const pasada = sumar(esta, -7);
  return existia(pasada) && !cerrada(pasada) ? pasada : null;
}
export const cerrar = (semana, nota) => ({ clase: 'cierre', id: 'cierre-' + semana, semana, nota });

const entera = (o, semana) => semana > lunes(o.creado) || semana === o.creado;
// 'subir' tras 4 semanas cumplidas, 'bajar' tras 2 sin cumplir, siempre con la misma meta
export function propuesta(o, semana) {
  const n = metaElegida(o, semana);
  const seguidas = (cuantas, bien) => {
    for (let i = 0; i < cuantas; i++) {
      const s = sumar(semana, -7 * i);
      if (!entera(o, s) || metaElegida(o, s) !== n || cumplida(o, s) !== bien) return false;
    }
    return true;
  };
  if (n > 1 && n < 7 && seguidas(4, true)) return 'subir';
  if (n > 1 && seguidas(2, false)) return 'bajar';
  return null;
}

/* ---------- avisos ---------- */

// Lo que diría el aviso de la tarde de un día, si no se marca nada más hasta entonces
export function aviso(docs, dia) {
  const objs = objetivos(docs), ahora = fecha(dia);
  ahora.setHours(18);
  if (!objs.length) return { titulo: 'Paso', texto: 'Elige tus objetivos de la semana.' };
  if (semanaPorCerrar(docs, ahora) === lunes(dia)) {
    const s = lunes(dia), bien = objs.filter(o => cumplida(o, s)).length;
    return { titulo: 'Toca cerrar la semana', texto: `Has conseguido ${bien} de ${objs.length}. Aún puedes marcar lo de hoy.` };
  }
  const { antes, titulo, despues } = frase(objs, ahora);
  return { titulo: antes ? `${antes}: ${titulo}` : titulo, texto: despues };
}
// La app deja escritos los próximos avisos; al llegar uno solo hay que buscar el del día
export const avisos = (docs, dia, cuantos = 90) => Object.fromEntries(Array.from({ length: cuantos }, (_, i) => { const k = sumar(dia, i); return [k, aviso(docs, k)]; }));

/* ---------- evolución ---------- */

export function historia(o, dia, cuantas = 12) {
  const esta = lunes(dia);
  return Array.from({ length: cuantas }, (_, i) => {
    const semana = sumar(esta, -7 * (cuantas - 1 - i)), h = hechos(o, semana);
    if (semana < lunes(o.creado) && !h) return { semana, vacia: true };
    return { semana, hechos: h, meta: meta(o, semana), cumplida: cumplida(o, semana), actual: semana === esta };
  });
}

/* ---------- copia de seguridad ---------- */

const texto = (v, max, vacio = false) => typeof v === 'string' && v.length <= max && (vacio || v.trim().length > 0);
const esFecha = k => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k) && clave(fecha(k)) === k;
const esLunes = k => esFecha(k) && lunes(k) === k;

function limpiar(d) {
  if (!d || !texto(d.id, 80) || !/^[\w-]+$/.test(d.id)) return null;
  if (d.clase === 'cierre') return esLunes(d.semana) && texto(d.nota, 500, true) ? { ...cerrar(d.semana, d.nota) } : null;
  const vale = d.clase === 'objetivo' && texto(d.nombre, 200) && texto(d.porque, 500, true) && esFecha(d.creado)
    && (d.preferido === null || (Number.isInteger(d.preferido) && d.preferido >= 0 && d.preferido <= 6)) && Number.isFinite(d.orden)
    && Array.isArray(d.metas) && d.metas.length > 0 && d.metas.every(m => m && esLunes(m.desde) && Number.isInteger(m.n) && m.n >= 1 && m.n <= 7)
    && d.registro && typeof d.registro === 'object' && Object.entries(d.registro).every(([k, x]) => esFecha(k) && x === true);
  if (!vale) return null;
  const { clase, id, nombre, porque, noche, preferido, orden, creado, metas, registro } = d;
  return { clase, id, nombre, porque, noche: !!noche, preferido, orden, creado, metas: metas.map(({ desde, n }) => ({ desde, n })), registro };
}
export const hacerCopia = docs => JSON.stringify({ app: 'paso-semanas', docs });
export function leerCopia(t) {
  let d;
  try { d = JSON.parse(t); } catch { return null; }
  if (d?.app !== 'paso-semanas' || !Array.isArray(d.docs) || !d.docs.length) return null;
  const docs = d.docs.map(limpiar);
  return docs.every(Boolean) ? docs : null;
}

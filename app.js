import * as L from './logic.js';
import { abrir } from './store.js';
import * as A from './avisos.js';

const $app = document.getElementById('app'), $aviso = document.getElementById('aviso');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const dia = (k, op = { day: 'numeric', month: 'long' }) => L.fecha(k).toLocaleDateString('es', op);

let docs = [], store = null, error = false;
let v = { p: 'semana' };  // pantalla actual y lo que se está escribiendo en ella
let pendientes = 0, recibido = null; // guardados en marcha, y lo que llega mientras tanto
const uno = id => docs.find(d => d.id === id);
const objs = () => L.objetivos(docs);

/* ---------- guardar ---------- */

function avisar(t) {
  $aviso.textContent = t;
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => { $aviso.textContent = ''; }, 5000);
}
async function intentar(f) {
  A.dejar(docs);
  pendientes++;
  try { await f(); } catch { avisar('No se ha podido guardar. Comprueba la conexión y vuelve a intentarlo.'); }
  pendientes--;
  if (!pendientes && recibido) { const r = recibido; recibido = null; recibir(r); }
}
function guardar(d) {
  docs = uno(d.id) ? docs.map(x => x.id === d.id ? d : x) : [...docs, d];
  return intentar(() => store.guardar(d));
}
function borrar(id) {
  docs = docs.filter(d => d.id !== id);
  return intentar(() => store.borrar(id));
}
const huella = ds => JSON.stringify([...ds].sort((a, b) => a.id.localeCompare(b.id)));
function recibir(nuevos) {
  if (pendientes) { recibido = nuevos; return; }
  const igual = huella(nuevos) === huella(docs);
  docs = nuevos;
  A.dejar(docs);
  if (store && !igual && !escribiendo()) pintar();
}

/* ---------- piezas ---------- */

const volver = (a = 'semana', t = 'Volver') => `<button class="atras" data-a="${a}">${t}</button>`;
const contador = (n, nombre, id = '') => `<div class="contador" role="group" aria-label="${esc(nombre)}"><button type="button" data-a="menos" data-id="${id}" aria-label="Una menos" ${n <= 1 ? 'disabled' : ''}>−</button><output>${plural(n, 'vez', 'veces')}</output><button type="button" data-a="mas" data-id="${id}" aria-label="Una más" ${n >= 7 ? 'disabled' : ''}>+</button></div>`;
const orilla = '<svg class="orilla" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22C70 2 130 30 210 17S340 4 400 20V41H0Z"/></svg>';

// Una hilera de piedras: las hechas, la de hoy (la única que se toca) y las que faltan
function hilera(o, hoy, semana) {
  const n = L.hechos(o, semana), m = L.meta(o, semana), ya = !!o.registro[hoy];
  const antes = ya ? n - 1 : n, despues = Math.max(0, m - antes - 1);
  const cuando = o.noche ? 'Anoche' : 'Hoy';
  return `<li><button class="nombre" data-a="ver" data-id="${o.id}"><span>${esc(o.nombre)}</span><small>${n >= m ? 'Conseguido' : `${n} de ${m}`}</small></button>
<div class="hilera">${'<i class="hecha"></i>'.repeat(antes)}<button class="${ya ? 'ya' : ''}" data-a="marcar" data-id="${o.id}" aria-pressed="${ya}" aria-label="${esc(o.nombre)}: ${cuando.toLowerCase()}">${ya ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l5 5L19 7"/></svg>' : cuando}</button>${'<i></i>'.repeat(despues)}</div></li>`;
}

/* ---------- pantallas ---------- */

function verSemana() {
  if (!objs().length) return `<div class="semana"><header><h1 tabindex="-1">Tus objetivos, semana a semana</h1><p>Marca lo que vas haciendo y cierra la semana cada domingo.</p></header>${orilla}
<div class="agua"><ul class="muestra">${L.INICIALES.map(o => `<li>${o.nombre}<small>${o.meta === 7 ? 'cada día' : plural(o.meta, 'vez', 'veces')}</small></li>`).join('')}</ul>
<button class="boton" data-a="iniciales">Empezar con estos ${L.INICIALES.length}</button><button class="suave" data-a="nuevo">Escribir los míos</button><button class="suave" data-a="copia">Tengo una copia</button></div></div>`;
  const hoy = L.hoy(), semana = L.lunes(hoy), { antes, titulo, despues } = L.frase(objs());
  const corta = objs().some(o => L.meta(o, semana) !== L.metaElegida(o, semana));
  return `<div class="semana"><header>${antes && `<p>${antes}</p>`}<h1 tabindex="-1">${esc(titulo)}</h1>${despues && `<p>${despues}</p>`}</header>${orilla}
<div class="agua"><ul class="rios">${objs().map(o => hilera(o, hoy, semana)).join('')}</ul>
${corta ? '<p class="nota">Has empezado con la semana en marcha, así que esta vez las metas son más pequeñas.</p>' : ''}
<footer>${L.semanaPorCerrar(docs) ? '<button class="boton" data-a="cierre">Cerrar la semana</button>' : ''}<button class="suave" data-a="evolucion">Mi evolución</button></footer></div></div>`;
}

function verCierre() {
  const s = v.semana ??= L.semanaPorCerrar(docs);
  if (!s) { v = { p: 'semana' }; return verSemana(); }
  const lista = objs().filter(o => L.lunes(o.creado) <= s), bien = lista.filter(o => L.cumplida(o, s)).length;
  v.metas ??= Object.fromEntries(lista.map(o => [o.id, L.metaElegida(o, L.sumar(s, 7))]));
  return `<div class="hoja">${volver('semana', 'Ahora no')}<h1 tabindex="-1">${bien === lista.length ? 'Lo has conseguido todo' : bien ? `Has conseguido ${bien} de ${lista.length}` : 'Una semana difícil'}</h1>
<p>Semana del ${dia(s)} al ${dia(L.sumar(s, 6))}. Elige cuántas veces quieres hacer cada cosa a partir de ahora.</p>
<form data-f="cerrar"><ul class="repaso">${lista.map(o => {
    const p = L.propuesta(o, s);
    return `<li><h2>${esc(o.nombre)}</h2><p>${L.cumplida(o, s) ? 'Conseguido' : 'Sin conseguir'}: ${L.hechos(o, s)} de ${L.meta(o, s)}.${p === 'subir' ? ' Llevas 4 semanas seguidas. Puedes subir un poco.' : p === 'bajar' ? ' Se te ha resistido 2 semanas. Puedes bajar un poco.' : ''}</p>${contador(v.metas[o.id], o.nombre, o.id)}</li>`;
  }).join('')}</ul>
<label for="nota">¿Qué te lo puso difícil?</label><textarea id="nota" name="nota" rows="3" maxlength="400" placeholder="Si quieres, escríbelo en una frase">${esc(v.nota ?? '')}</textarea>
<button class="boton">Cerrar la semana</button></form></div>`;
}

function verEvolucion() {
  const hoy = L.hoy(), notas = L.cierres(docs).filter(c => c.nota).slice(0, 4);
  return `<div class="hoja">${volver()}<h1 tabindex="-1">Mi evolución</h1><p>Las últimas 12 semanas. La de ahora es la última.</p>
<ul class="graficas">${objs().map(o => {
    const h = L.historia(o, hoy), pasadas = h.filter(x => !x.vacia && !x.actual), ok = pasadas.filter(x => x.cumplida).length;
    const resumen = pasadas.length ? `Conseguido ${ok} de ${plural(pasadas.length, 'semana', 'semanas')}` : 'Primera semana en marcha';
    return `<li><button data-a="ver" data-id="${o.id}"><span>${esc(o.nombre)}</span>${o.porque ? `<small>${esc(o.porque)}</small>` : ''}
<span class="barras" aria-hidden="true">${h.map(x => `<i class="${x.vacia ? 'vacia' : x.cumplida ? 'cumplida' : ''}">${x.vacia ? '' : `<b style="height:${Math.min(100, x.hechos / x.meta * 100)}%"></b>`}</i>`).join('')}</span><small>${resumen}</small></button></li>`;
  }).join('')}</ul>
${notas.length ? `<section><h2>Lo que te lo puso difícil</h2><ul class="notas">${notas.map(c => `<li><small>Semana del ${dia(c.semana)}</small>${esc(c.nota)}</li>`).join('')}</ul></section>` : ''}
<button class="boton" data-a="nuevo">Añadir un objetivo</button><button class="suave" data-a="copia">Copia de seguridad</button>${A.enWeb ? '<button class="suave" data-a="avisos">Avisos</button>' : ''}</div>`;
}

function verNuevo() {
  v.meta ??= 3;
  return `<div class="hoja">${volver(objs().length ? 'evolucion' : 'semana')}<h1 tabindex="-1">Nuevo objetivo</h1>
<form data-f="crear"><label for="nombre">¿Qué quieres hacer?</label><input id="nombre" name="nombre" maxlength="80" autocomplete="off" enterkeyhint="next" placeholder="Por ejemplo, cocinar en casa" value="${esc(v.nombre ?? '')}">
<h2 class="etiqueta">¿Cuántas veces por semana?</h2>${contador(v.meta, 'Veces por semana')}
<label for="porque">¿Para qué, a largo plazo?</label><input id="porque" name="porque" maxlength="160" autocomplete="off" enterkeyhint="done" placeholder="Puedes dejarlo para luego" value="${esc(v.porque ?? '')}">
<label class="casilla"><input type="checkbox" id="noche" name="noche" ${v.noche ? 'checked' : ''}>Es algo de por la noche. Lo marcaré a la mañana siguiente.</label>
<button class="boton">Añadir objetivo</button></form></div>`;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], LETRAS = 'DLMXJVS', ORDEN = [1, 2, 3, 4, 5, 6, 0];

function verObjetivo() {
  const o = uno(v.id);
  if (!o) { v = { p: 'semana' }; return verSemana(); }
  const hoy = L.hoy(), semana = L.lunes(hoy);
  let mes = '';
  for (let i = -28; i < 7; i++) {
    const k = L.sumar(semana, i);
    mes += `<button data-a="dia" data-dia="${k}" aria-pressed="${!!o.registro[k]}" aria-label="${dia(k)}" ${k > hoy ? 'disabled' : ''} class="${k === hoy ? 'es-hoy' : ''}">${L.fecha(k).getDate()}</button>`;
  }
  return `<div class="hoja">${volver(v.de)}<h1 tabindex="-1">${esc(o.nombre)}</h1><p>Esta semana llevas ${L.hechos(o, semana)} de ${L.meta(o, semana)}.</p>
<section><h2>Últimas semanas</h2><div class="mes">${ORDEN.map(d => `<span aria-hidden="true">${LETRAS[d]}</span>`).join('')}${mes}</div>${o.noche ? '<p class="nota">Cada día cuenta la noche anterior.</p>' : ''}</section>
<section><h2>Veces por semana</h2>${contador(L.metaElegida(o, semana), 'Veces por semana', o.id)}
<label for="e-porque">¿Para qué, a largo plazo?</label><input id="e-porque" data-c="porque" maxlength="160" autocomplete="off" enterkeyhint="done" placeholder="Por ejemplo, tener más energía" value="${esc(o.porque)}">
<label for="e-nombre">Nombre</label><input id="e-nombre" data-c="nombre" maxlength="80" autocomplete="off" enterkeyhint="done" value="${esc(o.nombre)}">
${o.noche ? '' : `<label for="e-dia">¿Desde qué día proponértelo?</label><select id="e-dia" data-c="preferido"><option value="">Cualquier día</option>${ORDEN.map(d => `<option value="${d}" ${o.preferido === d ? 'selected' : ''}>${DIAS[d]}</option>`).join('')}</select>`}</section>
${v.borrar ? `<section><h2>¿Borrar este objetivo y todo su historial?</h2><p>No se puede deshacer.</p><button class="boton" data-a="borrarsi">Borrar</button><button class="suave" data-a="borrarno">Conservar</button></section>`
    : '<button class="suave aparte" data-a="borrar">Borrar objetivo</button>'}</div>`;
}

const verCopia = () => `<div class="hoja">${volver(objs().length ? 'evolucion' : 'semana')}<h1 tabindex="-1">Copia de seguridad</h1>
${objs().length ? '<p>Copia este texto y guárdalo en Notas.</p><button class="boton" data-a="copiar">Copiar mis datos</button>' : ''}
<form data-f="restaurar"><label for="copia">Recuperar una copia</label><textarea id="copia" name="copia" rows="4" autocomplete="off" placeholder="Pega aquí el texto que guardaste">${esc(v.copia ?? '')}</textarea>
<p class="nota">Lo de la copia se añade a lo que ya tengas. Si algo está repetido, se queda lo de la copia.</p><button class="boton">Recuperar</button></form></div>`;

function verAvisos() {
  const cabeza = `<div class="hoja">${volver('evolucion')}<h1 tabindex="-1">Avisos</h1>`;
  if (!A.disponibles()) return `${cabeza}<p>Para recibir avisos, abre Paso desde su icono en la pantalla de inicio. Si aún no lo tienes, en Safari toca Compartir y luego Añadir a pantalla de inicio.</p></div>`;
  if (A.bloqueados()) return `${cabeza}<p>Los avisos de Paso están desactivados. Actívalos en Ajustes del iPhone, en Notificaciones, y vuelve aquí.</p></div>`;
  if (v.codigo) return `${cabeza}<p>Este iPhone ya puede recibirlos. Falta un paso: copia este código y pégaselo a Claude para que empiece a enviarlos.</p><button class="boton" data-a="copiarcodigo">Copiar código</button>
<textarea id="codigo" rows="4" readonly aria-label="Código de avisos">${esc(v.codigo)}</textarea></div>`;
  return `${cabeza}<p>Uno por la tarde con lo que más te conviene hacer hoy. El domingo, uno para cerrar la semana.</p><button class="boton" data-a="activar">Activar avisos</button></div>`;
}

const VISTAS = { semana: verSemana, cierre: verCierre, evolucion: verEvolucion, nuevo: verNuevo, objetivo: verObjetivo, copia: verCopia, avisos: verAvisos };

function pintar(cambio = false) {
  document.documentElement.dataset.luz = L.luz();
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--tierra').trim();
  if (error) $app.innerHTML = `<div class="hoja"><h1 tabindex="-1">No se han podido cargar tus objetivos</h1><p>Lo que ya estaba guardado sigue ahí. Comprueba la conexión.</p><button class="boton" data-a="recargar">Reintentar</button></div>`;
  else if (store) $app.innerHTML = (VISTAS[v.p] ?? verSemana)();
  document.documentElement.dataset.vista = !error && store && $app.querySelector('.semana') ? 'semana' : 'hoja';
  pintar.clave = L.hoy() + L.hora();
  if (cambio) { scrollTo(0, 0); $app.querySelector('h1')?.focus({ preventScroll: true }); }
}
const ir = nueva => { $aviso.textContent = ''; v = nueva; pintar(true); };
// Repinta sin mover la pantalla y deja el foco donde estaba
function repintarEn(sel) { pintar(); $app.querySelector(sel)?.focus({ preventScroll: true }); }

/* ---------- acciones ---------- */

function sumarMeta(b, cuanto) {
  const id = b.dataset.id, a = b.dataset.a, tope = n => Math.min(7, Math.max(1, n));
  if (v.p === 'cierre') v.metas[id] = tope(v.metas[id] + cuanto);
  else if (v.p === 'nuevo') v.meta = tope(v.meta + cuanto);
  else { const o = uno(id), s = L.lunes(L.hoy()); guardar(L.cambiarMeta(o, s, tope(L.metaElegida(o, s) + cuanto))); }
  repintarEn(`[data-a=${a}][data-id="${id}"]`);
}
const siguienteOrden = () => Math.max(-1, ...objs().map(o => o.orden)) + 1;

const acciones = {
  semana: () => ir({ p: 'semana' }),
  evolucion: () => ir({ p: 'evolucion' }),
  cierre: () => ir({ p: 'cierre' }),
  nuevo: () => ir({ p: 'nuevo' }),
  copia: () => ir({ p: 'copia' }),
  avisos: async () => { const codigo = await A.codigo(); ir({ p: 'avisos', codigo }); },
  activar: async () => {
    try { v.codigo = await A.activar(); } catch { return avisar('No se han podido activar. Comprueba la conexión y vuelve a intentarlo.'); }
    pintar(true);
  },
  copiarcodigo: async () => {
    try { await navigator.clipboard.writeText(v.codigo); avisar('Copiado. Ahora pégaselo a Claude.'); }
    catch { document.getElementById('codigo').select(); avisar('Selecciona el código del recuadro y cópialo.'); }
  },
  recargar: () => { error = false; arrancar(); },
  iniciales: () => { L.INICIALES.forEach((o, i) => guardar(L.crear({ ...o, id: crypto.randomUUID(), orden: i }, L.hoy()))); ir({ p: 'semana' }); },
  marcar: b => {
    const id = b.dataset.id, hoy = L.hoy(), o = L.alternar(uno(id), hoy);
    guardar(o);
    repintarEn(`[data-a=marcar][data-id="${id}"]`);
    if (o.registro[hoy]) $app.querySelector(`[data-a=marcar][data-id="${id}"]`).classList.add('pisada');
  },
  ver: b => ir({ p: 'objetivo', id: b.dataset.id, de: v.p }),
  mas: b => sumarMeta(b, 1),
  menos: b => sumarMeta(b, -1),
  dia: b => { guardar(L.alternar(uno(v.id), b.dataset.dia)); repintarEn(`[data-dia="${b.dataset.dia}"]`); },
  borrar: () => { v.borrar = true; repintarEn('[data-a=borrarno]'); $app.querySelector('[data-a=borrarno]').scrollIntoView({ block: 'end' }); },
  borrarno: () => { v.borrar = false; repintarEn('[data-a=borrar]'); },
  borrarsi: () => { borrar(v.id); ir({ p: 'semana' }); },
  copiar: async () => {
    const t = L.hacerCopia(docs);
    try { await navigator.clipboard.writeText(t); avisar('Copiado. Ahora pégalo en Notas.'); }
    catch { const c = document.getElementById('copia'); c.value = t; c.select(); avisar('Selecciona el texto del recuadro y cópialo.'); }
  },
};

const formularios = {
  crear: d => {
    if (!d.nombre) return avisar('Escribe qué quieres hacer.');
    guardar(L.crear({ id: crypto.randomUUID(), nombre: d.nombre, meta: v.meta, porque: d.porque, noche: !!d.noche, orden: siguienteOrden() }, L.hoy()));
    ir({ p: 'semana' });
  },
  cerrar: d => {
    const s = v.semana, proxima = L.sumar(s, 7);
    for (const [id, n] of Object.entries(v.metas)) { const o = uno(id); if (o && L.metaElegida(o, proxima) !== n) guardar(L.cambiarMeta(o, proxima, n)); }
    guardar(L.cerrar(s, d.nota));
    ir({ p: 'semana' });
    avisar('Semana cerrada.');
  },
  restaurar: d => {
    const l = L.leerCopia(d.copia);
    if (!l) return avisar('Ese texto no es una copia de esta app. Pégalo entero, sin cambiar nada.');
    l.forEach(guardar);
    ir({ p: 'semana' });
  },
};

$app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acciones[b.dataset.a](b); });
$app.addEventListener('submit', e => {
  e.preventDefault();
  formularios[e.target.dataset.f](Object.fromEntries([...new FormData(e.target)].map(([k, x]) => [k, x.trim()])));
});
$app.addEventListener('input', e => { const t = e.target; if (t.name) v[t.name] = t.type === 'checkbox' ? t.checked : t.value; });
$app.addEventListener('change', e => {
  const c = e.target.dataset.c, o = uno(v.id), t = e.target.value.trim();
  if (!c || !o) return;
  if (c === 'nombre' && !t) { e.target.value = o.nombre; return; }
  guardar({ ...o, [c]: c === 'preferido' ? (t === '' ? null : +t) : t });
  if (c === 'nombre') $app.querySelector('h1').textContent = t;
});
$app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input[data-c]')) e.target.blur(); });

/* ---------- arranque ---------- */

const escribiendo = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
// Al volver a la app o cambiar la hora, la semana se pone al día
const alDia = () => { if (store && v.p === 'semana' && pintar.clave !== L.hoy() + L.hora()) pintar(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) alDia(); });
setInterval(alDia, 30000);

async function arrancar() {
  pintar();
  try { store = await abrir(recibir); } catch { error = true; }
  pintar();
}

window.claude?.hot?.snapshot?.(() => ({ v }));
if (window.claude?.hot?.ready) window.claude.hot.ready(d => { if (VISTAS[d?.v?.p]) v = d.v; arrancar(); });
else arrancar();

if (!window.claude && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');

// Dónde se guardan los objetivos y los cierres de semana. Dos sitios posibles, misma forma de usarlos:
// - dentro de Claude: en la base de datos privada de la página
// - instalada desde una web propia: en el propio iPhone
// abrir(alCambiar) llama a alCambiar(documentos) al cargar y con cada cambio de fuera.

const CLAVE = 'paso.semanas';

function enTelefono(alCambiar) {
  const leer = () => JSON.parse(localStorage.getItem(CLAVE) ?? '[]');
  const escribir = f => { localStorage.setItem(CLAVE, JSON.stringify(f(leer()))); };
  addEventListener('storage', e => e.key === CLAVE && alCambiar(leer()));
  navigator.storage?.persist?.();
  alCambiar(leer());
  return {
    guardar: async h => escribir(l => l.some(x => x.id === h.id) ? l.map(x => x.id === h.id ? h : x) : [...l, h]),
    borrar: async id => escribir(l => l.filter(x => x.id !== id)),
  };
}

async function enClaude(alCambiar) {
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const yo = await user?.id();
  if (!db || !yo) throw new Error('sin base de datos');
  const col = 'data/users/' + yo + '/lists/semanas';
  await new Promise((listo, fallo) => {
    db.collection(col).onSnapshot(s => {
      // Lo que viene de la caché puede estar anticuado: se espera a lo confirmado,
      // para no guardar encima de algo más nuevo
      if (s.metadata?.fromCache) return;
      alCambiar(s.docs.map(d => structuredClone(d.data())));
      listo();
    }, fallo);
  });
  // Una escritura cada vez, en orden
  let cola = Promise.resolve();
  const enCola = f => { const p = cola.then(f); cola = p.catch(() => {}); return p; };
  return {
    guardar: h => enCola(() => db.doc(`${col}/${h.id}`).set(h)),
    borrar: id => enCola(() => db.doc(`${col}/${id}`).delete()),
  };
}

export async function abrir(alCambiar) {
  if (!window.claude?.use) return enTelefono(alCambiar);
  let t;
  const tope = new Promise((_, no) => { t = setTimeout(() => no(new Error('tarda demasiado')), 15000); });
  try { return await Promise.race([enClaude(alCambiar), tope]); } finally { clearTimeout(t); }
}

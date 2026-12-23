/* =========================================================
   Guardado en Firebase (sin usuarios)
   - La página entra sola como usuario anónimo (no pide nada).
   - El tablero completo vive en Firestore: tableros/{FIREBASE_DOC}
   - Si firebase-config.js no está lleno, funciona solo en este
     navegador (modo local).

   Para que nadie pierda cambios cuando varias personas editan a
   la vez, no se sobrescribe el tablero: se combinan los cambios.
   Se recuerda la última versión que vino de la nube ("base") y se
   compara campo por campo (cada meta, real, nombre…):
   - lo que cambié yo y no el otro → queda lo mío
   - lo que cambió el otro y no yo → queda lo del otro
   - si los dos cambiamos la MISMA celda → queda la última que se guardó
   Además, antes de los cambios grandes se guarda una copia en
   tableros/{FIREBASE_DOC}/historial para poder restaurarla.
   ========================================================= */

const nube = {
  activa: false, ref: null, db: null, unsub: null, timer: null,
  pendiente: null, refrescar: false, primeraCarga: true,
  base: null, subiendo: false, otraVez: false, reintentar: false,
};

function configLista() {
  return typeof FIREBASE_CONFIG === 'object' && FIREBASE_CONFIG &&
         FIREBASE_CONFIG.apiKey && !/PEGA|TU_/i.test(FIREBASE_CONFIG.apiKey) && FIREBASE_CONFIG.projectId;
}

function estadoNube(texto, tipo) {
  const el = $('#nubeEstado');
  el.textContent = texto;
  el.className = 'nube-estado ' + (tipo || '');
}

/** JSON con llaves ordenadas, para comparar sin importar el orden */
function estable(v) {
  if (Array.isArray(v)) return '[' + v.map(estable).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + estable(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
const igual = (a, b) => estable(a) === estable(b);
const copia = (x) => JSON.parse(JSON.stringify(x));

/* ---------- Combinar cambios (base, local, servidor) ---------- */

/** Objeto plano: por cada campo, si yo lo cambié queda lo mío; si no, lo del servidor */
function mezclarCampos(b, l, s, saltar) {
  b = b || {}; l = l || {}; s = s || {};
  const r = {};
  new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(s)]).forEach((k) => {
    if (k === saltar) return;
    const v = igual(l[k], b[k]) ? s[k] : l[k];
    if (v !== undefined) r[k] = v;
  });
  return r;
}

function mezclarIndicador(b, l, s) {
  const r = mezclarCampos(b, l, s, 'meses');
  r.meses = Array.from({ length: 12 }, (_, i) =>
    mezclarCampos(b.meses && b.meses[i], l.meses[i], s.meses[i]));
  return r;
}

/** Combina el tablero local con el del servidor, usando la base como punto de partida */
function mezclar(base, local, srv) {
  const mapa = (x) => new Map((x.indicadores || []).map((i) => [i.id, i]));
  const B = mapa(base), L = mapa(local), S = mapa(srv);
  const ids = [...S.keys(), ...[...L.keys()].filter((id) => !S.has(id))];
  const indicadores = [];
  ids.forEach((id) => {
    const b = B.get(id), l = L.get(id), s = S.get(id);
    if (l && s) indicadores.push(b ? mezclarIndicador(b, l, s) : l);
    else if (s) { if (!b || !igual(b, s)) indicadores.push(s); } // nuevo allá, o lo borré yo pero el otro lo editó
    else if (l) { if (!b || !igual(b, l)) indicadores.push(l); } // nuevo aquí, o lo borró el otro pero yo lo editó
  });
  return copia({
    indicadores: indicadores.length ? indicadores : (srv.indicadores.length ? srv.indicadores : local.indicadores),
    config: mezclarCampos(base.config, local.config, srv.config),
  });
}

/* ---------- Estado local ---------- */

const datosLocales = () => copia({ indicadores: state.indicadores, config: state.config });
const limpio = (d) => ({ indicadores: d.indicadores, config: Object.assign({}, CONFIG_BASE, d.config || {}) });
const claveBase = () => 'tablero-base-' + ((typeof FIREBASE_DOC === 'string' && FIREBASE_DOC.trim()) || 'principal');

function fijarBase(d) {
  nube.base = copia(d);
  try { localStorage.setItem(claveBase(), JSON.stringify(nube.base)); } catch (e) { /* sin almacenamiento */ }
}

function cargarBase() {
  try { const b = JSON.parse(localStorage.getItem(claveBase())); if (valido(b)) nube.base = b; } catch (e) { /* sin base */ }
}

const escribiendo = () => {
  const a = document.activeElement;
  return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('#captura');
};

const refrescarVista = () => refrescarTodo();

/** Pone en pantalla un tablero nuevo sin perder qué indicador estabas viendo */
function aplicarEstado(d) {
  const actualId = state.actual;
  state = { indicadores: copia(d.indicadores), config: Object.assign({}, CONFIG_BASE, d.config || {}), actual: actualId };
  if (!state.indicadores.some((i) => i.id === state.actual)) state.actual = state.indicadores[0].id;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* sin almacenamiento */ }
  guardar.firma = JSON.stringify([state.indicadores, state.config]); // lo que llegó no cuenta como cambio mío
  if (escribiendo()) nube.refrescar = true; // no se redibuja mientras escribes
  else refrescarVista();
}

/** Llega una versión de la nube: se combina con lo que aún no he subido */
function aplicarRemoto(d) {
  if (!valido(d)) return;
  if (d.actualizado && typeof d.actualizado.toMillis === 'function') marcarActualizado(d.actualizado.toMillis());
  const remoto = limpio(d);
  const local = datosLocales();
  const nuevo = nube.base ? mezclar(nube.base, local, remoto) : remoto;
  fijarBase(remoto);
  if (!igual(nuevo, local)) aplicarEstado(nuevo);
  if (!igual(nuevo, remoto)) window.alGuardar(); // tengo cambios que la nube aún no tiene
}

/* Si llega un cambio mientras escribes, se aplica cuando sales del campo */
document.addEventListener('focusout', () => setTimeout(() => {
  if (escribiendo()) return;
  if (nube.pendiente) { const d = nube.pendiente; nube.pendiente = null; aplicarRemoto(d); }
  if (nube.refrescar) { nube.refrescar = false; refrescarVista(); }
}, 0));

/* ---------- Subir a la nube ---------- */

function subir() {
  if (!nube.activa || !nube.ref) return;
  if (nube.subiendo) { nube.otraVez = true; return; }
  if (!navigator.onLine) {
    nube.reintentar = true;
    estadoNube('Sin conexión: se guardará al reconectar', 'saving');
    return;
  }
  nube.subiendo = true;
  const enviado = datosLocales();
  const base = nube.base;
  let resultado = enviado;

  // La transacción lee la versión del servidor justo antes de guardar y combina;
  // si otra persona guardó en medio, Firestore la repite sola.
  nube.db.runTransaction((tx) => tx.get(nube.ref).then((snap) => {
    const d = snap.exists ? snap.data() : null;
    const srv = d && valido(d) ? limpio(d) : null;
    resultado = srv ? mezclar(base || srv, enviado, srv) : enviado;
    tx.set(nube.ref, Object.assign(copia(resultado), { actualizado: firebase.firestore.FieldValue.serverTimestamp() }));
  })).then(() => {
    fijarBase(resultado);
    // Junta lo que traía el servidor con lo que escribiste mientras se subía
    const ahora = datosLocales();
    const nuevo = mezclar(enviado, ahora, resultado);
    if (!igual(nuevo, ahora)) aplicarEstado(nuevo);
    if (!nube.otraVez) estadoNube('Guardado en la nube', 'ok');
  }).catch((e) => {
    if (e.code === 'unavailable' || !navigator.onLine) {
      nube.reintentar = true;
      estadoNube('Sin conexión: se guardará al reconectar', 'saving');
    } else {
      estadoNube(e.code === 'permission-denied' ? 'Sin permiso para guardar: revisa las reglas de Firestore' : 'Error al guardar', 'err');
    }
  }).finally(() => {
    nube.subiendo = false;
    if (nube.otraVez) { nube.otraVez = false; subir(); }
  });
}

window.addEventListener('online', () => {
  if (nube.reintentar) { nube.reintentar = false; estadoNube('Guardando…', 'saving'); subir(); }
});

window.alGuardar = function () {
  if (!nube.activa) return;
  estadoNube('Guardando…', 'saving');
  clearTimeout(nube.timer);
  nube.timer = setTimeout(subir, 700);
};

/* ---------- Historial de versiones en la nube ---------- */

const historial = () => nube.ref && nube.ref.collection('historial');

/** Guarda una copia del tablero tal como está ahora (antes de un cambio grande) */
window.guardarVersion = function (motivo) {
  if (!nube.activa || !historial()) return Promise.resolve(false);
  const d = datosLocales();
  return historial().add({
    motivo: String(motivo || 'Copia').slice(0, 120),
    fecha: firebase.firestore.FieldValue.serverTimestamp(),
    ms: Date.now(),
    indicadores: d.indicadores,
    config: d.config,
  }).then(() => true).catch(() => false);
};

window.listarVersiones = function (n) {
  if (!nube.activa || !historial()) return Promise.resolve(null);
  return historial().orderBy('ms', 'desc').limit(n || 15).get()
    .then((q) => q.docs.map((doc) => Object.assign({ id: doc.id }, doc.data())))
    .catch(() => null);
};

/** Una copia automática al día, la primera vez que alguien abre el tablero */
function copiaDiaria() {
  listarVersiones(1).then((v) => {
    if (v == null) return;
    if (!v.length || Date.now() - v[0].ms > 20 * 3600 * 1000) guardarVersion('Copia automática del día');
  });
}

/* ---------- Conexión ---------- */

/** Quita las tarjetas de carga (las que brillan mientras llega la nube) */
function terminarCarga() { document.body.classList.remove('cargando'); }

function escucharDatos() {
  nube.primeraCarga = true;
  estadoNube('Conectando…', 'saving');
  nube.unsub = nube.ref.onSnapshot((snap) => {
    terminarCarga();
    if (!snap.exists) {
      // Primera vez: se suben los datos que tiene la página (tus 9 secciones)
      if (nube.primeraCarga) { nube.primeraCarga = false; nube.activa = true; subir(); }
      return;
    }
    if (snap.metadata.hasPendingWrites) return;
    const d = snap.data();
    nube.activa = true;
    if (nube.primeraCarga) {
      nube.primeraCarga = false;
      // Si hay una base guardada, se conservan los cambios hechos sin conexión antes de recargar
      aplicarRemoto(d);
      estadoNube('Guardado en la nube', 'ok');
      copiaDiaria();
      return;
    }
    if (escribiendo()) nube.pendiente = d; else aplicarRemoto(d);
  }, (e) => {
    terminarCarga();
    nube.activa = false;
    estadoNube(e.code === 'permission-denied'
      ? 'Sin permiso: revisa las reglas de Firestore y que el acceso anónimo esté activo'
      : 'No se pudo conectar con Firebase', 'err');
  });
}

function iniciarNube() {
  if (!configLista()) { estadoNube('Modo local', ''); return; }
  if (typeof firebase === 'undefined') { estadoNube('No se pudo cargar Firebase (revisa la conexión)', 'err'); return; }

  firebase.initializeApp(FIREBASE_CONFIG);
  const db = firebase.firestore();
  db.enablePersistence({ synchronizeTabs: true }).catch(() => { /* otra pestaña o navegador sin soporte */ });
  nube.db = db;
  const docId = (typeof FIREBASE_DOC === 'string' && FIREBASE_DOC.trim()) || 'principal';
  nube.ref = db.collection('tableros').doc(docId);
  cargarBase();
  $('#hintGuardado').textContent = 'Los cambios se guardan solos en la nube.';
  $('#hintRespaldo').textContent = 'Los datos se guardan en la nube y además hay copias automáticas. Igual puedes descargar un respaldo propio.';
  estadoNube('Conectando…', 'saving');
  // Primera vez en este navegador: en vez de mostrar datos de ejemplo, se espera a la nube (máximo 8 s)
  if (!habiaDatos) { document.body.classList.add('cargando'); setTimeout(terminarCarga, 8000); }

  let escuchando = false;
  const empezar = () => { if (!escuchando) { escuchando = true; escucharDatos(); } };

  firebase.auth().onAuthStateChanged((user) => {
    if (user) { empezar(); return; }
    firebase.auth().signInAnonymously().catch((e) => {
      if (/operation-not-allowed|admin-restricted/.test(e.code || '')) {
        estadoNube('Activa el acceso "Anónimo" en Firebase Authentication', 'err');
      } else if (/network/.test(e.code || '')) {
        estadoNube('Sin conexión: trabajando con los datos de este navegador', 'saving');
      }
      empezar(); // por si las reglas de Firestore permiten el acceso sin ingreso
    });
  });
}

iniciarNube();

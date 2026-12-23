/* =========================================================
   Base: constantes, utilidades, datos, guardado y deshacer.
   Se carga primero; los demás archivos usan lo que define.
   ========================================================= */

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const ABR   = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
const KEY   = 'tablero-cumplimiento-v2';
const COL   = { red: '#e24b4a', amber: '#ef9f27', green: '#639922' };

/* ---------- Utilidades ---------- */
const $   = (s) => document.querySelector(s);
const fmt = (n, d = 0) => Number(n).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

/**
 * Convierte texto a número. Vacío o algo que no es número (como "12 kg") = NaN.
 *  - Formato Colombia:   1.234.567,5 · 1,5 (coma decimal) · 1.500 (punto de miles)
 *  - Con punto decimal:  1234.5 · 1,234,567.5 (comas de miles)
 *  - Acepta signo (-1.500), espacios y $.
 * Con un solo punto: si lleva grupos de 3 cifras detrás (1.500, 1.500.000) es de miles;
 * si no (1.5, 12.75, 1234.5) es decimal. Con una sola coma siempre es decimal (1,500 = 1,5).
 * Con punto y coma a la vez, el que va de último es el decimal.
 */
function num(v) {
  if (typeof v === 'number') return isFinite(v) ? v : NaN;
  let s = String(v ?? '').trim().replace(/[\s$\u00a0]/g, '');
  if (!s) return NaN;
  let signo = 1;
  if (/^[-−]/.test(s)) { signo = -1; s = s.slice(1); }
  else if (s[0] === '+') s = s.slice(1);
  const c = s.lastIndexOf(','), p = s.lastIndexOf('.');
  if (c >= 0 && p >= 0) s = c > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c >= 0) s = /^\d{1,3}(,\d{3}){2,}$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
  return signo * Number(s);
}

/** Aviso abajo a la derecha. Con `accion` muestra un botón (por ejemplo "Deshacer") y dura más. */
function toast(msg, accion) {
  const t = $('#toast');
  t.textContent = msg;
  if (accion) {
    const b = document.createElement('button');
    b.className = 'toast-btn';
    b.textContent = accion.texto;
    b.addEventListener('click', () => { t.classList.remove('show'); accion.fn(); });
    t.appendChild(b);
  }
  t.classList.toggle('con-accion', !!accion);
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), accion ? 9000 : 2200);
}


/** Confirmación en dos clics (sin ventanas emergentes del navegador) */
function confirmar(btn, texto, accion) {
  if (btn.dataset.armado) {
    clearTimeout(btn._t); delete btn.dataset.armado;
    btn.textContent = btn.dataset.orig; accion(); return;
  }
  btn.dataset.orig = btn.textContent; btn.dataset.armado = '1';
  btn.textContent = texto;
  btn._t = setTimeout(() => { delete btn.dataset.armado; btn.textContent = btn.dataset.orig; }, 4000);
}

function estado(v, ind) {
  if (v >= ind.hi / 100) return { t: 'En meta',      c: 'green' };
  if (v >= ind.lo / 100) return { t: 'En riesgo',    c: 'amber' };
  return                        { t: 'Bajo la meta', c: 'red' };
}

/* ---------- Datos ---------- */
function nuevoIndicador(nombre) {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    nombre: nombre || 'Nuevo indicador',
    anio: new Date().getFullYear(),
    unidad: '',
    lo: 70,
    hi: 90,
    meses: Array.from({ length: 12 }, () => ({ meta: '', real: '' })),
  };
}

function ejemplo() {
  const ind = nuevoIndicador('Venta de combustible (ejemplo)');
  ind.unidad = 'galones';
  const d = [[1000,820],[1000,910],[1100,1050],[1100,760],[1200,1180],[1200,1090],
             [1250,1260],[1250,980],[1300,1210],[1300,1105],[1350,''],[1400,'']];
  ind.meses = d.map(([meta, real]) => ({ meta: String(meta), real: String(real) }));
  return ind;
}

function valido(s) {
  return s && Array.isArray(s.indicadores) && s.indicadores.length &&
         s.indicadores.every((i) => i && Array.isArray(i.meses) && i.meses.length === 12);
}

function cargar() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (valido(s)) return s;
  } catch (e) { /* sin datos guardados */ }
  if (typeof DATOS_INICIALES !== 'undefined' && valido(DATOS_INICIALES)) return JSON.parse(JSON.stringify(DATOS_INICIALES));
  const e = ejemplo();
  return { indicadores: [e], actual: e.id };
}

/**
 * Une cada indicador con el mismo indicador de otros años mediante `grupo`,
 * así la comparación con el año anterior no se pierde si le cambias el nombre.
 * Es determinista: dos navegadores llegan al mismo resultado.
 */
function enlazarAnios() {
  let cambio = false;
  state.indicadores.forEach((i) => {
    if (i.grupo) return;
    const mismos = state.indicadores.filter((x) => x.nombre === i.nombre);
    const conGrupo = mismos.find((x) => x.grupo);
    i.grupo = conGrupo ? conGrupo.grupo
      : mismos.slice().sort((a, b) => Number(a.anio) - Number(b.anio) || (a.id < b.id ? -1 : 1))[0].id;
    cambio = true;
  });
  return cambio;
}

/** El mismo indicador en el año anterior: primero por grupo y, si no hay, por nombre */
function anterior(ind) {
  const a = Number(ind.anio) - 1;
  const g = ind.grupo || ind.id;
  return state.indicadores.find((p) => Number(p.anio) === a && (p.grupo || p.id) === g)
      || state.indicadores.find((p) => Number(p.anio) === a && p.nombre === ind.nombre);
}

function guardar() {
  enlazarAnios();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* almacenamiento no disponible */ }
  if (typeof window.alGuardar === 'function') window.alGuardar(); // sincronización con la nube (nube.js)
}

let state = cargar();
const CONFIG_BASE = { empresa: '', logo: '', color: '#1f5fbf', corte: '' };
state.config = Object.assign({}, CONFIG_BASE, state.config || {});
const actual = () => state.indicadores.find((i) => i.id === state.actual) || state.indicadores[0];

/* =========================================================
   DESHACER
   Antes de cada cambio grande se guarda una foto del tablero
   (las últimas 10, en este navegador). Si hay nube, además se
   guarda una copia en el historial compartido.
   ========================================================= */
const KEY_DESHACER = 'tablero-deshacer';
let pilaDeshacer = [];
try { const p = JSON.parse(localStorage.getItem(KEY_DESHACER)); if (Array.isArray(p)) pilaDeshacer = p.filter((x) => x && valido(x.datos)); } catch (e) { /* vacía */ }

function guardarPila() {
  // Si no cabe en el almacenamiento, se van quitando las más viejas
  while (pilaDeshacer.length) {
    try { localStorage.setItem(KEY_DESHACER, JSON.stringify(pilaDeshacer)); return; }
    catch (e) { pilaDeshacer.shift(); }
  }
  try { localStorage.removeItem(KEY_DESHACER); } catch (e) { /* sin almacenamiento */ }
}

/** Toma la foto antes de un cambio grande. `nube` = true también guarda copia en el historial compartido */
function puntoDeshacer(motivo, nube) {
  pilaDeshacer.push({ motivo, ms: Date.now(), datos: JSON.parse(JSON.stringify({ indicadores: state.indicadores, config: state.config, actual: state.actual })) });
  if (pilaDeshacer.length > 10) pilaDeshacer.shift();
  guardarPila();
  if (nube && typeof window.guardarVersion === 'function') window.guardarVersion('Antes de: ' + motivo);
  renderDeshacer();
}

function deshacer() {
  const p = pilaDeshacer.pop();
  if (!p) { toast('No hay nada para deshacer'); return; }
  guardarPila();
  state = p.datos;
  state.config = Object.assign({}, CONFIG_BASE, state.config || {});
  if (!state.indicadores.some((i) => i.id === state.actual)) state.actual = state.indicadores[0].id;
  guardar();
  refrescarTodo();
  toast('Se deshizo: ' + p.motivo);
}

const accionDeshacer = { texto: 'Deshacer', fn: () => deshacer() };

function renderDeshacer() {
  const b = $('#btnDeshacer');
  if (!b) return;
  const p = pilaDeshacer[pilaDeshacer.length - 1];
  b.disabled = !p;
  b.textContent = p ? `Deshacer: ${p.motivo}` : 'Nada para deshacer';
}

/** Vuelve a dibujar la vista que está abierta */
function refrescarTodo() {
  renderConfig();
  if ($('#informe').classList.contains('active')) renderInforme();
  else if ($('#seccion').classList.contains('active')) renderSeccion();
  else if ($('#porMes').classList.contains('active')) renderMes();
  else renderCaptura();
  renderDeshacer();
}

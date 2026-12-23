/* Carga los scripts del tablero en un entorno de prueba (sin navegador).
   Se simula lo mínimo: document, localStorage y window. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function elementoFalso() {
  return {
    textContent: '', className: '', value: '', innerHTML: '', style: {}, dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener() {}, appendChild() {}, focus() {}, select() {},
  };
}

/** Devuelve un contexto con los archivos de js/ indicados ya cargados, en ese orden */
function cargarScripts(archivos, extra = {}) {
  const memoria = {};
  const ctx = {
    console,
    document: {
      querySelector: () => elementoFalso(),
      querySelectorAll: () => [],
      addEventListener() {},
      createElement: () => elementoFalso(),
      activeElement: null,
      documentElement: { style: { setProperty() {} } },
    },
    localStorage: {
      getItem: (k) => (k in memoria ? memoria[k] : null),
      setItem: (k, v) => { memoria[k] = String(v); },
      removeItem: (k) => { delete memoria[k]; },
    },
    navigator: { onLine: true },
    addEventListener() {},
    ...extra,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  archivos.forEach((a) => {
    const ruta = path.join(__dirname, '..', 'js', a);
    vm.runInContext(fs.readFileSync(ruta, 'utf8'), ctx, { filename: ruta });
  });
  // Las variables con let/const de los scripts no quedan en ctx: se leen con ver('nombre')
  ctx.ver = (expr) => vm.runInContext(expr, ctx);
  return ctx;
}

/** Copia "normal" de un valor creado dentro del contexto (para comparar con deepStrictEqual) */
const plano = (x) => JSON.parse(JSON.stringify(x));

module.exports = { cargarScripts, plano };

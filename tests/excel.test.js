const test = require('node:test');
const assert = require('node:assert/strict');
const { cargarScripts, plano } = require('./ayuda');

// En vez de un .xlsx real, cada "hoja" ya es la lista de filas que daría XLSX.utils.sheet_to_json
const XLSX = { utils: { sheet_to_json: (hoja) => hoja } };
const ctx = cargarScripts(['base.js', 'excel.js'], { XLSX });
const leer = (hojas) => plano(ctx.leerLibro({ SheetNames: Object.keys(hojas), Sheets: hojas }));

const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

/** Arma una tabla como la del Excel original: título, encabezado y una fila por mes */
function tabla(titulo, encabezado, filas) {
  return [[titulo], encabezado, ...MESES.map((m, i) => [m, ...(filas[i] || [])])];
}

test('lee una tabla con año anterior, real y meta', () => {
  const filas = MESES.map((_, i) => [1000 + i, 900 + i, 1200]);
  const [t, ...resto] = leer({ PCC: tabla('HISTÓRICO DE COMPRA DE CAFE CPS (KG)', ['MES', '2025', 'REAL 2026', 'META'], filas) });
  assert.equal(resto.length, 0);
  assert.equal(t.nombre, 'Compra de café CPS');
  assert.equal(t.unidad, 'kg');
  assert.equal(t.anio, 2026);
  assert.deepEqual(t.meses[0], { meta: '1200', real: '900', ant: '1000' });
  assert.deepEqual(t.meses[11], { meta: '1200', real: '911', ant: '1011' });
});

test('los meses en cero al final quedan pendientes (sin real)', () => {
  const filas = MESES.map((_, i) => [null, i < 3 ? 500 : 0, 800]);
  const [t] = leer({ H: tabla('Producción de café húmedo', ['MES', '', 'REAL 2026', 'META'], filas) });
  assert.equal(t.meses[2].real, '500');
  assert.equal(t.meses[3].real, '');
  assert.equal(t.meses[11].real, '');
  assert.equal(t.meses[11].meta, '800');
});

test('un cero en medio del año sí se conserva', () => {
  const filas = MESES.map((_, i) => [null, i === 1 ? 0 : 100, 100]);
  const [t] = leer({ H: tabla('Venta de producto terminado', ['MES', '', 'REAL 2026', 'META'], filas) });
  assert.equal(t.meses[1].real, '0');
});

test('celdas escritas como texto en formato Colombia', () => {
  const filas = MESES.map(() => ['', '1.500', '2.000,5']);
  const [t] = leer({ H: tabla('Despachos de exportación', ['MES', '', 'REAL 2026', 'META'], filas) });
  assert.equal(t.meses[0].real, '1500');
  assert.equal(t.meses[0].meta, '2000.5');
});

test('redondea a 2 decimales', () => {
  const filas = MESES.map(() => [null, 10.126, 20.004]);
  const [t] = leer({ H: tabla('Indicador con decimales', ['MES', '', 'REAL 2026', 'META'], filas) });
  assert.equal(t.meses[0].real, '10.13');
  assert.equal(t.meses[0].meta, '20');
});

test('encuentra varias tablas en varias hojas', () => {
  const f = MESES.map(() => [null, 1, 2]);
  const r = leer({
    A: [...tabla('Primera tabla larga', ['MES', '', 'REAL 2026', 'META'], f), [], ...tabla('Segunda tabla larga', ['MES', '', 'REAL 2026', 'META'], f)],
    B: tabla('Tercera tabla larga', ['MES', '', 'REAL 2025', 'META'], f),
  });
  assert.deepEqual(r.map((t) => [t.nombre, t.anio]), [['Primera tabla larga', 2026], ['Segunda tabla larga', 2026], ['Tercera tabla larga', 2025]]);
});

test('ignora tablas sin columna Meta o sin meses', () => {
  const f = MESES.map(() => [null, 1, 2]);
  assert.equal(leer({ H: tabla('Tabla sin meta', ['MES', '', 'REAL 2026', 'OTRA'], f) }).length, 0);
  assert.equal(leer({ H: [['Solo un título'], ['MES', '', 'REAL', 'META'], ['TOTAL', 1, 2]] }).length, 0);
});

test('sin título usa el nombre de la hoja', () => {
  const [t] = leer({ Hoja1: [['MES', '', 'REAL 2026', 'META'], ...MESES.map((m) => [m, null, 1, 2])] });
  assert.equal(t.nombre, 'Hoja1 fila 1');
});

test('combinarTablas: una celda vacía del Excel no borra lo que había', () => {
  const indicadores = [{
    id: 'x', nombre: 'Compra de café CPS', anio: 2026, unidad: '', lo: 70, hi: 90,
    meses: Array.from({ length: 12 }, (_, i) => ({ meta: '100', real: i < 2 ? '90' : '', ant: '80' })),
  }];
  const tablas = [{
    nombre: 'Compra de café CPS', anio: 2026, unidad: 'kg',
    meses: Array.from({ length: 12 }, (_, i) => ({ meta: '120', real: i === 0 ? '95' : '', ant: '' })),
  }, {
    nombre: 'Nuevo indicador del Excel', anio: 2026, unidad: '',
    meses: Array.from({ length: 12 }, () => ({ meta: '1', real: '', ant: '' })),
  }];
  const r = plano(ctx.combinarTablas(indicadores, tablas));
  assert.deepEqual(r, { nuevos: 1, actualizados: 1 });
  const ex = plano(indicadores[0]);
  assert.deepEqual(ex.meses[0], { meta: '120', real: '95', ant: '80' }); // se actualiza
  assert.deepEqual(ex.meses[1], { meta: '120', real: '90', ant: '80' }); // real y ant se conservan
  assert.equal(ex.unidad, 'kg');
  assert.equal(indicadores.length, 2);
  assert.equal(indicadores[1].nombre, 'Nuevo indicador del Excel');
});

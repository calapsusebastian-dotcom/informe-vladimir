const test = require('node:test');
const assert = require('node:assert/strict');
const { cargarScripts } = require('./ayuda');

const { num } = cargarScripts(['base.js']);

const casos = (lista) => lista.forEach(([entrada, esperado]) => {
  const r = num(entrada);
  if (Number.isNaN(esperado)) assert.ok(Number.isNaN(r), `num(${JSON.stringify(entrada)}) debería ser NaN y dio ${r}`);
  else assert.equal(r, esperado, `num(${JSON.stringify(entrada)})`);
});

test('formato Colombia: punto de miles y coma decimal', () => casos([
  ['1.500', 1500],
  ['1.500.000', 1500000],
  ['1.234.567,89', 1234567.89],
  ['1,5', 1.5],
  ['0,75', 0.75],
  ['1,500', 1.5], // una sola coma siempre es decimal
]));

test('punto decimal', () => casos([
  ['1.5', 1.5],
  ['12.75', 12.75],
  ['151082.5', 151082.5], // así se guardan los datos que vienen del Excel
  ['1234.567', 1234.567], // 4 cifras antes del punto: no puede ser de miles
  ['.5', 0.5],
]));

test('formato con comas de miles y punto decimal', () => casos([
  ['1,234,567', 1234567],
  ['1,234.5', 1234.5],
  ['1,234,567.89', 1234567.89],
]));

test('signo, espacios y $', () => casos([
  ['-1.500', -1500],
  ['-1,5', -1.5],
  ['+20', 20],
  ['$ 1.500', 1500],
  ['  2.000  ', 2000],
  ['1 500', 1500],
]));

test('números que ya vienen como número', () => casos([
  [1500, 1500],
  [0, 0],
  [-3.25, -3.25],
  [Infinity, NaN],
]));

test('vacío o texto que no es número da NaN', () => casos([
  ['', NaN],
  [null, NaN],
  [undefined, NaN],
  ['abc', NaN],
  ['12 kg', NaN],
  ['1.2.3', NaN],
  ['1,2,3', NaN],
  ['1.5.6', NaN],
  ['-', NaN],
]));

test('un valor guardado se vuelve a leer igual', () => {
  // Lo que se guarda al importar Excel (máx. 2 decimales) no cambia al releerlo
  [1500, 1234.5, 0.75, 151082.5, 100.25, 1.5].forEach((n) => {
    assert.equal(num(String(+n.toFixed(2))), n);
  });
});

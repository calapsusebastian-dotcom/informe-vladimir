const test = require('node:test');
const assert = require('node:assert/strict');
const { cargarScripts, plano } = require('./ayuda');

// nube.js sin FIREBASE_CONFIG queda en "modo local": solo se prueban las funciones de combinar
const ctx = cargarScripts(['base.js', 'nube.js']);
const mezclar = (b, l, s) => plano(ctx.mezclar(b, l, s));

const meses = () => Array.from({ length: 12 }, () => ({ meta: '', real: '', ant: '' }));
const ind = (id, nombre) => ({ id, nombre, anio: 2026, unidad: '', lo: 70, hi: 90, meses: meses() });
const copia = (x) => JSON.parse(JSON.stringify(x));
const base = { indicadores: [ind('a', 'A'), ind('b', 'B')], config: { empresa: '', logo: '', color: '#1f5fbf', corte: '' } };

test('dos personas editando meses distintos: se guardan los dos', () => {
  const yo = copia(base), otro = copia(base);
  yo.indicadores[0].meses[0].real = '100';
  otro.indicadores[0].meses[1].real = '200';
  const r = mezclar(base, yo, otro);
  assert.equal(r.indicadores[0].meses[0].real, '100');
  assert.equal(r.indicadores[0].meses[1].real, '200');
});

test('se combinan nombres, indicadores nuevos y configuración', () => {
  const yo = copia(base), otro = copia(base);
  otro.indicadores[1].nombre = 'B renombrado';
  yo.indicadores.push(ind('c', 'C nuevo'));
  otro.config.empresa = 'Mi empresa';
  const r = mezclar(base, yo, otro);
  assert.equal(r.indicadores[1].nombre, 'B renombrado');
  assert.deepEqual(r.indicadores.map((i) => i.id), ['a', 'b', 'c']);
  assert.equal(r.config.empresa, 'Mi empresa');
});

test('borrar un indicador se respeta, salvo que el otro lo haya editado', () => {
  const yo = copia(base);
  yo.indicadores = yo.indicadores.filter((i) => i.id !== 'b');
  assert.ok(!mezclar(base, yo, copia(base)).indicadores.some((i) => i.id === 'b'));

  const otro = copia(base);
  otro.indicadores[1].meses[3].meta = '5';
  assert.ok(mezclar(base, yo, otro).indicadores.some((i) => i.id === 'b'));
});

test('la misma celda cambiada por los dos: queda la de quien guarda', () => {
  const yo = copia(base), otro = copia(base);
  yo.indicadores[0].meses[0].meta = '1';
  otro.indicadores[0].meses[0].meta = '2';
  assert.equal(mezclar(base, yo, otro).indicadores[0].meses[0].meta, '1');
});

test('sin cambios locales queda exactamente lo del servidor', () => {
  const otro = copia(base);
  otro.indicadores[0].meses[5].real = '7';
  assert.deepEqual(mezclar(base, copia(base), otro), otro);
});

test('el resultado no comparte objetos con lo que recibe', () => {
  const yo = copia(base);
  const r = ctx.mezclar(base, yo, copia(base));
  r.indicadores[0].meses[0].real = 'x';
  assert.equal(yo.indicadores[0].meses[0].real, '');
});

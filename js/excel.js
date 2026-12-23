/* =========================================================
   Excel: importar y exportar
   - Importar: busca en todas las hojas tablas con meses (ENE…DIC)
     y una columna "Meta". El real es la columna justo a la izquierda.
   - Exportar: arma un .xlsx con el resumen, el mes elegido, el
     semáforo y el detalle mes a mes del año que se está viendo.
   ========================================================= */
const MES3 = ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
const mesIdx = (v) => typeof v === 'string' ? MES3.indexOf(v.trim().toUpperCase().slice(0, 3)) : -1;
const txt = (v) => (v == null ? '' : String(v)).trim();

/** Valor de una celda como texto para guardar ('' si está vacía o no es número). Máximo 2 decimales. */
function celda(v) {
  const n = num(v);
  return isFinite(n) ? String(+n.toFixed(2)) : '';
}

function limpiarTitulo(t) {
  let s = txt(t).replace(/^hist[oó]rico\s+(de\s+)?/i, '');
  let unidad = '';
  const m = s.match(/\(([^)]*)\)/);
  if (m) { unidad = m[1].trim().toLowerCase(); s = s.replace(m[0], ''); }
  s = s.replace(/[\s\-–]+$/, '').replace(/\s*-\s*/g, ' – ').replace(/\s+/g, ' ').trim().toLowerCase();
  s = s.charAt(0).toUpperCase() + s.slice(1);
  s = s.replace(/\bcps\b/g, 'CPS').replace(/\bcafe\b/g, 'café').replace(/\bhumedo\b/g, 'húmedo')
       .replace(/\bproduccion\b/g, 'producción').replace(/^produccion/i, 'Producción').replace(/\bexportacion/g, 'exportación');
  unidad = unidad.replace(/(\d+)\s*kg/, 'de $1 kg');
  return { nombre: s, unidad };
}

/** Lee las filas de una hoja (lista de listas) y devuelve las tablas que encuentra */
function leerFilas(rows, hoja) {
  const encontrados = [];
  rows.forEach((row, r) => {
    if (!row || mesIdx(rows[r + 1] && rows[r + 1][0]) !== 0) return;
    const cMeta = row.findIndex((v, c) => c > 1 && /^meta/i.test(txt(v)));
    if (cMeta < 0) return;
    const cReal = cMeta - 1;

    // Título: la fila de texto más cercana hacia arriba
    let titulo = '';
    for (let k = r - 1; k >= Math.max(0, r - 4); k--) {
      const a = txt(rows[k] && rows[k][0]);
      if (a && a.length > 8 && mesIdx(a) < 0 && !/^total/i.test(a)) { titulo = a; break; }
    }
    if (!titulo) titulo = `${hoja} fila ${r + 1}`;
    const { nombre, unidad: u1 } = limpiarTitulo(titulo);

    const hReal = txt(row[cReal]), hMeta = txt(row[cMeta]);
    let unidad = u1;
    if (!unidad) unidad = /kg/i.test(hReal + hMeta) ? 'kg' : /s\/s|saco/i.test(hReal) ? 'sacos' : /lb/i.test(hReal + hMeta) ? 'lb' : '';
    const anioM = (hReal.match(/(19|20)\d{2}/) || [])[0] || (typeof row[cReal] === 'number' ? row[cReal] : '');
    const anio = anioM ? Number(anioM) : new Date().getFullYear();

    // Columna del año anterior: la última antes del real cuyo encabezado sea ese año
    let cAnt = -1;
    for (let c = cReal - 1; c >= 1; c--) {
      const hv = txt(row[c]);
      if (hv === String(anio - 1) || new RegExp('\\b' + (anio - 1) + '\\b').test(hv)) { cAnt = c; break; }
    }

    const meses = Array.from({ length: 12 }, () => ({ meta: '', real: '', ant: '' }));
    for (let k = r + 1; k <= r + 14 && k < rows.length; k++) {
      const i = mesIdx(rows[k] && rows[k][0]);
      if (i < 0) continue;
      const m = celda(rows[k][cMeta]);
      meses[i].meta = Number(m) > 1 ? m : '';
      meses[i].real = celda(rows[k][cReal]);
      if (cAnt >= 0) meses[i].ant = celda(rows[k][cAnt]);
    }
    // Los meses en cero al final del año se toman como pendientes
    let ultimo = -1;
    meses.forEach((x, i) => { if (Number(x.real) > 0) ultimo = i; });
    meses.forEach((x, i) => { if (i > ultimo) x.real = ''; });

    encontrados.push({ nombre, unidad, anio, meses });
  });
  return encontrados;
}

function leerLibro(wb) {
  return wb.SheetNames.flatMap((hoja) =>
    leerFilas(XLSX.utils.sheet_to_json(wb.Sheets[hoja], { header: 1, raw: true, defval: null }), hoja));
}

/**
 * Pasa las tablas leídas del Excel a la lista de indicadores (la modifica).
 * Si ya existe (mismo nombre y año) se actualiza; una celda vacía en el Excel no borra lo que había.
 */
function combinarTablas(indicadores, tablas) {
  let nuevos = 0, actualizados = 0;
  const tomar = (nuevo, viejo) => (nuevo !== '' && nuevo != null ? nuevo : (viejo ?? ''));
  tablas.forEach((t) => {
    const ex = indicadores.find((i) => i.nombre === t.nombre && String(i.anio) === String(t.anio));
    if (ex) {
      ex.meses = ex.meses.map((x, i) => ({
        meta: tomar(t.meses[i].meta, x.meta),
        real: tomar(t.meses[i].real, x.real),
        ant: tomar(t.meses[i].ant, x.ant),
      }));
      ex.unidad = ex.unidad || t.unidad;
      actualizados++;
    } else {
      const n = nuevoIndicador(t.nombre);
      Object.assign(n, t);
      indicadores.push(n);
      nuevos++;
    }
  });
  return { nuevos, actualizados };
}

function importarExcel(file) {
  const err = $('#errExcel');
  if (typeof XLSX === 'undefined') {
    err.textContent = 'No se pudo cargar el lector de Excel. Revisa tu conexión a internet y vuelve a intentar.';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const wb = XLSX.read(new Uint8Array(reader.result), { type: 'array' });
      const tablas = leerLibro(wb);
      if (!tablas.length) {
        err.textContent = 'No encontré tablas con meses (ENE a DIC) y una columna "Meta". Revisa el archivo.';
        return;
      }
      puntoDeshacer(`subir el Excel "${file.name}"`, true);
      const antes = new Map(state.indicadores.map((i) => [i.id, JSON.stringify(i.meses)]));
      state.indicadores = state.indicadores.filter((i) => !/\(ejemplo\)$/.test(i.nombre));
      const { nuevos, actualizados } = combinarTablas(state.indicadores, tablas);
      if (!state.indicadores.some((i) => i.id === state.actual)) state.actual = state.indicadores[0].id;
      err.textContent = '';
      guardar();
      renderCaptura();
      toast(`Excel cargado: ${actualizados} actualizados, ${nuevos} nuevos`, accionDeshacer);
      pintarResumenExcel(file.name, antes);
    } catch (e) {
      err.textContent = 'No pude leer ese archivo. Asegúrate de que sea un Excel (.xlsx o .xls).';
    }
  };
  reader.readAsArrayBuffer(file);
}

/** Después de subir el Excel: qué secciones cambiaron y cuántos meses */
function pintarResumenExcel(archivo, antes) {
  let meses = 0;
  const filas = state.indicadores.map((ind) => {
    if (!antes.has(ind.id)) return { ind, nuevo: true, n: ind.meses.filter((x) => x.meta !== '' || x.real !== '').length };
    const viejos = JSON.parse(antes.get(ind.id));
    const n = ind.meses.filter((x, i) => ['meta', 'real', 'ant'].some((k) => String(x[k]) !== String(viejos[i][k]))).length;
    return { ind, nuevo: false, n };
  }).filter((f) => f.nuevo || f.n);
  filas.forEach((f) => { meses += f.n; });
  const items = filas.map((f) => `<li><span class="re-nom">${esc(f.ind.nombre)} <small>${esc(f.ind.anio)}</small></span>
    <span class="re-tag ${f.nuevo ? 'nuevo' : ''}">${f.nuevo ? 'Nueva' : f.n + (f.n === 1 ? ' mes' : ' meses')}</span></li>`).join('');
  $('#resumenExcel').innerHTML = `<div class="re-cab">
      <svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS_AVISO.ok}</svg>
      <div><strong>${esc(archivo)}</strong><span>${filas.length
        ? `${filas.length} ${filas.length === 1 ? 'sección cambió' : 'secciones cambiaron'} · ${meses} ${meses === 1 ? 'mes' : 'meses'} con datos nuevos`
        : 'Todo estaba igual: no hubo cambios'}</span></div>
      <button class="btn small" data-re="deshacer">Deshacer</button><button class="icon-btn re-x" data-re="cerrar" aria-label="Cerrar resumen">✕</button>
    </div>${items ? `<ul class="re-lista">${items}</ul>` : ''}`;
}

$('#resumenExcel').addEventListener('click', (e) => {
  const b = e.target.closest('[data-re]');
  if (!b) return;
  if (b.dataset.re === 'deshacer') accionDeshacer.fn();
  $('#resumenExcel').innerHTML = '';
});

/* Arrastrar el Excel a la zona (o tocarla para elegir el archivo) */
(function () {
  const zona = $('#zonaExcel');
  let dentro = 0;
  const hayArchivo = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
  zona.addEventListener('dragenter', (e) => { if (!hayArchivo(e)) return; e.preventDefault(); dentro++; zona.classList.add('arrastrando'); });
  zona.addEventListener('dragover', (e) => { if (hayArchivo(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  zona.addEventListener('dragleave', () => { if (--dentro <= 0) { dentro = 0; zona.classList.remove('arrastrando'); } });
  zona.addEventListener('drop', (e) => {
    e.preventDefault();
    dentro = 0;
    zona.classList.remove('arrastrando');
    const f = e.dataTransfer.files[0];
    if (!f) return;
    if (!/\.(xlsx|xls|xlsm)$/i.test(f.name)) { $('#errExcel').textContent = 'Ese archivo no es un Excel (.xlsx, .xls o .xlsm).'; return; }
    importarExcel(f);
  });
  // Tocar la zona (fuera de los botones) abre el selector de archivo
  zona.addEventListener('click', (e) => { if (!e.target.closest('button, label, input, a, #resumenExcel')) $('#fileExcel').click(); });
  // Si se suelta un archivo fuera de la zona, que el navegador no lo abra
  ['dragover', 'drop'].forEach((t) => window.addEventListener(t, (e) => { if (hayArchivo(e) && !zona.contains(e.target)) e.preventDefault(); }));
})();

$('#fileExcel').addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (f) importarExcel(f);
  e.target.value = '';
});

/* ---------- Exportar ---------- */

const F_NUM = '#,##0', F_PCT = '0.0%', F_PTS = '+0.0;-0.0;0.0';

/**
 * Arma una hoja con título, subtítulo, encabezados y filas.
 * `formatos` dice el formato de cada columna (por índice), por ejemplo { 2: F_NUM, 5: F_PCT }.
 */
function hojaExcel(titulo, sub, encabezado, filas, formatos) {
  const aoa = [[titulo], [sub], [], encabezado, ...filas];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const r0 = 4; // primera fila de datos (base 0)
  filas.forEach((f, i) => f.forEach((v, c) => {
    const ref = XLSX.utils.encode_cell({ r: r0 + i, c });
    if (ws[ref] && typeof v === 'number' && formatos[c]) ws[ref].z = formatos[c];
  }));
  ws['!cols'] = encabezado.map((h, c) => ({
    wch: Math.min(48, Math.max(10, String(h).length + 2, ...filas.map((f) => (f[c] == null ? 0 : String(typeof f[c] === 'number' ? fmt(f[c]) : f[c]).length + 2)))),
  }));
  if (filas.length) ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 3, c: 0 }, e: { r: 3 + filas.length, c: encabezado.length - 1 } }) };
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(0, encabezado.length - 1) } }];
  return ws;
}

const pct = (v) => (v == null || !isFinite(v) ? null : v);
const nVal = (v) => (isFinite(v) ? v : null);

/** Arma el libro con los datos del año que se está viendo. `mes` = mes para la hoja del mes (0–11). */
function libroExcel(anio, mes) {
  const lista = state.indicadores.filter((i) => String(i.anio) === String(anio));
  const ant = Number(anio) - 1;
  const cfg = state.config;
  const titulo = `${cfg.empresa ? cfg.empresa + ' · ' : ''}Informe de cumplimiento ${anio}`;
  const corte = cfg.corte || corteAuto();
  const sub = [corte ? `Corte: ${corte}` : '', `Generado el ${new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}`].filter(Boolean).join(' · ');
  const calc = lista.map((ind) => ({ ind, c: calcular(ind) }));
  const wb = XLSX.utils.book_new();

  // Resumen del año
  const resumen = calc.map(({ ind, c }) => [
    ind.nombre, ind.unidad || '',
    c.conDato ? c.tm : null, c.conDato ? c.tr : null, c.conDato ? c.tr - c.tm : null,
    pct(c.total), c.total != null ? estado(c.total, ind).t : 'Sin datos',
    c.conDato ? `${c.enMeta} de ${c.conDato}` : '',
    c.metaAnual || null, pct(c.avance), pct(c.vari),
  ]);
  XLSX.utils.book_append_sheet(wb, hojaExcel(titulo, sub,
    ['Sección', 'Unidad', 'Meta a la fecha', 'Real a la fecha', 'Diferencia', 'Cumplimiento', 'Estado', 'Meses en meta', 'Meta del año', 'Avance vs. meta del año', `vs. ${ant} (mismos meses)`],
    resumen, { 2: F_NUM, 3: F_NUM, 4: F_NUM, 5: F_PCT, 8: F_NUM, 9: F_PCT, 10: F_PCT }), 'Resumen');

  // El mes elegido, con la comparación contra el mes anterior
  const filasMes = calc.map(({ ind, c }) => {
    const d = c.datos[mes];
    let p = null;
    if (mes > 0) p = c.datos[mes - 1];
    else { const pi = anterior(ind); if (pi) p = calcular(pi).datos[11]; }
    return [
      ind.nombre, ind.unidad || '',
      d.m > 0 ? d.m : null, nVal(d.r), d.ok ? d.r - d.m : null,
      d.ok ? d.v : null, d.ok ? estado(d.v, ind).t : 'Sin real aún',
      d.ok && p && p.ok ? (d.v - p.v) * 100 : null,
    ];
  }).sort((a, b) => (b[5] ?? -1) - (a[5] ?? -1));
  XLSX.utils.book_append_sheet(wb, hojaExcel(`${titulo} · ${MESES[mes]}`, sub,
    ['Área', 'Unidad', 'Meta', 'Real', 'Diferencia', 'Cumplimiento', 'Estado', `vs. ${MESES[(mes + 11) % 12].toLowerCase()} (pts)`],
    filasMes, { 2: F_NUM, 3: F_NUM, 4: F_NUM, 5: F_PCT, 7: F_PTS }), MESES[mes]);

  // Semáforo: cumplimiento de cada mes
  const fmtSem = { 13: F_PCT };
  ABR.forEach((_, i) => { fmtSem[i + 1] = F_PCT; });
  XLSX.utils.book_append_sheet(wb, hojaExcel(`${titulo} · Semáforo`, sub,
    ['Sección', ...ABR, 'A la fecha'],
    calc.map(({ ind, c }) => [ind.nombre, ...c.datos.map((d) => (d.ok ? d.v : null)), pct(c.total)]),
    fmtSem), 'Semáforo');

  // Detalle mes a mes (una fila por sección y mes, fácil de filtrar o usar en tablas dinámicas)
  const detalle = [];
  calc.forEach(({ ind, c }) => c.datos.forEach((d, i) => detalle.push([
    ind.nombre, ind.unidad || '', i + 1, MESES[i],
    d.m > 0 ? d.m : null, nVal(d.r), d.ok ? d.r - d.m : null,
    d.ok ? d.v : null, d.ok ? estado(d.v, ind).t : 'Pendiente', nVal(d.a),
  ])));
  XLSX.utils.book_append_sheet(wb, hojaExcel(`${titulo} · Mes a mes`, sub,
    ['Sección', 'Unidad', 'N.º mes', 'Mes', 'Meta', 'Real', 'Diferencia', 'Cumplimiento', 'Estado', `Real ${ant}`],
    detalle, { 4: F_NUM, 5: F_NUM, 6: F_NUM, 7: F_PCT, 9: F_NUM }), 'Mes a mes');

  return wb;
}

function exportarExcel(mes) {
  if (typeof XLSX === 'undefined') { toast('No se pudo cargar Excel. Revisa tu conexión a internet.', null, 'error'); return; }
  const anio = anioActivo();
  const m = mes == null ? ultimoMesConDato() : mes;
  const nombre = `Informe ${anio}${state.config.empresa ? ' - ' + state.config.empresa : ''}`.replace(/[\\/:*?"<>|]/g, '');
  try {
    XLSX.writeFile(libroExcel(anio, m), nombre + '.xlsx', { compression: true });
    toast('Excel descargado');
  } catch (e) {
    toast('No pude crear el Excel.', null, 'error');
  }
}

document.querySelectorAll('[data-excel]').forEach((b) => b.addEventListener('click', () =>
  exportarExcel(b.dataset.excel === 'mes' ? mesSel : null)));

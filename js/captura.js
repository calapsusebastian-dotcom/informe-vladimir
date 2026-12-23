/* =========================================================
   Sección 1: Ingresar datos (tabla de meses, pegar, respaldo,
   deshacer y copias guardadas)
   ========================================================= */

function renderSelect() {
  const s = $('#selIndicador');
  s.innerHTML = state.indicadores
    .map((i) => `<option value="${i.id}">${esc(i.nombre)} · ${esc(i.anio)}</option>`)
    .join('');
  s.value = actual().id;
}

function renderCaptura() {
  const ind = actual();
  renderSelect();
  $('#nombre').value = ind.nombre;
  $('#anio').value = ind.anio;
  $('#unidad').value = ind.unidad;
  $('#lo').value = ind.lo;
  $('#hi').value = ind.hi;
  $('#errRangos').textContent = '';
  $('#thAnt').textContent = `Real ${Number(ind.anio) - 1 || 'año anterior'}`;

  const lblAnt = `Real ${Number(ind.anio) - 1 || 'año anterior'}`;
  $('#tablaMeses').innerHTML = MESES.map((m, i) => `
    <tr>
      <td class="mes">${m}</td>
      <td data-l="Meta"><input type="text" inputmode="decimal" data-i="${i}" data-k="meta" value="${esc(verNum(ind.meses[i].meta))}" aria-label="Meta ${m}"></td>
      <td data-l="Real"><input type="text" inputmode="decimal" data-i="${i}" data-k="real" value="${esc(verNum(ind.meses[i].real))}" aria-label="Real ${m}"></td>
      <td data-l="${esc(lblAnt)}"><input type="text" inputmode="decimal" data-i="${i}" data-k="ant" value="${esc(verNum(ind.meses[i].ant))}" aria-label="${esc(lblAnt)} ${m}"></td>
      <td id="c${i}" class="cum-cap"></td>
    </tr>`).join('');
  actualizarFilas();
}

/**
 * Cómo se muestra un valor guardado en las casillas: con puntos de miles y coma decimal (1.373.684 · 151.082,5).
 * Lo que se muestra se vuelve a leer igual con num(), así que no cambia el dato si no lo editas.
 */
function verNum(v) {
  const s = String(v ?? '').trim();
  const n = num(s);
  return s === '' || isNaN(n) ? s : n.toLocaleString('es-CO', { maximumFractionDigits: 2 });
}

/* Al salir de una casilla, el número queda con el formato de miles */
$('#tablaMeses').addEventListener('focusout', (e) => {
  const el = e.target;
  if (el.dataset && el.dataset.k) el.value = verNum(actual().meses[+el.dataset.i][el.dataset.k]);
});

function actualizarFilas() {
  const ind = actual();
  ind.meses.forEach((x, i) => {
    const m = num(x.meta), r = num(x.real), td = $('#c' + i);
    const inMeta = document.querySelector(`input[data-i="${i}"][data-k="meta"]`);
    const inReal = document.querySelector(`input[data-i="${i}"][data-k="real"]`);
    const malMeta = x.meta !== '' && isNaN(m);
    const malReal = x.real !== '' && isNaN(r);
    inMeta.style.borderColor = malMeta ? 'var(--red)' : '';
    inReal.style.borderColor = malReal ? 'var(--red)' : '';

    if (malMeta || malReal) {
      td.innerHTML = '<span class="txt-red" style="font-size:13px">Revisa el número</span>';
    } else if (m > 0 && r >= 0) {
      const v = r / m, e = estado(v, ind);
      td.innerHTML = `<span class="pill ${e.c}">${fmt(v * 100, 1)}% · ${e.t}</span>
        <span class="cap-barra" title="${fmt(v * 100, 1)} % de la meta"><b style="width:${Math.min(100, v / 1.2 * 100).toFixed(1)}%;background:${COL[e.c]}"></b><i style="left:${(100 / 1.2).toFixed(1)}%"></i></span>`;
    } else {
      td.innerHTML = '<span class="muted">—</span>';
    }
  });
}

/* Cambios en la tabla */
$('#tablaMeses').addEventListener('input', (e) => {
  const el = e.target;
  if (!el.dataset.k) return;
  actual().meses[+el.dataset.i][el.dataset.k] = el.value.trim();
  guardar();
  actualizarFilas();
});

/* Cambios en los datos del indicador */
['nombre', 'anio', 'unidad'].forEach((id) => {
  $('#' + id).addEventListener('input', (e) => {
    actual()[id] = e.target.value;
    guardar();
    renderSelect();
    if (id === 'anio') $('#thAnt').textContent = `Real ${Number(e.target.value) - 1 || 'año anterior'}`;
  });
});

['lo', 'hi'].forEach((id) => {
  $('#' + id).addEventListener('input', () => {
    const lo = num($('#lo').value), hi = num($('#hi').value);
    if (!(lo > 0 && hi > lo && hi <= 100)) {
      $('#errRangos').textContent = 'El valor de "En meta" debe ser mayor que el de "En riesgo" y no pasar de 100.';
      return;
    }
    $('#errRangos').textContent = '';
    actual().lo = lo;
    actual().hi = hi;
    guardar();
    actualizarFilas();
  });
});

/* Indicadores */
$('#selIndicador').addEventListener('change', (e) => {
  state.actual = e.target.value;
  guardar();
  renderCaptura();
});

$('#btnNuevo').addEventListener('click', () => {
  const ind = nuevoIndicador();
  state.indicadores.push(ind);
  state.actual = ind.id;
  guardar();
  renderCaptura();
  $('#nombre').focus();
  $('#nombre').select();
  toast('Indicador creado. Ponle nombre y llena sus meses.');
});

$('#btnEliminar').addEventListener('click', (ev) => confirmar(ev.currentTarget, {
  titulo: `¿Eliminar "${actual().nombre} ${actual().anio}"?`,
  texto: 'Se borra la sección con sus 12 meses. Podrás deshacerlo justo después.',
  ok: 'Sí, eliminar', peligro: true,
}, () => {
  const ind = actual();
  puntoDeshacer(`eliminar "${ind.nombre} ${ind.anio}"`, true);
  state.indicadores = state.indicadores.filter((i) => i.id !== ind.id);
  if (!state.indicadores.length) state.indicadores.push(nuevoIndicador());
  state.actual = state.indicadores[0].id;
  guardar();
  renderCaptura();
  toast('Indicador eliminado', accionDeshacer);
}));

$('#btnNuevoAnio').addEventListener('click', (ev) => {
  const sig = Number(listaAnios().slice(-1)[0]) + 1;
  confirmar(ev.currentTarget, {
    titulo: `¿Crear el año ${sig}?`,
    texto: `Se crea una copia de cada área de ${sig - 1} con la misma meta y sin real, lista para llenar.`,
    ok: `Crear ${sig}`,
  }, () => {
    const base = state.indicadores.filter((i) => Number(i.anio) === sig - 1);
    puntoDeshacer(`crear el año ${sig}`);
    let creados = 0;
    base.forEach((b) => {
      const g = b.grupo || b.id;
      if (state.indicadores.some((i) => Number(i.anio) === sig && ((i.grupo || i.id) === g || i.nombre === b.nombre))) return;
      const n = nuevoIndicador(b.nombre);
      Object.assign(n, { anio: sig, unidad: b.unidad, lo: b.lo, hi: b.hi, grupo: g,
        meses: b.meses.map((x) => ({ meta: x.meta, real: '', ant: '' })) });
      state.indicadores.push(n);
      if (!creados) state.actual = n.id;
      creados++;
    });
    anioSel = String(sig);
    guardar();
    renderCaptura();
    if (!creados) { pilaDeshacer.pop(); guardarPila(); renderDeshacer(); }
    toast(creados ? `Año ${sig} creado con ${creados} áreas. Las metas se copiaron; ajústalas y llena el real.` : `El año ${sig} ya existe.`,
      creados ? accionDeshacer : null);
  });
});

/* Pegar desde Excel */
$('#btnAplicar').addEventListener('click', () => {
  const err = $('#errPegar');
  const filas = $('#pegar').value.split(/\r?\n/).filter((f) => f.trim());
  if (!filas.length) { err.textContent = 'Pega primero las filas de tu Excel.'; return; }

  const ind = actual();
  puntoDeshacer(`pegar datos en "${ind.nombre}"`);
  let siguiente = 0, aplicadas = 0;
  filas.forEach((fila) => {
    const celdas = fila.split(/\t|;/).map((c) => c.trim());
    const nums = celdas.filter((c) => !isNaN(num(c)));
    if (!nums.length) return; // encabezados u otras filas sin números

    const nombre = (celdas[0] || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    let idx = MESES.findIndex((m) => nombre.startsWith(m.slice(0, 3).toLowerCase()));
    if (idx === -1) idx = siguiente;
    if (idx > 11) return;

    ind.meses[idx].meta = nums[0];
    ind.meses[idx].real = nums.length > 1 ? nums[1] : '';
    if (nums.length > 2) ind.meses[idx].ant = nums[2];
    siguiente = idx + 1;
    aplicadas++;
  });

  if (!aplicadas) { pilaDeshacer.pop(); guardarPila(); renderDeshacer(); err.textContent = 'No encontré números. Revisa que haya columnas de meta y real.'; return; }
  err.textContent = '';
  $('#pegar').value = '';
  guardar();
  renderCaptura();
  toast(`Listo: ${aplicadas} ${aplicadas === 1 ? 'mes cargado' : 'meses cargados'}`, accionDeshacer);
});
$('#pegar').addEventListener('input', () => { $('#errPegar').textContent = ''; });

$('#btnLimpiar').addEventListener('click', (ev) => confirmar(ev.currentTarget, {
  titulo: `¿Borrar la meta y el real de "${actual().nombre}"?`,
  texto: 'Se vacían los 12 meses de esta sección. Podrás deshacerlo justo después.',
  ok: 'Sí, borrar', peligro: true,
}, () => {
  puntoDeshacer(`borrar los meses de "${actual().nombre}"`, true);
  actual().meses = Array.from({ length: 12 }, () => ({ meta: '', real: '', ant: '' }));
  guardar();
  renderCaptura();
  toast('Meses borrados', accionDeshacer);
}));

/* Respaldo */
$('#btnExportar').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `respaldo-tablero-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Respaldo descargado');
});

$('#btnCopiar').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(JSON.stringify(state));
    toast('Respaldo copiado. Pégalo en un bloc de notas y guárdalo.');
  } catch {
    $('#txtRespaldo').value = JSON.stringify(state);
    $('#txtRespaldo').select();
    toast('Copia el texto del recuadro y guárdalo.', null, 'info');
  }
});

function cargarRespaldo(texto) {
  try {
    const s = JSON.parse(texto);
    if (!valido(s)) throw new Error();
    if (!s.indicadores.some((i) => i.id === s.actual)) s.actual = s.indicadores[0].id;
    puntoDeshacer('cargar un respaldo', true);
    state = s;
    state.config = Object.assign({}, CONFIG_BASE, state.config || {});
    aplicarMarca();
    guardar();
    renderCaptura();
    $('#errImportar').textContent = '';
    toast('Respaldo cargado', accionDeshacer);
    return true;
  } catch {
    $('#errImportar').textContent = 'Eso no es un respaldo válido de este tablero.';
    return false;
  }
}

$('#btnCargarTexto').addEventListener('click', () => {
  const t = $('#txtRespaldo').value.trim();
  if (!t) { $('#errImportar').textContent = 'Pega primero el texto del respaldo.'; return; }
  if (cargarRespaldo(t)) $('#txtRespaldo').value = '';
});

/* Deshacer y copias guardadas en la nube */
$('#btnDeshacer').addEventListener('click', () => deshacer());

let versiones = [];
const fechaHora = (ms) => new Date(ms).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

$('#btnVersiones').addEventListener('click', () => {
  const caja = $('#listaVersiones');
  if (typeof window.listarVersiones !== 'function') { caja.innerHTML = '<p class="hint">Las copias guardadas solo existen cuando el tablero está conectado a la nube.</p>'; return; }
  caja.innerHTML = '<p class="hint">Buscando copias…</p>';
  window.listarVersiones(15).then((v) => {
    if (v == null) { caja.innerHTML = '<p class="error">No pude leer las copias. Revisa la conexión y que las reglas de Firestore estén publicadas.</p>'; return; }
    versiones = v.filter((x) => valido(x));
    if (!versiones.length) { caja.innerHTML = '<p class="hint">Todavía no hay copias guardadas.</p>'; return; }
    caja.innerHTML = '<ul class="versiones">' + versiones.map((x, k) => `
      <li><div><strong>${esc(fechaHora(x.ms))}</strong><small class="muted">${esc(x.motivo)} · ${x.indicadores.length} secciones</small></div>
      <button class="btn small" data-version="${k}">Restaurar</button></li>`).join('') + '</ul>';
  });
});

$('#listaVersiones').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-version]');
  if (!b) return;
  const x = versiones[+b.dataset.version];
  if (!x) return;
  confirmar(b, {
    titulo: '¿Restaurar esta copia?',
    texto: `Los datos vuelven a como estaban el ${fechaHora(x.ms)}. Lo de ahora queda guardado para deshacer.`,
    ok: 'Restaurar',
  }, () => {
    puntoDeshacer(`restaurar la copia del ${fechaHora(x.ms)}`, true);
    const actualId = state.actual;
    state = { indicadores: JSON.parse(JSON.stringify(x.indicadores)), config: Object.assign({}, CONFIG_BASE, x.config || {}), actual: actualId };
    if (!state.indicadores.some((i) => i.id === state.actual)) state.actual = state.indicadores[0].id;
    guardar();
    refrescarTodo();
    toast('Copia restaurada', accionDeshacer);
  });
});

$('#fileImportar').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => { cargarRespaldo(reader.result); e.target.value = ''; };
  reader.readAsText(file);
});


/* =========================================================
   Sección 3: Por mes (todas las áreas en el mes elegido)
   ========================================================= */
const ICONO = { green: '✓', amber: '!', red: '✕' };

/* ---------- Vista por mes: todas las áreas del mes elegido ---------- */
let mesSel = null;

function ultimoMesConDato() {
  let u = -1;
  delAnio().forEach((ind) => ind.meses.forEach((x, i) => {
    if (x.real !== '' && !isNaN(num(x.real)) && num(x.meta) > 0 && i > u) u = i;
  }));
  return u >= 0 ? u : 0;
}

function renderMes() {
  renderAnioSelect();
  if (mesSel == null) mesSel = ultimoMesConDato();
  // Los 12 meses como botones; los que no tienen real se ven atenuados
  const conReal = MESES.map((_, i) => delAnio().some((ind) => ind.meses[i].real !== '' && !isNaN(num(ind.meses[i].real)) && num(ind.meses[i].meta) > 0));
  $('#mesPills').innerHTML = ABR.map((m, i) =>
    `<button class="mes-pill ${i === mesSel ? 'active' : ''} ${conReal[i] ? '' : 'vacio'}" data-mes="${i}" aria-pressed="${i === mesSel}" title="${MESES[i]}">${m}</button>`).join('');
  centrarActivo($('#mesPills'));

  const anios = anioActivo();
  $('#mesSub').textContent = `${MESES[mesSel]} ${anios} · Meta vs. real de cada área`;
  const cfg = state.config;
  $('#pmLogo').innerHTML = cfg.logo ? `<img src="${cfg.logo}" alt="">` : '';
  $('#pmEmpresa').textContent = cfg.empresa || 'Informe de cumplimiento de metas';
  $('#pmTitulo').textContent = `Cumplimiento de ${MESES[mesSel]} ${anios} · todas las áreas`;
  const hoy = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
  $('#pmFecha').textContent = `Generado el ${hoy}`;
  $('#pmPie').textContent = `${cfg.empresa ? cfg.empresa + ' · ' : ''}Tablero de cumplimiento · ${MESES[mesSel]} ${anios}`;

  const n = { green: 0, amber: 0, red: 0, gray: 0 };
  const filas = delAnio().map((ind) => {
    const cc = calcular(ind);
    const d = cc.datos[mesSel];
    // Mes anterior: el mes de antes del mismo año; en enero, diciembre del año anterior
    let p = null;
    if (mesSel > 0) p = cc.datos[mesSel - 1];
    else {
      const pi = anterior(ind);
      if (pi) p = calcular(pi).datos[11];
    }
    const e = d.ok ? estado(d.v, ind) : null;
    n[e ? e.c : 'gray']++;
    return { ind, d, e, p, ds: cc.datos };
  });
  pintarConteo('m', n);
  const total = filas.length;
  ponerHero(`Por mes · ${anios}`, `${MESES[mesSel]} ${anios}`,
    `Todas las áreas · ${n.gray ? n.gray + ' sin real aún' : 'todas con real'}`,
    { valor: `${n.green}<small>/${total}</small>`, etiqueta: 'áreas en meta', c: n.green ? 'green' : 'red', barra: total ? n.green / total : 0 });
  const u = ultimoMesConDato();
  if (filas.every(({ d }) => !d.ok)) {
    $('#mesFrase').innerHTML = vacio(`${MESES[mesSel]} ${anios} aún no tiene real`,
      'Cuando se cargue el real de este mes, aquí verás cómo cerró cada área.',
      u !== mesSel && filas.some(({ ds }) => ds[u].ok) ? `Ver ${MESES[u].toLowerCase()}, el último mes con datos` : '', `data-mes="${u}"`);
  } else $('#mesFrase').innerHTML = fraseConclusion(
    filas.map(({ ind, d }) => ({ nombre: ind.nombre, v: d.ok ? d.v : null, ind })),
    `${MESES[mesSel]} ${anios}`, ['área', 'áreas'], ['aún no tiene real', 'aún no tienen real']);

  const orden = filas.slice().sort((a, b) => (b.d.ok ? b.d.v : -1) - (a.d.ok ? a.d.v : -1));
  const maxV = Math.max(1.2, ...orden.filter((f) => f.d.ok).map((f) => f.d.v));
  const tick = (100 / (maxV * 100) * 100).toFixed(2);
  $('#tablaMes').innerHTML = `<thead><tr><th>Área</th><th class="num">Meta</th><th class="num">Real</th><th class="num">Diferencia</th><th class="num">vs. ${MESES[(mesSel + 11) % 12].toLowerCase()}</th><th>Tendencia del año</th><th class="cum-th">Cumplimiento</th></tr></thead><tbody>` +
    orden.map(({ ind, d, e, p, ds }) => {
      const dif = d.ok ? d.r - d.m : null;
      let delta = '<span class="muted">—</span>';
      if (d.ok && p && p.ok) {
        const pts = (d.v - p.v) * 100;
        const igual = Math.abs(pts) < 0.05;
        const cls = igual ? 'flat' : pts > 0 ? 'up' : 'down';
        delta = `<span class="delta ${cls}">${igual ? '＝' : pts > 0 ? '▲' : '▼'} ${igual ? '0,0' : (pts > 0 ? '+' : '') + fmt(pts, 1)} pts</span><small class="unit-line">antes ${fmt(p.v * 100, 1)} %</small>`;
      }
      const cum = e
        ? `<div class="cum"><div class="cum-top"><strong>${fmt(d.v * 100, 1)} %</strong><span class="pill ${e.c}">${e.t}</span></div>
             <div class="cum-track"><span class="cum-fill" style="width:${(d.v / maxV * 100).toFixed(2)}%;background:${COL[e.c]}"></span><span class="cum-tick" style="left:${tick}%"></span></div></div>`
        : '<span class="pill gray">Sin real aún</span>';
      return `<tr class="${e ? '' : 'sin'}" style="--c:${e ? COL[e.c] : 'transparent'}">
        <td class="area"><div class="area-wrap"><span class="ico ${e ? e.c : 'gray'}">${e ? ICONO[e.c] : '…'}</span><div><button class="link-btn" data-abrir="${ind.id}">${esc(ind.nombre)}</button>${ind.unidad ? `<small class="unit-line">${esc(ind.unidad)}</small>` : ''}</div></div></td>
        <td class="num" data-l="Meta">${d.m > 0 ? fmt(d.m) : '—'}</td>
        <td class="num real" data-l="Real">${!isNaN(d.r) ? fmt(d.r) : '—'}</td>
        <td class="num ${dif == null ? '' : dif >= 0 ? 'txt-green' : 'txt-red'}" data-l="Diferencia">${dif == null ? '—' : (dif > 0 ? '+' : '') + fmt(dif)}</td>
        <td class="num" data-l="vs. mes anterior">${delta}</td>
        <td class="trend" data-l="Tendencia">${spark(ds, ind, mesSel)}</td>
        <td class="cum-td">${cum}</td>
      </tr>`;
    }).join('') + '</tbody>';

  $('#gridMes').innerHTML = filas.map(({ ind, d, e }) => `
    <button class="month res-card" data-abrir="${esc(ind.id)}">
      <div class="month-head"><strong>${esc(ind.nombre)}</strong></div>
      <div class="res-meta">${e ? `<span class="pill ${e.c}">${e.t}</span>` : '<span class="pill gray">Sin real aún</span>'}<span>${esc(ind.unidad)}</span></div>
      ${gauge(d.v, ind)}
      <div class="month-foot">
        <span>Meta: ${d.m > 0 ? fmt(d.m) : '—'}</span>
        <span>Real: ${!isNaN(d.r) ? fmt(d.r) : '—'}</span>
      </div>
    </button>`).join('');
}

$('#btnPdfMes').addEventListener('click', () => {
  const titulo = document.title;
  document.title = `Informe ${MESES[mesSel]} ${anioActivo()}${state.config.empresa ? ' - ' + state.config.empresa : ''}`; // nombre sugerido del PDF
  const restaurar = () => { document.title = titulo; window.removeEventListener('afterprint', restaurar); };
  window.addEventListener('afterprint', restaurar);
  try { window.print(); } catch (e) { restaurar(); }
  toast('En la ventana de impresión elige "Guardar como PDF" como destino.', null, 'info');
});

['#mesPills', '#mesFrase'].forEach((sel) => $(sel).addEventListener('click', (e) => {
  const b = e.target.closest('[data-mes]');
  if (!b) return;
  mesSel = +b.dataset.mes;
  renderMes();
}));

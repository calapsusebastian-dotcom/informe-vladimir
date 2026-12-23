/* =========================================================
   Sección 2: Informe (resumen, ranking, semáforo y detalle)
   ========================================================= */

/* ---------- Año seleccionado (informe y Por mes) ---------- */
let anioSel = null;
const listaAnios = () => [...new Set(state.indicadores.map((i) => String(i.anio)))].sort();
function anioActivo() {
  const a = listaAnios();
  if (!a.includes(String(anioSel))) anioSel = a[a.length - 1];
  return anioSel;
}
const delAnio = () => state.indicadores.filter((i) => String(i.anio) === String(anioActivo()));

function renderAnioSelect() {
  const s = $('#selAnio');
  s.innerHTML = listaAnios().map((a) => `<option value="${a}">${a}</option>`).join('');
  s.value = anioActivo();
  const lista = delAnio();
  if (!lista.some((i) => i.id === state.actual)) state.actual = lista[0].id;
}

$('#selAnio').addEventListener('change', (e) => {
  anioSel = e.target.value;
  mesSel = null;
  const lista = delAnio();
  if (!lista.some((i) => i.id === state.actual)) state.actual = lista[0].id;
  refrescarTodo();
});

function calcular(ind) {
  const prev = anterior(ind);
  let tm = 0, tr = 0, enMeta = 0, conDato = 0, metaAnual = 0;
  const datos = ind.meses.map((x, i) => {
    const m = num(x.meta), r = num(x.real);
    let a = num(x.ant);
    if (isNaN(a) && prev) a = num(prev.meses[i].real);
    if (m > 0) metaAnual += m;
    const ok = m > 0 && r >= 0;
    if (ok) {
      tm += m; tr += r; conDato++;
      if (r / m >= ind.hi / 100) enMeta++;
    }
    return { m, r, a, ok, v: ok ? r / m : null };
  });
  return { datos, tm, tr, enMeta, conDato, metaAnual,
           total: tm > 0 ? tr / tm : null,
           avance: metaAnual > 0 ? tr / metaAnual : null,
           vari: variacion(datos) };
}

function renderChips() {
  $('#chips').innerHTML = delAnio().map((i) => {
    const c = calcular(i);
    const e = c.total != null ? estado(c.total, i) : null;
    return `<button class="chip ${i.id === state.actual ? 'active' : ''}" data-chip="${esc(i.id)}">
      <i class="chip-dot ${e ? e.c : 'gray'}"></i><span class="chip-nom">${esc(i.nombre)}</span><small>${c.total != null ? fmt(c.total * 100, 0) + '%' : '—'}</small></button>`;
  }).join('');
  centrarActivo($('#chips'));
}

/** En una tira que se desliza de lado, deja a la vista el botón elegido (sin mover la página) */
function centrarActivo(tira) {
  const b = tira.querySelector('.active');
  if (!b || tira.scrollWidth <= tira.clientWidth) return;
  tira.scrollLeft = b.offsetLeft - tira.offsetLeft - (tira.clientWidth - b.offsetWidth) / 2;
}

$('#chips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-chip]');
  if (!b) return;
  state.actual = b.dataset.chip;
  guardar();
  renderSeccion();
});

function corteAuto() {
  let ultimo = -1, anio = '';
  delAnio().forEach((ind) => ind.meses.forEach((x, i) => {
    if (x.real !== '' && !isNaN(num(x.real)) && num(x.meta) > 0 && i > ultimo) { ultimo = i; anio = ind.anio; }
  }));
  return ultimo >= 0 ? `${MESES[ultimo]} ${anio}` : '';
}

function renderEncabezado() {
  const cfg = state.config;
  const corte = cfg.corte || corteAuto();
  $('#repLogo').innerHTML = cfg.logo ? `<img src="${cfg.logo}" alt="Logo">` : '';
  $('#repEmpresa').textContent = cfg.empresa || 'Informe de cumplimiento de metas';
  $('#repCorte').textContent = [cfg.empresa ? 'Informe de cumplimiento de metas' : '', corte ? `Corte: ${corte}` : ''].filter(Boolean).join(' · ');
}

/** Inicio: resumen de todas las secciones */
function renderInforme() {
  renderAnioSelect();
  renderEncabezado();
  renderResumen();
}

/** Secciones: detalle de la sección elegida */
function renderSeccion() {
  renderAnioSelect();
  renderEncabezado();
  renderChips();
  renderDetalle();
}

/**
 * Encabezado grande de la pantalla abierta.
 * dato: { valor, etiqueta, c } con c = color del estado (green, amber, red, gray) o vacío
 */
function ponerHero(kicker, titulo, sub, dato) {
  $('#heroKicker').textContent = kicker || '';
  $('#heroTitulo').textContent = titulo || '';
  $('#heroSub').textContent = sub || '';
  const html = dato
    ? `<strong class="${dato.c ? 'hd-' + dato.c : ''}">${dato.valor}</strong><span>${esc(dato.etiqueta)}</span>${dato.barra != null ? `<i class="hd-barra"><b style="width:${Math.max(0, Math.min(100, dato.barra * 100)).toFixed(1)}%"></b></i>` : ''}`
    : '';
  // Solo se anima si cambió (al cambiar de sección o de mes), no en cada redibujo
  if ($('#heroDato').innerHTML !== html) { $('#heroDato').innerHTML = html; contar($('#heroDato strong')); }
  // Lo mismo va en el encabezado de color del PDF
  $('#repTitulo').textContent = titulo || '';
  $('#repSub').textContent = sub || '';
  $('#repDato').innerHTML = html;
  pintarActualizado();
}

/** Pantalla vacía: dibujo, explicación y un botón para seguir */
function vacio(titulo, texto, boton, attrs) {
  return `<div class="est-vacio">
    <svg class="est-vacio-dibujo" viewBox="0 0 120 90" aria-hidden="true">
      <rect x="6" y="8" width="108" height="74" rx="14" fill="currentColor" opacity=".08"/>
      <rect x="22" y="50" width="13" height="18" rx="4" fill="currentColor" opacity=".22"/>
      <rect x="42" y="36" width="13" height="32" rx="4" fill="currentColor" opacity=".32"/>
      <rect x="62" y="56" width="13" height="12" rx="4" fill="currentColor" opacity=".18"/>
      <path d="M22 74h70" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" opacity=".25"/>
      <circle cx="91" cy="31" r="12" fill="var(--card)" stroke="currentColor" stroke-width="3.5"/>
      <path d="m100 40 9 9" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>
    </svg>
    <div><h3>${esc(titulo)}</h3><p>${esc(texto)}</p>${boton ? `<button class="btn primary" ${attrs}>${esc(boton)}</button>` : ''}</div>
  </div>`;
}

function renderResumen() {
  const anios = anioActivo();
  $('#resSub').textContent = 'Cumplimiento acumulado a la fecha de cada sección';
  const n = { green: 0, amber: 0, red: 0, gray: 0 };
  const calc = delAnio().map((ind) => ({ ind, c: calcular(ind) }));
  renderRanking(calc);
  renderSemaforo(calc);
  $('#resGrid').innerHTML = calc.map(({ ind, c }) => {
    const e = c.total != null ? estado(c.total, ind) : null;
    n[e ? e.c : 'gray']++;
    const pill = e ? `<span class="pill ${e.c}">${e.t}</span>` : '<span class="pill gray">Sin datos</span>';
    return `
      <button class="month res-card" data-abrir="${esc(ind.id)}">
        <div class="month-head"><strong>${esc(ind.nombre)}</strong></div>
        <div class="res-meta">${pill}<span>${ind.unidad ? esc(ind.unidad) : ''}</span></div>
        ${gauge(c.total, ind)}
        <div class="month-foot">
          <span>Real: ${c.conDato ? fmt(c.tr) : '—'}</span>
          <span>Meta a la fecha: ${c.conDato ? fmt(c.tm) : '—'}</span>
        </div>
        <div class="month-foot" style="border-top:0;padding-top:2px">
          <span>Avance meta anual</span><strong style="color:var(--text)">${c.avance != null ? fmt(c.avance * 100, 1) + '%' : '—'}</strong>
        </div>
        <div class="month-foot" style="border-top:0;padding-top:0">
          <span>vs. ${ind.anio - 1} (mismos meses)</span><strong class="${clsVar(c.vari)}">${fmtVar(c.vari)}</strong>
        </div>
      </button>`;
  }).join('');
  pintarConteo('r', n);
  const corte = state.config.corte || corteAuto();
  const total = calc.length;
  ponerHero(state.config.empresa || 'Resumen', `Resumen ${anios}`,
    `${corte ? 'Acumulado a ' + corte.toLowerCase() + ' · ' : ''}${total} ${plural(total, 'sección', 'secciones')}`,
    { valor: `${n.green}<small>/${total}</small>`, etiqueta: 'en meta', c: n.green ? 'green' : 'red', barra: total ? n.green / total : 0 });
  $('#resFrase').innerHTML = calc.some(({ c }) => c.total != null)
    ? fraseConclusion(
      calc.map(({ ind, c }) => ({ nombre: ind.nombre, v: c.total, ind })),
      corte ? `Acumulado a ${corte.toLowerCase()}` : `Año ${anios}`,
      ['sección', 'secciones'], ['aún no tiene datos', 'aún no tienen datos'])
    : vacio(`${anios} todavía no tiene datos de real`,
      'Sube tu Excel o escribe el real de cada mes en Datos, y aquí verás cómo va cada sección.',
      'Ir a Datos', 'data-ir="captura"');
}

/* ---------- Conclusión en una frase ---------- */

const plural = (n, uno, varios) => (n === 1 ? uno : varios);
const juntar = (partes) => partes.length <= 1 ? partes.join('') : partes.slice(0, -1).join(', ') + ' y ' + partes[partes.length - 1];

/**
 * Frase de conclusión para un grupo de secciones.
 * items: [{ nombre, v }] con v = cumplimiento (null si no hay dato) · ind para los rangos de cada uno
 * periodo: "Acumulado a octubre 2026" · cosa: ['sección', 'secciones'] · sinDato: texto para las que no tienen real
 */
function fraseConclusion(items, periodo, cosa, sinDato) {
  const con = items.filter((x) => x.v != null);
  const total = items.length;
  if (!total) return '';
  if (!con.length) return `<p class="frase-1"><span class="frase-per">${esc(periodo)}</span>Todavía no hay datos de real para ${plural(total, 'esta ' + cosa[0], 'estas ' + total + ' ' + cosa[1])}.</p>`;
  const n = { green: 0, amber: 0, red: 0 };
  con.forEach((x) => { n[estado(x.v, x.ind).c]++; });
  const partes = [];
  if (n.green) partes.push(`<b class="txt-green">${n.green}</b> ${plural(n.green, 'está', 'están')} en meta`);
  if (n.amber) partes.push(`<b class="txt-amber">${n.amber}</b> en riesgo`);
  if (n.red) partes.push(`<b class="txt-red">${n.red}</b> bajo la meta`);
  if (!n.green) partes.unshift(`<b class="txt-red">ninguna</b> está en meta`);
  let h = `<p class="frase-1"><span class="frase-per">${esc(periodo)}</span>De ${plural(total, 'la', 'las')} ${total} ${plural(total, cosa[0], cosa[1])}, ${juntar(partes)}.`;
  const sin = total - con.length;
  if (sin) h += ` <span class="muted-inline">${sin} ${plural(sin, sinDato[0], sinDato[1])}.</span>`;
  h += '</p>';
  if (con.length >= 2) {
    const orden = con.slice().sort((a, b) => b.v - a.v);
    const mejor = orden[0], peor = orden[orden.length - 1];
    h += `<p class="frase-2">Mejor cumplimiento: <b>${esc(mejor.nombre)}</b> (${fmt(mejor.v * 100, 1)} %) · Más bajo: <b>${esc(peor.nombre)}</b> (${fmt(peor.v * 100, 1)} %)</p>`;
  }
  return h;
}

/** Frase de conclusión de una sola sección (vista de detalle) */
function fraseSeccion(ind, c) {
  if (c.total == null) return `<p class="frase-1">Todavía no hay datos de real para esta sección en ${esc(ind.anio)}.</p>`;
  const e = estado(c.total, ind), dif = c.tr - c.tm;
  const u = ind.unidad ? ' ' + esc(ind.unidad) : '';
  let h = `<p class="frase-1"><span class="frase-per">Acumulado a ${MESES[ultimoConReal(ind)].toLowerCase()} ${esc(ind.anio)}</span>Lleva el <b class="txt-${e.c}">${fmt(c.total * 100, 1)} %</b> de la meta a la fecha: <b class="txt-${e.c}">${e.t.toLowerCase()}</b>. `;
  h += dif >= 0 ? `La supera en <b class="txt-green">${fmt(dif)}${u}</b>.` : `Le faltan <b class="txt-red">${fmt(-dif)}${u}</b> para alcanzarla.`;
  h += '</p>';
  const extra = [];
  if (c.avance != null) extra.push(`Avance contra la meta del año: <b>${fmt(c.avance * 100, 1)} %</b>`);
  extra.push(`<b>${c.enMeta} de ${c.conDato}</b> meses en meta`);
  if (c.vari != null) extra.push(`vs. ${ind.anio - 1}: <b class="${clsVar(c.vari)}">${fmtVar(c.vari)}</b>`);
  return h + `<p class="frase-2">${extra.join(' · ')}</p>`;
}

/** Último mes con real de un indicador (0 si no hay) */
function ultimoConReal(ind) {
  let u = 0;
  ind.meses.forEach((x, i) => { if (x.real !== '' && !isNaN(num(x.real)) && num(x.meta) > 0) u = i; });
  return u;
}

/** Llena las tarjetas de "en meta / en riesgo / bajo / sin datos" y la barra de distribución */
function pintarConteo(prefijo, n) {
  const ids = ['EnMeta', 'Riesgo', 'Bajo', 'Sin'].map((k) => $(`#${prefijo}${k}`));
  const nuevos = [n.green, n.amber, n.red, n.gray].map(String);
  const cambio = ids.some((el, k) => el.textContent !== nuevos[k]);
  ids.forEach((el, k) => { el.textContent = nuevos[k]; });
  if (cambio) contar(ids);
  $(`#${prefijo}Dist`).innerHTML = distribucion(n);
}

function renderRanking(calc) {
  const lista = calc.filter((x) => x.c.total != null).sort((a, b) => b.c.total - a.c.total);
  const sinDato = calc.filter((x) => x.c.total == null);
  const escala = Math.max(1, ...lista.map((x) => x.c.total)) * 1.02;
  const metaPos = (100 / escala).toFixed(2);
  $('#ranking').innerHTML = lista.map(({ ind, c }, k) => {
    const e = estado(c.total, ind);
    return `
      <button class="rank-row" style="--mp:${metaPos}%" data-abrir="${ind.id}">
        <span class="rank-pos ${k < 3 ? 'p' + (k + 1) : ''}">${k + 1}</span>
        <span class="rank-name">${esc(ind.nombre)}</span>
        <span class="rank-mid">
          <span class="rank-track">
            <span class="rank-bar" style="width:${(c.total / escala * 100).toFixed(2)}%;background:${COL[e.c]}"></span>
            <span class="rank-meta" style="left:${metaPos}%"></span>
          </span>
          <span class="rank-nums">
            <span>Real <b>${fmt(c.tr)}</b></span>
            <span>Meta <b>${fmt(c.tm)}</b></span>
            <span class="${c.tr - c.tm >= 0 ? 'txt-green' : 'txt-red'}"><b>${c.tr - c.tm > 0 ? '+' : ''}${fmt(c.tr - c.tm)}</b></span>
            ${ind.unidad ? `<span class="u">${esc(ind.unidad)}</span>` : ''}
          </span>
        </span>
        <span class="rank-val"><strong>${fmt(c.total * 100, 1)}%</strong><small class="st ${e.c}">${e.t}</small></span>
        <span class="rank-var">${c.vari == null ? '<span class="muted">—</span>' : `<span class="vchip ${c.vari >= 0 ? 'up' : 'down'}">${c.vari >= 0 ? '▲' : '▼'} ${fmtVar(c.vari)}</span>`}</span>
      </button>`;
  }).join('') + sinDato.map(({ ind }) => `
      <button class="rank-row" data-abrir="${ind.id}">
        <span class="rank-pos">—</span><span class="rank-name">${esc(ind.nombre)}</span>
        <span class="rank-track"></span><span class="rank-val muted">Sin datos</span><span class="rank-var"></span>
      </button>`).join('');
  const anios = Number(anioActivo()) - 1;
  $('#rankHead').innerHTML = `<span></span><span>Sección</span>
    <span class="rank-track rank-axis"><span class="rank-meta-lbl" style="left:${metaPos}%">Meta 100%</span></span>
    <span class="rank-val">A la fecha</span><span class="rank-var">vs. ${anios}</span>`;
}

function renderSemaforo(calc) {
  const head = `<thead><tr><th class="h-name">Sección</th>${ABR.map((m) => `<th>${m}</th>`).join('')}<th class="h-tot">A la fecha</th></tr></thead>`;
  const body = calc.map(({ ind, c }) => {
    const celdas = c.datos.map((d, i) => {
      if (!d.ok) return `<td class="h-cell h-none" title="${MESES[i]}: pendiente">·</td>`;
      const e = estado(d.v, ind);
      return `<td class="h-cell h-${e.c}" title="${esc(ind.nombre)} · ${MESES[i]}: real ${fmt(d.r)} de meta ${fmt(d.m)}">${fmt(d.v * 100)}%</td>`;
    }).join('');
    const et = c.total != null ? estado(c.total, ind) : null;
    const tot = et ? `<td class="h-cell h-tot h-${et.c}">${fmt(c.total * 100, 1)}%</td>` : '<td class="h-cell h-tot h-none">—</td>';
    return `<tr><th class="h-name"><button data-abrir="${ind.id}">${esc(ind.nombre)}</button></th>${celdas}${tot}</tr>`;
  }).join('');
  $('#semaforo').innerHTML = head + `<tbody>${body}</tbody>`;
}

['#resGrid', '#ranking', '#semaforo', '#tablaMes', '#gridMes'].forEach((sel) => $(sel).addEventListener('click', (e) => {
  const b = e.target.closest('[data-abrir]');
  if (!b) return;
  state.actual = b.dataset.abrir;
  guardar();
  mostrar('seccion');
}));

function renderDetalle() {
  const ind = actual();
  $('#infTitulo').textContent = ind.nombre || 'Indicador';
  $('#infSub').textContent = `Año ${ind.anio}${ind.unidad ? ' · Cifras en ' + ind.unidad : ''}`;

  const c = calcular(ind);
  $('#gaugeTotal').innerHTML = gauge(c.total, ind);
  $('#kMeta').textContent = c.conDato ? fmt(c.tm) : '—';
  $('#kReal').textContent = c.conDato ? fmt(c.tr) : '—';
  const dif = c.tr - c.tm, kd = $('#kDif');
  kd.textContent = c.conDato ? (dif > 0 ? '+' : '') + fmt(dif) : '—';
  kd.className = c.conDato ? (dif >= 0 ? 'txt-green' : 'txt-red') : '';
  $('#kMeses').textContent = `${c.enMeta} de ${c.conDato}`;
  $('#kAnual').textContent = c.avance != null ? fmt(c.avance * 100, 1) + '%' : '—';
  $('#kMetaAnual').textContent = c.metaAnual ? 'Meta del año: ' + fmt(c.metaAnual) : '';
  $('#infFrase').innerHTML = c.total != null ? fraseSeccion(ind, c)
    : vacio('Esta sección aún no tiene real', `Escribe la meta y el real de "${ind.nombre}" en Datos y aquí verás su avance mes a mes.`,
      'Ingresar datos de esta sección', 'data-ir="captura"');
  if (renderDetalle.ultima !== ind.id + '|' + c.tr + '|' + c.tm) {
    renderDetalle.ultima = ind.id + '|' + c.tr + '|' + c.tm;
    contar(['#kMeta', '#kReal', '#kDif', '#kAnual', '#kVar'].map((id) => $(id)));
  }
  const e = c.total != null ? estado(c.total, ind) : null;
  ponerHero(`Sección · ${ind.anio}`, ind.nombre || 'Indicador',
    e ? `${e.t}${ind.unidad ? ' · cifras en ' + ind.unidad : ''}` : 'Todavía sin datos de real',
    { valor: c.total != null ? fmt(c.total * 100, 1) + '<small>%</small>' : '—', etiqueta: 'cumplimiento a la fecha', c: e ? e.c : 'gray', barra: c.total != null ? c.total : null });

  $('#kVar').textContent = fmtVar(c.vari);
  $('#kVar').className = clsVar(c.vari);
  $('#kVarLbl').textContent = `vs. ${ind.anio - 1} (mismos meses)`;
  $('#lgAnt').textContent = `${ind.anio - 1}`;
  $('#lgAnt2').textContent = `${ind.anio - 1} acumulado`;
  $('#barras').innerHTML = barras(c.datos, ind);
  $('#acum').innerHTML = acumulado(c.datos, ind);

  $('#meses').innerHTML = c.datos.map((d, i) => {
    const e = d.ok ? estado(d.v, ind) : null;
    const pill = e ? `<span class="pill ${e.c}">${e.t}</span>` : '<span class="pill gray">Pendiente</span>';
    return `
      <div class="month">
        <div class="month-head"><strong>${MESES[i]}</strong>${pill}</div>
        ${gauge(d.v, ind)}
        <div class="month-foot">
          <span>Meta: ${d.m > 0 ? fmt(d.m) : '—'}</span>
          <span>Real: ${!isNaN(d.r) ? fmt(d.r) : '—'}</span>
        </div>
      </div>`;
  }).join('');

  $('#lg1').textContent = `Bajo la meta: menos de ${fmt(ind.lo)} %`;
  $('#lg2').textContent = `En riesgo: ${fmt(ind.lo)} a ${fmt(ind.hi)} %`;
  $('#lg3').textContent = `En meta: ${fmt(ind.hi)} % o más`;
}

function marcarModo() {
  document.querySelectorAll('#segDatos button').forEach((b) => b.classList.toggle('active', b.dataset.modo === modoDatos));
}
$('#segDatos').addEventListener('click', (e) => {
  const b = e.target.closest('[data-modo]');
  if (!b) return;
  modoDatos = b.dataset.modo;
  try { localStorage.setItem('tablero-modo-datos', modoDatos); } catch (err) { /* sin almacenamiento */ }
  marcarModo();
  $('#barras').innerHTML = barras(calcular(actual()).datos, actual());
});
marcarModo();

$('#btnImprimir').addEventListener('click', () => {
  try { window.print(); } catch (e) { /* bloqueado */ }
  toast('Si no se abre la impresión, usa Ctrl + P.', null, 'info');
});

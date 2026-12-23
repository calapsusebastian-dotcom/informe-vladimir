/* =========================================================
   Gráficos SVG: velocímetro, barras, acumulado y mini-gráfica
   ========================================================= */
/** Contorno del color del fondo alrededor de un texto, para que se lea aunque pase una línea por detrás */
const HALO = 'paint-order="stroke" stroke="#fff" stroke-width="3.5" stroke-linejoin="round"';

/** Velocímetro: arco gris que se llena con el color del estado. v = 0.85 → 85 %, null = sin dato */
function gauge(v, ind) {
  const cx = 100, cy = 86, R = 66;
  const L1 = ind.lo / 100, L2 = ind.hi / 100;
  const ang = (x) => (225 - 270 * Math.min(Math.max(x, 0), 1)) * Math.PI / 180;
  const p = (x, r) => [cx + r * Math.cos(ang(x)), cy - r * Math.sin(ang(x))];
  const f = (n) => n.toFixed(2);
  const arc = (a, b) => {
    const [x1, y1] = p(a, R), [x2, y2] = p(b, R);
    return `M${f(x1)} ${f(y1)} A${R} ${R} 0 ${(b - a) * 270 > 180 ? 1 : 0} 1 ${f(x2)} ${f(y2)}`;
  };

  let s = `<svg viewBox="0 0 200 186" class="gauge" role="img" aria-label="Cumplimiento ${v == null ? 'sin dato' : fmt(v * 100, 1) + ' %'}">`;
  s += `<path d="${arc(0, 1)}" fill="none" stroke="#eceef2" stroke-width="13"/>`;
  if (v != null && v > 0.004) {
    s += `<path d="${arc(0, Math.min(v, 1))}" fill="none" stroke="${COL[estado(v, ind).c]}" stroke-width="13" pathLength="100" class="g-fill"/>`;
  }
  // Marcas de los rangos: desde dónde es "En riesgo" y desde dónde "En meta"
  [[L1, COL.amber], [L2, COL.green]].forEach(([x, c]) => {
    if (x >= 1) return;
    const [x1, y1] = p(x, R - 9), [x2, y2] = p(x, R + 9), [lx, ly] = p(x, R + 18);
    s += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${c}" stroke-width="2.5"/>`;
    s += `<text x="${f(lx)}" y="${f(ly + 4)}" text-anchor="middle" font-size="10" fill="#9aa1ab">${fmt(x * 100)}</text>`;
  });
  for (let i = 0; i <= 20; i++) {
    const [x1, y1] = p(i / 20, R - 16), [x2, y2] = p(i / 20, R - 11);
    s += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="#d5d9e0" stroke-width="1"/>`;
  }
  const [m1x, m1y] = p(1, R - 9), [m2x, m2y] = p(1, R + 9);
  s += `<line x1="${f(m1x)}" y1="${f(m1y)}" x2="${f(m2x)}" y2="${f(m2y)}" stroke="#1d2129" stroke-width="2.5"/>`;
  const [ax, ay] = p(0, R + 14), [bx, by] = p(1, R + 14);
  s += `<text x="${f(ax + 6)}" y="${f(ay + 8)}" text-anchor="middle" font-size="11" fill="#6b7280">0%</text>`;
  s += `<text x="${f(bx - 8)}" y="${f(by + 8)}" text-anchor="middle" font-size="11" font-weight="600" fill="#1d2129">Meta</text>`;

  if (v == null) {
    s += `<circle cx="${cx}" cy="${cy}" r="5" fill="#d5d9e0"/>`;
    s += `<text x="${cx}" y="178" text-anchor="middle" font-size="15" fill="#9aa1ab">Sin dato</text>`;
    return s + '</svg>';
  }
  const a = ang(v), L = 50, W = 3, T = 9;
  const tip = [cx + L * Math.cos(a), cy - L * Math.sin(a)];
  const tail = [cx - T * Math.cos(a), cy + T * Math.sin(a)];
  const px = Math.sin(a) * W, py = Math.cos(a) * W;
  s += `<g class="g-needle" style="--r:${(-270 * Math.min(Math.max(v, 0), 1)).toFixed(1)}deg"><polygon points="${f(tip[0])},${f(tip[1])} ${f(cx + px)},${f(cy + py)} ${f(tail[0])},${f(tail[1])} ${f(cx - px)},${f(cy - py)}" fill="#1d2129"/></g>`;
  s += `<circle cx="${cx}" cy="${cy}" r="5" fill="#1d2129"/><circle cx="${cx}" cy="${cy}" r="2" fill="#fff"/>`;
  s += `<text x="${cx}" y="180" text-anchor="middle" font-size="26" font-weight="600" fill="#1d2129">${fmt(v * 100, 1)}%</text>`;
  return s + '</svg>';
}

/** Número corto para etiquetas: 2.530 → 2,5k · 1.250.000 → 1,3 M */
function corto(n) {
  const a = Math.abs(n);
  if (a >= 1e6) return fmt(n / 1e6, 1).replace(/,0$/, '') + ' M';
  if (a >= 1e4) return fmt(n / 1e3, 0) + 'k';
  if (a >= 1e3) return fmt(n / 1e3, 1).replace(/,0$/, '') + 'k';
  return fmt(n);
}

function pasoBonito(x) {
  if (!(x > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  const r = x / p;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * p;
}

/** Barras agrupadas: meta (gris) y real (color según estado) */
/** Cómo se muestran los datos en las barras: 'tabla' (debajo), 'barras' (encima de cada barra) o 'ninguno' */
let modoDatos = 'tabla';
try { const m = localStorage.getItem('tablero-modo-datos'); if (['tabla', 'barras', 'ninguno'].includes(m)) modoDatos = m; } catch (e) { /* sin almacenamiento */ }

/** Barra con solo las esquinas de arriba redondeadas */
function barraRedonda(x, y, w, h) {
  const r = Math.max(0, Math.min(6, w / 2, h));
  return `M${x.toFixed(1)},${(y + h).toFixed(1)}V${(y + r).toFixed(1)}Q${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)}H${(x + w - r).toFixed(1)}Q${(x + w).toFixed(1)},${y.toFixed(1)} ${(x + w).toFixed(1)},${(y + r).toFixed(1)}V${(y + h).toFixed(1)}Z`;
}

function barras(datos, ind) {
  const tabla = modoDatos === 'tabla', encima = modoDatos === 'barras';
  const W = 960, H = tabla ? 366 : 320, pl = 84, pr = 16, pt = (encima || tabla) ? 34 : 20, pb = tabla ? 86 : 40;
  const vals = datos.flatMap((d) => [d.m, d.r, d.a]).filter((v) => v > 0);
  const max = vals.length ? Math.max(...vals) : 1;
  const paso = pasoBonito(max / 4);
  const tope = Math.ceil(max / paso) * paso;
  const alto = H - pt - pb;
  const h = (v) => alto * v / tope;
  const cw = (W - pl - pr) / 12, bw = Math.min(cw * 0.34, 28);

  // Degradado de cada estado: color pleno arriba y un poco más suave abajo
  let s = `<svg viewBox="0 0 ${W} ${H}" class="bars" role="img" aria-label="Meta y real por mes"><defs>${['green', 'amber', 'red'].map((c) =>
    `<linearGradient id="gb-${c}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COL[c]}"/><stop offset="1" stop-color="${COL[c]}" stop-opacity=".62"/></linearGradient>`).join('')}</defs>`;
  for (let t = 0; t <= tope + paso / 1000; t += paso) {
    const y = pt + alto * (1 - t / tope);
    s += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="#eceef2" ${t > 0 ? 'stroke-dasharray="3 5"' : ''}/>`;
    s += `<text x="${pl - 8}" y="${y + 4}" text-anchor="end" font-size="12" fill="#6b7280">${fmt(t)}</text>`;
  }
  if (tabla) s += `<rect x="${pl}" y="${H - pb + 44 + 18 - 14}" width="${W - pl - pr}" height="18" rx="4" fill="#f4f5f7"/>`;
  datos.forEach((d, i) => {
    const x0 = pl + cw * i + cw / 2;
    if (d.m > 0) {
      s += `<path d="${barraRedonda(x0 - bw - 2, H - pb - h(d.m), bw, h(d.m))}" fill="#c9ced6" class="bar" style="animation-delay:${i * 90}ms"><title>${MESES[i]} · Meta ${fmt(d.m)}</title></path>`;
      if (tabla) s += `<text class="dato halo" ${HALO} x="${x0 - bw / 2 - 2}" y="${H - pb - h(d.m) - 6}" text-anchor="middle" font-size="10.5" fill="#8a919c" style="animation-delay:${i * 90 + 900}ms">${corto(d.m)}</text>`;
      if (encima) s += `<text class="dato halo" ${HALO} x="${x0 - 2}" y="${H - pb - h(d.m) - 6}" text-anchor="end" font-size="10.5" fill="#8a919c" style="animation-delay:${i * 90 + 900}ms">${fmt(d.m)}</text>`;
    }
    if (d.ok) {
      const e = estado(d.v, ind);
      s += `<path d="${barraRedonda(x0 + 2, H - pb - h(d.r), bw, h(d.r))}" fill="url(#gb-${e.c})" class="bar" style="animation-delay:${i * 90 + 250}ms"><title>${MESES[i]} · Real ${fmt(d.r)} (${fmt(d.v * 100, 1)} %)</title></path>`;
      const ty = H - pb - h(d.r);
      if (tabla) s += `<text class="dato halo" ${HALO} x="${x0 + bw / 2 + 2}" y="${ty - 6}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${e.c === 'green' ? '#3b6d11' : e.c === 'amber' ? '#854f0b' : '#a32d2d'}" style="animation-delay:${i * 90 + 1000}ms">${corto(d.r)}</text>`;
      if (encima) s += `<text class="dato halo" ${HALO} x="${x0 + 2}" y="${ty - 17}" text-anchor="start" font-size="11.5" font-weight="700" fill="${e.c === 'green' ? '#3b6d11' : e.c === 'amber' ? '#854f0b' : '#a32d2d'}" style="animation-delay:${i * 90 + 1000}ms">${fmt(d.r)}</text>`;
      if (encima) s += `<text class="dato halo" ${HALO} x="${x0 + 2}" y="${ty - 5}" text-anchor="start" font-size="10" fill="#6b7280" style="animation-delay:${i * 90 + 1050}ms">${fmt(d.v * 100)}%</text>`;
    }
    s += `<text x="${x0}" y="${H - pb + 20}" text-anchor="middle" font-size="12" fill="#6b7280">${ABR[i]}</text>`;
    if (tabla) {
      const y1 = H - pb + 44, y2 = y1 + 18, y3 = y2 + 18, dl = i * 60 + 500;
      const col = d.ok ? { green: '#3b6d11', amber: '#854f0b', red: '#a32d2d' }[estado(d.v, ind).c] : '#9aa1ab';
      s += `<text class="dato halo" ${HALO} x="${x0}" y="${y1}" text-anchor="middle" font-size="11" fill="#6b7280" style="animation-delay:${dl}ms">${d.m > 0 ? fmt(d.m) : '—'}</text>`;
      s += `<text class="dato halo" ${HALO} x="${x0}" y="${y2}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${col}" style="animation-delay:${dl + 40}ms">${d.ok ? fmt(d.r) : '—'}</text>`;
      s += `<text class="dato halo" ${HALO} x="${x0}" y="${y3}" text-anchor="middle" font-size="11" font-weight="600" fill="${col}" style="animation-delay:${dl + 80}ms">${d.ok ? fmt(d.v * 100, 1) + '%' : '—'}</text>`;
    }
  });
  if (tabla) {
    const y1 = H - pb + 44, y2 = y1 + 18, y3 = y2 + 18;
    [['Meta', y1], ['Real', y2], ['Cumpl.', y3]].forEach(([t, y]) => {
      s += `<text x="${pl - 8}" y="${y}" text-anchor="end" font-size="11" font-weight="600" fill="#6b7280">${t}</text>`;
    });
  }
  // Año anterior: línea punteada con puntos
  const pts = datos.map((d, i) => d.a >= 0 ? [pl + cw * i + cw / 2, H - pb - h(d.a), d.a, i] : null).filter(Boolean);
  if (pts.length && datos.some((d) => d.a > 0)) {
    s += `<polyline points="${pts.map((q) => q[0] + ',' + q[1]).join(' ')}" fill="none" stroke="#5f6670" stroke-width="1.5" stroke-dasharray="4 4" class="fade-in" style="animation-delay:700ms"/>`;
    pts.forEach((q) => { s += `<circle cx="${q[0]}" cy="${q[1]}" r="3.5" fill="#fff" stroke="#5f6670" stroke-width="1.5" class="fade-in" style="animation-delay:800ms"><title>${MESES[q[3]]} · ${ind.anio - 1}: ${fmt(q[2])}</title></circle>`; });
  }
  s += `<line x1="${pl}" x2="${W - pr}" y1="${H - pb}" y2="${H - pb}" stroke="#c9ced6"/>`;
  // Una zona invisible por mes (todo el alto, tabla incluida) que muestra la ficha del mes al pasar o tocar
  datos.forEach((d, i) => {
    s += `<rect class="hit" x="${(pl + cw * i).toFixed(1)}" y="0" width="${cw.toFixed(1)}" height="${H}" fill="transparent" data-tip="${esc(fichaMes(d, i, ind))}"/>`;
  });
  return s + '</svg>';
}

/* ---------- Fichas de datos (se ven al pasar el mouse o tocar) ---------- */

const filaFicha = (l, v, cls) => `<span>${l}</span><b class="${cls || ''}">${v}</b>`;
const conSigno = (n) => (n > 0 ? '+' : '') + fmt(n);

/** Ficha de un mes en el gráfico de barras: meta, real, diferencia, cumplimiento y año anterior */
function fichaMes(d, i, ind) {
  const e = d.ok ? estado(d.v, ind) : null;
  let h = `<span class="tip-h"><strong>${MESES[i]} ${esc(ind.anio)}</strong>${e ? `<em class="pill ${e.c}">${e.t}</em>` : '<em class="pill gray">Pendiente</em>'}</span><span class="tip-g">`;
  h += filaFicha('Meta', d.m > 0 ? fmt(d.m) : '—');
  h += filaFicha('Real', !isNaN(d.r) ? fmt(d.r) : '—');
  if (d.ok) {
    h += filaFicha('Diferencia', conSigno(d.r - d.m), d.r >= d.m ? 'txt-green' : 'txt-red');
    h += filaFicha('Cumplimiento', fmt(d.v * 100, 1) + ' %');
  }
  if (d.a >= 0) {
    h += filaFicha(`Real ${ind.anio - 1}`, fmt(d.a));
    if (d.ok && d.a > 0) { const x = d.r / d.a - 1; h += filaFicha(`vs. ${ind.anio - 1}`, fmtVar(x), clsVar(x)); }
  }
  return h + '</span>';
}

/** Ficha de un mes en el acumulado */
function fichaAcum(x, i, ind, tieneAnt) {
  let h = `<span class="tip-h"><strong>Acumulado a ${MESES[i].toLowerCase()} ${esc(ind.anio)}</strong></span><span class="tip-g">`;
  h += filaFicha('Meta acumulada', fmt(x.m));
  if (x.r != null) {
    h += filaFicha('Real acumulado', fmt(x.r));
    h += filaFicha('Brecha', conSigno(x.r - x.m), x.r >= x.m ? 'txt-green' : 'txt-red');
    if (x.m > 0) h += filaFicha('Cumplimiento', fmt(x.r / x.m * 100, 1) + ' %');
  } else {
    h += filaFicha('Real acumulado', 'Pendiente');
  }
  if (tieneAnt) h += filaFicha(`${ind.anio - 1} acumulado`, fmt(x.a));
  return h + '</span>';
}

/** Líneas de acumulado: real vs. meta (y año anterior) */
function acumulado(datos, ind) {
  const W = 960, H = 300, pl = 84, pr = 130, pt = 16, pb = 36;
  let am = 0, ar = 0, aa = 0, ultimo = -1;
  datos.forEach((d, i) => { if (!isNaN(d.r) && d.m > 0) ultimo = i; });
  const serie = datos.map((d, i) => {
    am += d.m > 0 ? d.m : 0;
    if (i <= ultimo) ar += !isNaN(d.r) ? d.r : 0;
    aa += d.a >= 0 ? d.a : 0;
    return { m: am, r: i <= ultimo ? ar : null, a: aa };
  });
  const tieneAnt = datos.some((d) => d.a > 0);
  const max = Math.max(1, ...serie.map((x) => Math.max(x.m, x.r || 0, tieneAnt ? x.a : 0)));
  const paso = pasoBonito(max / 4), tope = Math.ceil(max / paso) * paso;
  const alto = H - pt - pb, cw = (W - pl - pr) / 11;
  const X = (i) => pl + cw * i, Y = (v) => pt + alto * (1 - v / tope);
  const accent = '#f26b1d'; // naranja cálido del acumulado

  let s = `<svg viewBox="0 0 ${W} ${H}" class="bars" role="img" aria-label="Acumulado real vs. meta"><defs><linearGradient id="gradAcum" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${accent}" stop-opacity="0.38"/><stop offset="1" stop-color="${accent}" stop-opacity="0.03"/></linearGradient></defs>`;
  for (let t = 0; t <= tope + paso / 1000; t += paso) {
    s += `<line x1="${pl}" x2="${W - pr}" y1="${Y(t)}" y2="${Y(t)}" stroke="#eceef2" ${t > 0 ? 'stroke-dasharray="3 5"' : ''}/>`;
    s += `<text x="${pl - 8}" y="${Y(t) + 4}" text-anchor="end" font-size="12" fill="#6b7280">${fmt(t)}</text>`;
  }
  ABR.forEach((m, i) => { s += `<text x="${X(i)}" y="${H - 10}" text-anchor="middle" font-size="12" fill="#6b7280">${m}</text>`; });
  const linea = (vals, color, extra) =>
    `<polyline class="${/dasharray/.test(extra) ? 'fade-in' : 'draw'}" ${/dasharray/.test(extra) ? '' : 'pathLength="1"'} points="${vals.map((v, i) => v == null ? null : X(i) + ',' + Y(v)).filter(Boolean).join(' ')}" fill="none" stroke="${color}" ${extra}/>`;

  if (tieneAnt) {
    s += linea(serie.map((x) => x.a), '#7c5cc4', 'stroke-width="2.5" stroke-dasharray="1 6" stroke-linecap="round"');
    serie.forEach((x, i) => { s += `<circle cx="${X(i)}" cy="${Y(x.a)}" r="3" fill="#fff" stroke="#7c5cc4" stroke-width="1.8" class="fade-in" style="animation-delay:${300 + i * 60}ms"><title>${MESES[i]} · ${ind.anio - 1} acumulado ${fmt(x.a)}</title></circle>`; });
  }
  s += linea(serie.map((x) => x.m), '#5f6670', 'stroke-width="2" stroke-dasharray="6 5"');

  if (ultimo >= 0) {
    const ptsR = serie.slice(0, ultimo + 1).map((x, i) => X(i) + ',' + Y(x.r));
    s += `<polygon points="${X(0)},${Y(0)} ${ptsR.join(' ')} ${X(ultimo)},${Y(0)}" fill="url(#gradAcum)" class="fade-in" style="animation-delay:900ms"/>`;
    s += linea(serie.map((x) => x.r), accent, 'stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"');
    // Cada etiqueta va del lado contrario a la línea de la meta (arriba si el real va por encima, abajo si va por debajo)
    serie.slice(0, ultimo + 1).forEach((x, i) => {
      s += `<circle cx="${X(i)}" cy="${Y(x.r)}" r="4.5" fill="${accent}" stroke="#fff" stroke-width="2.2" class="fade-in" style="animation-delay:${400 + i * 80}ms"><title>${MESES[i]} · Real acumulado ${fmt(x.r)} · Meta acumulada ${fmt(x.m)}</title></circle>`;
      if (i === ultimo) return;
      let ly = x.r >= x.m ? Y(x.r) - 10 : Y(x.r) + 18;
      if (ly > Y(0) - 4) ly = Y(x.r) - 10; // muy abajo: mejor encima
      s += `<text class="dato halo" x="${X(i)}" y="${ly}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${accent}" ${HALO} style="animation-delay:${700 + i * 80}ms">${corto(x.r)}</text>`;
    });
  }

  // Etiquetas del final (real, brecha, meta y año anterior) sin que se monten unas sobre otras
  const ocupado = [];
  /** Devuelve una altura cercana a `y` que no choque con las etiquetas ya puestas */
  const libre = (y, alto) => {
    for (let k = 0; k < 20; k++) {
      const choque = ocupado.find((o) => Math.abs(o - y) < alto);
      if (choque == null) break;
      y = y >= choque ? choque + alto : choque - alto;
    }
    ocupado.push(y);
    return y;
  };
  if (ultimo >= 0) {
    const u = serie[ultimo], brecha = u.r - u.m;
    const arriba = u.r >= u.m;
    const y1 = arriba ? Y(u.r) - 22 : Y(u.r) + 4, y2 = y1 + 15;
    const xL = X(ultimo) + 10;
    if (ultimo >= 10) ocupado.push(y1, y2); // comparten el margen derecho con la meta
    s += `<text class="halo" x="${xL}" y="${y1}" font-size="12" font-weight="700" fill="${accent}" ${HALO}>${fmt(u.r)}</text>`;
    s += `<text class="halo" x="${xL}" y="${y2}" font-size="11" font-weight="600" fill="${brecha >= 0 ? '#3b6d11' : '#a32d2d'}" ${HALO}>${brecha >= 0 ? '+' : ''}${fmt(brecha)} vs. meta</text>`;
  }
  const uM = serie[11];
  const yMeta = libre(Y(uM.m) + 4, 14);
  s += `<text class="halo" x="${X(11) + 8}" y="${yMeta}" font-size="11" fill="#5f6670" ${HALO}>Meta ${fmt(uM.m)}</text>`;
  if (tieneAnt) {
    const ya = libre(Y(uM.a) + 4, 14);
    s += `<text class="halo" x="${X(11) + 8}" y="${ya}" font-size="11" font-weight="600" fill="#7c5cc4" ${HALO}>${ind.anio - 1} ${fmt(uM.a)}</text>`;
  }
  serie.forEach((x, i) => {
    s += `<rect class="hit" x="${(X(i) - cw / 2).toFixed(1)}" y="0" width="${cw.toFixed(1)}" height="${H - pb + 20}" fill="transparent" data-tip="${esc(fichaAcum(x, i, ind, tieneAnt))}"/>`;
  });
  return s + '</svg>';
}

/** Variación contra el año anterior en los mismos meses que tienen real */
function variacion(datos) {
  let r = 0, a = 0, n = 0;
  datos.forEach((d) => { if (d.ok && d.a > 0) { r += d.r; a += d.a; n++; } });
  return n && a > 0 ? r / a - 1 : null;
}

const fmtVar = (x) => x == null ? '—' : (x > 0 ? '+' : '') + fmt(x * 100, 1) + '%';
const clsVar = (x) => x == null ? '' : x >= 0 ? 'txt-green' : 'txt-red';

/** Mini-gráfica del año: una barra por mes, coloreada por estado; el mes elegido queda resaltado */
function spark(ds, ind, sel) {
  const W = 152, H = 44, bw = 9, gap = 4, cap = 1.2;
  let s = `<svg viewBox="0 0 ${W} ${H}" class="spark" role="img" aria-label="Cumplimiento mes a mes">`;
  const y100 = H - (1 / cap) * (H - 2);
  s += `<line x1="0" x2="${W}" y1="${y100.toFixed(1)}" y2="${y100.toFixed(1)}" stroke="#c9ced6" stroke-dasharray="2 2"/>`;
  ds.forEach((d, i) => {
    const x = i * (bw + gap);
    if (i === sel) s += `<rect x="${x - 1.5}" y="0" width="${bw + 3}" height="${H}" rx="3" fill="#1d2129" opacity=".07"/>`;
    if (!d.ok) { s += `<rect x="${x}" y="${H - 2}" width="${bw}" height="2" rx="1" fill="#d5d9e0"/>`; return; }
    const hh = Math.max(2, Math.min(d.v, cap) / cap * (H - 2));
    s += `<rect x="${x}" y="${(H - hh).toFixed(1)}" width="${bw}" height="${hh.toFixed(1)}" rx="1.5" fill="${COL[estado(d.v, ind).c]}" opacity="${i === sel ? 1 : .55}"><title>${MESES[i]} · ${fmt(d.v * 100, 1)} %</title></rect>`;
  });
  return s + '</svg>';
}

/** Barra apilada con cuántas secciones están en meta, en riesgo, bajo la meta y sin datos */
function distribucion(n) {
  const total = n.green + n.amber + n.red + n.gray;
  if (!total) return '';
  const seg = [['green', 'En meta'], ['amber', 'En riesgo'], ['red', 'Bajo la meta'], ['gray', 'Sin datos']]
    .filter(([c]) => n[c])
    .map(([c, t]) => `<span class="dist-${c}" style="flex:${n[c]}" title="${t}: ${n[c]} de ${total}">${n[c]}</span>`).join('');
  return `<div class="dist" role="img" aria-label="${n.green} en meta, ${n.amber} en riesgo, ${n.red} bajo la meta, ${n.gray} sin datos">${seg}</div>`;
}

/* =========================================================
   Inicio: navegación, identidad (logo, color) y animaciones.
   Se carga al final, cuando todo lo demás ya está definido.
   ========================================================= */
const VISTAS = ['informe', 'seccion', 'porMes', 'captura'];

function mostrar(vista) {
  if (!VISTAS.includes(vista)) vista = 'informe';
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === vista));
  document.querySelectorAll('.app-nav .tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.view === vista);
    if (t.dataset.view === vista) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
  });
  document.body.dataset.vista = vista;
  if (vista === 'informe') renderInforme();
  if (vista === 'seccion') renderSeccion();
  if (vista === 'porMes') renderMes();
  if (vista === 'captura') ponerHero('Datos', 'Ingresar datos', 'Sube tu Excel o escribe la meta y el real de cada mes', null);
  $('#anioBox').style.display = vista === 'captura' ? 'none' : '';
  try { localStorage.setItem('tablero-vista', vista); } catch (e) { /* sin almacenamiento */ }
  document.querySelectorAll('#barPresentar [data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === vista));
  window.scrollTo(0, 0);
}

/* =========================================================
   FICHA DE DATOS (tooltip)
   Reemplaza el cuadrito gris del navegador. Sirve para:
   - elementos con data-tip (HTML armado por los gráficos)
   - elementos con title o con <title> en SVG (se convierten al pasar)
   Con mouse aparece al pasar; con el dedo, al tocar (y se quita al tocar en otro lado).
   ========================================================= */
(function () {
  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.setAttribute('role', 'tooltip');
  document.body.appendChild(tip);
  let actual = null;

  /** El elemento con ficha más cercano al que está bajo el puntero (o null) */
  function objetivo(t) {
    for (let e = t; e && e.nodeType === 1 && e !== document.body; e = e.parentNode) {
      if (e.dataset && e.dataset.tip) return e;
      if (!e.closest('main')) return null;
      const titulo = e.hasAttribute('title') ? e.getAttribute('title')
        : (e.querySelector && e.querySelector(':scope > title') ? e.querySelector(':scope > title').textContent : null);
      if (titulo) {
        e.dataset.tip = esc(titulo);
        e.removeAttribute('title');
        const t2 = e.querySelector && e.querySelector(':scope > title');
        if (t2) t2.remove();
        return e;
      }
    }
    return null;
  }

  function mover(x, y) {
    const r = tip.getBoundingClientRect(), m = 14;
    let left = x + m, top = y + m;
    if (left + r.width > innerWidth - 8) left = Math.max(8, x - r.width - m);
    if (top + r.height > innerHeight - 8) top = Math.max(8, y - r.height - m);
    tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  function mostrarTip(el, e) {
    if (el !== actual) { tip.innerHTML = el.dataset.tip; actual = el; }
    tip.classList.add('show');
    mover(e.clientX, e.clientY);
  }
  function ocultar() { actual = null; tip.classList.remove('show'); }

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = objetivo(e.target);
    if (el) mostrarTip(el, e); else ocultar();
  });
  document.addEventListener('pointermove', (e) => { if (actual && e.pointerType === 'mouse') mover(e.clientX, e.clientY); });
  document.addEventListener('pointerleave', ocultar);
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const el = objetivo(e.target);
    if (el) mostrarTip(el, e); else ocultar();
  });
  addEventListener('scroll', () => { if (actual) ocultar(); }, { passive: true });
  addEventListener('blur', ocultar);
})();

/* Secciones plegables de "Ingresar datos": se recuerda cuáles dejaste abiertas */
document.querySelectorAll('details.plegable').forEach((d) => {
  try { if (localStorage.getItem('plg-' + d.id) === '1') d.open = true; } catch (e) { /* sin almacenamiento */ }
  d.addEventListener('toggle', () => { try { localStorage.setItem('plg-' + d.id, d.open ? '1' : '0'); } catch (e) { /* sin almacenamiento */ } });
});

/* =========================================================
   MODO OSCURO
   ========================================================= */
function ponerTema(oscuro) {
  if (oscuro) document.documentElement.dataset.tema = 'oscuro';
  else delete document.documentElement.dataset.tema;
  const b = $('#btnTema');
  b.title = oscuro ? 'Modo claro' : 'Modo oscuro';
  b.setAttribute('aria-label', oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
  try { localStorage.setItem('tablero-tema', oscuro ? 'oscuro' : 'claro'); } catch (e) { /* sin almacenamiento */ }
}
$('#btnTema').addEventListener('click', () => ponerTema(document.documentElement.dataset.tema !== 'oscuro'));
ponerTema(document.documentElement.dataset.tema === 'oscuro');

/* =========================================================
   MODO PRESENTACIÓN
   Pantalla completa, letra más grande y sin botones de edición.
   Se sale con el botón "Salir" o con la tecla Esc.
   ========================================================= */
function presentar(si) {
  document.body.classList.toggle('presentar', si);
  if (si) {
    if ($('#captura').classList.contains('active')) mostrar('informe');
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => { /* el navegador no lo permite */ });
  } else if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
  window.scrollTo(0, 0);
}
$('#btnPresentar').addEventListener('click', () => presentar(true));
$('#btnSalirPresentar').addEventListener('click', () => presentar(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('presentar')) presentar(false); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('presentar')) presentar(false); });

document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => mostrar(b.dataset.view)));
document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => mostrar(b.dataset.goto)));
/* Botones que se dibujan después (pantallas vacías) */
document.addEventListener('click', (e) => { const b = e.target.closest('[data-ir]'); if (b) mostrar(b.dataset.ir); });

/* "Actualizado hace 5 minutos" se mantiene al día */
setInterval(pintarActualizado, 30000);

/* =========================================================
   DESLIZAR DE LADO (celular)
   En Secciones pasa a la sección siguiente o anterior; en Por mes, al mes.
   No se activa sobre gráficos, tablas o tiras que ya se deslizan solas.
   ========================================================= */
(function () {
  let x0 = null, y0 = 0, t0 = 0;
  const NO = '.table-wrap, #barras, #acum, .chips, .mes-pills, input, textarea, select, .tip';
  const m = document.querySelector('main');
  m.addEventListener('touchstart', (e) => {
    const v = document.body.dataset.vista;
    if ((v !== 'seccion' && v !== 'porMes') || e.touches.length !== 1 || e.target.closest(NO)) { x0 = null; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
  }, { passive: true });
  m.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6 || Date.now() - t0 > 700) return;
    pasar(dx < 0 ? 1 : -1);
  }, { passive: true });

  /** Pasa a la sección (o mes) siguiente (+1) o anterior (-1) */
  window.pasar = function (dir) {
    const v = document.body.dataset.vista;
    let nombre;
    if (v === 'seccion') {
      const lista = delAnio();
      const k = lista.findIndex((i) => i.id === state.actual);
      const sig = lista[(k + dir + lista.length) % lista.length];
      state.actual = sig.id; guardar(); renderSeccion(); nombre = sig.nombre;
    } else if (v === 'porMes') {
      mesSel = (mesSel + dir + 12) % 12; renderMes(); nombre = MESES[mesSel];
    } else return;
    const vista = document.getElementById(v);
    vista.classList.remove('desde-der', 'desde-izq');
    void vista.offsetWidth; // reinicia la animación
    vista.classList.add(dir > 0 ? 'desde-der' : 'desde-izq');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast((dir > 0 ? '→ ' : '← ') + nombre, null, 'info');
  };
})();

/* =========================================================
   IDENTIDAD: empresa, logo, color y fecha de corte
   ========================================================= */
function aplicarMarca() {
  const cfg = state.config;
  document.documentElement.style.setProperty('--accent', cfg.color || '#1f5fbf');
  const tc = document.querySelector('meta[name="theme-color"]');
  if (tc) tc.content = cfg.color || '#1f5fbf';
  $('#topLogo').innerHTML = cfg.logo ? `<img src="${cfg.logo}" alt="">` : '';
  $('#topEmpresa').textContent = cfg.empresa ? cfg.empresa + ' · ' : '';
  $('#cfgPrev').innerHTML = cfg.logo ? `<img src="${cfg.logo}" alt="Logo cargado">` : '<span class="muted">Sin logo</span>';
}

function renderConfig() {
  const cfg = state.config;
  $('#cfgEmpresa').value = cfg.empresa;
  $('#cfgCorte').value = cfg.corte;
  $('#cfgCorte').placeholder = corteAuto() ? `Automático: ${corteAuto()}` : 'Octubre 2026';
  $('#cfgColor').value = cfg.color || '#1f5fbf';
  aplicarMarca();
}

[['cfgEmpresa', 'empresa'], ['cfgCorte', 'corte'], ['cfgColor', 'color']].forEach(([id, k]) => {
  $('#' + id).addEventListener('input', (e) => { state.config[k] = e.target.value; guardar(); aplicarMarca(); });
});

$('#cfgLogo').addEventListener('change', (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  if (!/^image\//.test(f.type)) { $('#errCfg').textContent = 'El logo debe ser una imagen (PNG, JPG o SVG).'; return; }
  const img = new Image();
  const url = URL.createObjectURL(f);
  img.onload = () => {
    const k = Math.min(1, 360 / img.width, 140 / img.height);
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.width * k) || 1;
    cv.height = Math.round(img.height * k) || 1;
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    state.config.logo = cv.toDataURL('image/png');
    URL.revokeObjectURL(url);
    $('#errCfg').textContent = '';
    guardar();
    aplicarMarca();
    toast('Logo cargado');
  };
  img.onerror = () => { $('#errCfg').textContent = 'No pude abrir esa imagen. Prueba con un PNG o JPG.'; };
  img.src = url;
});

$('#cfgQuitarLogo').addEventListener('click', () => { state.config.logo = ''; guardar(); aplicarMarca(); });


/* =========================================================
   ANIMACIONES AL HACER SCROLL
   Cada gráfico queda en pausa hasta que entra en pantalla.
   ========================================================= */
(function () {
  const OBJETIVOS = 'svg.gauge, svg.bars, #ranking .rank-row, #semaforo tbody, #tablaMes tbody';
  if (!('IntersectionObserver' in window)) return; // sin soporte: se animan al dibujarse
  const io = new IntersectionObserver((entradas) => {
    entradas.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.remove('esperar');
      io.unobserve(en.target);
    });
  }, { threshold: 0.2 });

  function vigilar(raiz) {
    raiz.querySelectorAll(OBJETIVOS).forEach((el) => {
      if (el.dataset.vigilado) return;
      el.dataset.vigilado = '1';
      el.classList.add('esperar');
      io.observe(el);
    });
  }

  new MutationObserver(() => vigilar(document.body)).observe(document.querySelector('main'), { childList: true, subtree: true });
  vigilar(document.body);
})();

/* Inicio: abre en la última pantalla que se usó (la primera vez, en Inicio) */
renderConfig();
renderCaptura();
renderDeshacer();
mostrar((() => { try { return localStorage.getItem('tablero-vista'); } catch (e) { return null; } })() || 'informe');

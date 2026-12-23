/* =========================================================
   Inicio: navegación, identidad (logo, color) y animaciones.
   Se carga al final, cuando todo lo demás ya está definido.
   ========================================================= */
function mostrar(vista) {
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === vista));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === vista));
  if (vista === 'informe') renderInforme();
  if (vista === 'porMes') renderMes();
  $('#anioBox').style.display = vista === 'captura' ? 'none' : '';
  document.querySelectorAll('#barPresentar [data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === vista));
  window.scrollTo(0, 0);
}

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

/* =========================================================
   IDENTIDAD: empresa, logo, color y fecha de corte
   ========================================================= */
function aplicarMarca() {
  const cfg = state.config;
  document.documentElement.style.setProperty('--accent', cfg.color || '#1f5fbf');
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

/* Inicio */
renderConfig();
renderCaptura();
renderDeshacer();

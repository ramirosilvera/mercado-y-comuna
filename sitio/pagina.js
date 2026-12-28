(function () {
  'use strict';
  var D = JSON.parse(document.getElementById('datos').textContent), $ = function (id) { return document.getElementById(id); };
  var ENLACE = 'https://ramirosilvera.github.io/mercado-y-comuna/age-of-ideology/';
  var wa = function (t) { return 'https://wa.me/?text=' + encodeURIComponent(t); };

  // ---------- qué equipo es ----------
  var ua = navigator.userAgent;
  var equipo = /Windows NT/.test(ua) ? 'windows'
    : /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iphone'
    : /Android/.test(ua) ? 'android' // antes que Linux: Android también dice Linux
    : /Macintosh/.test(ua) ? 'mac' : /Linux/.test(ua) && !/CrOS|aarch64|armv/.test(ua) ? 'linux' : 'mac';
  var NOMBRE = { windows: 'Windows', android: 'Android', linux: 'Linux', iphone: 'iPhone o iPad', mac: 'Mac' };
  document.documentElement.dataset.equipo = equipo;
  var ficha = $(equipo), p = $('principal'), bajar = ficha.querySelector('.boton');
  ficha.classList.add('tuyo');
  if (/^(windows|android|linux)$/.test(equipo)) {
    p.textContent = 'Descargar para ' + NOMBRE[equipo]; p.href = bajar.href;
    // Después de tocar, se muestran los pasos para instalarlo.
    p.addEventListener('click', function () { setTimeout(function () { ficha.scrollIntoView(); }, 300); });
  } else if (equipo === 'iphone') { p.textContent = 'Instalar en el iPhone'; p.href = '#iphone'; }
  // Adentro de WhatsApp o Instagram no se puede descargar ni agregar a inicio.
  if (/FBAN|FBAV|Instagram|WhatsApp|TikTok|musical_ly|; wv\)/.test(ua)) {
    $('para').textContent = 'Estás viendo esto adentro de otra app. Si la descarga no empieza, abrí esta página en ' + (equipo === 'iphone' ? 'Safari' : 'Chrome') + ' desde el menú de los tres puntos.';
  }

  // ---------- video de fondo ----------
  var v = document.querySelector('.fondo'), poco = navigator.connection && navigator.connection.saveData;
  if (!poco && !matchMedia('(prefers-reduced-motion: reduce)').matches) { v.src = v.dataset.video; v.play().catch(function () {}); }

  // ---------- una ficha abierta por vez ----------
  var fichas = [].slice.call(document.querySelectorAll('.ficha'));
  fichas.forEach(function (f) { f.addEventListener('toggle', function () { if (!f.open) return; fichas.forEach(function (o) { if (o !== f) o.open = false; }); f.scrollIntoView({ block: 'nearest' }); }); });

  // ---------- test ----------
  var caja = $('preguntas'), puntos = {};
  function crear(t, texto, clase) { var e = document.createElement(t); if (texto) e.textContent = texto; if (clase) e.className = clase; return e; }
  function preguntar(n, foco) {
    if (n === 0) puntos = {};
    if (n >= D.test.length) return resultado();
    var q = D.test[n], h = crear('h3', q.p), o = crear('div', '', 'opciones'); h.tabIndex = -1;
    q.o.forEach(function (x) { var b = crear('button', x[0]); b.type = 'button'; b.addEventListener('click', function () { for (var k in x[1]) puntos[k] = (puntos[k] || 0) + x[1][k]; preguntar(n + 1, true); }); o.appendChild(b); });
    caja.replaceChildren(crear('p', (n + 1) + ' de ' + D.test.length, 'paso'), h, o); if (foco) h.focus({ preventScroll: true });
  }
  function resultado() {
    var c = window.AOI.gana(puntos), F = D.facciones[c], r = crear('div', '', 'resultado'), t = crear('div'), i = crear('img'), a = crear('div', '', 'acciones');
    r.style.setProperty('--c', F.color); i.src = 'img/' + F.tropa + '.webp'; i.alt = '';
    var s = crear('a', 'Mandar mi resultado', 'boton'), otra = crear('button', 'Hacerlo de nuevo', 'boton claro'), h = crear('h3', F.nombre); h.tabIndex = -1;
    s.href = wa('Me tocó «' + F.nombre + '», la idea de ' + F.autor + '. ¿Y a vos? ' + ENLACE + '#test'); s.target = '_blank'; s.rel = 'noopener'; otra.type = 'button'; otra.addEventListener('click', function () { preguntar(0, true); });
    a.append(s, otra); t.append(crear('p', F.bando + ' · ' + F.autor, 'paso'), h, crear('p', '«' + F.lema + '»'), crear('p', F.idea), a); r.append(i, t); caja.replaceChildren(r); h.focus({ preventScroll: true });
  }
  window.AOI = {
    test: D.test,
    /** La facción con más puntos sobre los que podía sacar: así ninguna sale más seguido por aparecer más. */
    gana: function (p) { var mejor = null, m = -1; Object.keys(D.facciones).forEach(function (c) { var max = D.test.reduce(function (a, q) { return a + Math.max.apply(null, q.o.map(function (x) { return x[1][c] || 0; })); }, 0), v = (p[c] || 0) / max; if (v > m) { m = v; mejor = c; } }); return mejor; }
  };
  preguntar(0);

  // ---------- compartir ----------
  var w = $('whatsapp'); w.href = wa(D.whatsapp); w.target = '_blank'; w.rel = 'noopener';
  $('copiar').addEventListener('click', function () { var b = this; (navigator.clipboard ? navigator.clipboard.writeText(ENLACE) : Promise.reject()).then(function () { b.textContent = 'Enlace copiado'; }, function () { b.textContent = ENLACE; }); });
})();

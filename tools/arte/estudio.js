// Estudio fotográfico: ilumina cada modelo con sol y cielo y devuelve sprites con sombra.
// Cámara isométrica 2:1. TW = ancho de una casilla en píxeles del atlas. Las personas se muestran
// más chicas que el modelo (TAM en escena.ts): con menos píxeles quedan igual de nítidas.
import * as THREE from 'three';
import { ANGULO, BAJA } from '../../src/iso/camara';
import { EDIFICIOS, HOJA } from './edificios.js';
import { UNIDADES } from './unidades.js';
import { NATURALEZA } from './naturaleza.js';

const TW_FIJOS = 192, TW_UNIDADES = 136;
let TW = TW_FIJOS, PX = TW / Math.SQRT2, E = TW / 128; // PX: píxeles por unidad de mundo; E: respecto de las medidas de los modelos
const medida = (tw) => { TW = tw; PX = TW / Math.SQRT2; E = TW / 128; };
const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;

const escena = new THREE.Scene();
const sol = new THREE.DirectionalLight('#ffe9c4', 1), cielo = new THREE.DirectionalLight('#cfe0ff', 1);
const rebote = new THREE.HemisphereLight('#dfe8f5', '#8a7a55', 0.42);
for (const l of [sol, cielo]) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.012; l.shadow.radius = 1; escena.add(l, l.target); }
escena.add(rebote);
const piso = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 1 }));
piso.receiveShadow = true; escena.add(piso);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
const DIR = new THREE.Vector3(1, Math.SQRT2 * Math.tan((ANGULO * Math.PI) / 180), 1).normalize();
const SOL = new THREE.Vector3(-0.35, 1.7, 0.95).normalize();
const objetivo = new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const srgb = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
// Curva suave en las luces altas y un poco más de contraste.
const tono = (x) => { const y = x * 1.12; return srgb(Math.min(1, y < 0.6 ? y : 0.6 + (1 - Math.exp(-(y - 0.6) / 0.4)) * 0.4)); };

/** Retrata `obj`. w,h en píxeles; (cx,cy) es dónde cae el origen del modelo. */
function retratar(obj, w, h, cx, cy, radio, N, mapa = 1024) {
  if (sol.shadow.mapSize.x !== mapa) for (const l of [sol, cielo]) { l.shadow.mapSize.set(mapa, mapa); l.shadow.map?.dispose(); l.shadow.map = null; }
  objetivo.setSize(w, h);
  escena.add(obj);
  for (const l of [sol, cielo]) {
    const c = l.shadow.camera; c.left = c.bottom = -radio; c.right = c.top = radio; c.near = 0.1; c.far = 24; c.updateProjectionMatrix();
    l.target.position.set(0, radio * 0.3, 0);
  }
  const suma = new Float32Array(w * h * 4), sSol = new Float32Array(w * h), sCielo = new Float32Array(w * h), buf = new Float32Array(w * h * 4);
  const mats = new Map(); obj.traverse((o) => { if (o.isMesh) mats.set(o.material, 1); });
  const leer = () => { renderer.setRenderTarget(objetivo); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(escena, cam); renderer.readRenderTargetPixels(objetivo, 0, 0, w, h, buf); };
  const PI = Math.PI;
  let NS = 0;
  for (let i = 1; i <= N; i++) {
    const jx = halton(i, 2) - 0.5, jy = halton(i, 3) - 0.5;
    cam.left = (-cx + jx) / PX; cam.right = (w - cx + jx) / PX; cam.top = (cy + jy) / PX; cam.bottom = (cy - h + jy) / PX;
    cam.position.copy(DIR).multiplyScalar(25); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    sol.position.copy(SOL).add(new THREE.Vector3(halton(i, 5) - 0.5, 0, halton(i, 7) - 0.5).multiplyScalar(0.07)).multiplyScalar(12).add(sol.target.position);
    const u = halton(i, 5), a = 2 * PI * halton(i, 3) + 0.7, r = Math.sqrt(u) * 0.97;
    cielo.position.set(r * Math.cos(a), Math.sqrt(1 - r * r), r * Math.sin(a)).multiplyScalar(12).add(cielo.target.position);
    // 1) El modelo, sin piso.
    piso.visible = false; sol.visible = cielo.visible = rebote.visible = true;
    sol.intensity = PI * 1.02; cielo.intensity = PI * 0.62;
    renderer.shadowMap.needsUpdate = true;
    leer(); for (let k = 0; k < suma.length; k++) suma[k] += buf[k];
    // 2) La sombra en el piso: el modelo solo la proyecta. Con la mitad de las muestras alcanza.
    if (i % 2) continue;
    NS++;
    piso.visible = true; rebote.visible = false;
    for (const m of mats.keys()) { m.colorWrite = false; m.depthWrite = false; }
    cielo.visible = false; leer(); for (let k = 0; k < sSol.length; k++) sSol[k] += buf[k * 4 + 3];
    cielo.visible = true; sol.visible = false; renderer.shadowMap.needsUpdate = true; leer(); for (let k = 0; k < sSol.length; k++) sCielo[k] += buf[k * 4 + 3];
    for (const m of mats.keys()) { m.colorWrite = true; m.depthWrite = true; }
  }
  escena.remove(obj);
  const img = new ImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = (h - 1 - y) * w + x, q = (y * w + x) * 4, a = Math.min(1, suma[s * 4 + 3] / N);
    const sombra = 1 - (1 - 0.5 * (sSol[s] / NS)) * (1 - 0.75 * Math.max(0, sCielo[s] / NS - 0.3));
    const A = a + (1 - a) * sombra;
    if (A < 0.03) continue;
    const k = a > 0 ? 1 / (N * a) : 0;
    // La sombra es un marrón muy oscuro, no negro.
    const mz = a / A;
    d[q] = 255 * (tono(suma[s * 4] * k) * mz + 0.07 * (1 - mz));
    d[q + 1] = 255 * (tono(suma[s * 4 + 1] * k) * mz + 0.055 * (1 - mz));
    d[q + 2] = 255 * (tono(suma[s * 4 + 2] * k) * mz + 0.05 * (1 - mz));
    d[q + 3] = 255 * A;
  }
  return img;
}

function recortar(img, cx, cy) {
  const { width: w, height: h, data: d } = img;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { w: 1, h: 1, ox: 0, oy: 0, img: new ImageData(1, 1) };
  if (x0 === 0 || y0 === 0 || x1 === w - 1 || y1 === h - 1) cortados++;
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, c = new ImageData(cw, ch);
  for (let y = 0; y < ch; y++) c.data.set(d.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + cw) * 4), y * cw * 4);
  return { w: cw, h: ch, ox: cx - x0, oy: cy - y0, img: c };
}
let cortados = 0;
const liberar = (o) => o.traverse((x) => x.geometry?.dispose());

/** Un edificio u objeto fijo. */
function fijo(def, N) {
  const o = def.armar(), n = def.n;
  medida(TW_FIJOS);
  const w = Math.ceil(n * TW * 1.4 + 150 * E), arriba = Math.ceil(def.alto * PX * Math.cos((ANGULO * Math.PI) / 180) + n * TW * BAJA + 24 * E), h = arriba + Math.ceil(n * TW * BAJA + 40 * E);
  const f = recortar(retratar(o, w, h, w >> 1, arriba, Math.max(n * 0.95, def.alto * 0.95), N), w >> 1, arriba);
  liberar(o);
  return f;
}
/** Todas las animaciones de una unidad en 8 direcciones. */
function unidad(def, N) {
  medida(TW_UNIDADES);
  const w = Math.ceil((def.lado ?? (def.montado ? 256 : 208)) * E), h = w, cx = w >> 1, cy = Math.round(h * 0.66), anims = {}, frames = [];
  for (const [nombre, [n, postura]] of Object.entries(def.anims)) {
    anims[nombre] = [frames.length, n];
    const J = def.armar(nombre), caja = new THREE.Group();
    caja.add(J.raiz); caja.scale.setScalar(def.escala ?? 1);
    for (let d = 0; d < 8; d++) for (let i = 0; i < n; i++) {
      postura(J, nombre === 'morir' ? i / Math.max(1, n - 1) : i / n);
      caja.rotation.y = (-d * Math.PI) / 4;
      frames.push(recortar(retratar(caja, w, h, cx, cy, def.radio ?? 1.1, N, 512), cx, cy));
    }
    liberar(caja);
  }
  return { anims, frames };
}

/** Acomoda los recortes en páginas de tamaño fijo, por filas. */
function empaquetar(lista, P, H = P) {
  const orden = lista.map((f, i) => i).sort((a, b) => lista[b].h - lista[a].h || lista[b].w - lista[a].w), M = 3, paginas = [];
  let c, g, x = M, y = M, alto = 0;
  const nueva = () => { c = document.createElement('canvas'); c.width = P; c.height = H; g = c.getContext('2d', { willReadFrequently: true }); paginas.push(c); x = y = M; alto = 0; };
  nueva();
  for (const i of orden) {
    const f = lista[i];
    if (x + f.w + M > P) { x = M; y += alto + M; alto = 0; }
    if (y + f.h + M > H) nueva();
    g.putImageData(f.img, x, y);
    f.r = [paginas.length - 1, x, y, f.w, f.h, f.ox, f.oy];
    x += f.w + M; alto = Math.max(alto, f.h);
  }
  return { paginas, usado: y + alto };
}

const aImagen = async (url) => { const i = new Image(); i.src = url; await i.decode(); return i; };

/** Retrata un modelo y devuelve su hoja propia (para la caché). */
window.modelo = (k, N1, N2) => {
  cortados = 0;
  const f = EDIFICIOS[k] ?? NATURALEZA[k];
  const u = f ? { frames: [fijo(f, N1)] } : unidad(UNIDADES[k], N2);
  const { paginas } = empaquetar(u.frames, 2048);
  return { anims: u.anims ?? null, cuadros: u.frames.map((x) => x.r), paginas: paginas.map((c) => c.toDataURL('image/png')), cortados };
};
window.nombres = () => ({ edificios: Object.keys(EDIFICIOS), naturaleza: Object.keys(NATURALEZA), unidades: Object.keys(UNIDADES) });

/** Arma las hojas finales: una por unidad y, aparte, las cosas fijas y un retrato de cada unidad para los botones. */
/** En qué hoja va un dibujo fijo. */
window.hojaDe = (k) => HOJA[k] ?? 'fijos';
/**
 * Se arma de a una hoja por llamada: todas juntas no entran en la memoria del navegador.
 * El índice y los retratos se van juntando acá.
 */
const armado = { tw: TW_FIJOS, twU: TW_UNIDADES, hojas: {}, fijos: {}, unidades: {}, retratos: {} }, caras = [];
window.juntar = async (modelos) => {
  const sueltos = async (m) => {
    const g = [];
    for (const p of m.paginas) { const i = await aImagen(p), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); g.push(x); }
    const l = m.cuadros.map(([p, x, y, w, h, ox, oy]) => ({ w, h, ox, oy, img: g[p].getImageData(x, y, w, h) }));
    for (const x of g) x.canvas.width = x.canvas.height = 0; // se suelta ya: si no, el navegador se queda sin memoria
    return l;
  };
  const indice = armado, urls = {};
  // El alto va de a 8 para que la versión liviana (a 5/8) caiga en píxeles enteros.
  const cerrar = (nombre, cuadros, ancho = 2048) => {
    const { paginas, usado } = empaquetar(cuadros, ancho, 4096);
    paginas.forEach((c, p) => {
      const h = Math.ceil((p === paginas.length - 1 ? usado + 3 : 4096) / 8) * 8, r = document.createElement('canvas'); r.width = ancho; r.height = h; r.getContext('2d').drawImage(c, 0, 0);
      const id = p ? `${nombre}_${p}` : nombre; urls[id] = r.toDataURL('image/png'); r.width = c.width = 0; indice.hojas[id] = { w: ancho, h, cuadros: [] };
    });
    return cuadros.map((f) => { const [p, ...resto] = f.r, id = p ? `${nombre}_${p}` : nombre; return [id, indice.hojas[id].cuadros.push(resto) - 1]; });
  };
  // Los retratos de los botones van achicados: el juego no necesita abrir las hojas grandes para la interfaz.
  const mitad = (f) => { const a = document.createElement('canvas'); a.width = f.w; a.height = f.h; a.getContext('2d').putImageData(f.img, 0, 0); const w = Math.ceil(f.w / 2), h = Math.ceil(f.h / 2), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, w, h); return { w, h, ox: f.ox / 2, oy: f.oy / 2, img: g.getImageData(0, 0, w, h) }; };
  const grupos = {};
  for (const [k, m] of modelos) {
    const cs = await sueltos(m);
    if (!m.anims) { (grupos[HOJA[k] ?? 'fijos'] ??= []).push([k, cs[0]]); if ((HOJA[k] || k === 'granja' || k === 'granjaComun' || k === 'puesto') && !/^(muro[XY]|puertaY|m_)/.test(k)) caras.push([k, mitad(cs[0])]); continue; }
    cerrar(k, cs);
    indice.unidades[k] = m.anims;
    const [ini, n] = m.anims.quieto; caras.push([k, { ...cs[ini + n] }]);
  }
  for (const [h, l] of Object.entries(grupos)) cerrar(h, l.map((x) => x[1])).forEach((r, i) => { indice.fijos[l[i][0]] = r; });
  return urls;
};
/** Al final: la hoja de retratos y el índice completo. */
window.cerrar = () => {
  const urls = {};
  if (caras.length) {
    const { paginas, usado } = empaquetar(caras.map((x) => x[1]), 2048, 4096), h = Math.ceil((usado + 3) / 8) * 8, c = document.createElement('canvas'); c.width = 2048; c.height = h; c.getContext('2d').drawImage(paginas[0], 0, 0);
    urls.retratos = c.toDataURL('image/png'); armado.hojas.retratos = { w: 2048, h }; caras.forEach(([k, f]) => { armado.retratos[k] = f.r.slice(1); });
  }
  return { indice: armado, urls };
};
window.terreno = () => texturaTerreno();

/** Relieves repetibles del terreno, vistos desde la cámara: R pasto, G tierra, B agua. */
function texturaTerreno() {
  const S = 512, capa = (dib) => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, S, S); dib(g); return g.getImageData(0, 0, S, S).data; };
  let q = 7; const r = (a = 1, b) => { q = (q * 1664525 + 1013904223) >>> 0; const x = q / 4294967296; return b === undefined ? x * a : a + x * (b - a); };
  const rep = (g, x, y, f) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.save(); g.translate(x + ox, y + oy); f(); g.restore(); } };
  const manchas = (g, n, r0, r1, a) => { for (let i = 0; i < n; i++) { const R = r(r0, r1), k = r() < 0.5 ? 0 : 255; rep(g, r(S), r(S), () => { g.scale(1, 0.55); const d = g.createRadialGradient(0, 0, 0, 0, 0, R); d.addColorStop(0, `rgba(${k},${k},${k},${a})`); d.addColorStop(1, `rgba(${k},${k},${k},0)`); g.fillStyle = d; g.fillRect(-R, -R, 2 * R, 2 * R); }); } };
  const pasto = capa((g) => {
    manchas(g, 90, 20, 90, 0.16);
    for (let i = 0; i < 15000; i++) { const k = Math.round(128 + r(-1, 1) * r(110)), h = r(3, 9), dx = r(-2.6, 2.6), y = r(S); g.strokeStyle = `rgba(${k},${k},${k},.55)`; g.lineWidth = r(0.7, 1.5); rep(g, r(S), y, () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(dx * 0.3, -h * 0.6, dx, -h); g.stroke(); }); }
  });
  const tierra = capa((g) => {
    manchas(g, 140, 10, 70, 0.2);
    for (let i = 0; i < 1500; i++) { const R = r(0.6, 2.6), k = r(90, 215); rep(g, r(S), r(S), () => { g.fillStyle = 'rgba(20,20,20,.35)'; g.beginPath(); g.ellipse(0.8, 0.7, R, R * 0.6, 0, 0, 7); g.fill(); g.fillStyle = `rgba(${k},${k},${k},.8)`; g.beginPath(); g.ellipse(0, 0, R, R * 0.6, 0, 0, 7); g.fill(); }); }
  });
  const agua = capa((g) => { manchas(g, 420, 8, 46, 0.3); });
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), o = g.createImageData(S, S);
  for (let i = 0; i < S * S * 4; i += 4) { o.data[i] = pasto[i]; o.data[i + 1] = tierra[i]; o.data[i + 2] = agua[i]; o.data[i + 3] = 255; }
  g.putImageData(o, 0, 0);
  return c.toDataURL('image/webp', 0.86);
}
window.listo = true;

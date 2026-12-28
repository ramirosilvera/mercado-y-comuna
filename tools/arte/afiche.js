// Afiche para redes: la corona caída entre los dos ejércitos, con los mismos modelos del juego.
import * as THREE from 'three';
import { EDIFICIOS } from './edificios.js';
import { UNIDADES } from './unidades.js';
import { NATURALEZA } from './naturaleza.js';
import { liso } from './materiales.js';
import { bola, cil, grupo, malla } from './formas.js';

const { sin, cos, PI, max, min } = Math;
let q = 11; const r = (a = 0, b = 1) => { q = (q * 1664525 + 1013904223) >>> 0; return a + (b - a) * (q / 4294967296); };
const AZUL = '#2f74f0', ROJO = '#e23a28';

/** Los modelos traen el color de equipo en magenta: acá se pinta de verdad. */
const pintados = new Map();
function pintar(o, color) {
  o.traverse((m) => {
    if (!m.isMesh || m.material.customProgramCacheKey?.() !== 'equipo') return;
    const luz = m.material.color.r, k = color + luz;
    if (!pintados.has(k)) pintados.set(k, new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(min(1.15, luz * 1.35)), roughness: 0.8, side: THREE.DoubleSide }));
    m.material = pintados.get(k);
  });
  return o;
}
function tropa(tipo, anim, t, lado, x, z, esc = 1, giro = 0) {
  const d = UNIDADES[tipo], J = d.armar(anim); d.anims[anim][1](J, t);
  const g = grupo(J.raiz); g.scale.setScalar((d.escala ?? 1) * esc); g.position.set(x, 0, z); g.rotation.y = (lado < 0 ? 0 : PI) + giro;
  return pintar(g, lado < 0 ? AZUL : ROJO);
}
const fijo = (o, x, y, z, ry, esc, color) => { const g = pintar(grupo(o.armar()), color); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(esc); return g; };

function corona() {
  const oro = new THREE.MeshStandardMaterial({ color: '#ffc24a', roughness: 0.24, metalness: 0.85, side: THREE.DoubleSide, emissive: '#5a2c00', emissiveIntensity: 0.35 }), g = grupo();
  g.add(malla(new THREE.CylinderGeometry(0.155, 0.135, 0.1, 48, 1, true), oro, 0, 0.05, 0));
  for (const [y, R] of [[0, 0.136], [0.1, 0.156]]) g.add(malla(new THREE.TorusGeometry(R, 0.013, 10, 48).rotateX(PI / 2), oro, 0, y, 0));
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4, x = cos(a), z = sin(a), alta = i % 2 ? 0.1 : 0.15;
    const p = malla(new THREE.ConeGeometry(0.04, alta, 4), oro, x * 0.163, 0.1 + alta / 2, z * 0.163); p.scale.set(1, 1, 0.35); p.rotation.y = -a + PI / 2; g.add(p, bola(oro, 0.0125, x * 0.166, 0.108 + alta, z * 0.166));
    g.add(bola(new THREE.MeshStandardMaterial({ color: i % 2 ? '#2b66ff' : '#ff2a1a', roughness: 0.12, metalness: 0.1, emissive: i % 2 ? '#0a2a90' : '#8a0a00', emissiveIntensity: 0.7 }), 0.021, x * 0.148, 0.05, z * 0.148, 1, 1.15, 1));
  }
  return g;
}

function cielo(w, h, solX, hor) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const d = g.createLinearGradient(0, 0, 0, h * hor); for (const [k, v] of [[0, '#0d1230'], [0.3, '#35234f'], [0.58, '#8f3a45'], [0.8, '#e2743a'], [1, '#ffc76a']]) d.addColorStop(k, v);
  g.fillStyle = d; g.fillRect(0, 0, w, h);
  // Cada bando tiñe su lado del cielo.
  for (const [x, col] of [[0, '20,80,230'], [w, '215,20,30']]) { const l = g.createRadialGradient(x, h * 0.3, 0, x, h * 0.3, w * 0.5); l.addColorStop(0, `rgba(${col},.5)`); l.addColorStop(1, `rgba(${col},0)`); g.fillStyle = l; g.fillRect(0, 0, w, h); }
  // Nubes en capas, encendidas por abajo.
  for (let i = 0; i < 520; i++) {
    const y = r(0.08, hor * 0.98), x = r(-0.1, 1.1) * w, L = r(40, 260) * (w / 1600) * (0.5 + (1 - y / hor)), a = r(0.02, 0.085), cerca = 1 - min(1, Math.abs(x / w - solX) * 1.7);
    const col = r() < 0.45 ? `rgba(255,${150 + 70 * cerca | 0},${70 + 60 * cerca | 0},${a * (0.4 + cerca)})` : `rgba(24,14,40,${a * 1.3})`;
    g.save(); g.translate(x, y * h); g.scale(1, 0.13); const n = g.createRadialGradient(0, 0, 0, 0, 0, L); n.addColorStop(0, col); n.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = n; g.fillRect(-L, -L, 2 * L, 2 * L); g.restore();
  }
  g.globalCompositeOperation = 'lighter';
  // Rayos y sol.
  g.save(); g.translate(solX * w, hor * h * 0.93);
  g.filter = `blur(${w / 75}px)`;
  for (let i = 0; i < 13; i++) { const a = -PI + r(0.04, 0.96) * PI, an = r(0.015, 0.09), L = w * r(0.25, 0.62), l = g.createRadialGradient(0, 0, 0, 0, 0, L); l.addColorStop(0, 'rgba(255,190,100,.13)'); l.addColorStop(1, 'rgba(255,150,80,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(a - an) * L, sin(a - an) * L); g.lineTo(cos(a + an) * L, sin(a + an) * L); g.fill(); }
  g.filter = 'none';
  for (const [R, a] of [[0.34, 0.42], [0.13, 0.75], [0.05, 1]]) { const s = g.createRadialGradient(0, 0, 0, 0, 0, w * R); s.addColorStop(0, `rgba(255,226,160,${a})`); s.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = s; g.fillRect(-w, -h, 2 * w, 2 * h); }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

window.afiche = (W, H, N) => {
  const ren = new THREE.WebGLRenderer({ antialias: false }); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.shadowMap.autoUpdate = false;
  const esc = new THREE.Scene(); esc.fog = new THREE.FogExp2('#b8603c', 0.062);
  const cam = new THREE.PerspectiveCamera(41, W / H, 0.05, 80), ojo = new THREE.Vector3(0, 0.3, 3.05), mira = new THREE.Vector3(0, 0.9, -2);
  esc.background = cielo(W, H, 0.5, 0.73);

  // Luz: sol bajo de atrás que recorta las siluetas, relleno del cielo y un reflejo del color de cada bando.
  const sol = new THREE.DirectionalLight('#ffb765', 7.5); sol.position.set(0.9, 3.0, -7); sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.01;
  Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.1, far: 24 }); esc.add(sol, sol.target);
  esc.add(new THREE.HemisphereLight('#8f86cc', '#4a3420', 1.05));
  const frente = new THREE.DirectionalLight('#ffd9b0', 0.95); frente.position.set(0, 2.4, 6); esc.add(frente);
  for (const [x, c] of [[-1, '#3f86ff'], [1, '#ff4a30']]) { const l = new THREE.DirectionalLight(c, 1.5); l.position.set(x * 5, 1.4, 2.5); esc.add(l); }

  // Suelo y pasto.
  const suelo = malla(new THREE.PlaneGeometry(60, 60, 1, 1).rotateX(-PI / 2), liso('#4a4020', 1), 0, 0, -20); suelo.castShadow = false; esc.add(suelo);
  const hoja = new THREE.BufferGeometry(); hoja.setAttribute('position', new THREE.Float32BufferAttribute([-0.007, 0, 0, 0.007, 0, 0, 0.004, 0.06, 0.012, -0.004, 0.06, 0.012, 0, 0.105, 0.035], 3)); hoja.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); hoja.computeVertexNormals();
  const n = 95000, pasto = new THREE.InstancedMesh(hoja, new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const z = 2.7 - r() ** 1.9 * 13, x = r(-1, 1) * (1.1 + (3.1 - z) * 0.72), senda = Math.exp(-((x / 0.3) ** 2)) * 0.6; let k = r(0.35, 1) * (1 - senda);
    const dc = Math.hypot(x, z - 1.45); if (dc < 0.24) k *= 0.35; if (z > 1.65) k *= 0.62;
    E.set(r(-0.35, 0.35), r(0, 2 * PI), r(-0.35, 0.35)); M.compose(new THREE.Vector3(x, 0, z), Q.setFromEuler(E), new THREE.Vector3(1, k, 1)); pasto.setMatrixAt(i, M);
    pasto.setColorAt(i, C.setHSL(r(0.17, 0.3), r(0.4, 0.65), r(0.1, 0.24)));
  }
  pasto.receiveShadow = true; esc.add(pasto);

  // La corona, caída de costado.
  const co = corona(); co.scale.setScalar(1.28); co.rotation.set(0.3, 0.5, -0.36); co.position.set(0.0, 0, 1.45); co.updateMatrixWorld(true); co.position.y = -new THREE.Box3().setFromObject(co, true).min.y - 0.012; esc.add(co);

  // Primera fila: una tropa distinta en cada puesto. Atrás, la masa con picas y banderas.
  const F = { '-1': ['guardian', 'jinete4', 'mercenario', 'lancero2', 'milicia3', 'escolta'], 1: ['avanzada', 'jinete4', 'piquete', 'abanderada', 'brigada', 'jinete3'] };
  for (const l of [-1, 1]) {
    esc.add(tropa(F[l][0], 'quieto', 0.1, l, l * 0.98, 0.78, 1.12, l * -0.3), tropa(F[l][1], 'atacar', 0.4, l, l * 1.62, -0.35, 1.12, l * -0.18), tropa(F[l][2], 'quieto', 0.4, l, l * 0.92, -0.5, 1.08, l * -0.2),
      tropa(F[l][3], 'quieto', 0.5, l, l * 1.72, 0.55, 1.1, l * -0.35), tropa(F[l][4], 'caminar', 0.2, l, l * 0.95, -1.5, 1.05), tropa(F[l][5], 'quieto', 0.6, l, l * 1.75, -1.9, 1.08));
    const masa = l < 0 ? ['lancero2', 'milicia4', 'lancero3', 'lancero2', 'tirador4', 'guardian'] : ['lancero2', 'abanderada', 'piquete', 'lancero3', 'brigada', 'abanderada'];
    for (let f = 0; f < 9; f++) for (let c = 0; c < 7; c++) esc.add(tropa(masa[(f * 5 + c * 3 + (l > 0 ? 1 : 0)) % 6], f % 2 ? 'quieto' : 'caminar', r(), l, l * (0.72 + c * 0.5 + r(-0.1, 0.1)), -2.5 - f * 0.68 + r(-0.15, 0.15), 1.05));
  }
  // Al fondo, dos mundos: la fábrica y la casa del pueblo.
  const pon = (k, x, z, ry, e, c) => esc.add(fijo(EDIFICIOS[k] ?? NATURALEZA[k], x, 0, z, ry, e, c));
  pon('manufactura_4', -4.6, -10.6, 0.55, 1.9, AZUL); pon('fundicion_4', -9, -12, 0.4, 1.9, AZUL); pon('torre_3', -2.5, -11.5, 0.3, 1.5, AZUL);
  pon('ateneo_3', 4.8, -10.6, -0.5, 1.9, ROJO); pon('comunal_3', 9, -12, -0.4, 1.9, ROJO); pon('torre_2', 2.5, -11.5, -0.3, 1.5, ROJO);
  // Chispas.
  const chispa = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 2.6, 0.7), fog: false });
  for (let i = 0; i < 90; i++) { const z = r(-4, 2.2), b = new THREE.Mesh(new THREE.SphereGeometry(r(0.0022, 0.0062) * (3.4 - z) / 3, 6, 5), chispa); b.position.set(r(-1, 1) * (3.2 - z) * 0.62, r(0.05, 1.5), z); b.scale.y = r(1, 2.2); b.rotation.z = r(-1, 1); esc.add(b); }

  // Muchas tomas con la cámara apenas corrida: bordes suaves y fondo desenfocado de verdad.
  const obj = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType }), suma = new Float32Array(W * H * 4), buf = new Float32Array(W * H * 4), foco = 1.75;
  const hal = (i, b) => { let f = 1, v = 0; while (i > 0) { f /= b; v += f * (i % b); i = Math.floor(i / b); } return v; };
  const base = new THREE.Matrix4().lookAt(ojo, mira, new THREE.Vector3(0, 1, 0)), dx = new THREE.Vector3().setFromMatrixColumn(base, 0), dy = new THREE.Vector3().setFromMatrixColumn(base, 1), dz = new THREE.Vector3().subVectors(mira, ojo).normalize();
  for (let i = 1; i <= N; i++) {
    const a = 2 * PI * hal(i, 3), R = 0.0135 * Math.sqrt(hal(i, 2)), ox = cos(a) * R, oy = sin(a) * R;
    cam.position.copy(ojo).addScaledVector(dx, ox).addScaledVector(dy, oy); cam.quaternion.setFromRotationMatrix(base);
    cam.setViewOffset(W, H, hal(i, 5) - 0.5, hal(i, 7) - 0.5, W, H); cam.updateProjectionMatrix();
    // Se corre el cuadro para que lo que está en foco no se mueva.
    const P = cam.projectionMatrix.elements; P[8] -= (ox / foco) * P[0]; P[9] -= (oy / foco) * P[5]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    sol.position.set(0.9 + (hal(i, 5) - 0.5) * 0.35, 3.0, -7 + (hal(i, 7) - 0.5) * 0.35); ren.shadowMap.needsUpdate = true;
    ren.setRenderTarget(obj); ren.render(esc, cam); ren.readRenderTargetPixels(obj, 0, 0, W, H, buf);
    for (let k = 0; k < suma.length; k++) suma[k] += buf[k];
  }
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), img = g.createImageData(W, H), D = img.data;
  const aces = (x) => max(0, min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14))), srgb = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4; for (let k = 0; k < 3; k++) D[d + k] = 255 * srgb(aces((suma[s + k] / N) * 0.82)); D[d + 3] = 255; }
  g.putImageData(img, 0, 0);
  // Resplandor.
  const b = document.createElement('canvas'); b.width = W; b.height = H; const h = b.getContext('2d'); h.filter = `brightness(.62) contrast(2.3) blur(${W / 70}px)`; h.drawImage(c, 0, 0);
  g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.5; g.drawImage(b, 0, 0);
  return c.toDataURL('image/png');
};

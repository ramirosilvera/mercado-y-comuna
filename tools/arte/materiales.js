// Texturas y materiales generados por código para los modelos 3D.
import * as THREE from 'three';

let seed = 1;
export const reseed = (n) => { seed = n; };
export const rnd = (a = 1, b) => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  const r = seed / 4294967296;
  return b === undefined ? r * a : a + r * (b - a);
};
const hex = (c) => { const k = new THREE.Color(c); const s = k.getHSL({}, THREE.SRGBColorSpace); return s; };
/** Variante de un color: cambia un poco tono, saturación y luz. */
export const vary = (c, dl = 0.05, dh = 0.01, ds = 0.05) => {
  const h = hex(c);
  return '#' + new THREE.Color().setHSL(h.h + rnd(-dh, dh), Math.min(1, Math.max(0, h.s + rnd(-ds, ds))), Math.min(1, Math.max(0, h.l + rnd(-dl, dl))), THREE.SRGBColorSpace).getHexString();
};

const S = 256;
function pair(draw) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const col = mk(), bump = mk();
  const g = col.getContext('2d'), b = bump.getContext('2d');
  b.fillStyle = '#808080'; b.fillRect(0, 0, S, S);
  draw(g, b);
  const t = (c, srgb) => {
    const x = new THREE.CanvasTexture(c);
    x.wrapS = x.wrapT = THREE.RepeatWrapping;
    if (srgb) x.colorSpace = THREE.SRGBColorSpace;
    x.anisotropy = 4;
    return x;
  };
  return { map: t(col, true), bumpMap: t(bump, false) };
}
const speckle = (g, n, colors, max = 3, alpha = 0.25) => {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = rnd(alpha); g.fillStyle = colors[Math.floor(rnd(colors.length))];
    const r = rnd(0.5, max); g.fillRect(rnd(S), rnd(S), r, r);
  }
  g.globalAlpha = 1;
};

const TEX = {
  piedra(base) {
    return pair((g, b) => {
      g.fillStyle = vary(base, 0); g.fillRect(0, 0, S, S);
      g.fillStyle = 'rgba(40,34,26,.75)'; g.fillRect(0, 0, S, S);
      b.fillStyle = '#303030'; b.fillRect(0, 0, S, S);
      const rows = 8, h = S / rows;
      for (let r = 0; r < rows; r++) {
        let x = r % 2 ? -20 : 0; const end = S + x;
        while (x < end - 1) {
          let w = rnd(34, 58); if (end - x - w < 26) w = end - x;
          const c = vary(base, 0.07, 0.015, 0.05), k = Math.floor(rnd(150, 230));
          for (const ox of [0, S]) {
            g.fillStyle = c; g.beginPath(); g.roundRect(x + ox + 1.5, r * h + 1.5, w - 3, h - 3, 5); g.fill();
            g.fillStyle = 'rgba(255,245,220,.22)'; g.fillRect(x + ox + 4, r * h + 2, w - 8, 3);
            if (k > 218) { g.fillStyle = 'rgba(96,112,58,.34)'; g.fillRect(x + ox + 3, r * h + h * 0.55, w - 6, h * 0.36); }
            g.fillStyle = 'rgba(20,16,10,.22)'; g.fillRect(x + ox + 4, r * h + h - 6, w - 8, 3);
            b.fillStyle = `rgb(${k},${k},${k})`; b.beginPath(); b.roundRect(x + ox + 2, r * h + 2, w - 4, h - 4, 6); b.fill();
          }
          x += w;
        }
      }
      speckle(g, 2200, ['#000', '#fff', '#5a4a30'], 3, 0.16);
    });
  },
  revoque(base) {
    return pair((g, b) => {
      g.fillStyle = base; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 90; i++) {
        const r = rnd(10, 50), x = rnd(S), y = rnd(S);
        g.globalAlpha = 0.09; g.fillStyle = vary(base, 0.16, 0.02, 0.1);
        for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.6, 0, 0, 7); g.fill(); }
      }
      g.globalAlpha = 1;
      speckle(g, 2500, ['#6b5535', '#fff8e0', '#3a2c18'], 3, 0.15);
      speckle(b, 3000, ['#000', '#fff'], 4, 0.3);
    });
  },
  tablas(base, n = 8) {
    return pair((g, b) => {
      const w = S / n;
      for (let i = 0; i < n; i++) {
        g.fillStyle = vary(base, 0.06, 0.012, 0.06); g.fillRect(i * w, 0, w, S);
        for (let k = 0; k < 16; k++) { g.globalAlpha = rnd(0.08, 0.3); g.fillStyle = rnd() < 0.7 ? '#2a1a0c' : '#e8cfa0'; g.fillRect(i * w + rnd(w), 0, rnd(0.6, 2), S); }
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(20,12,5,.8)'; g.fillRect(i * w, 0, 2.5, S);
        g.fillStyle = 'rgba(255,230,180,.18)'; g.fillRect(i * w + 3, 0, 2, S);
        const k = Math.floor(rnd(120, 190)); b.fillStyle = `rgb(${k},${k},${k})`; b.fillRect(i * w, 0, w, S);
        b.fillStyle = '#202020'; b.fillRect(i * w, 0, 3, S);
      }
    });
  },
  paja(base) {
    return pair((g, b) => {
      g.fillStyle = vary(base, 0); g.fillRect(0, 0, S, S);
      const rows = 5, h = S / rows;
      for (let r = 0; r <= rows; r++) {
        for (let i = 0; i < 620; i++) {
          const x = rnd(S), y = (rows - r) * h - rnd(h * 0.25), len = rnd(h * 0.7, h * 1.25);
          g.strokeStyle = vary(base, 0.15, 0.02, 0.12); g.globalAlpha = 0.75; g.lineWidth = rnd(0.8, 2.4);
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-6, 6), y + len); g.stroke();
          const k = Math.floor(rnd(90, 230)); b.strokeStyle = `rgba(${k},${k},${k},.8)`; b.lineWidth = 2;
          b.beginPath(); b.moveTo(x, y); b.lineTo(x + rnd(-6, 6), y + len); b.stroke();
        }
        g.globalAlpha = 1;
        const y = (rows - r) * h; const gr = g.createLinearGradient(0, y - 12, 0, y + 4);
        gr.addColorStop(0, 'rgba(40,24,6,0)'); gr.addColorStop(1, 'rgba(40,24,6,.45)');
        g.fillStyle = gr; g.fillRect(0, y - 12, S, 14);
      }
    });
  },
  tejas(base) {
    return pair((g, b) => {
      g.fillStyle = '#2a120a'; g.fillRect(0, 0, S, S); b.fillStyle = '#101010'; b.fillRect(0, 0, S, S);
      const rows = 11, cols = 12, h = S / rows, w = S / cols;
      for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
        const x = c * w + (r % 2 ? w / 2 : 0), y = r * h;
        reseed(((r + 1) * 977 + ((c + cols) % cols) * 131) >>> 0);
        // Alguna teja con musgo y alguna repuesta más nueva: un techo con años.
        const suerte = rnd(), col = suerte < 0.045 ? vary('#6f7348', 0.05, 0.01, 0.05) : suerte > 0.94 ? vary(base, 0.02, 0.01, 0.05).replace(/^#(..)(..)(..)$/, (_, r, v, z) => '#' + [r, v, z].map((q) => Math.min(255, parseInt(q, 16) + 26).toString(16).padStart(2, '0')).join('')) : vary(base, 0.075, 0.015, 0.1);
        g.fillStyle = col; g.beginPath(); g.roundRect(x + 0.8, y - h * 0.5, w - 1.6, h * 1.42, [0, 0, w * 0.45, w * 0.45]); g.fill();
        const gr = g.createLinearGradient(x, 0, x + w, 0);
        gr.addColorStop(0, 'rgba(20,5,0,.45)'); gr.addColorStop(0.4, 'rgba(255,220,180,.25)'); gr.addColorStop(1, 'rgba(20,5,0,.45)');
        g.fillStyle = gr; g.fill();
        const gb = b.createLinearGradient(x, 0, x + w, 0);
        gb.addColorStop(0, '#303030'); gb.addColorStop(0.5, '#f0f0f0'); gb.addColorStop(1, '#303030');
        b.fillStyle = gb; b.beginPath(); b.roundRect(x + 0.8, y - h * 0.5, w - 1.6, h * 1.42, [0, 0, w * 0.45, w * 0.45]); b.fill();
        g.fillStyle = 'rgba(20,5,0,.35)'; g.fillRect(x, y - 1, w, 4);
      }
    });
  },
  ladrillo(base) {
    return pair((g, b) => {
      g.fillStyle = '#a3927a'; g.fillRect(0, 0, S, S); b.fillStyle = '#404040'; b.fillRect(0, 0, S, S);
      const rows = 16, h = S / rows, w = S / 8;
      for (let r = 0; r < rows; r++) for (let c = -1; c <= 8; c++) {
        reseed(((r + 3) * 577 + ((c + 8) % 8) * 211) >>> 0);
        const x = c * w + (r % 2 ? w / 2 : 0);
        g.fillStyle = vary(base, 0.07, 0.012, 0.08); g.fillRect(x + 1, r * h + 1, w - 2, h - 2);
        b.fillStyle = '#c0c0c0'; b.fillRect(x + 1.5, r * h + 1.5, w - 3, h - 3);
      }
      reseed(9); speckle(g, 1500, ['#000', '#fff'], 3, 0.14);
    });
  },
  tierra(base) {
    return pair((g, b) => {
      g.fillStyle = base; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 160; i++) { g.globalAlpha = 0.12; g.fillStyle = vary(base, 0.14, 0.02, 0.1); g.beginPath(); g.ellipse(rnd(S), rnd(S), rnd(4, 26), rnd(3, 14), rnd(3), 0, 7); g.fill(); }
      g.globalAlpha = 1;
      speckle(g, 3500, ['#2a1c0c', '#e0c898', '#5a4628'], 4, 0.3); speckle(b, 3500, ['#000', '#fff'], 5, 0.5);
    });
  },
  tela(base) {
    return pair((g, b) => {
      g.fillStyle = base; g.fillRect(0, 0, S, S);
      for (let i = 0; i < S; i += 4) { g.fillStyle = `rgba(0,0,0,${rnd(0.02, 0.09)})`; g.fillRect(i, 0, 2, S); g.fillRect(0, i, S, 2); }
      for (let i = 0; i < S; i += 32) { const k = b.createLinearGradient(i, 0, i + 32, 0); k.addColorStop(0, '#404040'); k.addColorStop(0.5, '#c0c0c0'); k.addColorStop(1, '#404040'); b.fillStyle = k; b.fillRect(i, 0, 32, S); }
    });
  },
};

const cache = new Map();
/**
 * De qué se construye en cada era: madera y paja, piedra y teja, ladrillo y pizarra, hierro y cobre.
 * El mismo modelo cambia de aspecto sin volver a dibujarlo.
 */
let tema = 0;
export const ponerTema = (e) => { tema = e; };
const oscuro = (c) => { const n = parseInt(c.slice(1), 16); return (n >> 16) + ((n >> 8) & 255) + (n & 255) < 330; };
const TEMAS = {
  1: { piedra: (c) => (oscuro(c) ? ['piedra', c] : ['tablas', '#94703f']), ladrillo: () => ['tablas', '#8a6238'], revoque: () => ['tablas', '#ab8855'], tejas: () => ['paja', '#b8924c'] },
  2: { ladrillo: () => ['piedra', '#b3a88f'], paja: () => ['tejas', '#a5502f'], tejas: () => ['tejas', '#a5502f'] },
  3: { piedra: (c) => (oscuro(c) ? ['piedra', c] : ['ladrillo', '#a5583c']), ladrillo: () => ['ladrillo', '#a5583c'], revoque: () => ['revoque', '#eadfc4'], tejas: () => ['tejas', '#4d5c66'], paja: () => ['tejas', '#4d5c66'] },
  4: { piedra: (c) => (oscuro(c) ? ['piedra', '#5c6064'] : ['ladrillo', '#6b5550']), ladrillo: () => ['ladrillo', '#6b4a42'], revoque: () => ['revoque', '#bfc6c8'], tejas: () => ['tejas', '#4f9384'], paja: () => ['tejas', '#4f9384'], tablas: (c) => ['tablas', oscuro(c) ? '#3a4046' : '#666f76'] },
};
/** Material con textura. `esc`: repeticiones por casilla. */
export function mat(tipo, color, esc = 1, bump = 1.2) {
  const cambio = TEMAS[tema]?.[tipo]; if (cambio) [tipo, color] = cambio(color);
  const k = `${tipo}|${color}|${esc}`;
  if (!cache.has(k)) {
    reseed([...k].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7));
    const t = TEX[tipo](color);
    const m = new THREE.MeshStandardMaterial({ ...t, bumpScale: bump, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
    m.userData.esc = esc; m.userData.paja = tipo === 'paja';
    cache.set(k, m);
  }
  return cache.get(k);
}
/** Material liso. */
export function liso(color, rough = 0.85, metal = 0) {
  const k = `liso|${color}|${rough}|${metal}`;
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: THREE.DoubleSide }));
  return cache.get(k);
}
export const metal = (color = '#a7adb2') => liso(color, 0.5, 0.4);

/**
 * Color de equipo: sale como magenta puro con la luz ya aplicada. El juego lo
 * reemplaza por el color de cada bando sin necesidad de otra imagen.
 */
export function equipo(luz = 0.62) {
  const k = `equipo|${luz}`;
  if (!cache.has(k)) {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(luz, luz, luz), roughness: 0.9, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight = vec3(1.0, 0.0, 1.0) * dot(outgoingLight, vec3(0.3, 0.5, 0.2));\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'equipo';
    cache.set(k, m);
  }
  return cache.get(k);
}

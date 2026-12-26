// Árboles, arbustos, vetas y rocas.
import * as THREE from 'three';
import { liso, mat, reseed, rnd, vary } from './materiales.js';
import { barra, bola, grupo, malla } from './formas.js';

const tronco = () => mat('tablas', '#6a4c30', 2, 1.5);
/** Copa de follaje: muchas hojas sueltas orientadas hacia afuera. */
function follaje(centros, base, n, tam = 0.075) {
  const pos = [], nor = [], col = [];
  const c = new THREE.Color(), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3();
  const total = centros.reduce((s, k) => s + k[3] ** 2, 0);
  for (const [cx, cy, cz, r, ay = 1] of centros) {
    for (let i = 0; i < (n * r * r) / total; i++) {
      v.set(rnd(-1, 1), rnd(-0.75, 1), rnd(-1, 1)).normalize();
      const k = r * rnd(0.72, 1.06);
      q.set(cx + v.x * k, cy + v.y * k * ay, cz + v.z * k);
      a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(v).normalize(); b.crossVectors(v, a).normalize();
      const s = tam * rnd(0.6, 1.25);
      c.set(vary(base, 0.055 + 0.03 * v.y, 0.025, 0.1));
      const claro = (0.7 + 0.42 * Math.max(0, v.y)) * (0.75 + 0.3 * ((k / r - 0.72) / 0.34));
      for (const [i1, j1] of [[-1, 0], [0, -0.6], [1, 0], [-1, 0], [1, 0], [0, 0.6]]) {
        pos.push(q.x + (a.x * i1 + b.x * j1) * s, q.y + (a.y * i1 + b.y * j1) * s, q.z + (a.z * i1 + b.z * j1) * s);
        nor.push(v.x, v.y + 0.35, v.z); col.push(c.r * claro, c.g * claro, c.b * claro);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // Normales del lado de afuera también en la cara de atrás: el follaje se ve parejo.
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  m.customProgramCacheKey = () => 'follaje';
  const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true;
  return o;
}
function roble(s, base, alto = 1) {
  reseed(s);
  const h = 0.62 * alto, cs = [[0, h + 0.42, 0, 0.36, 0.85]];
  const n = 6; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + rnd(0.5); cs.push([Math.cos(a) * rnd(0.24, 0.34), h + rnd(0.12, 0.42), Math.sin(a) * rnd(0.24, 0.34), rnd(0.2, 0.28), 0.85]); }
  const g = grupo(barra(tronco(), [0, 0, 0], [rnd(-0.05, 0.05), h + 0.1, rnd(-0.05, 0.05)], 0.085, 0.05, 9), follaje(cs, base, 6500, 0.042));
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; g.add(barra(tronco(), [Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14], [0, 0.16, 0], 0.03, 0.05)); }
  for (const c of cs.slice(1, 5)) g.add(barra(tronco(), [0, h * 0.75, 0], [c[0] * 0.8, c[1], c[2] * 0.8], 0.035, 0.015));
  return g;
}
function pino(s, base, alto = 1) {
  reseed(s);
  const cs = [], n = 6;
  for (let i = 0; i < n; i++) { const t = i / (n - 1), r = 0.36 * (1 - t) + 0.05, y = 0.3 + t * 1.12 * alto; for (let k = 0; k < 5; k++) { const a = k * 1.257 + i; cs.push([Math.cos(a) * r * 0.55, y, Math.sin(a) * r * 0.55, r * 0.62, 0.5]); } }
  return grupo(barra(tronco(), [0, 0, 0], [0, 1.2 * alto, 0], 0.06, 0.02, 8), follaje([...cs, [0, 1.36 * alto, 0, 0.1, 1.7], [0, 1.5 * alto, 0, 0.06, 1.8]], base, 7000, 0.036));
}
function roca(s, color, partes, r0) {
  reseed(s);
  const g = grupo();
  for (let i = 0; i < partes; i++) {
    const geo = new THREE.IcosahedronGeometry(1, 2), p = geo.attributes.position, semi = rnd(100), v = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); const f = 0.82 + 0.2 * Math.sin(v.x * 3.1 + semi) * Math.cos(v.z * 2.7 + semi * 2) + 0.12 * Math.sin(v.y * 6 + semi); v.multiplyScalar(f); v.x = Math.round(v.x * 5) / 5 * 0.6 + v.x * 0.4; p.setXYZ(k, v.x, v.y, v.z); }
    const m = mat('tierra', color, 1.8, 2.5), o = malla(geo, m), r = r0 * rnd(0.6, 1.1), a = i * 2.4;
    o.scale.set(r, r * rnd(0.75, 1.15), r); o.position.set(i ? Math.cos(a) * r0 * 0.95 : 0, r * 0.32, i ? Math.sin(a) * r0 * 0.95 : 0); o.rotation.y = rnd(6);
    g.add(o);
  }
  return g;
}
const pepitas = (g, color, n, r0, brillo) => { for (let i = 0; i < n; i++) { const a = rnd(6.28), d = Math.sqrt(rnd(1)) * r0 * 1.25; const o = malla(new THREE.OctahedronGeometry(rnd(0.03, 0.062)), liso(color, 0.35, brillo)); o.position.set(Math.cos(a) * d, 0.09 + (1 - d / (r0 * 1.5)) * rnd(0.2, 0.36), Math.sin(a) * d); o.rotation.set(rnd(3), rnd(3), 0); g.add(o); } return g; };

export const NATURALEZA = {
  arbol0: { n: 1, alto: 1.9, armar: () => roble(5, '#4d7030') },
  arbol1: { n: 1, alto: 1.9, armar: () => roble(17, '#5d7c34', 1.12) },
  arbol2: { n: 1, alto: 1.9, armar: () => roble(29, '#43642f', 0.9) },
  arbol3: { n: 1, alto: 2.1, armar: () => pino(41, '#33573a') },
  arbol4: { n: 1, alto: 2.3, armar: () => pino(53, '#3b6040', 1.15) },
  arbusto0: { n: 1, alto: 0.8, armar: () => { reseed(61); const c = [[0, 0.2, 0, 0.27], [0.2, 0.15, 0.12, 0.19], [-0.2, 0.15, 0.1, 0.2], [0.04, 0.15, -0.2, 0.2]]; const g = grupo(follaje(c, '#557a34', 2600, 0.036)); for (let i = 0; i < 46; i++) { const k = c[i % 4], a = rnd(6.28), e = rnd(0.1, 1.3), r = k[3] * 1.04; g.add(bola(liso('#c3202c', 0.4), 0.026, k[0] + Math.cos(a) * Math.cos(e) * r, k[1] + Math.sin(e) * r, k[2] + Math.sin(a) * Math.cos(e) * r)); } return g; } },
  metal0: { n: 1, alto: 0.8, armar: () => pepitas(roca(71, '#6f6a62', 4, 0.27), '#e2a93a', 34, 0.3, 0.55) },
  metal1: { n: 1, alto: 0.8, armar: () => pepitas(roca(73, '#6f6a62', 4, 0.25), '#e2a93a', 34, 0.3, 0.55) },
  roca0: { n: 1, alto: 1.1, armar: () => roca(83, '#8d877b', 3, 0.42) },
  roca1: { n: 1, alto: 1.1, armar: () => roca(89, '#857f74', 4, 0.36) },
  piedra0: { n: 1, alto: 0.9, armar: () => { const g = roca(97, '#c4bba6', 3, 0.3); reseed(98); for (let i = 0; i < 6; i++) { const o = malla(new THREE.BoxGeometry(0.16, 0.12, 0.13), mat('tierra', '#d2c9b4', 1.8, 1.5), rnd(-0.36, 0.36), 0.06, 0.28 + rnd(-0.1, 0.12)); o.rotation.y = rnd(3); g.add(o); } return g; } },
  piedra1: { n: 1, alto: 0.9, armar: () => { const g = roca(101, '#bfb6a2', 4, 0.27); reseed(102); for (let i = 0; i < 5; i++) { const o = malla(new THREE.BoxGeometry(0.15, 0.13, 0.12), mat('tierra', '#d2c9b4', 1.8, 1.5), 0.3 + rnd(-0.1, 0.1), 0.06, rnd(-0.32, 0.36)); o.rotation.y = rnd(3); g.add(o); } return g; } },
  tocon: { n: 1, alto: 0.4, armar: () => { reseed(103); const g = grupo(barra(tronco(), [0, 0, 0], [0.01, 0.17, 0], 0.095, 0.08, 10), malla(new THREE.CylinderGeometry(0.076, 0.08, 0.012, 14), liso('#d2ab72'), 0.01, 0.175, 0)); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; g.add(barra(tronco(), [Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17], [0, 0.1, 0], 0.025, 0.045)); } return g; } },
};

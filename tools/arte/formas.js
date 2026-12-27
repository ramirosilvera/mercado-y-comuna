// Piezas básicas para armar los modelos. Unidad: 1 = una casilla. Y es la altura.
import * as THREE from 'three';

/** Coordenadas de textura en escala real, siguiendo la pendiente de cada cara. */
export function uvReal(geo, esc) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.copy(b).sub(a).cross(v.copy(c).sub(a)).normalize();
    if (Math.abs(n.y) > 0.98) u.set(1, 0, 0); else u.crossVectors(Y, n).normalize();
    v.crossVectors(n, u);
    [a, b, c].forEach((q, k) => { uv[(i + k) * 2] = q.dot(u) * esc; uv[(i + k) * 2 + 1] = q.dot(v) * esc; });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

export function malla(geo, m, x = 0, y = 0, z = 0) {
  const g = m.userData.esc ? uvReal(geo, m.userData.esc) : geo;
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}
export const grupo = (...hijos) => { const g = new THREE.Group(); for (const h of hijos.flat()) if (h) g.add(h); return g; };
export const en = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };

/** Caja apoyada en `y`, centrada en x,z. */
export const caja = (m, w, h, d, x = 0, y = 0, z = 0) => malla(new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z);
export const cil = (m, r0, r1, h, x = 0, y = 0, z = 0, seg = 14) => malla(new THREE.CylinderGeometry(r1, r0, h, seg), m, x, y + h / 2, z);
export const bola = (m, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const o = malla(new THREE.SphereGeometry(r, 14, 10), m, x, y, z); o.scale.set(sx, sy, sz); return o; };

/** Barra entre dos puntos. */
export function barra(m, a, b, r = 0.03, r2 = r, seg = 7) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  const o = malla(new THREE.CylinderGeometry(r2, r, d.length(), seg), m);
  o.position.copy(A).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return o;
}
export function poli(m, puntos, caras) {
  const v = [];
  for (const c of caras) for (let i = 1; i < c.length - 1; i++) for (const k of [c[0], c[i], c[i + 1]]) v.push(...puntos[k]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return malla(g, m);
}

/** Techo a dos aguas con espesor. La cumbrera va a lo largo de x. `ry`=90° la gira. */
export function techo(m, w, d, h, { x = 0, y = 0, z = 0, ry = 0, alero = 0.12, grosor = 0.07, borde = m, hundido = 0 } = {}) {
  const W = w / 2 + alero, D = d / 2 + alero, baja = (h / (d / 2)) * alero;
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    // Cada faldón se divide para que la cumbrera pueda hundirse un poco, como en un techo viejo.
    const N = 8, P = [], C = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, px = -W + 2 * W * t, dip = hundido * Math.sin(Math.PI * t);
      P.push([px, h - dip, 0], [px, -baja, s * D], [px, h - grosor - dip, 0], [px, -baja - grosor, s * D]);
    }
    for (let i = 0; i < N; i++) {
      const a = i * 4, b = a + 4;
      C.push(s > 0 ? [a, a + 1, b + 1, b] : [a, b, b + 1, a + 1]);
    }
    g.add(poli(m, P, C));
    const E = [];
    for (let i = 0; i < N; i++) { const a = i * 4, b = a + 4; E.push([a + 1, a + 3, b + 3, b + 1], [a + 2, b + 2, b + 3, a + 3]); }
    E.push([0, 2, 3, 1], [N * 4, N * 4 + 1, N * 4 + 3, N * 4 + 2]);
    g.add(poli(borde, P, E));
  }
  // Cumbrera: tejas de caballete, o un haz de paja atado; y las puntas de los tirantes bajo el alero.
  const N = Math.max(4, Math.round((2 * W) / 0.13)), paja = borde !== m && m.userData.paja, alto = (px) => h - hundido * Math.sin((Math.PI * (px + W)) / (2 * W));
  if (paja) {
    g.add(barra(m, [-W, alto(-W) + 0.012, 0], [0, alto(0) + 0.012, 0], 0.05), barra(m, [0, alto(0) + 0.012, 0], [W, alto(W) + 0.012, 0], 0.05));
    for (let i = 1; i < N; i += 2) { const px = -W + (2 * W * i) / N; for (const s of [1, -1]) g.add(barra(borde, [px, alto(px) + 0.06, 0], [px + 0.07, alto(px) - (h / D) * 0.12 + 0.02, s * 0.13], 0.011)); }
  } else for (let i = 0; i < N; i++) { const a = -W + (2 * W * i) / N, b = a + (2 * W) / N + 0.012; g.add(barra(m, [a, alto(a) + 0.006, 0], [Math.min(W, b), alto(Math.min(W, b)) + 0.016, 0], 0.034, 0.041, 8)); }
  if (borde !== m) for (let i = 0; i <= Math.round((2 * W) / 0.26); i++) { const px = -W + 0.05 + ((2 * W - 0.1) * i) / Math.round((2 * W) / 0.26); for (const s of [1, -1]) g.add(barra(borde, [px, -baja * 0.2 - grosor - 0.03, s * (d / 2 - 0.02)], [px, -baja - grosor + 0.012, s * (D - 0.035)], 0.019, 0.017, 5)); }
  g.position.set(x, y, z); g.rotation.y = ry;
  return g;
}
/** Triángulo de pared bajo un techo a dos aguas. */
export function hastial(m, d, h, x, y, z, ry = 0) {
  const o = poli(m, [[0, 0, -d / 2], [0, 0, d / 2], [0, h, 0]], [[0, 1, 2]]);
  o.position.set(x, y, z); o.rotation.y = ry;
  return o;
}
export function techoPiramide(m, w, d, h, x, y, z, alero = 0.1) {
  const W = w / 2 + alero, D = d / 2 + alero, t = 0.05;
  const g = poli(m, [[-W, 0, -D], [W, 0, -D], [W, 0, D], [-W, 0, D], [0, h, 0], [-W, -t, -D], [W, -t, -D], [W, -t, D], [-W, -t, D]],
    [[1, 0, 4], [2, 1, 4], [3, 2, 4], [0, 3, 4], [3, 8, 7, 2], [2, 7, 6, 1]]);
  g.position.set(x, y, z);
  return g;
}
/** Bandera ondeada en color de equipo. */
export function bandera(mAsta, mTela, x, y, z, alto = 0.9, w = 0.46, h = 0.28) {
  const g = grupo(barra(mAsta, [0, 0, 0], [0, alto, 0], 0.018), );
  const N = 8, P = [], C = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, o = Math.sin(t * 5.5) * 0.045 * t;
    // Flamea hacia la derecha de la pantalla.
    P.push([t * w * 0.72, alto - 0.02 - t * 0.04, -t * w * 0.72 + o], [t * w * 0.72, alto - 0.02 - h + t * 0.05, -t * w * 0.72 + o]);
  }
  for (let i = 0; i < N; i++) C.push([i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]);
  g.add(poli(mTela, P, C), bola(mAsta, 0.03, 0, alto + 0.02, 0));
  g.position.set(x, y, z);
  return g;
}

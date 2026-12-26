// Edificios. Frente visible: caras +z (izquierda, al sol) y +x (derecha, en sombra).
import * as THREE from 'three';
import { equipo, liso, mat, metal, reseed, rnd } from './materiales.js';
import { bandera, barra, bola, caja, cil, en, grupo, hastial, malla, poli, techo, techoPiramide } from './formas.js';

const M = {
  piedra: () => mat('piedra', '#a89d86', 1.1, 2.2),
  piedraOsc: () => mat('piedra', '#8b8272', 1.1, 2.2),
  revoque: () => mat('revoque', '#dccba2', 0.8, 0.6),
  madera: () => mat('tablas', '#7d5a38', 1.1, 1.6),
  maderaClara: () => mat('tablas', '#a37d50', 1.1, 1.6),
  viga: () => mat('tablas', '#54391f', 1.6, 1),
  paja: () => mat('paja', '#b8924c', 0.85, 2),
  tejas: () => mat('tejas', '#a5502f', 0.95, 2.2),
  oscuro: () => liso('#1c140d', 1),
  hierro: () => metal('#6f7378'),
  saco: () => mat('tela', '#c2a878', 2, 0.6),
};
export { M };

// ---- detalles ----
export function puerta(w, h, x, y, z, ry = 0) {
  const g = grupo(caja(M.viga(), w + 0.12, h + 0.07, 0.05), caja(M.madera(), w, h, 0.07), caja(M.hierro(), w, 0.025, 0.08, 0, h * 0.25), caja(M.hierro(), w, 0.025, 0.08, 0, h * 0.72), bola(M.hierro(), 0.018, w * 0.3, h * 0.5, 0.045));
  return en(g, x, y, z, ry);
}
export function ventana(x, y, z, ry = 0, w = 0.17, h = 0.22, postigos = true) {
  const g = grupo(caja(M.viga(), w + 0.06, h + 0.06, 0.03), caja(M.oscuro(), w, h, 0.045, 0, 0.03), caja(M.viga(), 0.02, h, 0.055, 0, 0.03), caja(M.viga(), w, 0.02, 0.055, 0, 0.03 + h / 2));
  if (postigos) for (const s of [-1, 1]) g.add(caja(equipo(0.55), w * 0.5, h + 0.02, 0.03, s * (w * 0.78 + 0.02), 0.02, 0.02));
  return en(g, x, y, z, ry);
}
/** Cuerpo de revoque con vigas a la vista en las dos caras que se ven. */
export function entramado(x, y, z, w, h, d, pared = M.revoque()) {
  const v = M.viga(), e = 0.055, g = grupo(caja(pared, w, h, d));
  const cara = (largo, ry, px, pz) => {
    const c = new THREE.Group(), n = Math.max(2, Math.round(largo / 0.42));
    for (let i = 0; i <= n; i++) c.add(caja(v, e, h, 0.03, -largo / 2 + (largo * i) / n));
    for (const yy of [0, h * 0.52, h - e]) c.add(caja(v, largo, e, 0.032, 0, yy));
    for (const s of [-1, 1]) c.add(barra(v, [s * (largo / 2 - 0.02), 0.03, 0.012], [s * (largo / 2 - largo / n + 0.02), h * 0.5, 0.012], 0.024));
    return en(c, px, 0, pz, ry);
  };
  g.add(cara(w, 0, 0, d / 2 + 0.008), cara(d, Math.PI / 2, w / 2 + 0.008, 0));
  g.position.set(x, y, z);
  return g;
}
export const barril = (x, z, y = 0, k = 1) => {
  const g = grupo(cil(M.maderaClara(), 0.075, 0.095, 0.1), cil(M.maderaClara(), 0.095, 0.075, 0.1, 0, 0.1), cil(M.hierro(), 0.09, 0.09, 0.018, 0, 0.045), cil(M.hierro(), 0.09, 0.09, 0.018, 0, 0.14), cil(M.viga(), 0.066, 0.066, 0.01, 0, 0.196));
  g.scale.setScalar(k); return en(g, x, y, z);
};
export const cajon = (x, z, y = 0, s = 0.2, ry = 0.2) => {
  const g = grupo(caja(M.maderaClara(), s, s * 0.85, s));
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(caja(M.viga(), 0.025, s * 0.87, 0.025, (a * s) / 2, 0, (b * s) / 2));
  return en(g, x, y, z, ry);
};
export const sacoG = (x, z, y = 0, k = 1) => grupo(bola(M.saco(), 0.085 * k, x, y + 0.07 * k, z, 1, 1.05, 0.85), bola(M.saco(), 0.03 * k, x, y + 0.165 * k, z));
export function lena(x, z, ry = 0) {
  const g = new THREE.Group();
  for (let f = 0; f < 3; f++) for (let i = 0; i < 5 - f; i++) {
    const px = (i - (4 - f) / 2) * 0.085, py = 0.045 + f * 0.072;
    g.add(barra(M.madera(), [px, py, -0.16], [px, py, 0.16], 0.042), malla(new THREE.CircleGeometry(0.036, 9), liso('#d2ab72'), px, py, 0.1615));
  }
  return en(g, x, 0, z, ry);
}
export function cerca(puntos, h = 0.24) {
  const g = new THREE.Group();
  for (let i = 0; i < puntos.length - 1; i++) {
    const [ax, az] = puntos[i], [bx, bz] = puntos[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 0.22));
    for (let k = 0; k <= n; k++) { const t = k / n; g.add(barra(M.viga(), [ax + (bx - ax) * t, 0, az + (bz - az) * t], [ax + (bx - ax) * t + rnd(-0.01, 0.01), h + rnd(-0.02, 0.03), az + (bz - az) * t], 0.02)); }
    for (const y of [h * 0.45, h * 0.82]) g.add(barra(M.madera(), [ax, y, az], [bx, y + rnd(-0.015, 0.015), bz], 0.014));
  }
  return g;
}
export function empalizada(ax, az, bx, bz, h = 0.55) {
  const g = new THREE.Group(), L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 0.095);
  for (let k = 0; k <= n; k++) {
    const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, hh = h + rnd(-0.035, 0.035);
    g.add(cil(M.madera(), 0.05, 0.047, hh, x, 0, z, 8), malla(new THREE.ConeGeometry(0.047, 0.1, 8), M.maderaClara(), x, hh + 0.05, z));
  }
  g.add(barra(M.viga(), [ax, h * 0.7, az], [bx, h * 0.7, bz], 0.03));
  return g;
}
export function chimenea(x, y, z, h = 0.5, w = 0.2) {
  return en(grupo(caja(M.piedraOsc(), w, h, w), caja(M.piedra(), w + 0.06, 0.06, w + 0.06, 0, h), caja(M.oscuro(), w * 0.5, 0.02, w * 0.5, 0, h + 0.05)), x, y, z);
}
/** Toldo inclinado a franjas, con flecos, en color de equipo. */
export function toldo(w, d, y0, y1, x, z, ry = 0) {
  const g = new THREE.Group(), n = Math.round(w / 0.16);
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + (w * i) / n, b = -w / 2 + (w * (i + 1)) / n, m = i % 2 ? mat('tela', '#e9dcbc', 1, 0.4) : equipo(0.72);
    g.add(poli(m, [[a, y0, 0], [b, y0, 0], [b, (y0 + y1) / 2 - 0.03, d / 2], [a, (y0 + y1) / 2 - 0.03, d / 2], [b, y1, d], [a, y1, d], [b, y1 - 0.08, d + 0.01], [(a + b) / 2, y1 - 0.11, d + 0.01], [a, y1 - 0.08, d + 0.01]],
      [[0, 3, 2, 1], [3, 5, 4, 2], [5, 8, 7, 6, 4]]));
  }
  for (const s of [-1, 1]) g.add(barra(M.viga(), [s * (w / 2 - 0.03), 0, d - 0.03], [s * (w / 2 - 0.03), y1 - 0.01, d - 0.03], 0.024));
  return en(g, x, 0, z, ry);
}
export function almenas(m, w, d, x, y, z, n = 4) {
  const g = new THREE.Group(), a = 0.12, hh = 0.14;
  g.add(caja(m, w, 0.07, d));
  const lado = (L, ry, px, pz) => { const c = new THREE.Group(); for (let i = 0; i < n; i++) c.add(caja(m, L / (2 * n - 1), hh, a, -L / 2 + (L / (2 * n - 1)) * (2 * i + 0.5))); return en(c, px, 0.07, pz, ry); };
  g.add(lado(w, 0, 0, d / 2 - a / 2), lado(w, 0, 0, -d / 2 + a / 2), lado(d, Math.PI / 2, w / 2 - a / 2, 0), lado(d, Math.PI / 2, -w / 2 + a / 2, 0));
  return en(g, x, y, z);
}
export function maniqui(x, z, ry = 0) {
  return en(grupo(barra(M.viga(), [0, 0, 0], [0, 0.42, 0], 0.022), barra(M.viga(), [-0.16, 0.32, 0], [0.16, 0.32, 0], 0.018), bola(M.saco(), 0.085, 0, 0.27, 0, 1, 1.35, 0.8), bola(M.saco(), 0.058, 0, 0.46, 0)), x, 0, z, ry);
}
export function armero(x, z, ry = 0) {
  const g = grupo(barra(M.viga(), [-0.26, 0, 0], [-0.26, 0.34, 0], 0.02), barra(M.viga(), [0.26, 0, 0], [0.26, 0.34, 0], 0.02), barra(M.viga(), [-0.28, 0.3, 0], [0.28, 0.3, 0], 0.018));
  for (let i = 0; i < 5; i++) {
    const px = -0.2 + i * 0.1;
    g.add(barra(M.maderaClara(), [px, 0, 0.09], [px, 0.52, -0.03], 0.011), malla(new THREE.ConeGeometry(0.022, 0.09, 6), metal(), px, 0.55, -0.037));
  }
  return en(g, x, 0, z, ry);
}
export function escudo(x, y, z, ry = 0, r = 0.11) {
  const disco = malla(new THREE.CylinderGeometry(r, r, 0.03, 18), equipo(0.7)); disco.rotation.x = Math.PI / 2;
  const aro = malla(new THREE.TorusGeometry(r, 0.014, 6, 20), metal());
  return en(grupo(disco, aro, bola(metal(), r * 0.28, 0, 0, 0.02)), x, y, z, ry);
}

// ---- edificios ----
const R = Math.PI / 2;

export const EDIFICIOS = {
  sede: { n: 3, alto: 3.1, armar() {
    reseed(11);
    const g = grupo();
    // Zócalo y escalones.
    g.add(caja(M.piedraOsc(), 2.55, 0.1, 2.35, -0.1, 0, -0.15), caja(M.piedra(), 2.42, 0.08, 2.2, -0.1, 0.1, -0.15));
    // Nave principal: base de piedra, piso alto con vigas y techo de tejas.
    g.add(caja(M.piedra(), 1.75, 0.55, 1.25, 0.1, 0.16, -0.05), entramado(0.1, 0.71, -0.05, 1.85, 0.42, 1.35));
    for (let i = 0; i < 6; i++) g.add(caja(M.viga(), 0.07, 0.07, 0.12, -0.72 + i * 0.33, 0.65, 0.63));
    for (let i = 0; i < 4; i++) g.add(caja(M.viga(), 0.12, 0.07, 0.07, 1.03, 0.65, -0.55 + i * 0.33));
    g.add(techo(M.tejas(), 1.85, 1.35, 0.72, { x: 0.1, y: 1.19, z: -0.05, borde: M.viga(), hundido: 0.03 }));
    g.add(hastial(M.revoque(), 1.35, 0.7, 1.03, 1.13, -0.05), barra(M.viga(), [1.045, 1.15, -0.05], [1.045, 1.8, -0.05], 0.025), barra(M.viga(), [1.045, 1.4, -0.42], [1.045, 1.4, 0.32], 0.022));
    g.add(malla(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 14), M.oscuro(), 1.05, 1.52, -0.05).rotateZ(R));
    // Cuerpo saliente con la entrada, hacia la izquierda.
    g.add(caja(M.piedra(), 0.7, 0.85, 0.35, -0.12, 0.16, 0.72), techo(M.tejas(), 0.5, 0.74, 0.34, { x: -0.12, y: 1.01, z: 0.62, ry: R, borde: M.viga(), alero: 0.08 }));
    g.add(hastial(M.revoque(), 0.7, 0.32, -0.12, 1.01, 0.9, -R), puerta(0.34, 0.5, -0.12, 0.18, 0.9));
    g.add(caja(M.piedra(), 0.62, 0.06, 0.2, -0.12, 0.1, 1.02), caja(M.piedraOsc(), 0.74, 0.05, 0.2, -0.12, 0.03, 1.14));
    g.add(escudo(-0.12, 0.86, 0.91, 0, 0.1));
    for (const x of [-0.66, 0.42, 0.8]) g.add(ventana(x, 0.83, 0.64, 0, 0.14, 0.2));
    for (const z of [-0.42, 0.28]) g.add(ventana(1.04, 0.83, z, R, 0.14, 0.2));
    // Torre del reloj al fondo.
    g.add(caja(M.piedra(), 0.78, 1.95, 0.78, -0.92, 0.12, -0.78), caja(M.piedraOsc(), 0.88, 0.08, 0.88, -0.92, 1.3, -0.78));
    g.add(entramado(-0.92, 2.07, -0.78, 0.84, 0.36, 0.84), techoPiramide(M.tejas(), 0.84, 0.84, 0.72, -0.92, 2.43, -0.78, 0.12));
    for (const [x, z, ry] of [[-0.92, -0.385, 0], [-0.525, -0.78, R]]) {
      g.add(en(grupo(malla(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 24), liso('#efe3c0')).rotateX(R), malla(new THREE.TorusGeometry(0.17, 0.02, 6, 24), M.viga()), barra(M.oscuro(), [0, 0, 0.025], [0, 0.12, 0.025], 0.009), barra(M.oscuro(), [0, 0, 0.025], [0.08, 0.03, 0.025], 0.009)), x, 1.72, z, ry));
    }
    g.add(bandera(M.viga(), equipo(0.85), -0.92, 3.05, -0.78, 0.62, 0.62, 0.32));
    // Toldo de mercado al costado y mercadería.
    g.add(toldo(1.15, 0.52, 0.66, 0.46, 1.06, 0.12, R));
    g.add(cajon(1.25, 0.42, 0, 0.19, 0.1), cajon(1.24, 0.2, 0, 0.17, 0.5), cajon(1.26, 0.38, 0.16, 0.14, 0.6), barril(1.28, -0.12), barril(1.3, -0.32), sacoG(1.42, 0.62), sacoG(1.3, 0.7, 0, 0.9));
    g.add(chimenea(0.62, 1.35, -0.42, 0.62, 0.19));
    g.add(barril(-0.75, 0.86, 0.02), sacoG(-0.94, 0.8, 0.02), lena(0.72, 1.02, 0.1));
    return g;
  } },

  vivienda: { n: 2, alto: 1.7, armar() {
    reseed(23);
    const g = grupo();
    g.add(caja(M.piedraOsc(), 1.32, 0.14, 1.0, -0.08, 0, -0.18), entramado(-0.08, 0.14, -0.18, 1.24, 0.46, 0.92));
    g.add(techo(M.paja(), 1.24, 0.92, 0.66, { x: -0.08, y: 0.71, z: -0.18, alero: 0.15, grosor: 0.12, hundido: 0.05 }));
    g.add(hastial(M.revoque(), 0.92, 0.66, 0.545, 0.6, -0.18), barra(M.viga(), [0.555, 0.6, -0.18], [0.555, 1.1, -0.18], 0.022), barra(M.viga(), [0.555, 0.82, -0.42], [0.555, 0.82, 0.06], 0.018));
    g.add(barra(M.viga(), [-0.82, 1.33, -0.18], [0.68, 1.33, -0.18], 0.035));
    g.add(puerta(0.22, 0.38, -0.02, 0.05, 0.29), caja(M.piedra(), 0.34, 0.05, 0.16, -0.02, 0, 0.38));
    g.add(ventana(-0.42, 0.25, 0.29, 0, 0.15, 0.17), ventana(0.32, 0.25, 0.29, 0, 0.12, 0.17), ventana(0.55, 0.25, -0.16, R, 0.15, 0.17));
    g.add(chimenea(-0.45, 0.75, -0.42, 0.68, 0.18));
    // Cobertizo, huerta y ropa tendida.
    g.add(lena(0.72, -0.28, 0), cerca([[-0.85, 0.42], [-0.85, 0.88], [0.18, 0.88]], 0.2));
    for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) g.add(bola(liso(k % 3 ? '#4f7a2c' : '#6d9436'), 0.045, -0.72 + k * 0.13, 0.04, 0.54 + i * 0.12, 1, 0.9, 1));
    g.add(barril(0.6, 0.5), sacoG(0.42, 0.55));
    g.add(barra(M.viga(), [0.32, 0, 0.9], [0.32, 0.42, 0.9], 0.018), barra(M.viga(), [0.88, 0, 0.62], [0.88, 0.42, 0.62], 0.018), barra(liso('#d9cda8'), [0.32, 0.4, 0.9], [0.88, 0.4, 0.62], 0.006));
    g.add(poli(equipo(0.8), [[0.4, 0.4, 0.86], [0.6, 0.4, 0.76], [0.6, 0.17, 0.77], [0.4, 0.16, 0.87]], [[0, 3, 2, 1]]), poli(mat('tela', '#e9dcbc', 1, 0.4), [[0.65, 0.4, 0.735], [0.8, 0.4, 0.66], [0.8, 0.22, 0.67], [0.65, 0.21, 0.745]], [[0, 3, 2, 1]]));
    return g;
  } },

  cuartel: { n: 3, alto: 2.2, armar() {
    reseed(37);
    const g = grupo();
    // Pabellón largo al fondo.
    g.add(caja(M.piedra(), 2.55, 0.42, 0.95, -0.08, 0, -0.85), caja(M.madera(), 2.48, 0.46, 0.88, -0.08, 0.42, -0.85));
    for (let i = 0; i < 7; i++) g.add(caja(M.viga(), 0.07, 0.4, 0.05, -1.3 + i * 0.41, 0.42, -0.4));
    g.add(techo(M.tejas(), 2.48, 0.88, 0.58, { x: -0.08, y: 0.94, z: -0.85, borde: M.viga(), hundido: 0.03 }), hastial(M.madera(), 0.88, 0.56, 1.165, 0.88, -0.85));
    g.add(puerta(0.42, 0.54, 0.15, 0, -0.38), ventana(-0.42, 0.5, -0.4, 0, 0.16, 0.18), ventana(0.72, 0.5, -0.4, 0, 0.16, 0.18), ventana(1.17, 0.5, -0.85, R, 0.16, 0.18));
    g.add(escudo(-0.12, 0.68, -0.37), escudo(0.43, 0.68, -0.37));
    // Torreón.
    g.add(caja(M.piedra(), 0.85, 1.32, 0.95, -1.0, 0, -0.1), almenas(M.piedra(), 0.98, 1.08, -1.0, 1.32, -0.1, 4));
    g.add(ventana(-1.0, 0.82, 0.38, 0, 0.09, 0.24, false), ventana(-0.57, 0.82, 0.08, R, 0.09, 0.24, false), puerta(0.26, 0.44, -1.0, 0, 0.385));
    g.add(bandera(M.viga(), equipo(0.85), -1.0, 1.4, -0.1, 0.78, 0.6, 0.32));
    const pano = (x, y, z, ry) => en(poli(equipo(0.75), [[-0.11, 0, 0], [0.11, 0, 0], [0.11, -0.4, 0.01], [0, -0.5, 0.01], [-0.11, -0.4, 0.01]], [[0, 4, 3, 2, 1]]), x, y, z, ry);
    g.add(pano(-0.56, 1.24, -0.28, R), pano(-1.26, 1.24, 0.39, 0), pano(-0.74, 1.24, 0.39, 0));
    // Patio de entrenamiento con empalizada baja y portón.
    g.add(empalizada(-1.36, 0.5, -1.36, 1.36, 0.4), empalizada(-1.36, 1.36, -0.42, 1.36, 0.4), empalizada(0.32, 1.36, 1.36, 1.36, 0.4), empalizada(1.36, 1.36, 1.36, -0.3, 0.4));
    for (const x of [-0.4, 0.3]) g.add(cil(M.viga(), 0.065, 0.06, 0.92, x, 0, 1.36, 9));
    g.add(barra(M.viga(), [-0.52, 0.84, 1.36], [0.42, 0.84, 1.36], 0.045), pano(-0.05, 0.82, 1.42, 0));
    g.add(maniqui(-0.55, 0.72, 0.3), maniqui(-0.92, 0.95, 0.5), armero(0.75, -0.12, 0.05), maniqui(0.82, 0.55, 1.2));
    g.add(en(grupo(cil(mat('paja', '#c9a55a', 1.4), 0.17, 0.17, 0.1), malla(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 18), equipo(0.8), 0, 0.105), malla(new THREE.CylinderGeometry(0.045, 0.045, 0.014, 12), liso('#efe3c0'), 0, 0.11)).rotateX(1.2), 1.05, 0.2, 0.98, 0.4));
    g.add(barril(0.35, 0.02), barril(0.17, 0.08), cajon(1.12, 0.12, 0, 0.18));
    return g;
  } },
};

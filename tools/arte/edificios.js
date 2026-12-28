// Edificios. Frente visible: caras +z (izquierda, al sol) y +x (derecha, en sombra).
import * as THREE from 'three';
import { equipo, liso, mat, metal, ponerTema, reseed, rnd } from './materiales.js';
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
  const g = grupo(caja(M.viga(), w + 0.12, h + 0.07, 0.05), caja(M.piedra(), w + 0.2, 0.035, 0.17, 0, -0.012, 0.05), caja(M.viga(), w + 0.2, 0.045, 0.09, 0, h + 0.05), ...farol(w * 0.5 + 0.13, h * 0.78), caja(M.madera(), w, h, 0.07), caja(M.hierro(), w, 0.025, 0.08, 0, h * 0.25), caja(M.hierro(), w, 0.025, 0.08, 0, h * 0.72), bola(M.hierro(), 0.018, w * 0.3, h * 0.5, 0.045));
  return en(g, x, y, z, ry);
}
/** Farolito de pared, prendido. */
const farol = (x, y) => [barra(M.hierro(), [x, y + 0.07, 0.01], [x, y + 0.07, 0.085], 0.009), caja(liso('#ffd98a', 0.4), 0.036, 0.055, 0.036, x, y, 0.085), caja(M.hierro(), 0.05, 0.012, 0.05, x, y + 0.055, 0.085), caja(M.hierro(), 0.046, 0.01, 0.046, x, y - 0.01, 0.085)];
const FLORES = ['#d8483c', '#f0b93a', '#e9e2f0', '#c86aa8'];
export function ventana(x, y, z, ry = 0, w = 0.17, h = 0.22, postigos = true) {
  const g = grupo(caja(M.viga(), w + 0.06, h + 0.06, 0.03), caja(liso('#2c3a46', 0.25), w, h, 0.045, 0, 0.03), caja(M.viga(), 0.02, h, 0.055, 0, 0.03), caja(M.viga(), w, 0.02, 0.055, 0, 0.03 + h / 2),
    caja(M.piedra(), w + 0.12, 0.028, 0.085, 0, -0.02, 0.02), caja(M.viga(), w + 0.12, 0.032, 0.065, 0, h + 0.055, 0.012), caja(liso('#7f97a6', 0.3), w * 0.3, h * 0.34, 0.048, -w * 0.24, 0.03 + h * 0.56));
  // Una de cada dos lleva maceta. Sale de su lugar y no del azar, así el resto del edificio queda igual.
  const cual = Math.abs(Math.round((x * 7.3 + y * 3.1 + z * 11.7) * 10));
  if (postigos && cual % 2) { g.add(caja(M.maderaClara(), w + 0.05, 0.045, 0.06, 0, -0.055, 0.075)); for (let i = 0; i < 6; i++) g.add(bola(liso(i % 2 ? '#4f7a33' : FLORES[(cual + i) % 4]), 0.021, -w / 2 + ((w + 0.02) * i) / 5, 0.0 + (i % 3) * 0.008, 0.075 + (i % 2) * 0.016)); }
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
  sede1: { n: 3, alto: 2.4, armar() {
    reseed(12);
    const g = grupo();
    // Primera era: salón de troncos con techo de paja, mástil y fogón.
    g.add(caja(M.piedraOsc(), 2.3, 0.14, 1.75, -0.1, 0, -0.35), caja(M.madera(), 2.1, 0.62, 1.5, -0.1, 0.14, -0.35));
    for (let i = 0; i < 7; i++) g.add(cil(M.viga(), 0.06, 0.055, 0.5, -1.13 + i * 0.343, 0.1, 0.42, 9));
    for (let i = 0; i < 5; i++) g.add(cil(M.viga(), 0.06, 0.055, 0.55, 0.97, 0.1, -1.06 + i * 0.36, 9));
    g.add(techo(M.paja(), 2.1, 1.5, 1.0, { x: -0.1, y: 0.8, z: -0.35, alero: 0.2, grosor: 0.15, hundido: 0.06 }));
    g.add(hastial(M.madera(), 1.5, 0.95, 0.955, 0.74, -0.35), barra(M.viga(), [0.97, 0.75, -0.35], [0.97, 1.7, -0.35], 0.03), barra(M.viga(), [0.97, 1.05, -0.8], [0.97, 1.05, 0.1], 0.026));
    for (const s of [-1, 1]) g.add(barra(M.viga(), [1.13, 0.68, -0.35 + s * 1.0], [1.13, 1.98, -0.35 - s * 0.1], 0.035), barra(M.viga(), [-1.33, 0.68, -0.35 + s * 1.0], [-1.33, 1.98, -0.35 - s * 0.1], 0.035));
    g.add(barra(M.viga(), [-1.35, 1.82, -0.35], [1.15, 1.82, -0.35], 0.045));
    g.add(puerta(0.42, 0.56, -0.1, 0.1, 0.42), caja(M.piedra(), 0.6, 0.08, 0.26, -0.1, 0, 0.58), escudo(0.3, 0.52, 0.47), escudo(-0.5, 0.52, 0.47));
    g.add(ventana(-0.85, 0.36, 0.42, 0, 0.14, 0.17), ventana(0.65, 0.36, 0.42, 0, 0.14, 0.17), ventana(0.98, 0.36, -0.35, R, 0.16, 0.18));
    g.add(bandera(M.viga(), equipo(0.85), 1.18, 0, 1.02, 1.75, 0.66, 0.36));
    // Fogón con olla y bancos.
    for (let i = 0; i < 9; i++) g.add(bola(M.piedraOsc(), 0.055, 0.42 + Math.cos(i * 0.7) * 0.19, 0.03, 1.02 + Math.sin(i * 0.7) * 0.19));
    for (let i = 0; i < 3; i++) g.add(barra(M.viga(), [0.42 + Math.cos(i * 2.1) * 0.13, 0.02, 1.02 + Math.sin(i * 2.1) * 0.13], [0.42, 0.1, 1.02], 0.028), barra(M.viga(), [0.42 + Math.cos(i * 2.1) * 0.24, 0, 1.02 + Math.sin(i * 2.1) * 0.24], [0.42, 0.48, 1.02], 0.014));
    g.add(bola(liso('#ff9a30', 0.6), 0.055, 0.42, 0.1, 1.02), bola(M.hierro(), 0.085, 0.42, 0.24, 1.02, 1, 0.85, 1));
    g.add(caja(M.maderaClara(), 0.42, 0.09, 0.11, 0.42, 0.06, 1.36), lena(-0.9, 0.86, 0.1), barril(-0.5, 0.95), barril(-0.33, 1.05), sacoG(1.25, 0.3), cajon(1.25, 0.05, 0, 0.2));
    return g;
  } },

  sede3: { n: 3, alto: 3.7, armar() {
    reseed(13);
    const g = grupo(), l = () => mat('ladrillo', '#a5583c', 1.2, 1.4), bl = () => mat('revoque', '#e8dcc0', 0.8, 0.4), pz = () => mat('tejas', '#4d5c66', 1.1, 2);
    // Tercera era: palacio de ladrillo y piedra clara, techo de pizarra y torre alta.
    g.add(caja(M.piedraOsc(), 2.7, 0.1, 2.5, 0, 0, -0.05), caja(M.piedra(), 2.55, 0.1, 2.32, 0, 0.1, -0.08));
    g.add(caja(l(), 2.0, 1.12, 1.35, 0.15, 0.2, -0.2), caja(bl(), 2.08, 0.07, 1.43, 0.15, 0.72, -0.2), caja(bl(), 2.12, 0.09, 1.47, 0.15, 1.3, -0.2));
    for (const x of [-0.83, -0.35, 0.65, 1.13]) g.add(caja(bl(), 0.1, 1.1, 0.06, x, 0.2, 0.49));
    for (const z of [-0.85, -0.2, 0.45]) g.add(caja(bl(), 0.06, 1.1, 0.1, 1.16, 0.2, z));
    g.add(techo(pz(), 2.0, 1.35, 0.66, { x: 0.15, y: 1.42, z: -0.2, borde: bl(), hundido: 0.01 }), hastial(l(), 1.35, 0.64, 1.16, 1.38, -0.2), malla(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 20), bl(), 1.17, 1.62, -0.2).rotateZ(R), malla(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 20), M.oscuro(), 1.175, 1.62, -0.2).rotateZ(R));
    for (const y of [0.34, 0.88]) { for (const x of [-0.6, 0.9]) g.add(ventana(x, y, 0.485, 0, 0.17, 0.27)); for (const z of [-0.53, 0.12]) g.add(ventana(1.16, y, z, R, 0.17, 0.27)); }
    // Pórtico con columnas y frontón.
    g.add(caja(M.piedra(), 0.95, 0.12, 0.55, 0.15, 0.1, 0.78), caja(M.piedraOsc(), 1.1, 0.06, 0.24, 0.15, 0.03, 1.14), caja(M.piedraOsc(), 1.22, 0.04, 0.24, 0.15, 0, 1.24));
    for (let i = 0; i < 4; i++) g.add(cil(bl(), 0.05, 0.042, 0.7, -0.22 + i * 0.247, 0.22, 0.98, 14));
    g.add(caja(bl(), 0.95, 0.09, 0.52, 0.15, 0.92, 0.78), techo(pz(), 0.5, 0.9, 0.27, { x: 0.15, y: 1.03, z: 0.78, ry: R, borde: bl(), alero: 0.04 }), hastial(bl(), 0.86, 0.24, 0.15, 1.02, 1.03, -R), escudo(0.15, 1.12, 1.05, 0, 0.075), puerta(0.32, 0.55, 0.15, 0.22, 0.49));
    // Torre del reloj.
    g.add(caja(l(), 0.8, 2.1, 0.8, -0.95, 0.18, -0.72), caja(bl(), 0.9, 0.09, 0.9, -0.95, 1.35, -0.72), caja(bl(), 0.94, 0.12, 0.94, -0.95, 2.25, -0.72));
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(caja(bl(), 0.12, 0.42, 0.12, -0.95 + a * 0.32, 2.36, -0.72 + b * 0.32));
    g.add(cil(metal('#c79a3c'), 0.17, 0.09, 0.22, -0.95, 2.44, -0.72), techoPiramide(pz(), 0.78, 0.78, 0.85, -0.95, 2.8, -0.72, 0.1), bandera(M.viga(), equipo(0.85), -0.95, 3.5, -0.72, 0.62, 0.66, 0.34));
    for (const [x, z, ry] of [[-0.95, -0.31, 0], [-0.54, -0.72, R]]) g.add(en(grupo(malla(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 24), liso('#f4ead0')).rotateX(R), malla(new THREE.TorusGeometry(0.2, 0.024, 6, 24), metal('#c79a3c')), barra(M.oscuro(), [0, 0, 0.025], [0, 0.14, 0.025], 0.011), barra(M.oscuro(), [0, 0, 0.025], [0.1, 0.03, 0.025], 0.011)), x, 1.83, z, ry));
    const pano = (x, y, z, ry) => en(poli(equipo(0.75), [[-0.12, 0, 0], [0.12, 0, 0], [0.12, -0.52, 0.01], [0, -0.62, 0.01], [-0.12, -0.52, 0.01]], [[0, 4, 3, 2, 1]]), x, y, z, ry);
    g.add(pano(-0.95, 1.3, -0.31, 0), pano(-0.53, 1.3, -0.72, R));
    // Jardín al frente.
    for (const [x, z] of [[-0.75, 0.75], [-1.1, 0.35], [1.1, 0.85], [-1.1, 0.8]]) g.add(cil(M.piedra(), 0.11, 0.13, 0.1, x, 0.1, z), bola(liso('#4c7430'), 0.13, x, 0.28, z, 1, 1.15, 1));
    return g;
  } },

  vivienda2: { n: 2, alto: 2.0, armar() {
    reseed(24);
    const g = grupo(), l = () => mat('ladrillo', '#a9694a', 1.3, 1.2);
    g.add(caja(M.piedraOsc(), 1.4, 0.1, 1.08, -0.08, 0, -0.18), caja(l(), 1.28, 0.44, 0.96, -0.08, 0.1, -0.18), entramado(-0.08, 0.54, -0.18, 1.36, 0.36, 1.04));
    g.add(techo(M.tejas(), 1.36, 1.04, 0.66, { x: -0.08, y: 0.96, z: -0.18, borde: M.viga(), hundido: 0.02 }), hastial(M.revoque(), 1.04, 0.62, 0.605, 0.9, -0.18), barra(M.viga(), [0.615, 0.9, -0.18], [0.615, 1.45, -0.18], 0.022), ventana(0.61, 1.02, -0.18, R, 0.12, 0.16, false));
    g.add(puerta(0.23, 0.38, 0.05, 0.08, 0.3), caja(M.piedra(), 0.36, 0.06, 0.17, 0.05, 0, 0.4), ventana(-0.42, 0.22, 0.3, 0, 0.16, 0.18), ventana(0.565, 0.22, -0.18, R, 0.16, 0.18));
    for (const x of [-0.5, -0.05, 0.38]) g.add(ventana(x, 0.62, 0.345, 0, 0.12, 0.16));
    for (const z of [-0.45, 0.08]) g.add(ventana(0.605, 0.62, z, R, 0.12, 0.16));
    g.add(chimenea(-0.5, 1.15, -0.42, 0.62, 0.2), cerca([[-0.86, 0.44], [-0.86, 0.9], [0.0, 0.9]], 0.2), barril(0.78, 0.2), lena(0.8, -0.35, R));
    for (let i = 0; i < 9; i++) g.add(bola(liso(['#d9534a', '#e8c14a', '#e9dcbc'][i % 3], 0.6), 0.032, -0.74 + (i % 5) * 0.15, 0.13, 0.56 + (i >> 2) * 0.1), bola(liso('#5a8433'), 0.05, -0.74 + (i % 5) * 0.15, 0.05, 0.56 + (i >> 2) * 0.1));
    g.add(toldo(0.5, 0.26, 0.56, 0.46, 0.05, 0.31));
    return g;
  } },

  deposito: { n: 2, alto: 1.6, armar() {
    reseed(41);
    const g = grupo();
    g.add(caja(M.tablasPiso?.() ?? M.maderaClara(), 1.55, 0.08, 1.35, -0.05, 0, -0.12));
    for (const x of [-0.72, 0.62]) for (const z of [-0.68, -0.1, 0.46]) g.add(cil(M.viga(), 0.05, 0.045, 0.78, x, 0.06, z, 9));
    g.add(caja(M.madera(), 1.4, 0.62, 0.05, -0.05, 0.08, -0.7), caja(M.madera(), 0.05, 0.42, 1.1, -0.74, 0.08, -0.12));
    for (const z of [-0.68, 0.46]) g.add(barra(M.viga(), [-0.82, 0.82, z], [0.72, 0.82, z], 0.035));
    g.add(techo(M.paja(), 1.42, 1.2, 0.58, { x: -0.05, y: 0.9, z: -0.11, alero: 0.14, grosor: 0.11, hundido: 0.04 }), barra(M.viga(), [0.62, 0.84, -0.11], [0.62, 1.42, -0.11], 0.025));
    // Mercadería a la vista: troncos, sacos, cajones, lingotes.
    g.add(lena(-0.42, 0.18, R), sacoG(0.0, 0.2, 0.08), sacoG(0.17, 0.26, 0.08), sacoG(0.08, 0.2, 0.22, 0.95), cajon(0.42, 0.18, 0.08, 0.22), cajon(0.4, -0.12, 0.08, 0.24, 0.6), barril(0.1, -0.2, 0.08, 1.1), barril(-0.12, -0.25, 0.08, 1.1), cajon(0.44, 0.17, 0.27, 0.16, 0.7));
    g.add(sacoG(0.82, 0.25), sacoG(0.8, 0.48, 0, 0.9), barril(-0.62, 0.78), cajon(-0.36, 0.78, 0, 0.2));
    for (let i = 0; i < 5; i++) g.add(caja(metal('#c8a04a'), 0.09, 0.045, 0.05, 0.2 + (i % 3) * 0.1 + (i > 2 ? 0.05 : 0), i > 2 ? 0.045 : 0, 0.8));
    g.add(bandera(M.viga(), equipo(0.85), -0.72, 0.8, 0.46, 0.72, 0.42, 0.25));
    return g;
  } },

  granja: { n: 2, alto: 0.9, armar() {
    reseed(43);
    const g = grupo();
    g.add(caja(mat('tierra', '#7a5834', 0.9, 2), 1.84, 0.02, 1.84));
    for (let i = 0; i < 9; i++) {
      const z = -0.8 + i * 0.2;
      g.add(barra(mat('tierra', '#66472a', 1.4, 2), [-0.86, 0.012, z], [0.86, 0.012, z], 0.045));
      const trigo = i < 5;
      for (let k = 0; k < 22; k++) {
        const x = -0.84 + k * 0.08 + rnd(-0.02, 0.02), h = trigo ? rnd(0.15, 0.22) : rnd(0.05, 0.08);
        if (trigo) g.add(barra(liso(['#c9a13f', '#d8b65a', '#b98f35'][k % 3]), [x, 0.02, z], [x + rnd(-0.03, 0.03), h, z + rnd(-0.03, 0.03)], 0.012, 0.02, 5));
        else if (k % 2) g.add(bola(liso(['#5b8a30', '#6e9c3c', '#4c7a2a'][k % 3]), 0.05, x, h, z, 1, 0.75, 1));
      }
    }
    g.add(cerca([[-0.94, -0.94], [0.94, -0.94]], 0.2), cerca([[-0.94, -0.94], [-0.94, 0.94]], 0.2));
    // Espantapájaros con el color del bando.
    g.add(barra(M.viga(), [0.05, 0, 0.15], [0.05, 0.62, 0.15], 0.02), barra(M.viga(), [-0.14, 0.44, 0.15], [0.24, 0.44, 0.15], 0.016), caja(equipo(0.7), 0.2, 0.22, 0.09, 0.05, 0.26, 0.15), bola(M.saco(), 0.062, 0.05, 0.56, 0.15), malla(new THREE.ConeGeometry(0.11, 0.12, 12), mat('paja', '#caa04c', 3), 0.05, 0.67, 0.15));
    return g;
  } },

  torre: { n: 2, alto: 3.0, armar() {
    reseed(47);
    const g = grupo();
    g.add(cil(M.piedraOsc(), 0.74, 0.66, 0.3, 0, 0, 0, 20), cil(M.piedra(), 0.6, 0.5, 1.45, 0, 0.3, 0, 20), cil(M.piedraOsc(), 0.55, 0.55, 0.08, 0, 1.02, 0, 20));
    // Galería de madera volada.
    for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.add(barra(M.viga(), [Math.cos(a) * 0.48, 1.52, Math.sin(a) * 0.48], [Math.cos(a) * 0.68, 1.76, Math.sin(a) * 0.68], 0.03)); }
    g.add(cil(M.maderaClara(), 0.7, 0.7, 0.07, 0, 1.75, 0, 12), cil(M.madera(), 0.66, 0.66, 0.24, 0, 1.8, 0, 12));
    for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.add(cil(M.viga(), 0.032, 0.032, 0.55, Math.cos(a) * 0.63, 1.8, Math.sin(a) * 0.63, 7)); }
    g.add(malla(new THREE.CylinderGeometry(0.02, 0.86, 0.62, 12), M.tejas(), 0, 2.64, 0), cil(M.viga(), 0.84, 0.84, 0.03, 0, 2.32, 0, 12));
    g.add(bandera(M.viga(), equipo(0.85), 0, 2.9, 0, 0.6, 0.5, 0.28));
    for (const a of [0.35, 1.25, 2.1]) g.add(en(caja(M.oscuro(), 0.07, 0.26, 0.05), Math.sin(a) * 0.55, 0.82, Math.cos(a) * 0.55, a));
    g.add(en(puerta(0.26, 0.46, 0, 0, 0), Math.sin(0.3) * 0.63, 0.12, Math.cos(0.3) * 0.63, 0.3), caja(M.piedra(), 0.36, 0.1, 0.24, 0.24, 0, 0.76));
    const pano = (a) => en(poli(equipo(0.75), [[-0.1, 0, 0], [0.1, 0, 0], [0.1, -0.4, 0.02], [0, -0.5, 0.02], [-0.1, -0.4, 0.02]], [[0, 4, 3, 2, 1]]), Math.sin(a) * 0.72, 1.95, Math.cos(a) * 0.72, a);
    g.add(pano(0.0), pano(R), cajon(-0.72, 0.55, 0, 0.2), barril(0.78, 0.4), barril(0.82, 0.18));
    return g;
  } },

  taller: { n: 3, alto: 2.4, armar() {
    reseed(53);
    const g = grupo();
    // Nave abierta al frente, fragua y chimenea; una pieza a medio armar en el patio.
    g.add(caja(M.piedraOsc(), 2.55, 0.08, 1.6, 0, 0, -0.55), caja(M.piedra(), 2.4, 0.95, 0.12, 0, 0.08, -1.25), caja(M.madera(), 0.12, 0.95, 1.3, -1.15, 0.08, -0.6));
    for (const x of [-1.12, -0.38, 0.38, 1.12]) g.add(cil(M.viga(), 0.07, 0.065, 0.98, x, 0.06, 0.12, 9));
    g.add(cil(M.viga(), 0.07, 0.065, 0.98, 1.12, 0.06, -0.55, 9), barra(M.viga(), [-1.2, 1.02, 0.12], [1.2, 1.02, 0.12], 0.05), barra(M.viga(), [1.12, 1.02, -1.25], [1.12, 1.02, 0.15], 0.05));
    g.add(techo(M.tejas(), 2.35, 1.4, 0.7, { x: 0, y: 1.1, z: -0.56, borde: M.viga(), hundido: 0.03 }), hastial(M.madera(), 1.4, 0.68, 1.17, 1.05, -0.56));
    g.add(chimenea(-0.62, 0.1, -0.95, 2.1, 0.34), caja(M.piedraOsc(), 0.6, 0.5, 0.42, -0.62, 0.08, -0.72), caja(liso('#ff8a2a', 0.5), 0.3, 0.14, 0.03, -0.62, 0.24, -0.5));
    // Yunque, banco de trabajo, ruedas.
    const rueda = (x, y, z, r, ry = 0, incl = 0) => { const c = grupo(malla(new THREE.TorusGeometry(r, 0.03, 8, 22), M.viga()), cil(M.hierro(), 0.04, 0.04, 0.07).rotateX(R)); for (let i = 0; i < 4; i++) { const a = i * 0.785; c.add(barra(M.maderaClara(), [Math.cos(a) * r, Math.sin(a) * r, 0], [-Math.cos(a) * r, -Math.sin(a) * r, 0], 0.016)); } c.rotation.set(incl, ry, 0, 'YXZ'); c.position.set(x, y, z); return c; };
    g.add(cil(M.viga(), 0.09, 0.1, 0.2, -0.1, 0.08, -0.35), caja(M.hierro(), 0.26, 0.09, 0.1, -0.1, 0.28, -0.35), caja(M.maderaClara(), 0.7, 0.06, 0.32, 0.72, 0.36, -0.75), caja(M.viga(), 0.06, 0.3, 0.28, 0.45, 0.08, -0.75), caja(M.viga(), 0.06, 0.3, 0.28, 0.98, 0.08, -0.75));
    g.add(rueda(1.27, 0.24, -0.1, 0.23, R, 0.18), rueda(1.32, 0.22, -0.45, 0.2, R, 0.2));
    // Cañón en armado.
    g.add(caja(M.maderaClara(), 0.95, 0.1, 0.3, 0.1, 0.26, 0.85), rueda(0.0, 0.22, 1.05, 0.22), rueda(0.0, 0.22, 0.65, 0.22), barra(metal('#6d5a30'), [-0.35, 0.42, 0.85], [0.62, 0.55, 0.85], 0.1, 0.075, 16), malla(new THREE.TorusGeometry(0.085, 0.02, 8, 18), metal('#6d5a30'), 0.6, 0.547, 0.85).rotateY(R));
    g.add(caja(M.viga(), 0.07, 0.07, 0.6, -0.8, 0, 0.8), lena(-0.95, 0.62, 0.3), cajon(-0.62, 1.12, 0, 0.22), barril(0.85, 1.05, 0, 1.15), barril(1.05, 0.95, 0, 1.15));
    for (let i = 0; i < 6; i++) g.add(bola(M.hierro(), 0.065, 1.0 + (i % 3) * 0.12 - (i > 2 ? -0.06 : 0), i > 2 ? 0.16 : 0.06, 0.55));
    g.add(bandera(M.viga(), equipo(0.85), 1.12, 1.5, -1.2, 0.95, 0.55, 0.3), escudo(-0.75, 0.75, 0.18, 0, 0.13), escudo(0.75, 0.75, 0.18, 0, 0.13));
    return g;
  } },

  mercado: { n: 3, alto: 1.9, armar() {
    reseed(59);
    const g = grupo();
    g.add(caja(M.piedraOsc(), 2.6, 0.06, 2.6), caja(M.piedra(), 2.45, 0.05, 2.45, 0, 0.04));
    // Tres puestos con toldo y una fuente en el medio.
    const puesto = (x, z, ry, frutas) => {
      const p = grupo(caja(M.madera(), 0.95, 0.3, 0.36, 0, 0, 0.12), caja(M.maderaClara(), 1.02, 0.04, 0.44, 0, 0.3, 0.12), toldo(1.1, 0.72, 1.0, 0.72, 0, -0.3));
      p.add(barra(M.viga(), [-0.5, 0, -0.3], [-0.5, 1.0, -0.3], 0.028), barra(M.viga(), [0.5, 0, -0.3], [0.5, 1.0, -0.3], 0.028));
      for (let i = 0; i < 4; i++) { p.add(caja(M.viga(), 0.2, 0.05, 0.28, -0.36 + i * 0.24, 0.34, 0.12)); for (let k = 0; k < 9; k++) p.add(bola(liso(frutas[i % frutas.length], 0.6), 0.036, -0.42 + i * 0.24 + (k % 3) * 0.06, 0.41, 0.03 + ((k / 3) | 0) * 0.08)); }
      return en(p, x, 0.09, z, ry);
    };
    g.add(puesto(-0.62, -0.92, 0, ['#d9534a', '#e8a13a', '#7ea33c', '#c9b04a']), puesto(0.68, -0.92, 0, ['#8a5a9c', '#e8c14a', '#d9534a']), puesto(-0.98, 0.35, R * 0.98, ['#caa04c', '#9c5a30', '#e9dcbc']));
    g.add(cil(M.piedra(), 0.4, 0.4, 0.2, 0.35, 0.08, 0.3, 20), cil(liso('#4f8fa8', 0.2), 0.34, 0.34, 0.02, 0.35, 0.27, 0.3, 20), cil(M.piedra(), 0.07, 0.06, 0.45, 0.35, 0.2, 0.3), cil(M.piedra(), 0.08, 0.19, 0.08, 0.35, 0.6, 0.3), bola(M.piedra(), 0.07, 0.35, 0.72, 0.3));
    g.add(cajon(0.98, 0.95, 0.08, 0.22), cajon(1.0, 0.7, 0.08, 0.2, 0.7), cajon(0.98, 0.94, 0.27, 0.17, 0.5), sacoG(0.68, 1.05, 0.08), sacoG(0.5, 1.1, 0.08, 0.9), barril(-0.35, 1.05, 0.08), barril(-0.16, 1.1, 0.08));
    g.add(bandera(M.viga(), equipo(0.85), 1.18, 0.05, -0.3, 1.6, 0.6, 0.32), bandera(M.viga(), equipo(0.7), -1.18, 0.05, 1.18, 1.05, 0.42, 0.24));
    // Balanza.
    g.add(barra(metal('#c79a3c'), [0.95, 0.08, 0.25], [0.95, 0.55, 0.25], 0.018), barra(metal('#c79a3c'), [0.95, 0.52, 0.08], [0.95, 0.52, 0.42], 0.012), cil(metal('#c79a3c'), 0.03, 0.07, 0.03, 0.95, 0.34, 0.08), cil(metal('#c79a3c'), 0.03, 0.07, 0.03, 0.95, 0.34, 0.42));
    return g;
  } },

  manufactura: { n: 3, alto: 3.0, armar() {
    reseed(61);
    const g = grupo(), l = () => mat('ladrillo', '#9c4f36', 1.15, 1.4);
    g.add(caja(M.piedraOsc(), 2.6, 0.1, 2.0, 0, 0, -0.3), caja(l(), 2.4, 0.95, 1.75, 0, 0.1, -0.35), caja(M.piedra(), 2.48, 0.07, 1.83, 0, 1.02, -0.35));
    // Techo en dientes de sierra, con vidrios.
    for (let i = 0; i < 3; i++) {
      const x0 = -1.2 + i * 0.8, x1 = x0 + 0.8, z0 = -1.25, z1 = 0.55, y = 1.08, h = 0.5;
      g.add(poli(mat('tejas', '#5a5f66', 1.1, 2), [[x0, y, z0], [x0, y, z1], [x1, y + h, z1], [x1, y + h, z0]], [[0, 1, 2, 3]]), poli(liso('#a9cfd8', 0.25), [[x1, y, z0 + 0.06], [x1, y, z1 - 0.06], [x1, y + h - 0.05, z1 - 0.06], [x1, y + h - 0.05, z0 + 0.06]], [[0, 3, 2, 1]]), poli(l(), [[x0, y, z1], [x1, y, z1], [x1, y + h, z1]], [[0, 1, 2]]));
      for (let k = 0; k < 6; k++) g.add(barra(M.viga(), [x1 + 0.01, y, z0 + 0.06 + k * 0.336], [x1 + 0.01, y + h, z0 + 0.06 + k * 0.336], 0.014));
      g.add(barra(M.viga(), [x1, y + h, z0], [x1, y + h, z1], 0.03));
    }
    g.add(cil(l(), 0.22, 0.15, 2.7, -1.0, 0.1, -1.0, 16), cil(M.piedra(), 0.18, 0.18, 0.09, -1.0, 2.72, -1.0, 16));
    for (const x of [-0.95, -0.5, 0.55, 0.98]) g.add(ventana(x, 0.4, 0.54, 0, 0.24, 0.38, false));
    for (const z of [-0.95, -0.35, 0.22]) g.add(ventana(1.21, 0.4, z, R, 0.26, 0.38, false));
    g.add(puerta(0.5, 0.7, 0.03, 0.08, 0.54), caja(equipo(0.75), 1.15, 0.2, 0.05, 0.03, 0.82, 0.56), malla(new THREE.TorusGeometry(0.075, 0.028, 6, 8), metal('#d9a13b'), 0.03, 0.92, 0.6));
    // Engranaje, carbón y cajones de producción.
    const eng = grupo(malla(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 20), M.hierro()).rotateX(R)); for (let i = 0; i < 10; i++) { const a = i * 0.628; eng.add(en(caja(M.hierro(), 0.09, 0.09, 0.08), Math.cos(a) * 0.29, Math.sin(a) * 0.29 - 0.045, 0)); } eng.add(cil(M.viga(), 0.05, 0.05, 0.1).rotateX(R)); en(eng, -0.72, 0.34, 0.95, 0.35); g.add(eng);
    for (let i = 0; i < 26; i++) g.add(bola(liso('#25211e', 0.7), rnd(0.05, 0.085), -1.1 + rnd(-0.17, 0.17), rnd(0.03, 0.12), 1.05 + rnd(-0.15, 0.15)));
    g.add(cajon(0.6, 0.95, 0, 0.26), cajon(0.9, 1.0, 0, 0.26, 0.5), cajon(0.72, 0.96, 0.22, 0.22, 0.9), cajon(1.15, 0.8, 0, 0.22), barril(0.2, 1.1), bandera(M.viga(), equipo(0.85), 1.18, 1.05, 0.5, 0.85, 0.52, 0.3));
    return g;
  } },

  lonja: { n: 3, alto: 2.7, armar() {
    reseed(67);
    const g = grupo(), b = () => mat('revoque', '#ece2c6', 0.8, 0.4), cu = () => metal('#4d9a8a');
    g.add(caja(M.piedraOsc(), 2.6, 0.1, 2.3, 0, 0, -0.15), caja(M.piedra(), 2.42, 0.08, 2.1, 0, 0.1, -0.15));
    g.add(caja(b(), 1.9, 0.95, 1.3, -0.1, 0.18, -0.42), caja(M.piedra(), 2.02, 0.09, 1.42, -0.1, 1.13, -0.42));
    // Recova con arcos al frente y al costado.
    const arco = (x, z, ry) => { const c = grupo(cil(M.piedra(), 0.055, 0.05, 0.5, -0.24, 0, 0), malla(new THREE.TorusGeometry(0.24, 0.05, 8, 14, Math.PI), M.piedra(), 0, 0.5, 0)); return en(c, x, 0.18, z, ry); };
    for (let i = 0; i < 4; i++) g.add(arco(-0.82 + i * 0.48, 0.5, 0));
    g.add(cil(M.piedra(), 0.055, 0.05, 0.5, 0.86, 0.18, 0.5), caja(b(), 1.98, 0.12, 0.12, -0.1, 0.96, 0.5), poli(M.tejas(), [[-1.1, 1.26, 0.2], [0.9, 1.26, 0.2], [0.98, 1.04, 0.64], [-1.18, 1.04, 0.64]], [[0, 3, 2, 1]]));
    g.add(puerta(0.32, 0.55, -0.1, 0.18, 0.24), ventana(-0.7, 0.42, 0.24, 0, 0.18, 0.28), ventana(0.5, 0.42, 0.24, 0, 0.18, 0.28), ventana(0.86, 0.48, -0.7, R, 0.18, 0.3), ventana(0.86, 0.48, -0.15, R, 0.18, 0.3));
    g.add(almenas(b(), 1.98, 1.38, -0.1, 1.2, -0.42, 6));
    // Cúpula de cobre.
    g.add(cil(b(), 0.46, 0.46, 0.38, -0.1, 1.24, -0.42, 20), malla(new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), cu(), -0.1, 1.62, -0.42), cil(b(), 0.09, 0.08, 0.2, -0.1, 2.08, -0.42), malla(new THREE.ConeGeometry(0.12, 0.2, 12), cu(), -0.1, 2.38, -0.42));
    for (let i = 0; i < 8; i++) g.add(en(caja(M.oscuro(), 0.1, 0.2, 0.03), -0.1 + Math.sin(i * 0.785 + 0.4) * 0.46, 1.32, -0.42 + Math.cos(i * 0.785 + 0.4) * 0.46, i * 0.785 + 0.4));
    // Grúa de puerto y fardos.
    g.add(barra(M.viga(), [1.1, 0.1, 0.55], [1.1, 1.35, 0.55], 0.05), barra(M.viga(), [1.1, 1.3, 0.55], [0.85, 1.55, 1.1], 0.035), barra(M.viga(), [1.1, 0.85, 0.55], [0.97, 1.42, 0.85], 0.025), barra(liso('#d9cda8'), [0.86, 1.53, 1.08], [0.86, 0.62, 1.08], 0.008), cajon(0.86, 1.08, 0.44, 0.2), malla(new THREE.TorusGeometry(0.13, 0.025, 6, 16), M.viga(), 1.16, 0.55, 0.55).rotateY(R));
    g.add(sacoG(0.4, 0.98, 0.08), sacoG(0.24, 1.02, 0.08), sacoG(0.32, 0.98, 0.21), barril(-0.35, 0.98, 0.08), barril(-0.55, 1.0, 0.08), barril(-0.45, 0.8, 0.08), cajon(-0.95, 0.88, 0.08, 0.26));
    for (let i = 0; i < 4; i++) g.add(barra(mat('tela', ['#c2a878', '#9c4a3a', '#4a7a8a', '#d8b65a'][i], 3), [-1.18 + i * 0.1, 0.16, 0.6], [-1.18 + i * 0.1, 0.16, 0.95 - i * 0.02], 0.05));
    g.add(bandera(M.viga(), equipo(0.85), -0.98, 1.2, 0.14, 0.95, 0.55, 0.3), bandera(M.viga(), equipo(0.85), 0.78, 1.2, 0.14, 0.95, 0.55, 0.3));
    return g;
  } },

  comunal: { n: 3, alto: 2.2, armar() {
    reseed(71);
    const g = grupo();
    // Dos alas en L alrededor de un patio con mesa larga.
    g.add(caja(M.piedraOsc(), 2.6, 0.12, 1.05, 0, 0, -0.8), caja(M.piedraOsc(), 0.98, 0.12, 1.6, -0.82, 0, 0.45));
    g.add(entramado(0, 0.12, -0.8, 2.45, 0.6, 0.92), entramado(-0.82, 0.12, 0.42, 0.86, 0.6, 1.52));
    g.add(techo(M.paja(), 2.45, 0.92, 0.72, { x: 0, y: 0.82, z: -0.8, alero: 0.15, grosor: 0.12, hundido: 0.05 }), techo(M.paja(), 1.62, 0.86, 0.66, { x: -0.82, y: 0.82, z: 0.38, ry: R, alero: 0.15, grosor: 0.12, hundido: 0.04 }));
    g.add(hastial(M.revoque(), 0.92, 0.7, 1.235, 0.72, -0.8), hastial(M.revoque(), 0.86, 0.62, -0.82, 0.72, 1.185, -R), barra(M.viga(), [1.25, 0.72, -0.8], [1.25, 1.35, -0.8], 0.024), barra(M.viga(), [-0.82, 0.72, 1.2], [-0.82, 1.3, 1.2], 0.024));
    g.add(puerta(0.36, 0.48, 0.3, 0.05, -0.33), puerta(0.26, 0.44, -0.82, 0.05, 1.19), ventana(-0.15, 0.32, -0.33, 0, 0.16, 0.2), ventana(0.85, 0.32, -0.33, 0, 0.16, 0.2), ventana(1.235, 0.32, -0.8, R, 0.17, 0.2), ventana(-0.38, 0.32, 0.25, R, 0.16, 0.2), ventana(-0.38, 0.32, 0.8, R, 0.16, 0.2));
    g.add(chimenea(0.75, 0.95, -1.05, 0.95, 0.22), chimenea(-0.45, 0.95, -1.05, 0.9, 0.2));
    g.add(caja(M.maderaClara(), 1.05, 0.05, 0.32, 0.45, 0.24, 0.42), caja(M.viga(), 0.06, 0.24, 0.26, 0.05, 0, 0.42), caja(M.viga(), 0.06, 0.24, 0.26, 0.85, 0, 0.42), caja(M.madera(), 1.0, 0.04, 0.11, 0.45, 0.13, 0.7), caja(M.madera(), 1.0, 0.04, 0.11, 0.45, 0.13, 0.14));
    for (let i = 0; i < 5; i++) g.add(cil(liso('#e9dcbc'), 0.045, 0.055, 0.02, 0.05 + i * 0.2, 0.29, 0.5), cil(M.viga(), 0.02, 0.024, 0.06, 0.12 + i * 0.2, 0.29, 0.34));
    // Huerta compartida y pozo.
    for (let i = 0; i < 3; i++) for (let k = 0; k < 7; k++) g.add(bola(liso(k % 3 ? '#4f7a2c' : '#7ea33c'), 0.05, 0.1 + k * 0.15, 0.05, 0.98 + i * 0.14, 1, 0.9, 1));
    g.add(cerca([[-0.02, 1.38], [1.15, 1.38], [1.15, 0.88]], 0.18), cil(M.piedra(), 0.17, 0.17, 0.2, 1.12, 0, 0.1), cil(M.oscuro(), 0.12, 0.12, 0.01, 1.12, 0.2, 0.1), barra(M.viga(), [1.12, 0, -0.06], [1.12, 0.5, -0.06], 0.02), barra(M.viga(), [1.12, 0, 0.26], [1.12, 0.5, 0.26], 0.02), techo(M.paja(), 0.3, 0.3, 0.14, { x: 1.12, y: 0.52, z: 0.1, alero: 0.06, grosor: 0.05 }));
    g.add(bandera(M.viga(), equipo(0.85), -0.2, 0, 0.02, 1.95, 0.7, 0.38), escudo(0.3, 0.66, -0.31, 0, 0.09));
    return g;
  } },

  tesoro: { n: 3, alto: 2.7, armar() {
    reseed(104);
    const g = grupo(), p = () => mat('revoque', '#dfe3e6', 0.7, 0.5), pz = () => mat('tejas', '#4f6274', 1.0, 1.8), oro = metal('#e6b23a'), plata = metal('#c9d2da'), agua = liso('#4f8fb8', 0.2, 0.1);
    // Casa de piedra clara con cúpula y, al costado, la rueda que mueve el agua.
    g.add(caja(M.piedraOsc(), 2.6, 0.12, 2.1, 0, 0, -0.3), caja(p(), 1.65, 0.95, 1.35, -0.42, 0.12, -0.5), caja(M.piedra(), 1.77, 0.1, 1.47, -0.42, 1.07, -0.5), caja(p(), 1.2, 0.22, 1.0, -0.42, 1.17, -0.5));
    g.add(cil(p(), 0.46, 0.46, 0.26, -0.42, 1.36, -0.5, 24), cil(M.piedra(), 0.51, 0.51, 0.06, -0.42, 1.6, -0.5, 24), malla(new THREE.SphereGeometry(0.46, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), pz(), -0.42, 1.65, -0.5), cil(oro, 0.07, 0.05, 0.12, -0.42, 2.1, -0.5, 12), bola(oro, 0.06, -0.42, 2.27, -0.5));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(barra(plata, [-0.42 + Math.cos(a) * 0.46, 1.66, -0.5 + Math.sin(a) * 0.46], [-0.42 + Math.cos(a) * 0.2, 2.05, -0.5 + Math.sin(a) * 0.2], 0.014)); }
    // Pórtico y moneda enorme sobre la entrada.
    for (const x of [-0.92, -0.64, -0.2, 0.08]) g.add(cil(M.piedra(), 0.07, 0.06, 0.72, x, 0.18, 0.42, 12), caja(M.piedra(), 0.17, 0.06, 0.17, x, 0.12, 0.42), caja(M.piedra(), 0.17, 0.06, 0.17, x, 0.88, 0.42));
    g.add(caja(M.piedra(), 1.24, 0.12, 0.44, -0.42, 0.94, 0.36), poli(p(), [[-1.02, 1.06, 0.58], [0.18, 1.06, 0.58], [-0.42, 1.46, 0.58]], [[0, 1, 2]]), poli(pz(), [[-1.09, 1.05, 0.61], [-0.42, 1.5, 0.61], [-0.42, 1.5, 0.12], [-1.09, 1.05, 0.12]], [[0, 1, 2, 3]]), poli(pz(), [[-0.42, 1.5, 0.61], [0.25, 1.05, 0.61], [0.25, 1.05, 0.12], [-0.42, 1.5, 0.12]], [[0, 1, 2, 3]]));
    g.add(malla(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 22).rotateX(R), oro, -0.42, 1.2, 0.6), puerta(0.34, 0.6, -0.42, 0.12, 0.2), ventana(-0.95, 0.4, 0.19, 0, 0.15, 0.32, false), ventana(0.12, 0.4, 0.19, 0, 0.15, 0.32, false), ventana(0.41, 0.42, -0.85, R, 0.17, 0.32, false), ventana(0.41, 0.42, -0.3, R, 0.17, 0.32, false));
    g.add(caja(M.piedra(), 1.3, 0.07, 0.24, -0.42, 0, 0.8), caja(M.piedraOsc(), 1.45, 0.04, 0.22, -0.42, 0, 0.98));
    // La rueda: canal, noria con baldes y agua que vuelve.
    g.add(caja(M.piedraOsc(), 0.56, 0.16, 2.2, 0.95, 0, -0.2), caja(agua, 0.36, 0.03, 2.16, 0.95, 0.15, -0.2), caja(M.maderaClara(), 0.3, 0.05, 0.75, 0.95, 1.28, -0.88), caja(agua, 0.2, 0.03, 0.75, 0.95, 1.33, -0.86), barra(M.viga(), [0.82, 0, -1.1], [0.82, 1.3, -1.1], 0.03), barra(M.viga(), [1.08, 0, -1.1], [1.08, 1.3, -1.1], 0.03));
    const rueda = grupo(); for (const dx of [-0.11, 0.11]) { const o = malla(new THREE.TorusGeometry(0.52, 0.035, 8, 28).rotateY(R), M.maderaClara(), dx); rueda.add(o); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); rueda.add(barra(M.viga(), [0, 0, 0], [0, q * 0.52, c * 0.52], 0.018)); const b = grupo(caja(i % 2 ? M.madera() : equipo(0.7), 0.24, 0.05, 0.15, 0, -0.025)); b.position.set(0, q * 0.55, c * 0.55); b.rotation.x = -a; rueda.add(b); }
    rueda.add(barra(M.hierro(), [-0.24, 0, 0], [0.24, 0, 0], 0.045)); g.add(en(rueda, 0.95, 0.7, -0.1));
    for (const x of [0.72, 1.18]) g.add(barra(M.viga(), [x, 0, 0.12], [x, 0.72, -0.1], 0.032), barra(M.viga(), [x, 0, -0.32], [x, 0.72, -0.1], 0.032));
    // Cofres abiertos listos para salir.
    for (const [x, z] of [[0.45, 1.12], [0.15, 1.28]]) { g.add(caja(M.madera(), 0.26, 0.14, 0.18, x, 0, z), caja(oro, 0.22, 0.04, 0.14, x, 0.13, z), caja(M.madera(), 0.26, 0.16, 0.03, x, 0.14, z - 0.1)); for (let i = 0; i < 5; i++) g.add(bola(oro, 0.028, x + rnd(-0.09, 0.09), 0.18, z + rnd(-0.05, 0.05))); }
    g.add(sacoG(-1.15, 0.72), sacoG(-1.18, 0.95, 0, 0.9), cajon(-0.98, 1.2, 0, 0.2), bandera(M.viga(), equipo(0.9), -1.05, 1.15, -0.95, 1.05, 0.7, 0.4), caja(equipo(0.82), 0.2, 0.42, 0.02, -0.68, 0.42, 0.5), caja(equipo(0.82), 0.2, 0.42, 0.02, -0.16, 0.42, 0.5));
    return g;
  } },

  sindicato: { n: 3, alto: 2.5, armar() {
    reseed(105);
    const g = grupo(), l = () => mat('ladrillo', '#94493c', 1.2, 1.3), h = () => mat('revoque', '#e4d7bd', 0.7, 0.5), pz = () => mat('tejas', '#5a4a44', 1.0, 1.8), papel = liso('#f3ead2', 0.9), brasa = new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff6a1a', emissiveIntensity: 0.9 });
    // Galpón de reuniones con frente escalonado, portón abierto y un paño largo.
    g.add(caja(M.piedraOsc(), 2.6, 0.12, 1.95, 0, 0, -0.4), caja(l(), 2.2, 0.95, 1.4, 0, 0.12, -0.55), techo(pz(), 1.4, 2.2, 0.62, { x: 0, y: 1.07, z: -0.55, ry: R, alero: 0.1, grosor: 0.08, hundido: 0.01 }));
    for (const [w, y, a] of [[2.3, 1.05, 0.2], [1.75, 1.25, 0.2], [1.15, 1.45, 0.2], [0.55, 1.65, 0.16]]) g.add(caja(l(), w, a, 0.14, 0, y, 0.17), caja(h(), w + 0.06, 0.05, 0.18, 0, y + a - 0.02, 0.17));
    g.add(caja(h(), 2.24, 0.07, 0.05, 0, 0.98, 0.17), caja(M.oscuro(), 0.72, 0.72, 0.05, 0, 0.12, 0.23), caja(h(), 0.86, 0.09, 0.07, 0, 0.84, 0.24));
    for (const s of [-1, 1]) g.add(en(caja(M.madera(), 0.36, 0.7, 0.05, 0, 0.12), s * 0.5, 0, 0.36, -s * 1.0), ventana(s * 0.82, 0.42, 0.24, 0, 0.22, 0.34, false));
    for (const z of [-0.98, -0.55, -0.12]) g.add(ventana(1.11, 0.42, z, R, 0.24, 0.36, false));
    // Bocina y campana en el techo: se oyen en todo el Valle.
    g.add(barra(M.viga(), [-0.14, 1.75, 0.17], [-0.14, 2.2, 0.17], 0.022), barra(M.viga(), [0.14, 1.75, 0.17], [0.14, 2.2, 0.17], 0.022), barra(M.viga(), [-0.2, 2.2, 0.17], [0.2, 2.2, 0.17], 0.026), cil(metal('#c79a3c'), 0.12, 0.05, 0.17, 0, 1.96, 0.17, 16), bola(metal('#8c6420'), 0.035, 0, 1.94, 0.17));
    for (const [x, z, a] of [[0.72, -0.3, 0.5], [0.72, -0.3, 2.2]]) { const c = malla(new THREE.CylinderGeometry(0.17, 0.035, 0.3, 18, 1, true).rotateX(R), metal('#b9bfc4'), 0, 0, 0.16); g.add(en(grupo(c), x, 1.95, z, a)); } g.add(barra(M.hierro(), [0.72, 1.3, -0.3], [0.72, 1.98, -0.3], 0.025));
    g.add(poli(equipo(0.92), [[-0.62, 1.36, 0.27], [0.62, 1.36, 0.27], [0.62, 1.08, 0.29], [0, 1.02, 0.3], [-0.62, 1.08, 0.29]], [[0, 4, 3, 2, 1]]), caja(papel, 0.7, 0.07, 0.012, 0, 1.19, 0.292));
    // Patio de la asamblea: tarima, bancos, carteles apoyados y fuego en un tacho.
    g.add(caja(M.maderaClara(), 0.62, 0.16, 0.42, 0.72, 0, 0.78), caja(M.madera(), 0.2, 0.3, 0.12, 0.72, 0.16, 0.72), caja(equipo(0.8), 0.21, 0.18, 0.02, 0.72, 0.24, 0.79));
    for (const [x, z] of [[-0.1, 0.92], [-0.1, 1.18], [-0.6, 1.05]]) g.add(caja(M.madera(), 0.44, 0.04, 0.12, x, 0.13, z), caja(M.viga(), 0.04, 0.13, 0.1, x - 0.17, 0, z), caja(M.viga(), 0.04, 0.13, 0.1, x + 0.17, 0, z));
    [[-1.02, 0.5, 0.35], [-0.86, 0.46, 0.1]].forEach(([x, z, a], i) => { const c = grupo(barra(M.viga(), [0, 0, 0], [0, 0.62, 0], 0.014), caja(i ? equipo(0.95) : papel, 0.3, 0.22, 0.02, 0, 0.42), caja(i ? papel : equipo(0.95), 0.2, 0.04, 0.024, 0, 0.52), caja(i ? papel : equipo(0.95), 0.14, 0.04, 0.024, 0, 0.46)); c.rotation.x = -0.18; g.add(en(grupo(c), x, 0, z, a)); });
    g.add(cil(M.hierro(), 0.12, 0.13, 0.24, -1.08, 0, 1.08, 14), cil(brasa, 0.11, 0.11, 0.02, -1.08, 0.24, 1.08, 14)); for (const [x, z, a, c] of [[0, 0, 0.26, '#ff8a2a'], [0.05, 0.03, 0.18, '#ffc83c'], [-0.05, 0.02, 0.17, '#f0641c']]) g.add(malla(new THREE.ConeGeometry(0.06, a, 9), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.7 }), -1.08 + x, 0.25 + a / 2, 1.08 + z));
    g.add(lena(-0.8, 1.32, 0.5), cajon(1.15, 1.15, 0, 0.2), barril(1.18, 0.6), bandera(M.viga(), equipo(0.95), -1.0, 1.1, -0.6, 1.2, 0.85, 0.48), chimenea(-0.7, 1.15, -1.0, 0.65, 0.2));
    return g;
  } },

  laboratorio: { n: 3, alto: 2.9, armar() {
    reseed(78);
    const g = grupo(), l = () => mat('ladrillo', '#7d5a48', 1.2, 1.3), h = () => mat('revoque', '#d9d2c0', 0.7, 0.5), cobre = metal('#b8703a'), vidrio = liso('#9fd8d0', 0.25, 0.2), oro = metal('#d8a83c'), verde = new THREE.MeshStandardMaterial({ color: '#6fe06a', emissive: '#3fae3c', emissiveIntensity: 0.5, roughness: 0.3 });
    // Galpón de ladrillo con cúpula de observatorio y chimenea.
    g.add(caja(M.piedraOsc(), 2.55, 0.12, 1.9, 0, 0, -0.42), caja(l(), 2.25, 0.95, 1.45, 0, 0.12, -0.52), caja(h(), 2.36, 0.1, 1.56, 0, 1.07, -0.52), caja(M.piedraOsc(), 2.1, 0.05, 1.3, 0, 1.17, -0.52));
    g.add(cil(l(), 0.56, 0.56, 0.34, 0.42, 1.2, -0.52, 24), cil(h(), 0.61, 0.61, 0.07, 0.42, 1.52, -0.52, 24));
    const cup = malla(new THREE.SphereGeometry(0.55, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), cobre, 0.42, 1.58, -0.52); g.add(cup);
    for (let i = 0; i < 6; i++) { const o = malla(new THREE.TorusGeometry(0.555, 0.016, 6, 20, Math.PI), oro, 0.42, 1.58, -0.52); o.rotation.y = (i * Math.PI) / 6; g.add(o); }
    // Telescopio que asoma.
    g.add(barra(M.hierro(), [0.42, 1.85, -0.4], [0.98, 2.42, -0.05], 0.1, 0.12, 14), barra(oro, [0.94, 2.38, -0.075], [1.02, 2.46, -0.025], 0.14, 0.14, 14), bola(vidrio, 0.1, 1.03, 2.47, -0.02, 1, 1, 1));
    g.add(caja(l(), 0.34, 1.25, 0.34, -0.8, 1.15, -0.95), caja(h(), 0.42, 0.08, 0.42, -0.8, 2.38, -0.95), caja(M.oscuro(), 0.2, 0.03, 0.2, -0.8, 2.45, -0.95));
    for (const x of [-0.85, -0.42, 0.42, 0.85]) g.add(ventana(x, 0.4, 0.215, 0, 0.2, 0.42, false)); for (const z of [-0.98, -0.52, -0.06]) g.add(ventana(1.135, 0.4, z, R, 0.2, 0.42, false));
    g.add(puerta(0.36, 0.62, 0, 0.12, 0.22), caja(equipo(0.8), 1.1, 0.17, 0.05, 0, 0.86, 0.24), caja(M.piedra(), 0.6, 0.07, 0.26, 0, 0, 0.5));
    // Rueda dentada en la pared y mesa de pruebas con frascos.
    const rd = (r, x, y, z) => { const o = grupo(malla(new THREE.TorusGeometry(r, r * 0.22, 8, 24), oro)); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, d = caja(oro, r * 0.3, r * 0.34, r * 0.3, 0, -r * 0.17); d.position.set(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25, 0); d.rotation.z = a; o.add(d); } for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; o.add(barra(oro, [Math.cos(a) * r, Math.sin(a) * r, 0], [-Math.cos(a) * r, -Math.sin(a) * r, 0], r * 0.09)); } return en(o, x, y, z, 0); };
    g.add(rd(0.19, -0.75, 1.42, 0.02), rd(0.12, -0.42, 1.32, 0.02));
    g.add(caja(M.maderaClara(), 0.95, 0.05, 0.42, -0.72, 0.32, 0.92)); for (const x of [-1.12, -0.32]) for (const z of [0.76, 1.08]) g.add(caja(M.viga(), 0.05, 0.32, 0.05, x, 0, z));
    g.add(bola(verde, 0.12, -0.98, 0.49, 0.9), cil(vidrio, 0.035, 0.03, 0.14, -0.98, 0.58, 0.9, 10), malla(new THREE.ConeGeometry(0.1, 0.2, 14), liso('#e2694a', 0.3), -0.66, 0.47, 0.95), cil(vidrio, 0.03, 0.03, 0.09, -0.66, 0.54, 0.95, 10), barra(cobre, [-0.98, 0.7, 0.9], [-0.66, 0.62, 0.95], 0.016), bola(liso('#4f8ee0', 0.3), 0.08, -0.4, 0.44, 0.9));
    // Lo que ya quedó viejo, tirado al costado.
    g.add(rd(0.16, 0.85, 0.2, 1.05), cajon(1.15, 0.75, 0, 0.24), barra(M.viga(), [0.5, 0.03, 1.2], [0.98, 0.1, 0.82], 0.03), barril(1.2, 1.12));
    g.add(bandera(M.viga(), equipo(0.9), -0.35, 1.2, -1.0, 1.25, 0.7, 0.4));
    return g;
  } },

  ateneo: { n: 3, alto: 2.6, armar() {
    reseed(79);
    const g = grupo(), h = () => mat('revoque', '#e6d9bb', 0.8, 0.5), pz = () => mat('tejas', '#7a4a34', 1, 1.8), papel = liso('#f6edd4', 0.9), tapa = liso('#8c2f24', 0.8), oro = metal('#d8a83c');
    // Biblioteca de una planta alta, con galería de arcos y ventanales.
    g.add(caja(M.piedraOsc(), 2.6, 0.14, 2.0, 0, 0, -0.35), caja(h(), 2.2, 1.15, 1.3, 0, 0.14, -0.55), caja(M.piedra(), 2.32, 0.09, 1.42, 0, 1.29, -0.55));
    g.add(techo(pz(), 2.2, 1.3, 0.62, { x: 0, y: 1.38, z: -0.55, alero: 0.13, grosor: 0.08, hundido: 0.01 }), hastial(h(), 1.3, 0.6, 1.1, 1.36, -0.55));
    for (const x of [-0.95, -0.57, -0.19, 0.19, 0.57, 0.95]) g.add(cil(M.piedra(), 0.07, 0.06, 0.76, x, 0.2, 0.36, 12), caja(M.piedra(), 0.17, 0.06, 0.17, x, 0.14, 0.36), caja(M.piedra(), 0.17, 0.06, 0.17, x, 0.94, 0.36));
    for (let i = 0; i < 5; i++) { const a = malla(new THREE.TorusGeometry(0.19, 0.045, 7, 16, Math.PI), M.piedra(), -0.76 + i * 0.38, 0.96, 0.36); g.add(a); }
    g.add(caja(M.piedra(), 2.12, 0.1, 0.5, 0, 1.18, 0.28), caja(pz(), 2.2, 0.05, 0.56, 0, 1.28, 0.28));
    for (const z of [-0.95, -0.55, -0.15]) g.add(ventana(1.11, 0.42, z, R, 0.22, 0.58, false));
    for (const x of [-0.76, 0.76]) g.add(ventana(x, 0.36, 0.115, 0, 0.22, 0.46, false)); g.add(puerta(0.36, 0.64, 0, 0.14, 0.12));
    // Un libro abierto enorme sobre la entrada.
    const lib = grupo(); for (const s of [-1, 1]) { const m = grupo(caja(tapa, 0.44, 0.03, 0.56, s * 0.22, 0, 0), caja(papel, 0.4, 0.06, 0.5, s * 0.21, 0.03, 0)); for (let i = 0; i < 4; i++) m.add(caja(liso('#8d8168'), 0.28, 0.005, 0.02, s * 0.21, 0.09, -0.16 + i * 0.1)); m.rotation.z = s * 0.2; lib.add(m); }
    lib.rotation.x = 0.95; g.add(en(grupo(lib), 0, 1.62, 0.42));
    g.add(caja(equipo(0.85), 0.07, 0.5, 0.02, 0.03, 1.14, 0.72));
    // Escalinata, faroles y banco con gente que dejó sus libros.
    g.add(caja(M.piedra(), 1.3, 0.08, 0.22, 0, 0, 0.78), caja(M.piedraOsc(), 1.5, 0.04, 0.22, 0, 0, 0.98));
    for (const x of [-0.95, 0.95]) g.add(barra(M.hierro(), [x, 0, 0.95], [x, 0.7, 0.95], 0.025), bola(new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffcf5a', emissiveIntensity: 0.55 }), 0.075, x, 0.76, 0.95), malla(new THREE.ConeGeometry(0.09, 0.08, 10), M.hierro(), x, 0.86, 0.95));
    g.add(caja(M.madera(), 0.6, 0.05, 0.16, -0.62, 0.16, 1.24), caja(M.viga(), 0.05, 0.16, 0.14, -0.85, 0, 1.24), caja(M.viga(), 0.05, 0.16, 0.14, -0.4, 0, 1.24));
    ['#8c2f24', '#35608f', '#4d7a3a'].forEach((c, i) => g.add(caja(liso(c), 0.17, 0.045, 0.12, -0.6 + i * 0.01, 0.21 + i * 0.045, 1.24)));
    for (const [x, c] of [[0.55, '#35608f'], [0.68, '#8c2f24'], [0.8, '#c99a3a']]) g.add(caja(liso(c), 0.09, 0.2, 0.14, x, 0.02, 1.22));
    g.add(bandera(M.viga(), equipo(0.9), 0.85, 1.95, -0.55, 0.75, 0.7, 0.4), chimenea(-0.75, 1.5, -0.85, 0.6, 0.2));
    return g;
  } },

  consejo: { n: 3, alto: 2.5, armar() {
    reseed(73);
    const g = grupo(), h = () => mat('revoque', '#cfc4ae', 0.7, 0.6), l = () => mat('ladrillo', '#8f4234', 1.2, 1.3);
    g.add(caja(M.piedraOsc(), 2.6, 0.12, 2.0, 0, 0, -0.35), caja(l(), 2.3, 0.85, 1.35, 0, 0.12, -0.55), caja(h(), 2.4, 0.1, 1.45, 0, 0.97, -0.55), caja(l(), 1.5, 0.42, 1.0, 0, 1.07, -0.6), caja(h(), 1.6, 0.1, 1.1, 0, 1.49, -0.6));
    for (const x of [-1.05, -0.63, 0.63, 1.05]) g.add(caja(h(), 0.12, 0.85, 0.08, x, 0.12, 0.14));
    for (const z of [-1.1, -0.55, 0.0]) g.add(caja(h(), 0.08, 0.85, 0.12, 1.16, 0.12, z));
    for (const x of [-0.84, 0.84]) g.add(ventana(x, 0.36, 0.13, 0, 0.18, 0.4, false)); for (const z of [-0.82, -0.27]) g.add(ventana(1.155, 0.36, z, R, 0.18, 0.4, false));
    for (const x of [-0.5, 0, 0.5]) g.add(ventana(x, 1.15, -0.1, 0, 0.2, 0.22, false));
    // Entrada con pilares y gran paño del bando.
    for (const x of [-0.42, -0.2, 0.2, 0.42]) g.add(caja(h(), 0.1, 0.85, 0.1, x, 0.12, 0.34));
    g.add(caja(h(), 1.1, 0.12, 0.42, 0, 0.97, 0.26), puerta(0.3, 0.55, 0, 0.12, 0.13), caja(M.piedra(), 1.2, 0.07, 0.3, 0, 0.05, 0.6), caja(M.piedraOsc(), 1.34, 0.05, 0.26, 0, 0, 0.75));
    const pano = (x, y, z, ry, w = 0.2, L = 0.62) => en(poli(equipo(0.78), [[-w, 0, 0], [w, 0, 0], [w, -L, 0.01], [-w, -L, 0.01]], [[0, 3, 2, 1]]), x, y, z, ry);
    g.add(pano(-0.63, 0.98, 0.19, 0, 0.11), pano(0.63, 0.98, 0.19, 0, 0.11), pano(1.21, 0.98, -0.55, R, 0.15));
    g.add(bandera(M.viga(), equipo(0.9), 0, 1.58, -0.6, 1.0, 0.85, 0.46));
    // Tribuna de asamblea con bancos.
    g.add(caja(M.maderaClara(), 0.5, 0.22, 0.4, -0.85, 0, 0.95), caja(equipo(0.7), 0.4, 0.26, 0.05, -0.85, 0.22, 1.12), caja(M.madera(), 0.24, 0.28, 0.12, -0.85, 0.22, 1.02), caja(M.madera(), 0.5, 0.04, 0.14, -0.85, 0.08, 1.25));
    for (let i = 0; i < 3; i++) g.add(caja(M.madera(), 0.75, 0.04, 0.12, 0.45, 0.13, 0.95 + i * 0.2), caja(M.viga(), 0.05, 0.13, 0.1, 0.15, 0, 0.95 + i * 0.2), caja(M.viga(), 0.05, 0.13, 0.1, 0.75, 0, 0.95 + i * 0.2));
    g.add(cajon(1.2, 0.75, 0, 0.22), barril(1.15, 1.05));
    return g;
  } },

  registro: { n: 3, alto: 2.2, armar() {
    reseed(75);
    const g = grupo(), b = () => mat('revoque', '#e3d6b8', 0.8, 0.5), pz = () => mat('tejas', '#59606b', 1.0, 1.8), papel = () => liso('#efe4c4', 0.9);
    // Casa de piedra con frente de columnas y techo de pizarra.
    g.add(caja(M.piedraOsc(), 2.3, 0.12, 1.7, -0.05, 0, -0.45), caja(b(), 1.95, 0.8, 1.2, -0.1, 0.12, -0.55), caja(M.piedra(), 2.05, 0.08, 1.3, -0.1, 0.92, -0.55));
    g.add(techo(pz(), 1.95, 1.2, 0.62, { x: -0.1, y: 1.0, z: -0.55, alero: 0.12, grosor: 0.08, hundido: 0.01 }), hastial(b(), 1.2, 0.58, 0.875, 0.98, -0.55));
    for (const x of [-0.62, -0.28, 0.08, 0.42]) g.add(cil(M.piedra(), 0.065, 0.055, 0.68, x, 0.16, 0.24, 12), caja(M.piedra(), 0.16, 0.06, 0.16, x, 0.83, 0.24));
    g.add(caja(M.piedra(), 1.3, 0.1, 0.36, -0.1, 0.88, 0.2), poli(b(), [[-0.75, 0.98, 0.37], [0.55, 0.98, 0.37], [-0.1, 1.38, 0.37]], [[0, 1, 2]]), poli(pz(), [[-0.82, 0.97, 0.4], [-0.1, 1.42, 0.4], [-0.1, 1.42, -0.1], [-0.82, 0.97, -0.1]], [[0, 1, 2, 3]]), poli(pz(), [[-0.1, 1.42, 0.4], [0.62, 0.97, 0.4], [0.62, 0.97, -0.1], [-0.1, 1.42, -0.1]], [[0, 1, 2, 3]]));
    // Llave dorada en el frontón.
    const oro = metal('#e6b23a'), aro = malla(new THREE.TorusGeometry(0.06, 0.02, 8, 16), oro, -0.24, 1.13, 0.4);
    g.add(aro, barra(oro, [-0.18, 1.13, 0.4], [0.1, 1.13, 0.4], 0.018), barra(oro, [0.05, 1.13, 0.4], [0.05, 1.06, 0.4], 0.015), barra(oro, [0.1, 1.13, 0.4], [0.1, 1.05, 0.4], 0.015));
    g.add(puerta(0.32, 0.56, -0.1, 0.12, 0.06), ventana(-0.75, 0.42, 0.06, 0, 0.17, 0.26), ventana(0.62, 0.42, 0.06, 0, 0.17, 0.26), ventana(0.885, 0.42, -0.85, R, 0.17, 0.26), ventana(0.885, 0.42, -0.3, R, 0.17, 0.26), chimenea(-0.75, 1.1, -0.8, 0.62, 0.2));
    // Terreno medido: cerca, mojones y mesa con planos.
    g.add(cerca([[-1.3, 0.55], [-1.3, 1.32], [1.32, 1.32], [1.32, -0.3]], 0.26));
    for (const [x, z] of [[-1.3, 0.55], [-1.3, 1.32], [1.32, 1.32], [1.32, 0.5]]) g.add(caja(M.piedra(), 0.15, 0.36, 0.15, x, 0, z), caja(equipo(0.8), 0.16, 0.06, 0.16, x, 0.24, z));
    g.add(caja(M.madera(), 0.6, 0.04, 0.36, 0.72, 0.28, 0.78), caja(M.viga(), 0.05, 0.28, 0.3, 0.48, 0, 0.78), caja(M.viga(), 0.05, 0.28, 0.3, 0.96, 0, 0.78), caja(papel(), 0.34, 0.012, 0.24, 0.66, 0.32, 0.78), cil(papel(), 0.025, 0.025, 0.26, 0.92, 0.35, 0.65).rotateX(0));
    for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) g.add(bola(liso(k % 2 ? '#7ea33c' : '#4f7a2c'), 0.05, -1.08 + k * 0.17, 0.04, 0.68 + i * 0.15, 1, 1, 1));
    g.add(bandera(M.viga(), equipo(0.88), 0.95, 0, 0.18, 1.85, 0.62, 0.36), cajon(1.05, -0.05, 0, 0.2), barril(-1.2, 0.2));
    return g;
  } },

  oficina: { n: 3, alto: 2.7, armar() {
    reseed(77);
    const g = grupo(), h = () => mat('revoque', '#d7cdb9', 0.7, 0.5), l = () => mat('ladrillo', '#a35a44', 1.2, 1.2), piz = liso('#26332c', 0.9), tiza = liso('#f2efe2', 0.9);
    // Bloque de oficinas con ventanas iguales y torre con reloj.
    g.add(caja(M.piedraOsc(), 2.6, 0.12, 1.75, 0, 0, -0.5), caja(l(), 2.35, 1.0, 1.4, 0, 0.12, -0.55), caja(h(), 2.45, 0.1, 1.5, 0, 1.12, -0.55), caja(M.piedraOsc(), 2.2, 0.05, 1.25, 0, 1.22, -0.55), caja(h(), 2.37, 0.05, 1.42, 0, 0.6, -0.55));
    for (const y of [0.26, 0.72]) { for (let i = 0; i < 6; i++) if (y > 0.5 || i < 3 || i > 4) g.add(ventana(-0.98 + i * 0.39, y, 0.155, 0, 0.17, 0.24, false)); for (let i = 0; i < 3; i++) g.add(ventana(1.18, y, -1.0 + i * 0.44, R, 0.17, 0.24, false)); }
    g.add(caja(l(), 0.62, 1.25, 0.62, -0.72, 1.2, -0.6), caja(h(), 0.72, 0.09, 0.72, -0.72, 2.42, -0.6), techoPiramide(mat('tejas', '#59606b', 1, 1.8), 0.66, 0.66, 0.34, -0.72, 2.5, -0.6, 0.06));
    for (const [x, z, ry] of [[-0.72, -0.28, 0], [-0.4, -0.6, R]]) { const r = grupo(malla(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 24).rotateX(R), tiza), malla(new THREE.TorusGeometry(0.21, 0.025, 8, 24), metal('#c79a3c')), barra(M.oscuro(), [0, 0, 0.025], [0, 0.14, 0.025], 0.013), barra(M.oscuro(), [0, 0, 0.025], [0.1, -0.03, 0.025], 0.013)); g.add(en(r, x, 2.05, z, ry)); }
    // Pizarrón de la plaza con la meta en barras.
    const pz = grupo(caja(M.viga(), 0.98, 0.66, 0.05, 0, 0.3, 0), caja(piz, 0.88, 0.56, 0.06, 0, 0.35, 0.005), barra(M.viga(), [-0.42, 0, 0.02], [-0.42, 0.4, 0], 0.03), barra(M.viga(), [0.42, 0, 0.02], [0.42, 0.4, 0], 0.03));
    [0.14, 0.24, 0.33, 0.44].forEach((a, i) => pz.add(caja(i === 3 ? equipo(0.95) : tiza, 0.12, a, 0.02, -0.28 + i * 0.19, 0.4, 0.04)));
    g.add(en(pz, 0.62, 0, 0.82, 0.12), puerta(0.34, 0.5, 0.38, 0.1, 0.16), caja(equipo(0.78), 0.8, 0.16, 0.04, 0.38, 0.62, 0.18), caja(M.piedra(), 0.6, 0.08, 0.24, 0.38, 0, 0.42));
    // Lo acopiado, contado y en fila.
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3 - i; k++) g.add(cajon(-1.05 + k * 0.27 + i * 0.13, 0.75, i * 0.2, 0.22, 0));
    for (let i = 0; i < 4; i++) g.add(sacoG(-1.05 + i * 0.2, 1.15));
    g.add(barril(1.2, 0.5), barril(1.2, 0.3), bandera(M.viga(), equipo(0.9), 0.95, 1.2, -0.2, 1.05, 0.7, 0.4));
    return g;
  } },

  hospital: { n: 3, alto: 2.4, armar() {
    reseed(91);
    const g = grupo(), b = () => mat('revoque', '#efe8d6', 0.8, 0.4), blanco = liso('#f6f1e2', 0.9), rojo = equipo(0.95);
    const corazon = (x, y, z, ry, k = 1) => en(grupo(malla(new THREE.CylinderGeometry(0.2 * k, 0.2 * k, 0.03, 24), blanco).rotateX(R), bola(rojo, 0.07 * k, -0.052 * k, 0.03 * k, 0.02, 1, 1, 0.45), bola(rojo, 0.07 * k, 0.052 * k, 0.03 * k, 0.02, 1, 1, 0.45), poli(rojo, [[-0.118 * k, 0.012 * k, 0.045], [0.118 * k, 0.012 * k, 0.045], [0, -0.13 * k, 0.045]], [[0, 2, 1]])), x, y, z, ry);
    // Pabellón largo con ventanales, y cuerpo central con frontón.
    g.add(caja(M.piedraOsc(), 2.6, 0.12, 1.7, 0, 0, -0.5), caja(b(), 2.35, 0.8, 1.25, 0, 0.12, -0.6), caja(M.piedra(), 2.43, 0.08, 1.33, 0, 0.92, -0.6));
    g.add(techo(M.tejas(), 2.35, 1.25, 0.55, { x: 0, y: 1.02, z: -0.6, alero: 0.1, hundido: 0.01 }), hastial(b(), 1.25, 0.53, 1.165, 1.0, -0.6));
    g.add(caja(b(), 0.85, 1.05, 0.5, -0.15, 0.12, 0.05), techo(M.tejas(), 0.6, 0.85, 0.38, { x: -0.15, y: 1.17, z: 0.05, ry: R, alero: 0.08 }), hastial(b(), 0.85, 0.37, -0.15, 1.16, 0.305, -R));
    g.add(puerta(0.38, 0.56, -0.15, 0.12, 0.305), corazon(-0.15, 0.98, 0.32, 0, 1.05), corazon(1.185, 1.2, -0.6, R, 0.75), caja(M.piedra(), 0.7, 0.07, 0.3, -0.15, 0, 0.55));
    for (const x of [-0.95, 0.5, 0.92]) g.add(ventana(x, 0.36, 0.03, 0, 0.2, 0.36, false)); for (const z of [-0.95, -0.55, -0.15]) g.add(ventana(1.18, 0.36, z, R, 0.18, 0.36, false));
    // Camillas, ropa tendida y huerta de remedios.
    for (const x of [0.55, 1.0]) { g.add(caja(blanco, 0.3, 0.06, 0.6, x, 0.2, 0.75), caja(liso('#d8cfb8'), 0.24, 0.05, 0.13, x, 0.26, 0.53), caja(equipo(0.75), 0.31, 0.03, 0.26, x, 0.245, 0.88)); for (const a of [-1, 1]) for (const c of [-1, 1]) g.add(barra(M.viga(), [x + a * 0.13, 0, 0.75 + c * 0.26], [x + a * 0.13, 0.22, 0.75 + c * 0.26], 0.018)); }
    g.add(barra(M.viga(), [-1.2, 0, 1.2], [-1.2, 0.6, 1.2], 0.022), barra(M.viga(), [-0.3, 0, 1.2], [-0.3, 0.6, 1.2], 0.022), barra(liso('#d9cda8'), [-1.2, 0.57, 1.2], [-0.3, 0.57, 1.2], 0.007));
    for (let i = 0; i < 3; i++) g.add(poli(blanco, [[-1.12 + i * 0.27, 0.57, 1.21], [-0.9 + i * 0.27, 0.57, 1.21], [-0.9 + i * 0.27, 0.2, 1.23], [-1.12 + i * 0.27, 0.18, 1.23]], [[0, 3, 2, 1]]));
    for (let i = 0; i < 10; i++) g.add(bola(liso(['#5a8433', '#7ea33c', '#8f6bb0'][i % 3]), 0.055, -1.15 + (i % 5) * 0.14, 0.05, 0.5 + (i > 4 ? 0.16 : 0)));
    g.add(bandera(M.viga(), equipo(0.9), 0.95, 1.35, -0.6, 0.85, 0.6, 0.34), chimenea(-0.85, 1.1, -0.9, 0.6, 0.18));
    return g;
  } },

  fundicion: { n: 3, alto: 3.1, armar() {
    reseed(92);
    const g = grupo(), fuego = liso('#ff8a2a', 0.5), brasa = new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff7a1a', emissiveIntensity: 0.9 });
    // Alto horno con rampa, nave de colada y canal de metal al rojo.
    g.add(caja(M.piedraOsc(), 2.65, 0.1, 2.3, 0, 0, -0.2), cil(M.piedra(), 0.62, 0.42, 1.55, -0.7, 0.1, -0.65, 20), cil(M.piedraOsc(), 0.5, 0.5, 0.12, -0.7, 1.6, -0.65, 20), cil(M.piedra(), 0.34, 0.26, 1.0, -0.7, 1.7, -0.65, 18), cil(M.hierro(), 0.3, 0.3, 0.07, -0.7, 2.68, -0.65, 18), cil(brasa, 0.2, 0.2, 0.02, -0.7, 2.74, -0.65, 16));
    for (const y of [0.5, 0.95, 1.35]) g.add(cil(M.hierro(), 0.645 - y * 0.12, 0.645 - y * 0.12, 0.05, -0.7, y, -0.65, 20));
    g.add(caja(M.oscuro(), 0.42, 0.42, 0.1, -0.7, 0.12, -0.06), caja(fuego, 0.32, 0.3, 0.12, -0.7, 0.14, -0.06));
    g.add(caja(M.piedra(), 1.45, 0.85, 1.2, 0.5, 0.1, -0.7), techo(M.tejas(), 1.45, 1.2, 0.5, { x: 0.5, y: 1.0, z: -0.7, alero: 0.1 }), hastial(M.piedra(), 1.2, 0.48, 1.215, 0.96, -0.7));
    g.add(caja(M.oscuro(), 0.62, 0.62, 0.06, 0.5, 0.1, -0.1), caja(equipo(0.8), 0.8, 0.14, 0.05, 0.5, 0.76, -0.08), ventana(1.235, 0.36, -0.95, R, 0.2, 0.3, false), ventana(1.235, 0.36, -0.45, R, 0.2, 0.3, false));
    for (const x of [0.35, 0.5, 0.65]) g.add(caja(brasa, 0.07, 0.06, 0.4, x, 0.1, 0.1));
    g.add(caja(M.piedraOsc(), 0.3, 0.09, 0.95, -0.7, 0.08, 0.45), caja(brasa, 0.14, 0.03, 0.92, -0.7, 0.155, 0.45));
    // Lingotes, carbón, crisol colgado y caño.
    for (let i = 0; i < 9; i++) g.add(caja(i > 6 ? brasa : metal('#7d858b'), 0.2, 0.08, 0.1, 0.25 + (i % 3) * 0.24 + (i > 5 ? 0.12 : 0), ((i / 3) | 0) * 0.08 + 0.02, 0.78));
    for (let i = 0; i < 28; i++) g.add(bola(liso('#25211e', 0.7), rnd(0.05, 0.09), 1.05 + rnd(-0.18, 0.18), rnd(0.03, 0.14), 0.95 + rnd(-0.2, 0.2)));
    for (const s of [-1, 1]) g.add(barra(M.viga(), [-0.05 + s * 0.35, 0, 1.0], [-0.05, 0.95, 1.0], 0.032));
    g.add(barra(M.hierro(), [-0.05, 0.93, 1.0], [-0.05, 0.6, 1.0], 0.012), cil(M.hierro(), 0.1, 0.14, 0.2, -0.05, 0.4, 1.0, 16), cil(brasa, 0.11, 0.11, 0.015, -0.05, 0.595, 1.0, 16));
    g.add(barra(M.hierro(), [-0.32, 1.25, -0.6], [0.3, 1.42, -0.7], 0.075), bandera(M.viga(), equipo(0.9), 1.1, 1.05, -0.2, 0.95, 0.6, 0.34), escudo(0.5, 1.18, -0.06, 0, 0.12), barril(-1.15, 0.9), barril(-1.15, 0.68));
    return g;
  } },

  puesto: { n: 1, alto: 2.0, armar() {
    reseed(79);
    const g = grupo();
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(barra(M.viga(), [a * 0.34, 0, b * 0.34], [a * 0.22, 0.95, b * 0.22], 0.035));
    for (const [a, b] of [[[-0.31, 0.24, 0.31], [0.25, 0.72, 0.25]], [[0.31, 0.24, 0.31], [-0.25, 0.72, 0.25]], [[0.31, 0.24, 0.31], [0.25, 0.72, -0.25]], [[0.31, 0.24, -0.31], [0.25, 0.72, 0.25]]]) g.add(barra(M.madera(), a, b, 0.018));
    g.add(caja(M.maderaClara(), 0.64, 0.05, 0.64, 0, 0.94), caja(M.madera(), 0.6, 0.18, 0.04, 0, 0.99, 0.29), caja(M.madera(), 0.04, 0.18, 0.6, 0.29, 0.99, 0));
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(barra(M.viga(), [a * 0.28, 0.95, b * 0.28], [a * 0.28, 1.4, b * 0.28], 0.022));
    g.add(techoPiramide(M.paja(), 0.56, 0.56, 0.3, 0, 1.42, 0, 0.09), bola(metal('#c79a3c'), 0.075, 0.02, 1.22, 0.02, 1, 1.15, 1), cil(metal('#c79a3c'), 0.1, 0.05, 0.06, 0.02, 1.12, 0.02), bandera(M.viga(), equipo(0.88), 0, 1.65, 0, 0.6, 0.5, 0.3));
    g.add(poli(equipo(0.75), [[-0.16, 0.92, 0.335], [0.16, 0.92, 0.335], [0.16, 0.5, 0.36], [0, 0.42, 0.365], [-0.16, 0.5, 0.36]], [[0, 4, 3, 2, 1]]), cajon(0.36, 0.3, 0, 0.14));
    for (let i = 0; i < 7; i++) g.add(barra(M.viga(), [0.1, i * 0.135 + 0.05, 0.42 - i * 0.016], [-0.1, i * 0.135 + 0.05, 0.42 - i * 0.016], 0.013));
    return g;
  } },

  // Muros: tramo a lo largo de x, a lo largo de z, y pilar para esquinas y puntas.
  muroX: { n: 1, alto: 1.1, armar: () => muro(false) },
  muroY: { n: 1, alto: 1.1, armar: () => muro(true) },
  muroC: { n: 1, alto: 1.2, armar() { reseed(83); return grupo(caja(M.piedraOsc(), 0.9, 0.14, 0.9), caja(M.piedra(), 0.8, 0.72, 0.8, 0, 0.14), almenas(M.piedra(), 0.92, 0.92, 0, 0.84, 0, 3)); } },
  puertaX: { n: 1, alto: 1.7, armar: () => porton(false) },
  puertaY: { n: 1, alto: 1.7, armar: () => porton(true) },

  feria: { n: 3, alto: 2.0, armar() {
    reseed(89);
    const g = grupo(), c = (k) => mat('tela', k, 1.4, 0.5);
    const carpa = (x, z, r, h, a, b) => { const o = new THREE.Group(), n = 12; for (let i = 0; i < n; i++) { const t0 = (i / n) * 6.2832, t1 = ((i + 1) / n) * 6.2832, m = c(i % 2 ? a : b), p = (t, q, y) => [Math.cos(t) * q, y, Math.sin(t) * q]; o.add(poli(m, [p(t0, r, h * 0.5), p(t1, r, h * 0.5), [0, h, 0]], [[1, 0, 2]]), poli(m, [p(t0, r, h * 0.5), p(t1, r, h * 0.5), p(t1, r * 1.02, h * 0.5 - 0.1), p((t0 + t1) / 2, r * 1.02, h * 0.5 - 0.15), p(t0, r * 1.02, h * 0.5 - 0.1)], [[0, 1, 2, 3, 4]])); o.add(barra(M.viga(), [Math.cos(t0) * r * 0.95, 0, Math.sin(t0) * r * 0.95], [Math.cos(t0) * r * 0.95, h * 0.5, Math.sin(t0) * r * 0.95], 0.02)); } o.add(barra(M.viga(), [0, 0, 0], [0, h + 0.12, 0], 0.025), bola(metal('#c79a3c'), 0.045, 0, h + 0.14, 0), cil(M.maderaClara(), r * 0.6, r * 0.6, 0.25, 0, 0, 0, 16)); return en(o, x, 0, z); };
    g.add(carpa(-0.25, -0.45, 0.78, 1.7, '#e0b43f', '#f0e6cc'), carpa(0.88, 0.45, 0.46, 1.1, '#5f9c57', '#f0e6cc'), carpa(-0.85, 0.75, 0.42, 1.0, '#8a5aa0', '#f0e6cc'));
    g.add(cajon(0.1, 0.75, 0, 0.24), cajon(0.3, 0.95, 0, 0.2, 0.7), sacoG(0.0, 1.05), sacoG(-0.2, 0.95, 0, 0.9), barril(0.95, -0.5), barril(1.12, -0.38), barril(1.0, -0.25), lena(0.7, 1.12, 0.2));
    for (let i = 0; i < 9; i++) { const t = i / 8, x = -0.9 + t * 1.8, y = 1.15 - Math.sin(t * Math.PI) * 0.18; g.add(poli(c(['#d9534a', '#e0b43f', '#5f9c57', '#4a7a8a'][i % 4]), [[x - 0.06, y, 1.2 - t * 0.35], [x + 0.06, y, 1.2 - t * 0.35], [x, y - 0.14, 1.2 - t * 0.35]], [[0, 2, 1]])); }
    g.add(barra(M.viga(), [-0.95, 0, 1.22], [-0.95, 1.18, 1.22], 0.022), barra(M.viga(), [0.95, 0, 0.86], [0.95, 1.18, 0.86], 0.022));
    return g;
  } },

  // Monumento de cada facción, al lado de su Sede.
  m_talleres: { n: 1, alto: 1.7, armar: () => monumento('mano') },
  m_liga: { n: 1, alto: 1.8, armar: () => monumento('ancla') },
  m_comuna: { n: 1, alto: 1.7, armar: () => monumento('puño') },
  m_propiedad: { n: 1, alto: 1.7, armar: () => monumento('llave') },
  m_planificacion: { n: 1, alto: 1.7, armar: () => monumento('barras') },
  m_destruccion: { n: 1, alto: 1.7, armar: () => monumento('engranaje') },
  m_hegemonia: { n: 1, alto: 1.7, armar: () => monumento('libro') },
  m_demanda: { n: 1, alto: 1.7, armar: () => monumento('noria') },
  m_huelga: { n: 1, alto: 1.8, armar: () => monumento('rosa') },
  m_vanguardia: { n: 1, alto: 1.7, armar: () => monumento('fuego') },

  // Obra final: el mismo símbolo, enorme, en una plaza con escalinata.
  o_talleres: { n: 3, alto: 3.6, armar: () => obraFinal('mano') },
  o_liga: { n: 3, alto: 3.6, armar: () => obraFinal('ancla') },
  o_comuna: { n: 3, alto: 3.6, armar: () => obraFinal('puño') },
  o_propiedad: { n: 3, alto: 3.6, armar: () => obraFinal('llave') },
  o_planificacion: { n: 3, alto: 3.6, armar: () => obraFinal('barras') },
  o_destruccion: { n: 3, alto: 3.6, armar: () => obraFinal('engranaje') },
  o_hegemonia: { n: 3, alto: 3.6, armar: () => obraFinal('libro') },
  o_demanda: { n: 3, alto: 3.6, armar: () => represa() },
  o_huelga: { n: 3, alto: 3.9, armar: () => obraFinal('rosa') },
  o_vanguardia: { n: 3, alto: 3.6, armar: () => obraFinal('fuego') },

  // Obras en construcción y ruinas, por tamaño.
  obra1: { n: 1, alto: 1.0, armar: () => obra(1) }, obra2: { n: 2, alto: 1.4, armar: () => obra(2) }, obra3: { n: 3, alto: 1.7, armar: () => obra(3) },
  ruina1: { n: 1, alto: 0.6, armar: () => ruina(1) }, ruina2: { n: 2, alto: 0.8, armar: () => ruina(2) }, ruina3: { n: 3, alto: 0.9, armar: () => ruina(3) },
};

function muro(girado) {
  reseed(girado ? 81 : 82);
  const g = grupo(caja(M.piedraOsc(), 1.0, 0.12, 0.62), caja(M.piedra(), 1.0, 0.62, 0.48, 0, 0.12), caja(M.piedraOsc(), 1.0, 0.05, 0.56, 0, 0.74));
  for (const z of [-0.23, 0.23]) for (const x of [-0.36, 0, 0.36]) g.add(caja(M.piedra(), 0.2, 0.15, 0.1, x, 0.79, z));
  if (girado) g.rotation.y = R;
  return grupo(g);
}
function porton(girado) {
  reseed(85);
  const g = grupo();
  for (const s of [-1, 1]) g.add(caja(M.piedraOsc(), 0.24, 0.12, 0.84, s * 0.38, 0, 0), caja(M.piedra(), 0.22, 0.9, 0.76, s * 0.39, 0.1, 0));
  g.add(caja(M.piedra(), 1.0, 0.24, 0.76, 0, 0.78, 0), almenas(M.piedra(), 1.02, 0.86, 0, 1.02, 0, 3), caja(M.oscuro(), 0.56, 0.68, 0.3, 0, 0.1, 0));
  const lado = girado ? 1 : 1;
  for (let i = 0; i < 5; i++) g.add(barra(M.hierro(), [-0.22 + i * 0.11, 0.02, 0.2 * lado], [-0.22 + i * 0.11, 0.78, 0.2 * lado], 0.013));
  for (let i = 0; i < 4; i++) g.add(barra(M.hierro(), [-0.28, 0.14 + i * 0.18, 0.2 * lado], [0.28, 0.14 + i * 0.18, 0.2 * lado], 0.013));
  g.add(poli(equipo(0.78), [[-0.11, 1.0, 0.395], [0.11, 1.0, 0.395], [0.11, 0.7, 0.4], [0, 0.62, 0.4], [-0.11, 0.7, 0.4]], [[0, 4, 3, 2, 1]]));
  if (girado) g.rotation.y = R;
  return grupo(g, bandera(M.viga(), equipo(0.85), 0, 1.1, 0, 0.55, 0.4, 0.24));
}
function obra(n) {
  reseed(90 + n);
  const g = grupo(), r = n / 2 - 0.12, h = 0.5 + n * 0.3, k = n + 1;
  for (let i = 0; i < n * 9; i++) g.add(bola(M.piedraOsc(), rnd(0.03, 0.06), rnd(-r, r), 0.02, rnd(-r, r), 1.3, 0.6, 1));
  for (let i = 0; i <= k; i++) { const t = -r + (2 * r * i) / k; g.add(cil(M.viga(), 0.032, 0.03, h, t, 0, r), cil(M.viga(), 0.032, 0.03, h, r, 0, t), cil(M.viga(), 0.03, 0.028, h, t, 0, -r)); }
  for (const y of [h * 0.48, h * 0.92]) g.add(barra(M.maderaClara(), [-r - 0.06, y, r], [r + 0.06, y, r], 0.024), barra(M.maderaClara(), [r, y, -r - 0.06], [r, y, r + 0.06], 0.024), barra(M.maderaClara(), [-r - 0.06, y, -r], [r, y, -r], 0.02));
  g.add(caja(M.maderaClara(), r * 1.4, 0.03, 0.16, -r * 0.3, h * 0.5, r - 0.02), caja(M.maderaClara(), 0.16, 0.03, r * 1.2, r - 0.02, h * 0.5, -r * 0.3), barra(M.viga(), [-r, 0, r], [-r + 0.5 * r, h * 0.9, r], 0.018), barra(M.viga(), [r, 0, r], [r, h * 0.9, r * 0.3], 0.018));
  g.add(lena(-r * 0.4, 0, 0.4), cajon(r * 0.45, r * 0.3, 0, 0.12 + n * 0.03));
  for (let i = 0; i < n * 4; i++) g.add(caja(M.piedra(), 0.13, 0.08, 0.09, r * 0.1 + (i % 4) * 0.14, ((i / 4) | 0) * 0.08, -r * 0.35));
  return g;
}
function ruina(n) {
  reseed(95 + n);
  const g = grupo(), r = n / 2 - 0.1, q = () => rnd() < 0.5 ? M.piedra() : M.piedraOsc(), carbon = () => liso('#2b221b');
  for (let i = 0; i < 16 * n * n; i++) { const d = Math.sqrt(rnd(1)) * r, a = rnd(6.28), s = rnd(0.05, 0.17) * (1.15 - d / r * 0.5), o = caja(q(), s * 1.3, s * 0.8, s, Math.cos(a) * d, rnd(0, (1 - d / r) * 0.18 * n), Math.sin(a) * d); o.rotation.set(rnd(-0.5, 0.5), rnd(6), rnd(-0.5, 0.5)); g.add(o); }
  for (let i = 0; i < 5 * n; i++) { const a = rnd(6.28), d = rnd(r * 0.7), L = rnd(0.2, 0.45) * Math.sqrt(n), x = Math.cos(a) * d, z = Math.sin(a) * d, b = rnd(6.28); g.add(barra(carbon(), [x, 0.05, z], [x + Math.cos(b) * L, rnd(0.1, 0.22) * n * 0.8, z + Math.sin(b) * L], 0.028)); }
  if (n > 1) g.add(caja(M.piedra(), 0.12, 0.3 + n * 0.09, r * 0.8, -r * 0.8, 0, -r * 0.4), caja(M.piedra(), r * 0.7, 0.2 + n * 0.07, 0.12, -r * 0.4, 0, -r * 0.8));
  return g;
}

/** Pedestal con el paño del bando y el emblema de la facción arriba. De frente a la cámara: el eje x del emblema cruza la pantalla. */
function obraFinal(k) {
  reseed(101);
  const g = grupo(caja(M.piedraOsc(), 2.7, 0.1, 2.7), caja(M.piedra(), 2.35, 0.1, 2.35, 0, 0.1), caja(M.piedraOsc(), 2.0, 0.1, 2.0, 0, 0.2));
  const m = monumento(k); m.scale.setScalar(2.05); m.position.y = 0.3; g.add(m);
  for (const [x, z] of [[-1.12, 1.12], [1.12, 1.12], [1.12, -1.12], [-1.12, -1.12]]) g.add(cil(M.piedra(), 0.13, 0.16, 0.75, x, 0.1, z, 14), caja(M.piedraOsc(), 0.34, 0.07, 0.34, x, 0.85, z), bola(metal('#e6b23a'), 0.13, x, 1.02, z));
  return g;
}
/** La Gran Represa: el muro curvo que junta el agua, con la noria del pueblo adelante. */
function represa() {
  reseed(106);
  const g = grupo(caja(M.piedraOsc(), 2.7, 0.1, 2.7)), agua = liso('#4f8fb8', 0.2, 0.1), espuma = liso('#dfeef5', 0.6);
  const n = 13, P = (i, d) => { const a = -0.35 + (i / (n - 1)) * (Math.PI / 2 + 0.7); return [1.1 - Math.cos(a) * d, 1.1 - Math.sin(a) * d]; };
  for (let i = 0; i < n; i++) { const [x, z] = P(i, 1.95); if (x < -1.3 || z < -1.3) { /* sale de la base */ } const b = caja(i % 4 === 2 ? M.piedra() : M.piedraOsc(), 0.42, 1.5, 0.3, 0, 0.1), t = caja(M.piedra(), 0.44, 0.09, 0.4, 0, 1.6), a = -0.35 + (i / (n - 1)) * (Math.PI / 2 + 0.7), q = grupo(b, t); if (i % 3 === 1) q.add(caja(agua, 0.24, 1.32, 0.04, 0, 0.12, 0.17), caja(espuma, 0.3, 0.1, 0.16, 0, 0.1, 0.22), caja(M.oscuro(), 0.26, 0.2, 0.05, 0, 1.32, 0.15)); g.add(en(q, Math.max(-1.14, x), 0, Math.max(-1.14, z), R - a)); }
  g.add(caja(agua, 1.75, 0.03, 1.75, 0.3, 0.1, 0.3), caja(M.piedra(), 0.95, 0.12, 0.95, 0.45, 0.1, 0.45));
  const m = monumento('noria'); m.scale.setScalar(1.55); m.position.set(0.45, 0.2, 0.45); g.add(m);
  for (const [x, z] of [[-1.05, 1.18], [1.18, -1.05]]) g.add(cil(M.piedra(), 0.2, 0.22, 1.85, x, 0.1, z, 16), malla(new THREE.ConeGeometry(0.27, 0.36, 16), equipo(0.75), x, 2.13, z), bola(metal('#e6b23a'), 0.06, x, 2.34, z));
  return g;
}
function monumento(k) {
  reseed(97);
  const g = grupo(caja(M.piedraOsc(), 0.84, 0.1, 0.84), caja(M.piedra(), 0.62, 0.36, 0.62, 0, 0.1), caja(M.piedraOsc(), 0.72, 0.07, 0.72, 0, 0.46));
  const pano = (x, z, ry) => { const o = poli(equipo(0.82), [[-0.17, 0.5, 0], [0.17, 0.5, 0], [0.17, 0.2, 0.012], [0, 0.11, 0.012], [-0.17, 0.2, 0.012]], [[0, 4, 3, 2, 1]]); return en(o, x, 0, z, ry); };
  g.add(pano(0, 0.322, 0), pano(0.322, 0, R));
  const e = new THREE.Group(), oro = metal('#e6b23a'), aro = (m, r, t, x, y, z, arco = Math.PI * 2, rz = 0) => { const o = malla(new THREE.TorusGeometry(r, t, 8, 22, arco), m, x, y, z); o.rotation.z = rz; return o; };
  if (k === 'mano') {
    // Una palma abierta que sostiene una moneda.
    e.add(barra(oro, [0, 0.5, 0], [0, 0.74, 0], 0.085, 0.075, 10), bola(oro, 0.15, 0, 0.8, 0, 1.25, 0.5, 0.9));
    [[-0.16, 0.1], [-0.06, 0.17], [0.05, 0.18], [0.15, 0.13]].forEach(([x, h]) => e.add(barra(oro, [x * 0.9, 0.8, -0.06], [x * 1.35, 0.86 + h, -0.12], 0.036, 0.028, 8), bola(oro, 0.028, x * 1.35, 0.86 + h, -0.12)));
    e.add(barra(oro, [0.1, 0.8, 0.07], [0.24, 0.92, 0.1], 0.036, 0.028, 8));
    const moneda = grupo(malla(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 26).rotateX(Math.PI / 2), metal('#f4cc52'), 0, 1.2, 0), aro(metal('#b98320'), 0.15, 0.014, 0, 1.2, 0.028), caja(metal('#b98320'), 0.03, 0.17, 0.03, 0, 1.115, 0.025));
    e.add(moneda);
  } else if (k === 'noria') {
    // La noria: la misma agua sube y baja, y en cada balde va una moneda.
    const mad = M.maderaClara(), cy = 1.08;
    for (const z of [-0.075, 0.075]) e.add(aro(mad, 0.3, 0.026, 0, cy, z));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2, x = Math.cos(a), y = Math.sin(a); e.add(barra(M.viga(), [0, cy, 0], [x * 0.3, cy + y * 0.3, 0], 0.016), caja(liso('#4f8fb8', 0.25), 0.1, 0.08, 0.14, x * 0.34, cy + y * 0.34 - 0.04, 0), malla(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 14).rotateX(Math.PI / 2), oro, x * 0.34, cy + y * 0.34, 0.08)); }
    e.add(malla(new THREE.CylinderGeometry(0.07, 0.07, 0.24, 14).rotateX(Math.PI / 2), oro, 0, cy, 0)); for (const s of [-1, 1]) for (const z of [-0.13, 0.13]) e.add(barra(M.viga(), [s * 0.2, 0.52, z], [0, cy, z], 0.026));
  } else if (k === 'rosa') {
    // Dos manos abiertas que levantan una rosa.
    const piel = [liso('#9a5b34', 0.55, 0.2), liso('#c98a5e', 0.55, 0.2)], verde = liso('#4f7a2c', 0.7), pet = liso('#d8304f', 0.6), pet2 = liso('#a81f3b', 0.6);
    [-1, 1].forEach((s, j) => { const m = piel[j]; e.add(barra(m, [s * 0.17, 0.5, 0], [s * 0.2, 0.86, 0], 0.075, 0.055, 12), cil(equipo(0.8), 0.088, 0.08, 0.1, s * 0.172, 0.53, 0, 14), bola(m, 0.095, s * 0.2, 0.93, 0, 0.75, 1.1, 1.05)); for (let i = 0; i < 4; i++) e.add(barra(m, [s * 0.2, 0.98, -0.075 + i * 0.05], [s * (0.2 - 0.02 * (i % 2)), 1.14 - Math.abs(i - 1.5) * 0.02, -0.1 + i * 0.066], 0.024, 0.018, 8)); e.add(barra(m, [s * 0.16, 0.93, 0.07], [s * 0.07, 1.03, 0.08], 0.026, 0.02, 8)); });
    e.add(barra(verde, [0, 0.52, 0], [0, 1.2, 0], 0.024), poli(verde, [[0, 0.84, 0.02], [0.13, 0.95, 0.05], [0.02, 0.98, 0.03]], [[0, 1, 2], [2, 1, 0]]), poli(verde, [[0, 0.74, 0.02], [-0.13, 0.85, 0.05], [-0.02, 0.88, 0.03]], [[0, 1, 2], [2, 1, 0]]));
    // Pétalos: láminas curvas en tres vueltas, más cerradas hacia el centro.
    const petalo = (m, r, alto, ancho, ang, y, abre) => { const o = malla(new THREE.CylinderGeometry(r * abre, r * 0.55, alto, 10, 1, true, -ancho / 2, ancho), m, 0, y + alto / 2, 0); o.rotation.y = ang; const b = malla(new THREE.TorusGeometry(r * abre, 0.012, 6, 10, ancho).rotateX(Math.PI / 2), m, 0, y + alto, 0); b.rotation.y = ang - Math.PI / 2 + ancho / 2; return [o, b]; };
    const doble = (c) => { const m = c.clone(); m.side = THREE.DoubleSide; return m; }, P1 = doble(pet), P2 = doble(pet2);
    e.add(malla(new THREE.ConeGeometry(0.1, 0.13, 10).rotateX(Math.PI), verde, 0, 1.2, 0), bola(pet2, 0.115, 0, 1.31, 0, 1, 0.9, 1));
    for (let i = 0; i < 5; i++) e.add(...petalo(i % 2 ? P1 : P2, 0.17, 0.17, 1.55, i * 1.257, 1.2, 1.25)); for (let i = 0; i < 4; i++) e.add(...petalo(i % 2 ? P2 : P1, 0.12, 0.2, 1.8, i * 1.571 + 0.5, 1.24, 1.05)); for (let i = 0; i < 3; i++) e.add(...petalo(i % 2 ? P1 : P2, 0.065, 0.2, 2.2, i * 2.094 + 0.2, 1.28, 0.95));
  } else if (k === 'ancla') {
    const m = metal('#4f5a63');
    e.add(barra(m, [0, 0.62, 0], [0, 1.36, 0], 0.04, 0.035, 10), aro(m, 0.075, 0.024, 0, 1.44, 0), barra(M.maderaClara(), [-0.23, 1.24, 0], [0.23, 1.24, 0], 0.035), aro(m, 0.29, 0.042, 0, 0.9, 0, Math.PI * 0.86, Math.PI * 1.07));
    for (const s of [-1, 1]) { const u = poli(m, [[s * 0.18, 0.9, 0.02], [s * 0.38, 0.86, 0.02], [s * 0.31, 1.06, 0.02], [s * 0.27, 0.9, 0.06]], [[0, 1, 2], [0, 3, 2], [1, 3, 2]]); e.add(u); }
    for (let i = 0; i < 9; i++) { const t = i / 8; e.add(bola(metal('#c79a3c'), 0.024, Math.sin(t * 7) * 0.1, 1.36 - t * 0.78, 0.05 + Math.cos(t * 7) * 0.05, 1.3, 1, 1)); }
  } else if (k === 'puño') {
    // Un puño en alto con la cadena rota.
    const m = liso('#9a5b34', 0.5, 0.25), c = metal('#5d6368');
    e.add(barra(m, [0, 0.5, 0], [0, 0.98, 0], 0.115, 0.085, 12), bola(m, 0.16, 0, 1.12, 0, 1, 1, 0.85));
    for (let i = 0; i < 4; i++) e.add(barra(m, [-0.115 + i * 0.077, 1.05, 0.115], [-0.115 + i * 0.077, 1.2, 0.11], 0.042, 0.042, 9), bola(m, 0.043, -0.115 + i * 0.077, 1.21, 0.09));
    e.add(barra(m, [-0.15, 1.05, 0.12], [0.06, 1.03, 0.175], 0.042, 0.036, 9), malla(new THREE.CylinderGeometry(0.115, 0.12, 0.1, 16), c, 0, 0.88, 0));
    const eslabon = (x, y, rz, plano) => { const o = aro(c, 0.055, 0.019, x, y, 0.03); o.scale.y = 1.45; o.rotation.z = rz; o.rotation.y = plano ? 1.2 : 0; return o; };
    e.add(eslabon(0.17, 0.85, 1.1, 0), eslabon(0.26, 0.75, 0.4, 1), eslabon(0.29, 0.62, 0, 0), eslabon(-0.17, 0.85, -1.1, 0), eslabon(-0.27, 0.78, -0.6, 1));
  } else if (k === 'llave') {
    // Una llave parada, del tamaño de un mojón.
    e.add(aro(oro, 0.18, 0.05, 0, 1.3, 0), barra(oro, [0, 0.52, 0], [0, 1.12, 0], 0.045, 0.045, 12), cil(oro, 0.075, 0.075, 0.06, 0, 1.06, 0, 14));
    for (const [y, L] of [[0.6, 0.22], [0.76, 0.16]]) e.add(caja(oro, L, 0.09, 0.07, L / 2, y, 0));
    const p = aro(oro, 0.07, 0.022, 0, 1.3, 0.02); e.add(p);
  } else if (k === 'barras') {
    // Las barras del plan, cada una más alta, con la flecha que las pasa.
    const m = liso('#efe6d2', 0.6);
    [0.2, 0.36, 0.52, 0.72].forEach((a, i) => e.add(caja(i === 3 ? equipo(0.95) : m, 0.14, a, 0.16, -0.27 + i * 0.18, 0.53, 0)));
    e.add(barra(oro, [-0.34, 0.86, 0.02], [0.02, 1.16, 0.02], 0.03), barra(oro, [0.02, 1.16, 0.02], [0.24, 1.42, 0.02], 0.03));
    const f = malla(new THREE.ConeGeometry(0.075, 0.16, 12), oro, 0.29, 1.48, 0.02); f.rotation.z = -0.7; e.add(f);
  } else if (k === 'engranaje') {
    // Una rueda dentada con una lamparita adentro.
    e.add(aro(oro, 0.27, 0.055, 0, 1.03, 0), barra(oro, [0, 0.5, 0], [0, 0.76, 0], 0.07, 0.05, 12));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, d = caja(oro, 0.1, 0.1, 0.11, 0, -0.05), q = grupo(d); q.position.set(Math.cos(a) * 0.345, 1.03 + Math.sin(a) * 0.345, 0); q.rotation.z = a; e.add(q); }
    const luz = new THREE.MeshStandardMaterial({ color: '#fff0b8', emissive: '#ffd65a', emissiveIntensity: 0.6, roughness: 0.3 });
    e.add(bola(luz, 0.135, 0, 1.09, 0), cil(metal('#8c9196'), 0.055, 0.06, 0.12, 0, 0.87, 0, 12));
  } else if (k === 'libro') {
    // Un libro abierto con una pluma del color del bando.
    const papel = liso('#f6edd4', 0.8), tapa = liso('#8c2f24', 0.7);
    e.add(barra(oro, [0, 0.52, 0], [0, 0.86, 0], 0.09, 0.05, 12));
    const L = grupo(); for (const s of [-1, 1]) { const m = grupo(caja(tapa, 0.36, 0.03, 0.46, s * 0.18, 0, 0), caja(papel, 0.33, 0.06, 0.42, s * 0.175, 0.03, 0)); for (let i = 0; i < 4; i++) m.add(caja(liso('#8d8168'), 0.23, 0.005, 0.018, s * 0.175, 0.09, -0.13 + i * 0.085)); m.rotation.z = s * 0.3; L.add(m); }
    L.rotation.x = 0.75; L.position.set(0, 1.0, 0); e.add(L);
    e.add(barra(liso('#efe6d2'), [0.12, 1.02, 0.14], [0.3, 1.42, -0.02], 0.012, 0.016), poli(equipo(0.95), [[0.17, 1.13, 0.1], [0.36, 1.32, 0.02], [0.36, 1.58, -0.08], [0.2, 1.34, 0.02]], [[0, 1, 2, 3], [3, 2, 1, 0]]));
  } else {
    const h = metal('#4a4642'), llama = (r, y, a, col, dx = 0, dz = 0) => { const o = malla(new THREE.ConeGeometry(r, a, 12), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 1 }), dx, y + a / 2, dz); o.rotation.z = -dx * 1.2; return o; };
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; e.add(barra(h, [Math.cos(a) * 0.24, 0.52, Math.sin(a) * 0.24], [Math.cos(a) * 0.13, 0.86, Math.sin(a) * 0.13], 0.026)); }
    e.add(malla(new THREE.CylinderGeometry(0.25, 0.12, 0.17, 18), h, 0, 0.88, 0), aro(oro, 0.25, 0.022, 0, 0, 0));
    e.children[e.children.length - 1].rotation.x = Math.PI / 2; e.children[e.children.length - 1].position.y = 0.965;
    e.add(llama(0.19, 0.94, 0.5, '#f0641c'), llama(0.1, 0.94, 0.36, '#f0641c', 0.13, 0.03), llama(0.1, 0.94, 0.32, '#f0641c', -0.13, 0.04), llama(0.12, 0.96, 0.34, '#ffc83c', 0, 0.09));
  }
  e.rotation.y = Math.PI / 4;
  g.add(e);
  return g;
}

// ---- lo que distingue a la Comuna: vive y siembra junta ----
/** Mesa larga con bancos y platos. */
function mesaLarga(x, z, ry = 0, L = 0.66) {
  const g = grupo(caja(M.maderaClara(), L, 0.035, 0.2, 0, 0.19));
  for (const s of [-1, 1]) { g.add(caja(M.viga(), 0.03, 0.19, 0.16, s * (L / 2 - 0.07)), caja(M.madera(), L, 0.03, 0.08, 0, 0.1, s * 0.2)); for (const t of [-1, 1]) g.add(caja(M.viga(), 0.03, 0.1, 0.06, t * (L / 2 - 0.08), 0, s * 0.2)); }
  for (let i = 0; i < 4; i++) g.add(cil(liso('#efe6d2'), 0.032, 0.036, 0.012, -L / 2 + 0.11 + i * ((L - 0.22) / 3), 0.225, i % 2 ? 0.045 : -0.045, 12));
  g.add(cil(M.barro?.() ?? liso('#9c5a34'), 0.03, 0.038, 0.07, 0.02, 0.225, 0, 12));
  return en(g, x, 0, z, ry);
}
/** Soga con ropa de todos entre dos puntos. */
function tendal(a, b, y, n) {
  const g = grupo(barra(liso('#d9cda8'), [a[0], y, a[1]], [b[0], y, b[1]], 0.006)), dx = (b[0] - a[0]) / n, dz = (b[1] - a[1]) / n;
  for (let i = 0; i < n; i++) { const x0 = a[0] + dx * (i + 0.15), z0 = a[1] + dz * (i + 0.15), x1 = a[0] + dx * (i + 0.85), z1 = a[1] + dz * (i + 0.85), h = 0.13 + (i % 3) * 0.035; g.add(poli(i % 2 ? mat('tela', '#e9dcbc', 1, 0.4) : equipo(0.8), [[x0, y, z0], [x1, y, z1], [x1, y - h, z1 + 0.01], [x0, y - h - 0.01, z0 + 0.01]], [[0, 3, 2, 1], [0, 1, 2, 3]])); }
  return g;
}
/** Horno de barro para el pan de la cuadra. */
const horno = (x, z) => { const b = liso('#b5744a'); return en(grupo(cil(M.piedraOsc(), 0.2, 0.19, 0.12), bola(b, 0.19, 0, 0.13, 0, 1, 0.92, 1), caja(M.oscuro(), 0.1, 0.09, 0.02, 0, 0.13, 0.18), malla(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: '#ff9a3c', emissive: '#ff7a1c', emissiveIntensity: 0.9 }), 0, 0.16, 0.18)), x, 0, z); };
/** Casa compartida: varias puertas, una galería y la mesa afuera. */
EDIFICIOS.casaComun = { n: 2, alto: 1.7, armar() {
  reseed(31);
  const g = grupo(caja(M.piedraOsc(), 1.72, 0.12, 0.92, 0, 0, -0.36), entramado(0, 0.12, -0.36, 1.64, 0.46, 0.84));
  g.add(techo(M.paja(), 1.64, 0.84, 0.56, { x: 0, y: 0.69, z: -0.36, alero: 0.14, grosor: 0.12, hundido: 0.05 }), hastial(M.revoque(), 0.84, 0.56, 0.825, 0.58, -0.36), barra(M.viga(), [0.835, 0.58, -0.36], [0.835, 1.04, -0.36], 0.022), barra(M.viga(), [-0.95, 1.21, -0.36], [0.95, 1.21, -0.36], 0.034));
  for (const x of [-0.55, 0, 0.55]) g.add(puerta(0.2, 0.36, x, 0.04, 0.07), caja(M.piedra(), 0.28, 0.04, 0.12, x, 0, 0.14));
  for (const x of [-0.28, 0.28]) g.add(ventana(x, 0.25, 0.07, 0, 0.12, 0.16));
  g.add(ventana(0.825, 0.25, -0.36, R, 0.16, 0.17), chimenea(-0.4, 0.72, -0.55, 0.66, 0.18));
  g.add(mesaLarga(0.38, 0.6, 0), horno(-0.7, 0.62));
  for (const p of [[-0.36, 0.9], [0.9, 0.9]]) g.add(barra(M.viga(), [p[0], 0, p[1]], [p[0], 0.46, p[1]], 0.018));
  g.add(tendal([-0.36, 0.9], [0.9, 0.9], 0.43, 5), barril(-0.4, 0.42));
  return g;
} };
EDIFICIOS.casaComun2 = { n: 2, alto: 2.0, armar() {
  reseed(32);
  const l = () => mat('ladrillo', '#a9694a', 1.3, 1.2), g = grupo(caja(M.piedraOsc(), 1.8, 0.1, 0.96, 0, 0, -0.38), caja(l(), 1.7, 0.46, 0.84, 0, 0.1, -0.38), caja(M.revoque(), 1.7, 0.42, 0.84, 0, 0.56, -0.38));
  g.add(techo(M.tejas(), 1.7, 0.84, 0.5, { x: 0, y: 0.98, z: -0.38, borde: M.viga(), hundido: 0.02 }), hastial(M.revoque(), 0.84, 0.48, 0.855, 0.92, -0.38), ventana(0.86, 1.0, -0.38, R, 0.11, 0.14, false));
  // Galería de arriba, con baranda y escalera: todos salen al mismo corredor.
  g.add(caja(M.madera(), 1.76, 0.045, 0.3, 0, 0.55, 0.18));
  for (const x of [-0.84, -0.28, 0.28, 0.84]) g.add(barra(M.viga(), [x, 0, 0.3], [x, 1.0, 0.3], 0.024));
  g.add(barra(M.viga(), [-0.88, 0.98, 0.3], [0.88, 0.98, 0.3], 0.024), barra(M.maderaClara(), [-0.84, 0.76, 0.31], [0.84, 0.76, 0.31], 0.017)); for (let i = 0; i < 17; i++) g.add(barra(M.maderaClara(), [-0.8 + i * 0.1, 0.58, 0.31], [-0.8 + i * 0.1, 0.76, 0.31], 0.009));
  for (const x of [-0.55, 0, 0.55]) g.add(puerta(0.2, 0.36, x, 0.08, 0.05), caja(M.viga(), 0.2, 0.3, 0.03, x, 0.575, 0.05), caja(M.maderaClara(), 0.15, 0.27, 0.035, x, 0.575, 0.055)); for (const x of [-0.28, 0.28]) g.add(ventana(x, 0.24, 0.05, 0, 0.12, 0.16), ventana(x, 0.68, 0.05, 0, 0.12, 0.15));
  for (const z of [-0.58, -0.16]) g.add(ventana(0.855, 0.24, z, R, 0.13, 0.17), ventana(0.855, 0.66, z, R, 0.13, 0.15));
  for (let i = 0; i < 6; i++) g.add(caja(M.madera(), 0.09, 0.03, 0.2, 0.9 - i * 0.002, 0.08 + i * 0.09, 0.72 - i * 0.075)); g.add(barra(M.viga(), [0.96, 0.05, 0.78], [0.96, 0.56, 0.3], 0.02));
  // Bandas de tela en la baranda.
  for (const x of [-0.56, 0.56]) g.add(poli(equipo(0.82), [[x - 0.17, 0.76, 0.33], [x + 0.17, 0.76, 0.33], [x + 0.17, 0.55, 0.335], [x, 0.5, 0.335], [x - 0.17, 0.55, 0.335]], [[0, 4, 3, 2, 1]]));
  g.add(chimenea(-0.5, 1.15, -0.58, 0.5, 0.2), mesaLarga(0.25, 0.66, 0, 0.72), horno(-0.68, 0.66));
  for (const p of [[-0.4, 0.92], [0.72, 0.92]]) g.add(barra(M.viga(), [p[0], 0, p[1]], [p[0], 0.44, p[1]], 0.018)); g.add(tendal([-0.4, 0.92], [0.72, 0.92], 0.42, 5));
  return g;
} };
/** Sello del rey: gradas gastadas, un pilar y la corona que ya no es de nadie. */
EDIFICIOS.sello = { n: 1, alto: 1.6, armar() {
  reseed(61); const g = grupo(cil(M.piedraOsc(), 0.44, 0.42, 0.08, 0, 0, 0, 8), cil(M.piedra(), 0.34, 0.32, 0.09, 0, 0.08, 0, 8)), oro = metal('#d8a838');
  g.add(cil(M.piedra(), 0.2, 0.155, 0.62, 0, 0.17, 0, 8), cil(M.piedraOsc(), 0.175, 0.23, 0.07, 0, 0.78, 0, 8), caja(M.piedra(), 0.4, 0.05, 0.4, 0, 0.85));
  // Almohadón, corona y sus piedras.
  g.add(bola(equipo(0.8), 0.17, 0, 0.94, 0, 1, 0.38, 1), malla(new THREE.TorusGeometry(0.125, 0.026, 8, 24).rotateX(Math.PI / 2), oro, 0, 1.0, 0), cil(oro, 0.125, 0.14, 0.09, 0, 1.0, 0, 20));
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, x = Math.cos(a) * 0.14, z = Math.sin(a) * 0.14; g.add(malla(new THREE.ConeGeometry(0.036, 0.13, 6), oro, x, 1.14, z), bola(i % 2 ? liso('#c8362c', 0.3) : liso('#f3ead2', 0.3), 0.02, x, 1.215, z)); }
  // Paños del que lo tiene, y una esquina rota.
  for (const [x, z, ry] of [[0, 0.19, 0], [0.19, 0, R]]) g.add(en(poli(equipo(0.85), [[-0.09, 0, 0], [0.09, 0, 0], [0.09, -0.36, 0.05], [0, -0.45, 0.055], [-0.09, -0.36, 0.05]], [[0, 4, 3, 2, 1]]), x, 0.86, z, ry));
  g.add(bola(M.piedraOsc(), 0.07, 0.36, 0.03, 0.26, 1.2, 0.7, 1), bola(M.piedra(), 0.045, 0.27, 0.02, 0.4, 1, 0.7, 1), bola(liso('#5d7d33'), 0.06, -0.33, 0.03, 0.27, 1.2, 0.5, 1)); return g;
} };
/** La misma tierra sin cerco: carro de todos, pozo y espantapájaros con bandera. */
EDIFICIOS.granjaComun = { n: 2, alto: 0.9, armar() {
  reseed(44); const g = grupo(caja(mat('tierra', '#7a5834', 0.9, 2), 1.9, 0.02, 1.9));
  for (let i = 0; i < 9; i++) {
    const x = -0.82 + i * 0.205; g.add(barra(mat('tierra', '#66472a', 1.4, 2), [x, 0.012, -0.88], [x, 0.012, 0.88], 0.045)); if (i === 4) continue; const maiz = i < 4;
    for (let k = 0; k < 22; k++) { const z = -0.86 + k * 0.082 + rnd(-0.02, 0.02); if (Math.hypot(x - 0.62, z - 0.6) < 0.32) continue;
      if (maiz) { if (k % 2) { const h = rnd(0.2, 0.28); g.add(barra(liso(['#5b8a30', '#6e9c3c'][k % 4 > 1 ? 1 : 0]), [x, 0.02, z], [x + rnd(-0.02, 0.02), h, z], 0.012, 0.008, 5), bola(liso('#e2bd4a'), 0.026, x + 0.02, h * 0.72, z, 0.8, 1.7, 0.8), bola(liso('#4c7a2a'), 0.04, x, h * 0.45, z, 1.3, 0.5, 0.7)); } }
      else if (k % 2) g.add(bola(liso(['#5b8a30', '#7a9f45', '#4c7a2a'][k % 3]), 0.052, x, 0.06, z, 1, 0.8, 1), k % 3 ? null : bola(liso('#e07a34'), 0.034, x + 0.04, 0.045, z + 0.03)); }
  }
  // Carro con la cosecha junta.
  const rueda = (z) => { const o = malla(new THREE.TorusGeometry(0.1, 0.016, 6, 18), M.viga(), 0, 0.1, z), r = grupo(o); for (let a = 0; a < 3; a++) r.add(barra(M.viga(), [Math.cos(a * 1.05) * 0.1, 0.1 + Math.sin(a * 1.05) * 0.1, z], [-Math.cos(a * 1.05) * 0.1, 0.1 - Math.sin(a * 1.05) * 0.1, z], 0.009)); return r; };
  const carro = grupo(caja(M.madera(), 0.42, 0.1, 0.24, 0, 0.12), rueda(0.14), rueda(-0.14), barra(M.viga(), [0.2, 0.16, 0.08], [0.46, 0.06, 0.08], 0.013), barra(M.viga(), [0.2, 0.16, -0.08], [0.46, 0.06, -0.08], 0.013)); for (let i = 0; i < 12; i++) carro.add(bola(liso(['#d9b24a', '#c94f38', '#6e9c3c', '#e07a34'][i % 4]), 0.05, -0.15 + (i % 4) * 0.1, 0.24 + (i > 7 ? 0.05 : 0), -0.07 + (i >> 2) * 0.06)); g.add(en(carro, 0.6, 0.0, 0.62, 0.5));
  g.add(barra(M.viga(), [0.0, 0, -0.1], [0.0, 0.66, -0.1], 0.02), barra(M.viga(), [-0.18, 0.44, -0.1], [0.18, 0.44, -0.1], 0.016), caja(equipo(0.75), 0.2, 0.22, 0.09, 0, 0.26, -0.1), bola(M.saco(), 0.062, 0, 0.56, -0.1), malla(new THREE.ConeGeometry(0.11, 0.12, 12), mat('paja', '#caa04c', 3), 0, 0.67, -0.1), poli(equipo(0.9), [[0.18, 0.44, -0.09], [0.36, 0.42, -0.09], [0.36, 0.28, -0.09], [0.18, 0.3, -0.09]], [[0, 3, 2, 1], [0, 1, 2, 3]]));
  return g;
} };

// ---- aspecto de cada era ----
/** Lo que se agrega en la última era: farol encendido, caño y remaches de hierro. */
function moderno(g, n) {
  const r = n / 2 - 0.12, luz = new THREE.MeshStandardMaterial({ color: '#fff0b8', emissive: '#ffd76a', emissiveIntensity: 0.9 });
  for (const [x, z] of n > 2 ? [[r, r], [-r, r]] : [[r, r]]) g.add(cil(M.hierro(), 0.04, 0.025, 0.12, x, 0, z, 10), barra(M.hierro(), [x, 0, z], [x, 0.78, z], 0.018), bola(luz, 0.062, x, 0.84, z), malla(new THREE.ConeGeometry(0.085, 0.07, 12), M.hierro(), x, 0.93, z));
  if (n > 1) g.add(cil(M.hierro(), 0.07, 0.06, n > 2 ? 1.9 : 1.45, r - 0.02, 0, -r + 0.02, 14), cil(M.hierro(), 0.095, 0.095, 0.06, r - 0.02, n > 2 ? 1.9 : 1.45, -r + 0.02, 14));
  return g;
}
/** Matas de pasto, piedritas y alguna flor al pie de los frentes: sin esto parece apoyado encima del campo. */
function alPie(g, n) {
  reseed(n * 71 + 5); const r = n / 2 - 0.03, verdes = ['#5d7d33', '#6f8f3d', '#4d6c2c'];
  for (let i = 0; i < n * 9; i++) {
    const t = rnd(-r, r), frente = i % 2, x = frente ? t : r - rnd(0.05), z = frente ? r - rnd(0.05) : t;
    if (i % 5 === 4) { g.add(bola(liso('#9a917f'), rnd(0.02, 0.036), x, 0.01, z, 1, 0.65, 1)); continue; }
    for (let k = 0; k < 5; k++) { const a = rnd(6.28), L = rnd(0.05, 0.11); g.add(barra(liso(verdes[k % 3]), [x + Math.cos(a) * 0.012, 0, z + Math.sin(a) * 0.012], [x + Math.cos(a) * 0.045, L, z + Math.sin(a) * 0.045], 0.0085, 0.002, 4)); }
    if (i % 7 === 3) g.add(bola(liso(FLORES[i % 4]), 0.018, x, 0.1, z));
  }
  return g;
}
const conEra = (d, e) => ({ n: d.n, alto: d.alto, armar() { ponerTema(e); try { const g = d.armar(); if (!d.liso) alPie(g, d.n); return e === 4 && !d.liso ? moderno(g, d.n) : g; } finally { ponerTema(0); } } });
const deEras = { cuartel: [1, 2, 3, 4], deposito: [1, 2, 3, 4], torre: [2, 3, 4], taller: [2, 3, 4], mercado: [2, 3, 4], hospital: [3, 4], fundicion: [3, 4], muroX: [1, 2, 3, 4], muroY: [1, 2, 3, 4], muroC: [1, 2, 3, 4], puertaX: [1, 2, 3, 4], puertaY: [1, 2, 3, 4] };
const deFaccion = { manufactura: 'talleres', lonja: 'liga', registro: 'propiedad', laboratorio: 'destruccion', comunal: 'comuna', consejo: 'vanguardia', oficina: 'planificacion', ateneo: 'hegemonia', tesoro: 'demanda', sindicato: 'huelga' };
/** En qué hoja va cada dibujo fijo: común, de una era o de una facción. */
export const HOJA = {};
const sumar = (k, d, hoja) => { EDIFICIOS[k] = d; HOJA[k] = hoja; };
for (const k of ['muroX', 'muroY', 'muroC', 'puertaX', 'puertaY']) EDIFICIOS[k].liso = true;
for (const [k, es] of Object.entries(deEras)) { const d = EDIFICIOS[k]; delete EDIFICIOS[k]; for (const e of es) sumar(`${k}_${e}`, conEra(d, e), `era${e}`); }
for (const [k, c] of Object.entries(deFaccion)) { const d = EDIFICIOS[k]; delete EDIFICIOS[k]; for (const e of k === 'consejo' ? [2, 3, 4] : [1, 2, 3, 4]) sumar(`${k}_${e}`, conEra(d, e), `civ_${c}`); }
{
  const { sede, sede1, sede3, vivienda, vivienda2, casaComun, casaComun2 } = EDIFICIOS;
  for (const k of ['sede', 'sede1', 'sede3', 'vivienda', 'vivienda2', 'casaComun', 'casaComun2']) delete EDIFICIOS[k];
  [[sede1, 0], [sede, 0], [sede3, 3], [sede3, 4]].forEach(([d, t], i) => sumar(`sede_${i + 1}`, conEra(d, t), `era${i + 1}`));
  [[vivienda, 0], [vivienda2, 2], [vivienda2, 3], [vivienda2, 4]].forEach(([d, t], i) => sumar(`vivienda_${i + 1}`, conEra(d, t), `era${i + 1}`));
  [[casaComun, 0], [casaComun2, 2], [casaComun2, 3], [casaComun2, 4]].forEach(([d, t], i) => sumar(`viviendac_${i + 1}`, conEra(d, t), `era${i + 1}`));
}
for (const c of new Set(Object.values(deFaccion))) for (const k of [`m_${c}`, `o_${c}`]) HOJA[k] = `civ_${c}`;

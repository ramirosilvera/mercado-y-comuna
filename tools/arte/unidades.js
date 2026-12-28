// Personas y animales articulados. Miran hacia +x; el generador los gira a 8 direcciones.
import * as THREE from 'three';
import { equipo, liso, mat, metal } from './materiales.js';
import { barra, bola, caja, cil, grupo, malla } from './formas.js';

const PIEL = '#d9a273', CUERO = '#6b4528', BOTA = '#3d2817', PELO = '#3a2616';
const { sin, cos, PI, max, min } = Math;
const mezcla = (a, b, t) => a + (b - a) * t;
const suave = (t) => t * t * (3 - 2 * t);
/** Interpola entre posturas clave: [[t, valor], ...]. */
const clave = (t, k) => { for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return mezcla(k[i - 1][1], k[i][1], suave((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))); return k[k.length - 1][1]; };

const capsula = (m, r, l, r2 = r) => { const o = malla(new THREE.CylinderGeometry(r, r2, l, 10), m, 0, -l / 2, 0); return grupo(o, bola(m, r, 0, 0, 0), bola(m, r2, 0, -l, 0)); };
const cabo = () => liso('#8a6238'), hoja = () => metal('#d5dade');

/**
 * Persona de proporciones robustas (se lee mejor en pantalla chica).
 * Devuelve las articulaciones para que cada animación las mueva.
 */
export function persona(o) {
  const J = {}, raiz = new THREE.Group();
  const tunica = o.tunica ?? equipo(0.62), manga = o.manga ?? tunica, pant = o.pantalon ?? liso('#5a4a36');
  J.raiz = raiz;
  J.cadera = grupo(); J.cadera.position.y = 0.36; raiz.add(J.cadera);
  for (const [k, s] of [['I', -1], ['D', 1]]) {
    const muslo = grupo(capsula(pant, 0.055, 0.17, 0.047)); muslo.position.set(0, -0.01, s * 0.062);
    const pierna = grupo(capsula(o.bota ?? liso(BOTA), 0.046, 0.15, 0.04)); pierna.position.y = -0.17;
    pierna.add(bola(o.bota ?? liso(BOTA), 0.045, 0.028, -0.165, 0, 1.45, 0.75, 0.95), malla(new THREE.CylinderGeometry(0.056, 0.05, 0.032, 12), liso('#6a4a2e'), 0, -0.03, 0), caja(liso('#1d130b'), 0.115, 0.014, 0.066, 0.024, -0.205));
    muslo.add(pierna); J.cadera.add(muslo);
    J['pierna' + k] = muslo; J['rodilla' + k] = pierna;
  }
  J.torso = grupo(); J.cadera.add(J.torso);
  const pecho = malla(new THREE.CylinderGeometry(0.118, 0.098, 0.25, 14), tunica, 0, 0.135, 0); pecho.scale.set(0.82, 1, 1.12);
  const faldon = malla(new THREE.CylinderGeometry(0.1, 0.142, 0.15, 14, 1, true), tunica, 0, -0.045, 0); faldon.scale.set(0.9, 1, 1.05);
  J.torso.add(pecho, faldon, bola(tunica, 0.115, 0, 0.255, 0, 0.84, 0.42, 1.14));
  const cinto = malla(new THREE.CylinderGeometry(0.108, 0.11, 0.04, 14), liso(CUERO), 0, 0.022, 0); cinto.scale.set(0.88, 1, 1.12); J.torso.add(cinto);
  // Hebilla, bolsita y cuchillo a la cintura; ribete al borde de la ropa y cuello.
  const ribete = malla(new THREE.CylinderGeometry(0.138, 0.146, 0.022, 14, 1, true), liso('#e3d3a4'), 0, -0.108, 0); ribete.scale.set(0.91, 1, 1.06);
  const cuello = malla(new THREE.CylinderGeometry(0.052, 0.074, 0.035, 12, 1, true), liso('#e3d3a4'), 0, 0.292, 0);
  J.torso.add(caja(metal('#cfa040'), 0.016, 0.042, 0.05, 0.096, 0.022), ribete, cuello, caja(liso('#5a3a20'), 0.05, 0.07, 0.055, 0.035, -0.055, 0.118), caja(liso('#7a5232'), 0.055, 0.026, 0.06, 0.036, 0.0, 0.118), barra(liso('#3a2716'), [-0.03, 0.03, -0.122], [-0.075, -0.1, -0.14], 0.014, 0.008));
  for (const [k, s] of [['I', -1], ['D', 1]]) {
    const brazo = grupo(capsula(manga, 0.044, 0.13, 0.038), bola(o.hombrera ?? manga, 0.056)); brazo.position.set(0, 0.245, s * 0.142);
    const ante = grupo(capsula(o.guante ?? liso(PIEL), 0.036, 0.115, 0.031), bola(o.guante ?? liso(PIEL), 0.038, 0, -0.135, 0), bola(o.guante ?? liso(PIEL), 0.015, 0.028, -0.125, -s * 0.018), malla(new THREE.CylinderGeometry(0.039, 0.043, 0.032, 12), o.guante ? liso('#4a3220') : liso('#8a6a42'), 0, -0.085, 0)); ante.position.y = -0.13;
    brazo.add(ante); J.torso.add(brazo);
    J['brazo' + k] = brazo; J['codo' + k] = ante;
    J['mano' + k] = grupo(); J['mano' + k].position.y = -0.14; ante.add(J['mano' + k]);
  }
  J.cabeza = grupo(); J.cabeza.position.y = 0.3; J.torso.add(J.cabeza);
  J.cabeza.add(cil(liso(PIEL), 0.035, 0.035, 0.06, 0, -0.02), bola(liso(PIEL), 0.085, 0.005, 0.095, 0, 0.95, 1.08, 0.92), bola(liso(PIEL), 0.018, 0.085, 0.09, 0));
  // Ojos, cejas, orejas y mejillas.
  for (const s of [-1, 1]) J.cabeza.add(bola(liso('#f4ece0'), 0.014, 0.072, 0.11, s * 0.033, 0.7, 0.9, 1), bola(liso('#1a120c'), 0.0095, 0.081, 0.11, s * 0.032), barra(liso(PELO), [0.078, 0.133, s * 0.018], [0.07, 0.13, s * 0.05], 0.0075), bola(liso('#cf9364'), 0.021, 0.0, 0.095, s * 0.081, 0.8, 1.2, 0.6), bola(liso('#d98a66'), 0.016, 0.071, 0.076, s * 0.043, 0.5, 0.8, 1));
  J.cabeza.add(barra(liso('#a8603f'), [0.082, 0.058, -0.02], [0.082, 0.058, 0.02], 0.006));
  if (o.barba) J.cabeza.add(bola(liso(PELO), 0.062, 0.03, 0.055, 0, 0.95, 0.85, 1));
  (o.gorro ?? cabello)(J.cabeza);
  o.extra?.(J);
  return J;
}
const cabello = (c) => c.add(bola(liso(PELO), 0.09, -0.012, 0.115, 0, 0.98, 0.98, 1));
const casco = (c) => { c.add(bola(metal('#a9aeb3'), 0.098, -0.005, 0.12, 0, 1, 0.98, 1), malla(new THREE.CylinderGeometry(0.102, 0.112, 0.022, 16), metal('#8c9196'), -0.003, 0.108, 0), malla(new THREE.ConeGeometry(0.02, 0.06, 8), metal(), -0.005, 0.235, 0), caja(metal('#8c9196'), 0.014, 0.07, 0.02, 0.092, 0.05)); };
const capelina = (c) => { c.add(malla(new THREE.CylinderGeometry(0.075, 0.165, 0.05, 16), metal('#a0a5aa'), 0, 0.125, 0), bola(metal('#a9aeb3'), 0.088, 0, 0.14, 0, 1, 0.8, 1)); };
const sombrero = (c) => { c.add(cabelloG(), malla(new THREE.CylinderGeometry(0.15, 0.168, 0.018, 16), mat('paja', '#d2ae62', 3, 0.5), 0, 0.14, 0), malla(new THREE.CylinderGeometry(0.068, 0.088, 0.08, 14), mat('paja', '#d2ae62', 3, 0.5), 0, 0.185, 0), malla(new THREE.CylinderGeometry(0.089, 0.091, 0.02, 14), equipo(0.7), 0, 0.158, 0)); };
const cabelloG = () => bola(liso(PELO), 0.088, -0.014, 0.1, 0);

// ---- objetos en la mano ----
const espada = () => grupo(barra(cabo(), [0, 0.03, 0], [0, -0.05, 0], 0.013), caja(metal('#8a7440'), 0.02, 0.018, 0.1, 0, 0.03), caja(hoja(), 0.034, 0.34, 0.012, 0, 0.045));
const hacha = () => grupo(barra(cabo(), [0, -0.12, 0], [0, 0.3, 0], 0.014), caja(metal('#9aa0a5'), 0.13, 0.09, 0.022, 0.055, 0.21), caja(hoja(), 0.02, 0.125, 0.014, 0.125, 0.193));
const ballesta = () => {
  const g = grupo(barra(cabo(), [-0.1, 0, 0], [0.24, 0, 0], 0.02));
  g.add(barra(cabo(), [0.2, 0, 0], [0.13, 0, 0.17], 0.013), barra(cabo(), [0.2, 0, 0], [0.13, 0, -0.17], 0.013), barra(liso('#e8dcc0'), [0.13, 0.004, 0.17], [0.04, 0.012, 0], 0.005), barra(liso('#e8dcc0'), [0.13, 0.004, -0.17], [0.04, 0.012, 0], 0.005), barra(hoja(), [0.04, 0.024, 0], [0.28, 0.024, 0], 0.008));
  return g;
};
const lanza = (L = 1.05) => grupo(barra(cabo(), [0, -L * 0.35, 0], [0, L * 0.62, 0], 0.014), malla(new THREE.ConeGeometry(0.03, 0.13, 6), hoja(), 0, L * 0.62 + 0.06, 0));
const rodela = (r = 0.135) => { const d = malla(new THREE.CylinderGeometry(r, r * 0.96, 0.028, 20), equipo(0.72)); const g = grupo(d, malla(new THREE.TorusGeometry(r, 0.013, 6, 22), metal('#9aa0a5')).rotateX(PI / 2), bola(metal(), 0.036, 0, 0.016, 0));
  // Cruz clara y remaches: de lejos el escudo se lee como escudo.
  for (const a of [0, PI / 2]) { const b = caja(liso('#efe4c4'), r * 1.8, 0.01, r * 0.26, 0, 0.012); b.rotation.y = a; g.add(b); } for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 6; g.add(bola(metal('#d8c07a'), 0.011, cos(a) * r * 0.8, 0.017, sin(a) * r * 0.8)); }
  return g; };

// ---- animaciones de a pie ----
function pararse(J, t) {
  const r = sin(t * 2 * PI);
  J.torso.position.y = r * 0.006; J.cabeza.rotation.z = r * 0.03;
  J.brazoI.rotation.z = 0.08; J.brazoD.rotation.z = 0.08 + r * 0.03; J.codoI.rotation.z = 0.25; J.codoD.rotation.z = 0.35;
  J.piernaI.rotation.z = 0.1; J.piernaD.rotation.z = -0.1; J.rodillaD.rotation.z = -0.06;
}
function caminar(J, t) {
  const a = 2 * PI * t;
  J.piernaI.rotation.z = sin(a) * 0.62; J.piernaD.rotation.z = -sin(a) * 0.62;
  J.rodillaI.rotation.z = -max(0, cos(a)) * 0.95 - 0.08; J.rodillaD.rotation.z = -max(0, -cos(a)) * 0.95 - 0.08;
  J.brazoI.rotation.z = -sin(a) * 0.55; J.brazoD.rotation.z = sin(a) * 0.55; J.codoI.rotation.z = 0.45; J.codoD.rotation.z = 0.45;
  J.cadera.position.y = 0.352 + Math.abs(cos(a)) * 0.016; J.torso.rotation.z = -0.07; J.torso.rotation.y = sin(a) * 0.12;
}
function golpear(J, t) {
  J.brazoD.rotation.z = clave(t, [[0, 0.4], [0.35, 2.75], [0.55, 0.75], [0.75, 0.45], [1, 0.4]]);
  J.codoD.rotation.z = clave(t, [[0, 0.5], [0.35, 0.9], [0.55, 0.05], [1, 0.5]]);
  J.torso.rotation.y = clave(t, [[0, 0], [0.35, -0.45], [0.55, 0.45], [1, 0]]);
  J.torso.rotation.z = clave(t, [[0, 0], [0.35, 0.12], [0.55, -0.28], [1, 0]]);
  J.piernaI.rotation.z = clave(t, [[0, 0.2], [0.55, 0.5], [1, 0.2]]); J.piernaD.rotation.z = clave(t, [[0, -0.2], [0.55, -0.42], [1, -0.2]]);
  J.rodillaI.rotation.z = clave(t, [[0, -0.1], [0.55, -0.45], [1, -0.1]]);
  J.brazoI.rotation.z = 0.7; J.codoI.rotation.z = 0.9;
}
function hachar(J, t) {
  const b = clave(t, [[0, 0.7], [0.45, 2.6], [0.65, 0.85], [0.75, 0.7], [1, 0.7]]);
  J.brazoD.rotation.z = b; J.brazoI.rotation.z = b * 0.94; J.brazoI.rotation.x = -0.42; J.brazoD.rotation.x = 0.28;
  J.codoD.rotation.z = J.codoI.rotation.z = clave(t, [[0, 0.3], [0.45, 0.75], [0.65, 0.1], [1, 0.3]]);
  J.torso.rotation.z = clave(t, [[0, -0.32], [0.45, 0.14], [0.65, -0.42], [1, -0.32]]);
  J.torso.rotation.y = clave(t, [[0, 0.1], [0.45, -0.35], [0.65, 0.25], [1, 0.1]]);
  J.piernaI.rotation.z = 0.38; J.piernaD.rotation.z = -0.32; J.rodillaI.rotation.z = -0.36; J.rodillaD.rotation.z = -0.12; J.cadera.position.y = 0.345;
}
function disparar(J, t) {
  const retro = clave(t, [[0, 0], [0.38, 0], [0.45, 1], [0.7, 0], [1, 0]]), recarga = clave(t, [[0, 0], [0.55, 0], [0.75, 1], [0.95, 0], [1, 0]]);
  J.brazoD.rotation.z = 1.25 + retro * 0.2 - recarga * 0.55; J.codoD.rotation.z = 0.45 + recarga * 0.3;
  J.brazoI.rotation.z = 1.4 + retro * 0.12 - recarga * 0.75; J.codoI.rotation.z = 0.12 + recarga * 0.9; J.brazoI.rotation.x = -0.45;
  J.torso.rotation.z = 0.02 + retro * 0.1 - recarga * 0.22; J.torso.rotation.y = 0.2;
  J.piernaI.rotation.z = 0.32; J.piernaD.rotation.z = -0.28; J.rodillaI.rotation.z = -0.2;
}
function caer(J, t) {
  const k = suave(min(1, t * 1.15));
  J.raiz.rotation.z = k * 1.52; J.raiz.position.y = k * 0.075; J.raiz.position.x = k * 0.22;
  J.brazoI.rotation.z = k * 2.2; J.brazoD.rotation.z = k * 1.1; J.brazoD.rotation.x = k * 0.9; J.brazoI.rotation.x = -k * 0.7;
  J.piernaI.rotation.z = sin(k * PI) * 0.7 + k * 0.15; J.rodillaI.rotation.z = -sin(k * PI) - k * 0.35; J.cabeza.rotation.z = k * 0.2;
}
/** Segundo golpe: un revés de costado, a la altura del pecho. */
function reves(J, t) {
  J.brazoD.rotation.z = clave(t, [[0, 0.5], [0.35, 1.35], [0.55, 1.45], [0.8, 0.9], [1, 0.5]]);
  J.brazoD.rotation.x = clave(t, [[0, 0], [0.35, -1.25], [0.55, 0.75], [0.8, 0.4], [1, 0]]);
  J.codoD.rotation.z = clave(t, [[0, 0.5], [0.35, 1.1], [0.55, 0.05], [1, 0.5]]);
  J.torso.rotation.y = clave(t, [[0, 0], [0.35, 0.75], [0.55, -0.7], [0.8, -0.35], [1, 0]]);
  J.torso.rotation.z = clave(t, [[0, 0], [0.55, -0.16], [1, 0]]);
  J.piernaD.rotation.z = clave(t, [[0, 0.1], [0.55, 0.48], [1, 0.1]]); J.piernaI.rotation.z = clave(t, [[0, -0.1], [0.55, -0.4], [1, -0.1]]);
  J.rodillaD.rotation.z = clave(t, [[0, -0.1], [0.55, -0.4], [1, -0.1]]);
  J.brazoI.rotation.z = 0.9; J.codoI.rotation.z = 1.05;
}
/** Segunda caída: se le aflojan las rodillas y queda boca abajo. */
function doblarse(J, t) {
  const a = suave(min(1, t * 1.9)), b = suave(max(0, min(1, (t - 0.42) * 2)));
  J.raiz.position.y = -a * 0.17 * (1 - b) + b * 0.06; J.raiz.rotation.z = -b * 1.5; J.raiz.position.x = -b * 0.24;
  J.piernaI.rotation.z = a * 0.55 * (1 - b) - b * 0.12; J.piernaD.rotation.z = a * 0.35 * (1 - b) + b * 0.2;
  J.rodillaI.rotation.z = -a * 1.5 * (1 - b) - b * 0.25; J.rodillaD.rotation.z = -a * 1.35 * (1 - b) - b * 0.1;
  J.torso.rotation.z = -a * 0.35 * (1 - b); J.cabeza.rotation.z = -a * 0.35;
  J.brazoI.rotation.z = a * 0.5 + b * 1.7; J.brazoD.rotation.z = a * 0.3 + b * 2.3; J.brazoD.rotation.x = b * 0.5; J.brazoI.rotation.x = -b * 0.6;
}
const A_PIE = { quieto: [4, pararse], caminar: [8, caminar], atacar: [8, golpear], morir: [6, caer] };

// ---- caballo ----
function caballo(J, pelaje = '#7a4a28') {
  const m = liso(pelaje, 0.7), crin = liso('#2a1a10'), g = grupo();
  J.caballo = g; g.position.y = 0.5;
  g.add(bola(m, 0.165, -0.16, 0, 0, 1.25, 1.02, 0.86), bola(m, 0.16, 0.16, 0.01, 0, 1.15, 1.06, 0.84), bola(m, 0.15, 0, -0.01, 0, 1.5, 0.98, 0.84));
  J.cuello = grupo(barra(m, [0, 0, 0], [0.17, 0.27, 0], 0.105, 0.066, 12), bola(m, 0.072, 0.18, 0.28, 0), barra(m, [0.17, 0.29, 0], [0.34, 0.19, 0], 0.066, 0.042, 10), bola(m, 0.045, 0.345, 0.187, 0));
  for (const s of [-1, 1]) J.cuello.add(malla(new THREE.ConeGeometry(0.022, 0.07, 6), m, 0.16, 0.37, s * 0.035), bola(liso('#120b06'), 0.012, 0.225, 0.285, s * 0.055));
  for (let i = 0; i < 6; i++) J.cuello.add(bola(crin, 0.04, -0.045 + i * 0.036, 0.09 + i * 0.05, 0, 0.8, 1.1, 0.5));
  J.cuello.add(barra(liso(CUERO), [0.27, 0.25, 0.055], [-0.05, 0.12, 0.09], 0.007), barra(liso(CUERO), [0.27, 0.25, -0.055], [-0.05, 0.12, -0.09], 0.007), malla(new THREE.TorusGeometry(0.056, 0.009, 5, 14), liso(CUERO), 0.28, 0.226, 0).rotateY(PI / 2));
  J.cuello.position.set(0.24, 0.06, 0); g.add(J.cuello);
  J.cola = grupo(barra(crin, [0, 0, 0], [-0.09, -0.12, 0], 0.03, 0.04), barra(crin, [-0.09, -0.12, 0], [-0.11, -0.32, 0], 0.04, 0.012)); J.cola.position.set(-0.35, 0.06, 0); g.add(J.cola);
  J.patas = [];
  for (const [x, z] of [[0.21, 0.075], [0.21, -0.075], [-0.24, 0.075], [-0.24, -0.075]]) {
    const muslo = grupo(capsula(m, 0.056, 0.22, 0.036)); muslo.position.set(x, -0.08, z);
    const cana = grupo(capsula(liso('#4a2c17'), 0.031, 0.17, 0.025), cil(liso('#1a120c'), 0.036, 0.028, 0.045, 0.004, -0.21)); cana.position.y = -0.22;
    muslo.add(cana); g.add(muslo); J.patas.push([muslo, cana]);
  }
  // Manta y montura.
  const manta = malla(new THREE.CylinderGeometry(0.172, 0.182, 0.34, 18, 1, true, -1.75, 3.5), equipo(0.68)); manta.rotation.z = PI / 2; manta.rotation.x = 0; manta.scale.set(1, 1, 0.94); manta.position.set(-0.02, -0.005, 0);
  // Ribete de la manta, silla con pomo, cincha, pretal con borlas, alforjas y estribos.
  for (const x of [-0.185, 0.145]) { const b = malla(new THREE.CylinderGeometry(0.178, 0.187, 0.022, 18, 1, true, -1.75, 3.5), liso('#ead9a6')); b.rotation.z = PI / 2; b.scale.set(1, 1, 0.94); b.position.set(x, -0.005, 0); g.add(b); }
  g.add(manta, bola(liso(CUERO), 0.09, -0.02, 0.15, 0, 1.3, 0.5, 1), bola(liso('#4a2e1a'), 0.032, 0.085, 0.2, 0), bola(liso('#4a2e1a'), 0.07, -0.13, 0.185, 0, 0.4, 0.7, 1));
  const pretal = malla(new THREE.TorusGeometry(0.152, 0.014, 6, 22), liso('#4a2e1a'), 0.255, 0.02, 0); pretal.rotation.set(0, PI / 2, 0); pretal.scale.set(0.86, 1, 1); g.add(pretal);
  for (const s of [-1, 1]) { g.add(caja(liso('#7a5232'), 0.13, 0.12, 0.05, -0.27, -0.05, s * 0.15), caja(liso('#5a3a20'), 0.135, 0.035, 0.056, -0.27, 0.045, s * 0.15), barra(liso('#4a2e1a'), [0.0, 0.08, s * 0.16], [0.03, -0.19, s * 0.185], 0.008), bola(metal(), 0.024, 0.032, -0.2, s * 0.186, 1.2, 0.5, 1)); for (let i = 0; i < 2; i++) g.add(bola(equipo(0.9), 0.024, 0.33 - i * 0.03, -0.05 + i * 0.09, s * (0.075 + i * 0.045), 1, 1.35, 1)); }
  // Lista blanca en la frente y medias blancas en las patas de atrás.
  J.cuello.add(barra(liso('#ece2cf'), [0.215, 0.32, 0], [0.33, 0.232, 0], 0.017, 0.012)); for (const p of J.patas.slice(2)) p[1].add(cil(liso('#ece2cf'), 0.031, 0.029, 0.055, 0, -0.17));
  J.raiz.add(g);
  J.cadera.position.set(-0.02, 0.7, 0);
  for (const [k, s] of [['I', -1], ['D', 1]]) { J['pierna' + k].rotation.set(s * -0.62, 0, 0.75); J['rodilla' + k].rotation.z = -1.0; }
}
const galope = (J, t, k = 1) => {
  const a = 2 * PI * t, fase = [0, 0.12, 0.55, 0.67];
  J.patas.forEach(([m, c], i) => { const b = a + fase[i] * 2 * PI; m.rotation.z = sin(b) * 0.75 * k; c.rotation.z = (i < 2 ? -1 : -0.7) * max(0, cos(b)) * 1.25 * k; });
  J.caballo.position.y = 0.5 + sin(a) * 0.03 * k; J.caballo.rotation.z = sin(a + 0.6) * 0.07 * k;
  J.cuello.rotation.z = -sin(a) * 0.12 * k; J.cola.rotation.z = -0.35 * k + sin(a) * 0.2 * k;
  J.cadera.position.y = 0.7 + sin(a) * 0.035 * k; J.torso.rotation.z = -0.12 * k;
};
const montado = {
  quieto: [4, (J, t) => { galope(J, t, 0); J.cuello.rotation.z = -0.05 + sin(2 * PI * t) * 0.05; J.cola.rotation.z = sin(2 * PI * t) * 0.15; J.brazoD.rotation.z = 0.5; J.codoD.rotation.z = 0.8; J.brazoI.rotation.z = 0.55; J.codoI.rotation.z = 0.7; }],
  caminar: [8, (J, t) => { galope(J, t); J.brazoD.rotation.z = 0.55; J.codoD.rotation.z = 0.8; J.brazoI.rotation.z = 0.7; J.codoI.rotation.z = 0.6; }],
  atacar: [8, (J, t) => {
    galope(J, 0, 0); J.caballo.rotation.z = clave(t, [[0, 0], [0.4, 0.13], [0.6, -0.04], [1, 0]]); J.patas[0][0].rotation.z = clave(t, [[0, 0], [0.4, 0.8], [0.6, 0], [1, 0]]); J.patas[0][1].rotation.z = clave(t, [[0, 0], [0.4, -1.2], [0.6, 0], [1, 0]]);
    J.brazoD.rotation.z = clave(t, [[0, 0.5], [0.38, 2.9], [0.58, 0.7], [1, 0.5]]); J.brazoD.rotation.x = 0.35; J.codoD.rotation.z = clave(t, [[0, 0.7], [0.38, 0.7], [0.58, 0], [1, 0.7]]);
    J.torso.rotation.y = clave(t, [[0, 0], [0.38, -0.4], [0.58, 0.45], [1, 0]]); J.torso.rotation.z = clave(t, [[0, 0], [0.38, 0.1], [0.58, -0.35], [1, 0]]); J.brazoI.rotation.z = 0.6; J.codoI.rotation.z = 0.7;
  }],
  morir: [6, (J, t) => { const k = suave(min(1, t * 1.15)); galope(J, 0, 0); J.raiz.rotation.x = -k * 1.5; J.raiz.position.y = k * 0.13; J.raiz.position.z = -k * 0.2; J.patas.forEach(([m, c], i) => { m.rotation.z = (i < 2 ? 0.5 : -0.4) * k; c.rotation.z = -0.8 * k; }); J.cuello.rotation.z = -0.5 * k; J.brazoD.rotation.z = 2 * k; J.torso.rotation.z = -0.4 * k; }],
};

const malla_ = () => mat('tela', '#8f959b', 5, 1.5);


// ---- oficios del trabajador ----
const pico = () => grupo(barra(cabo(), [0, -0.12, 0], [0, 0.32, 0], 0.014), barra(metal('#9aa0a5'), [-0.15, 0.24, 0], [0, 0.3, 0], 0.008, 0.02), barra(metal('#9aa0a5'), [0.16, 0.22, 0], [0, 0.3, 0], 0.008, 0.02));
const martillo = () => grupo(barra(cabo(), [0, -0.08, 0], [0, 0.2, 0], 0.014), caja(metal('#8a8f94'), 0.13, 0.065, 0.065, 0.015, 0.18));
const azada = () => grupo(barra(cabo(), [0, -0.3, 0], [0, 0.42, 0], 0.013), caja(metal('#9aa0a5'), 0.11, 0.02, 0.09, 0.05, 0.4));
function martillar(J, t) {
  const b = clave(t, [[0, 0.8], [0.4, 2.2], [0.55, 0.95], [1, 0.8]]);
  J.brazoD.rotation.z = b; J.codoD.rotation.z = clave(t, [[0, 0.5], [0.4, 1.1], [0.55, 0.15], [1, 0.5]]); J.brazoI.rotation.z = 0.95; J.codoI.rotation.z = 0.5;
  J.torso.rotation.z = clave(t, [[0, -0.2], [0.4, -0.05], [0.55, -0.3], [1, -0.2]]); J.torso.rotation.y = clave(t, [[0, 0], [0.4, -0.25], [0.55, 0.2], [1, 0]]);
  J.piernaI.rotation.z = 0.3; J.piernaD.rotation.z = -0.25; J.rodillaI.rotation.z = -0.3;
}
function carpir(J, t) {
  const b = clave(t, [[0, 1.0], [0.45, 1.75], [0.7, 0.85], [1, 1.0]]);
  J.brazoD.rotation.z = b; J.brazoI.rotation.z = b + 0.15; J.brazoI.rotation.x = -0.35; J.brazoD.rotation.x = 0.25; J.codoD.rotation.z = J.codoI.rotation.z = 0.35;
  J.torso.rotation.z = clave(t, [[0, -0.55], [0.45, -0.25], [0.7, -0.68], [1, -0.55]]); J.cabeza.rotation.z = -0.1;
  J.piernaI.rotation.z = 0.42; J.piernaD.rotation.z = -0.2; J.rodillaI.rotation.z = -0.4;
}
function acarrear(J, t) { caminar(J, t); J.torso.rotation.z = -0.22; J.torso.rotation.y *= 0.4; J.brazoD.rotation.set(0.25, 0, 2.5); J.codoD.rotation.z = 1.1; J.brazoI.rotation.z = J.brazoI.rotation.z * 0.5; }
function estocada(J, t) {
  const e = clave(t, [[0, 0], [0.35, -0.8], [0.52, 1], [0.75, 0.3], [1, 0]]);
  J.brazoD.rotation.z = 0.75 + e * 0.5; J.codoD.rotation.z = 0.75 - e * 0.6; J.brazoI.rotation.z = 0.7; J.codoI.rotation.z = 0.9;
  J.torso.rotation.y = 0.1 + e * 0.35; J.torso.rotation.z = -0.1 - max(0, e) * 0.22; J.raiz.position.x = max(0, e) * 0.05;
  J.piernaI.rotation.z = 0.3 + max(0, e) * 0.25; J.piernaD.rotation.z = -0.3 - max(0, e) * 0.15; J.rodillaI.rotation.z = -0.25 - max(0, e) * 0.2;
}
function curar(J, t) {
  const r = sin(t * 2 * PI);
  J.brazoD.rotation.z = 1.25 + r * 0.16; J.codoD.rotation.z = 0.5; J.brazoI.rotation.z = 1.2 - r * 0.16; J.codoI.rotation.z = 0.5; J.brazoI.rotation.x = -0.3; J.brazoD.rotation.x = 0.3;
  J.torso.rotation.z = -0.24; J.piernaI.rotation.z = 0.25; J.piernaD.rotation.z = -0.2; J.rodillaI.rotation.z = -0.2;
}
// La lanza queda parada o apuntando según lo que hace el brazo.
const conLanza = (f, inc) => (J, t) => { f(J, t); J.lanza.rotation.z = inc(t) - J.brazoD.rotation.z - J.codoD.rotation.z - J.torso.rotation.z; };

// ---- máquinas y carros ----
const madera = () => mat('tablas', '#8a6238', 2, 1.2), vigaM = () => mat('tablas', '#5b3d22', 2, 1.2);
function rueda(r, x, z) {
  const g = grupo(malla(new THREE.TorusGeometry(r, r * 0.13, 8, 22), vigaM()), cil(metal('#6f7378'), 0.035, 0.035, 0.07).rotateX(PI / 2));
  for (let i = 0; i < 4; i++) { const a = i * PI / 4; g.add(barra(madera(), [cos(a) * r, sin(a) * r, 0], [-cos(a) * r, -sin(a) * r, 0], 0.017)); }
  g.position.set(x, r + 0.01, z); return g;
}
const rodar = (J, t) => J.ruedas.forEach((r) => { r.rotation.z = -t * PI / 2; });
function desarmar(J, t) { const k = suave(t); J.raiz.position.y = -k * 0.12; J.raiz.rotation.x = k * 0.32; J.raiz.rotation.z = -k * 0.14; J.ruedas.forEach((r, i) => { r.rotation.x = k * (i % 2 ? 1.2 : -1.0); r.position.y = r.position.y * (1 - k * 0.55); }); if (J.techo) { J.techo.rotation.x = k * 0.5; J.techo.position.y = -k * 0.22; } if (J.artillero) { J.artillero.rotation.z = k * 1.5; J.artillero.position.y = k * 0.08; } }
function ariete() {
  const raiz = grupo(), J = { raiz, ruedas: [] }, cu = mat('tela', '#7a5a3a', 1.5, 1.2);
  for (const x of [-0.4, 0.4]) for (const z of [-0.29, 0.29]) { const r = rueda(0.14, x, z); J.ruedas.push(r); raiz.add(r); }
  for (const z of [-0.24, 0.24]) { raiz.add(caja(vigaM(), 1.25, 0.08, 0.07, 0, 0.17, z)); for (const x of [-0.52, 0, 0.52]) raiz.add(barra(vigaM(), [x, 0.2, z], [x, 0.62, z], 0.026)); }
  J.techo = grupo();
  for (const s of [-1, 1]) { const m = grupo(); for (let i = 0; i < 5; i++) { const a = -0.68 + i * 0.27; m.add(poli_(i % 2 ? cu : equipo(0.6), [[a, 0.92, 0], [a + 0.275, 0.92, 0], [a + 0.275, 0.56, s * 0.42], [a, 0.56, s * 0.42]], s)); } J.techo.add(m, barra(vigaM(), [-0.68, 0.56, s * 0.42], [0.67, 0.56, s * 0.42], 0.022)); }
  J.techo.add(barra(vigaM(), [-0.7, 0.93, 0], [0.7, 0.93, 0], 0.03)); raiz.add(J.techo);
  // Cabeza de carnero en la punta, clavos en el techo y un banderín atrás.
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) J.techo.add(bola(metal('#8a8f94'), 0.014, -0.6 + i * 0.24, 0.6, s * 0.405)); }
  J.techo.add(barra(vigaM(), [-0.68, 0.9, 0], [-0.68, 1.22, 0], 0.013), poli_(equipo(0.95), [[-0.68, 1.21, 0], [-0.92, 1.16, 0.03], [-0.92, 1.08, 0.03], [-0.68, 1.03, 0]], 1));
  J.tronco = grupo(...[-1, 1].flatMap((s) => [0, 1, 2, 3, 4].map((i) => { const a = i * 0.75; return bola(metal('#c9b27a'), 0.03 - i * 0.003, 0.8 - sin(a) * 0.075, 0.42 + cos(a) * 0.075 - 0.02, s * (0.085 + i * 0.012)); })), barra(madera(), [-0.62, 0.38, 0], [0.74, 0.38, 0], 0.075, 0.085, 12), barra(metal('#6f7378'), [0.7, 0.38, 0], [0.92, 0.38, 0], 0.1, 0.045, 12), malla(new THREE.TorusGeometry(0.088, 0.018, 6, 16), metal('#6f7378'), 0.45, 0.38, 0).rotateY(PI / 2));
  for (const x of [-0.36, 0.3]) J.tronco.add(barra(liso('#d9cda8'), [x, 0.42, 0], [x, 0.86, 0], 0.01));
  raiz.add(J.tronco); return J;
}
const poli_ = (m, p, s) => { const g = new THREE.BufferGeometry(), k = s > 0 ? [0, 3, 2, 0, 2, 1] : [0, 1, 2, 0, 2, 3]; g.setAttribute('position', new THREE.Float32BufferAttribute(k.flatMap((i) => p[i]), 3)); g.computeVertexNormals(); return malla(g, m); };
function canon() {
  const raiz = grupo(), J = { raiz, ruedas: [] }, br = metal('#9a7a3a');
  J.pieza = grupo(); raiz.add(J.pieza);
  for (const z of [-0.2, 0.2]) { const r = rueda(0.2, 0.12, z); J.ruedas.push(r); J.pieza.add(r); J.pieza.add(caja(madera(), 0.5, 0.1, 0.05, 0.02, 0.2, z * 0.55), barra(madera(), [-0.18, 0.24, z * 0.55], [-0.62, 0.05, z * 0.4], 0.035)); }
  J.pieza.add(barra(br, [-0.2, 0.32, 0], [0.5, 0.41, 0], 0.092, 0.068, 18), bola(br, 0.09, -0.21, 0.32, 0), bola(br, 0.03, -0.31, 0.305, 0), caja(equipo(0.65), 0.2, 0.05, 0.27, 0.02, 0.24, 0));
  for (const t of [0.02, 0.5, 1]) { const o = malla(new THREE.TorusGeometry(0.09 - t * 0.014, 0.014, 6, 18), br, -0.2 + 0.7 * t, 0.32 + 0.09 * t, 0); o.rotation.set(0, PI / 2, 0); J.pieza.add(o); }
  for (let i = 0; i < 4; i++) raiz.add(bola(metal('#4a4d50'), 0.045, -0.35 + (i % 2) * 0.09, i > 1 ? 0.11 : 0.045, 0.36 + (i > 1 ? 0.02 : 0)));
  const P = persona({ tunica: mat('tela', '#6d5a3c', 3, 0.8), manga: equipo(0.6), pantalon: liso('#4e4030'), gorro: capelina, barba: true, extra: (K) => { const a = grupo(barra(cabo(), [0, -0.3, 0], [0, 0.42, 0], 0.012), bola(liso('#e8dcc0'), 0.035, 0, 0.42, 0)); a.rotation.z = -PI / 2 + 0.6; K.manoD.add(a); } });
  J.artillero = P.raiz; P.raiz.position.set(-0.5, 0, -0.32); raiz.add(P.raiz); J.P = P; return J;
}
function carreta() {
  const raiz = grupo(), J = persona({ tunica: mat('tela', '#a88a5a', 3, 0.5), manga: equipo(0.62), pantalon: liso('#5a4a36'), gorro: sombrero, barba: true });
  const persona_ = J.raiz, J2 = { raiz, ruedas: [], P: J }; persona_.position.set(0.08, 0.26, 0); persona_.scale.setScalar(0.92); raiz.add(persona_);
  // Mula: un caballo más chico y gris.
  const M = { raiz: grupo(), cadera: grupo(), piernaI: grupo(), piernaD: grupo(), rodillaI: grupo(), rodillaD: grupo(), torso: grupo() }; caballo(M, '#7d7266'); M.raiz.scale.setScalar(0.82); M.raiz.position.set(0.72, 0, 0); raiz.add(M.raiz); J2.mula = M;
  for (const z of [-0.33, 0.33]) { const r = rueda(0.23, -0.42, z); J2.ruedas.push(r); raiz.add(r); raiz.add(barra(vigaM(), [-0.05, 0.3, z * 0.55], [0.95, 0.4, z * 0.42], 0.018)); }
  raiz.add(caja(madera(), 0.85, 0.05, 0.52, -0.42, 0.27, 0), caja(madera(), 0.85, 0.15, 0.03, -0.42, 0.3, 0.26), caja(madera(), 0.85, 0.15, 0.03, -0.42, 0.3, -0.26), caja(madera(), 0.03, 0.15, 0.52, -0.84, 0.3, 0));
  const sc = mat('tela', '#c2a878', 2, 0.6);
  for (const [x, y, z] of [[-0.65, 0.4, 0.1], [-0.65, 0.4, -0.12], [-0.42, 0.4, 0.12], [-0.5, 0.53, 0]]) raiz.add(bola(sc, 0.12, x, y, z, 1.05, 0.85, 0.95));
  raiz.add(caja(vigaM(), 0.18, 0.16, 0.18, -0.26, 0.32, -0.12), poli_(equipo(0.7), [[-0.88, 0.62, -0.28], [-0.6, 0.64, -0.28], [-0.6, 0.64, 0.28], [-0.88, 0.62, 0.28]].map(([a, b, c]) => [a, b - 0.06, c]), 1));
  return J2;
}
const sentado = (P) => { P.piernaI.rotation.z = P.piernaD.rotation.z = 1.35; P.rodillaI.rotation.z = P.rodillaD.rotation.z = -1.25; P.brazoI.rotation.z = P.brazoD.rotation.z = 0.8; P.codoI.rotation.z = P.codoD.rotation.z = 0.5; };

// ---- ropa y armas de las tropas mejoradas y propias ----
const oro = () => metal('#d2a23a'), acero = () => metal('#b4babf'), negro = () => liso('#26231f'), cuero = () => liso(CUERO);
const tubo = (m, r0, r1, h, y, sx = 0.86, sz = 1.13) => { const o = malla(new THREE.CylinderGeometry(r0, r1, h, 16, 1, true), m, 0, y, 0); o.scale.set(sx, 1, sz); return o; };
/** Coraza de metal sobre el pecho. */
const coraza = (m = acero()) => { const o = malla(new THREE.CylinderGeometry(0.128, 0.112, 0.21, 16), m, 0.004, 0.155, 0); o.scale.set(0.9, 1, 1.12); return grupo(o, bola(m, 0.118, 0.006, 0.25, 0, 0.88, 0.4, 1.1), barra(oro(), [0.112, 0.06, 0], [0.112, 0.25, 0], 0.008)); };
/** Casaca larga de color, con correas cruzadas blancas. */
const casaca = (luz = 0.68) => grupo(tubo(equipo(luz), 0.126, 0.108, 0.22, 0.15), tubo(equipo(luz), 0.108, 0.17, 0.2, -0.07, 0.92, 1.07));
const correas = (m = liso('#efe8d6')) => grupo(barra(m, [0.092, 0.03, 0.11], [0.08, 0.27, -0.1], 0.013), barra(m, [0.092, 0.03, -0.11], [0.08, 0.27, 0.1], 0.013));
const mochila = (c = '#7a5a3a') => grupo(caja(liso(c), 0.1, 0.19, 0.19, -0.155, 0.08, 0), barra(liso('#b8a47c'), [-0.155, 0.31, -0.11], [-0.155, 0.31, 0.11], 0.04));
const capa = (luz = 0.62, L = 0.36) => poli_(equipo(luz), [[-0.1, 0.27, -0.13], [-0.1, 0.27, 0.13], [-0.24, 0.27 - L, 0.18], [-0.24, 0.27 - L, -0.18]], 1);
const pluma = (m, x, y, z, k = 1) => { const g = grupo(); for (let i = 0; i < 5; i++) g.add(bola(m, 0.03 * k, x - i * 0.03 * k, y + (0.07 - (i - 2) ** 2 * 0.013) * k, z, 1.3, 0.9, 0.8)); return g; };
const morrion = (c) => c.add(cabelloG(), bola(acero(), 0.096, 0, 0.13, 0, 1, 0.95, 1), malla(new THREE.CylinderGeometry(0.1, 0.155, 0.03, 18), acero(), 0, 0.105, 0), caja(acero(), 0.17, 0.09, 0.02, 0, 0.18, 0), pluma(equipo(0.85), -0.05, 0.22, 0));
const nasal = (c) => { casco(c); c.add(caja(equipo(0.8), 0.2, 0.03, 0.205, -0.005, 0.12, 0)); };
const tricornio = (c) => c.add(cabelloG(), bola(liso('#e8e2d2'), 0.03, -0.1, 0.04, 0), malla(new THREE.CylinderGeometry(0.16, 0.155, 0.05, 3), negro(), 0, 0.155, 0), bola(negro(), 0.088, 0, 0.17, 0, 1, 0.7, 1), malla(new THREE.CylinderGeometry(0.163, 0.163, 0.012, 3), oro(), 0, 0.182, 0), bola(equipo(0.95), 0.026, 0.05, 0.17, 0.09));
const pelo = (c) => c.add(malla(new THREE.CylinderGeometry(0.105, 0.1, 0.2, 16), negro(), 0, 0.2, 0), bola(negro(), 0.105, 0, 0.3, 0, 1, 0.55, 1), caja(oro(), 0.012, 0.09, 0.09, 0.1, 0.12, 0), pluma(equipo(0.95), 0.02, 0.3, 0.1, 0.9));
const chaco = (c) => c.add(cabelloG(), malla(new THREE.CylinderGeometry(0.108, 0.092, 0.17, 16), negro(), 0, 0.195, 0), malla(new THREE.CylinderGeometry(0.11, 0.11, 0.018, 16), equipo(0.85), 0, 0.275, 0), caja(negro(), 0.08, 0.012, 0.13, 0.11, 0.105, 0), bola(oro(), 0.028, 0.1, 0.19, 0), cil(equipo(0.95), 0.022, 0.03, 0.11, 0.05, 0.27, 0));
const mitra = (c) => c.add(cabelloG(), malla(new THREE.ConeGeometry(0.115, 0.3, 14), equipo(0.72), -0.01, 0.255, 0), malla(new THREE.CylinderGeometry(0.106, 0.103, 0.055, 16), oro(), 0, 0.125, 0), caja(oro(), 0.015, 0.09, 0.07, 0.075, 0.16, 0), bola(liso('#efe8d6'), 0.03, -0.01, 0.41, 0));
const boina = (luz = 0.75) => (c) => c.add(cabelloG(), malla(new THREE.CylinderGeometry(0.128, 0.095, 0.05, 18), equipo(luz), -0.02, 0.16, 0.015), bola(equipo(luz), 0.1, -0.025, 0.175, 0.015, 1.15, 0.32, 1.15));
const gorra = (c) => c.add(cabelloG(), bola(mat('tela', '#55504a', 3, 0.6), 0.112, -0.02, 0.15, 0, 1.05, 0.5, 1.08), caja(liso('#3a3632'), 0.09, 0.014, 0.13, 0.1, 0.125, 0));
const aludo = (c) => c.add(cabelloG(), malla(new THREE.CylinderGeometry(0.185, 0.195, 0.018, 18), liso('#4a3222'), 0, 0.14, 0), malla(new THREE.CylinderGeometry(0.078, 0.095, 0.1, 14), liso('#4a3222'), 0, 0.19, 0), malla(new THREE.CylinderGeometry(0.098, 0.098, 0.022, 14), equipo(0.9), 0, 0.16, 0), pluma(liso('#efe8d6'), -0.05, 0.2, 0.09, 1.5));
const yelmo = (c) => c.add(malla(new THREE.CylinderGeometry(0.1, 0.106, 0.17, 16), acero(), 0, 0.105, 0), bola(acero(), 0.1, 0, 0.185, 0, 1, 0.55, 1), caja(negro(), 0.02, 0.018, 0.15, 0.1, 0.115, 0), caja(oro(), 0.022, 0.14, 0.022, 0.1, 0.03, 0), pluma(equipo(0.95), 0.0, 0.24, 0, 1.3));
const crestado = (c) => c.add(bola(oro(), 0.1, 0, 0.125, 0, 1, 1, 1), malla(new THREE.CylinderGeometry(0.104, 0.112, 0.022, 16), acero(), 0, 0.105, 0), caja(oro(), 0.18, 0.06, 0.022, 0, 0.2, 0), ...[0, 1, 2, 3, 4].map((i) => bola(equipo(0.95), 0.036, 0.05 - i * 0.05, 0.27 - i * i * 0.012, 0, 1.2, 1, 0.8)));
const chapska = (c) => c.add(cabelloG(), cil(negro(), 0.09, 0.07, 0.1, 0, 0.12, 0), caja(equipo(0.82), 0.17, 0.05, 0.17, 0, 0.215, 0), caja(oro(), 0.175, 0.014, 0.175, 0, 0.212, 0), pluma(liso('#efe8d6'), 0.02, 0.25, 0.07));
const capucha = (c) => c.add(bola(mat('tela', '#8f7a52', 3, 0.6), 0.105, -0.02, 0.105, 0, 1, 1.05, 1.05), malla(new THREE.ConeGeometry(0.06, 0.12, 10), mat('tela', '#8f7a52', 3, 0.6), -0.1, 0.16, 0));
const fusil = (bayoneta = 0) => { const g = grupo(barra(cabo(), [-0.2, -0.035, 0], [-0.02, 0, 0], 0.028, 0.02), barra(cabo(), [-0.02, 0, 0], [0.3, 0.004, 0], 0.017), barra(metal('#7d858b'), [0, 0.018, 0], [0.44, 0.018, 0], 0.011)); if (bayoneta) g.add(barra(hoja(), [0.44, 0.012, 0], [0.44 + bayoneta, 0.012, 0], 0.012, 0.003)); return g; };
const sable = (k = 1) => grupo(barra(cabo(), [0, 0.03, 0], [0, -0.05, 0], 0.014), malla(new THREE.TorusGeometry(0.045, 0.009, 6, 12), oro(), 0.02, -0.005, 0), barra(hoja(), [0, 0.045, 0], [0.012, 0.2 * k, 0], 0.017, 0.016), barra(hoja(), [0.012, 0.2 * k, 0], [-0.03, 0.4 * k, 0], 0.016, 0.004));
const alabarda = () => grupo(barra(cabo(), [0, -0.42, 0], [0, 0.72, 0], 0.015), malla(new THREE.ConeGeometry(0.024, 0.2, 6), hoja(), 0, 0.82, 0), caja(hoja(), 0.15, 0.17, 0.016, 0.085, 0.54), caja(metal('#9aa0a5'), 0.09, 0.05, 0.016, -0.06, 0.6), bola(equipo(0.9), 0.035, 0, 0.5, 0, 1, 1.4, 1));
const mandoble = () => grupo(barra(cabo(), [0, 0.02, 0], [0, -0.2, 0], 0.016), bola(oro(), 0.028, 0, -0.22, 0), caja(oro(), 0.03, 0.025, 0.22, 0, 0.03), caja(hoja(), 0.055, 0.62, 0.014, 0, 0.05), malla(new THREE.ConeGeometry(0.028, 0.08, 4), hoja(), 0, 0.7, 0));
const maza = () => grupo(barra(cabo(), [0, -0.16, 0], [0, 0.36, 0], 0.017), caja(metal('#6d7378'), 0.2, 0.12, 0.12, 0, 0.32), caja(oro(), 0.03, 0.125, 0.125, 0, 0.318));
const arco = () => { const g = grupo(), P = []; for (let i = 0; i <= 8; i++) { const a = -1 + i / 4; P.push([a * 0.27, -0.09 * (1 - a * a) - 0.0, 0]); } for (let i = 0; i < 8; i++) g.add(barra(cabo(), P[i], P[i + 1], 0.013)); g.add(barra(liso('#e8dcc0'), P[0], [0, 0.11, 0], 0.004), barra(liso('#e8dcc0'), P[8], [0, 0.11, 0], 0.004), barra(cabo(), [0, 0.12, 0], [0, -0.2, 0], 0.007), malla(new THREE.ConeGeometry(0.016, 0.05, 6), hoja(), 0, -0.22, 0).rotateX(PI)); return g; };
const honda = () => grupo(barra(liso('#c9b48a'), [0, 0, 0], [0.03, 0.26, 0.02], 0.007), barra(liso('#c9b48a'), [0, 0, 0], [0.05, 0.26, -0.02], 0.007), bola(cuero(), 0.036, 0.04, 0.28, 0), bola(liso('#8b8272'), 0.03, 0.045, 0.3, 0));
const paves = () => grupo(caja(equipo(0.75), 0.34, 0.52, 0.035, 0, -0.26), caja(acero(), 0.36, 0.035, 0.045, 0, 0.25), caja(acero(), 0.36, 0.035, 0.045, 0, -0.28), caja(acero(), 0.03, 0.55, 0.045, 0.17, -0.27), caja(acero(), 0.03, 0.55, 0.045, -0.17, -0.27), malla(new THREE.TorusGeometry(0.06, 0.018, 8, 16), oro(), 0, 0.06, 0.025), barra(oro(), [0, 0, 0.025], [0, -0.14, 0.025], 0.014));
const cometa = () => grupo(caja(equipo(0.75), 0.25, 0.26, 0.03, 0, -0.08), poli_(equipo(0.75), [[-0.125, -0.08, 0.012], [0.125, -0.08, 0.012], [0.01, -0.3, 0.012], [-0.01, -0.3, 0.012]], -1), caja(acero(), 0.27, 0.022, 0.036, 0, 0.17), caja(liso('#efe4c4'), 0.05, 0.38, 0.034, 0, -0.2), caja(liso('#efe4c4'), 0.24, 0.05, 0.034, 0, 0.03), bola(oro(), 0.036, 0, 0.055, 0.02));
const enMano = (J, o, giro) => { o.rotation.z = -PI / 2 + giro; J.manoD.add(o); return o; };
const enCodo = (J, o, y = -0.06) => { o.rotation.set(0, PI, 0); o.position.set(0.01, y, -0.06); J.codoI.add(o); };
const PASOS = { quieto: A_PIE.quieto, caminar: A_PIE.caminar, morir: A_PIE.morir };
const A_LANZA = (golpe = estocada) => ({ quieto: [4, conLanza(pararse, () => 0.05)], caminar: [8, conLanza(caminar, () => -0.35)], atacar: [8, conLanza(golpe, golpe === estocada ? () => -PI / 2 + 0.12 : (t) => clave(t, [[0, -0.4], [0.35, 0.35], [0.55, -PI / 2 - 0.15], [1, -0.4]]))], morir: [6, conLanza(caer, (t) => -0.4 - t * 0.6)] });
const A_CABALLO_LANZA = { quieto: [4, conLanza(montado.quieto[1], () => 0.05)], caminar: [8, conLanza(montado.caminar[1], () => -0.3)], atacar: [8, conLanza(montado.atacar[1], (t) => clave(t, [[0, -0.9], [0.38, -1.2], [0.58, -1.75], [1, -0.9]]))], morir: [6, conLanza(montado.morir[1], () => -0.8)] };
function organo() {
  const raiz = grupo(), J = { raiz, ruedas: [] }, br = metal('#c08a4a'), hierro_ = metal('#5e656b');
  J.pieza = grupo(); raiz.add(J.pieza);
  for (const z of [-0.26, 0.26]) { const r = rueda(0.2, 0.05, z); J.ruedas.push(r); J.pieza.add(r); }
  // Caldera, tablero de caños en abanico, engranaje y chimenea que echa humo.
  J.pieza.add(caja(hierro_, 0.62, 0.09, 0.4, -0.05, 0.2, 0), barra(br, [-0.32, 0.4, 0], [0.02, 0.4, 0], 0.125, 0.125, 18), bola(br, 0.125, -0.32, 0.4, 0), cil(hierro_, 0.045, 0.055, 0.32, -0.25, 0.48, 0), caja(equipo(0.75), 0.05, 0.26, 0.46, 0.08, 0.27, 0), caja(equipo(0.6), 0.36, 0.05, 0.44, -0.1, 0.245, 0));
  for (let f = 0; f < 2; f++) for (let i = 0; i < 5; i++) J.pieza.add(barra(hierro_, [0.08, 0.34 + f * 0.1, -0.16 + i * 0.08], [0.46, 0.37 + f * 0.11, -0.19 + i * 0.095], 0.027, 0.024, 10));
  const e = grupo(malla(new THREE.TorusGeometry(0.075, 0.02, 6, 16), oro())); for (let i = 0; i < 8; i++) { const a = i * PI / 4; e.add(bola(oro(), 0.018, cos(a) * 0.098, sin(a) * 0.098, 0)); } e.position.set(-0.15, 0.42, 0.14); J.pieza.add(e);
  const P = persona({ tunica: mat('tela', '#e6dcc4', 3, 0.5), manga: mat('tela', '#e6dcc4', 3, 0.5), pantalon: liso('#4e4030'), barba: true, gorro: (c) => c.add(cabelloG(), bola(cuero(), 0.1, -0.01, 0.13, 0, 1, 0.75, 1), malla(new THREE.TorusGeometry(0.03, 0.012, 6, 12), oro(), 0.095, 0.15, 0.036).rotateY(PI / 2), malla(new THREE.TorusGeometry(0.03, 0.012, 6, 12), oro(), 0.095, 0.15, -0.036).rotateY(PI / 2)), extra: (K) => { K.torso.add(tubo(equipo(0.7), 0.126, 0.108, 0.2, 0.15)); } });
  J.artillero = P.raiz; P.raiz.position.set(-0.6, 0, -0.1); raiz.add(P.raiz); J.P = P; return J;
}

/** Sin el segundo golpe ni la segunda caída: ocupa bastante menos lugar. */
const solo = ({ atacar2, morir2, ...a }) => a;
export const UNIDADES = {
  // ---- escalones: cada mejora del Cuartel cambia de tropa ----
  milicia2: { anims: A_PIE, armar: () => persona({
    tunica: equipo(0.62), manga: malla_(), pantalon: liso('#4c4a48'), gorro: nasal, hombrera: acero(), extra: (J) => { enMano(J, espada(), 0.25).scale.setScalar(1.2); enCodo(J, cometa()); },
  }) },
  milicia3: { anims: A_PIE, armar: () => persona({
    tunica: equipo(0.68), pantalon: liso('#e4dcc6'), bota: negro(), gorro: tricornio, extra: (J) => { J.torso.add(casaca(), correas()); enMano(J, sable(1.05), 0.25); },
  }) },
  milicia4: { anims: A_PIE, armar: () => persona({
    tunica: equipo(0.68), pantalon: liso('#e4dcc6'), bota: negro(), gorro: pelo, hombrera: oro(), guante: liso('#efe8d6'), extra: (J) => { J.torso.add(casaca(), coraza()); enMano(J, sable(1.25), 0.25); },
  }) },
  lancero2: { lado: 400, radio: 1.7, anims: A_LANZA(), armar: () => persona({
    tunica: equipo(0.62), manga: equipo(0.5), pantalon: liso('#5c4b34'), gorro: morrion, hombrera: acero(), extra: (J) => { J.lanza = lanza(1.55); J.manoD.add(J.lanza); J.torso.add(coraza()); },
  }) },
  lancero3: { lado: 330, radio: 1.5, anims: A_LANZA(golpear), armar: () => persona({
    tunica: equipo(0.7), manga: liso('#e2b64a'), pantalon: equipo(0.55), gorro: (c) => { boina(0.8)(c); c.add(pluma(liso('#efe8d6'), -0.04, 0.2, -0.08, 1.4)); }, extra: (J) => { J.lanza = alabarda(); J.manoD.add(J.lanza); J.torso.add(coraza()); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + 0.3; J.torso.add(barra(liso('#e2b64a'), [cos(a) * 0.098, 0.0, sin(a) * 0.11], [cos(a) * 0.135, -0.12, sin(a) * 0.152], 0.014)); } },
  }) },
  lancero4: { lado: 330, radio: 1.5, anims: A_LANZA(), armar: () => persona({
    tunica: equipo(0.66), pantalon: liso('#e4dcc6'), bota: negro(), gorro: mitra, hombrera: oro(), extra: (J) => { J.torso.add(casaca(0.62), correas(), mochila()); const f = fusil(0.3); f.rotation.z = PI / 2; f.position.y = 0.12; J.lanza = grupo(f); J.lanza.scale.setScalar(1.25); J.manoD.add(J.lanza); },
  }) },
  tirador1: { anims: PASOS_HONDA(), armar: () => persona({
    tunica: mat('tela', '#a88f5e', 3, 0.7), manga: liso(PIEL), pantalon: liso(PIEL), gorro: capucha, extra: (J) => { enMano(J, honda(), 0.1); J.torso.add(barra(equipo(0.8), [0.09, 0.03, 0.1], [0.07, 0.27, -0.1], 0.022), caja(cuero(), 0.1, 0.11, 0.07, 0, -0.05, 0.14), tubo(equipo(0.7), 0.106, 0.112, 0.05, 0.02)); },
  }) },
  tirador2: { anims: { ...PASOS, atacar: [8, disparar] }, armar: () => persona({
    tunica: equipo(0.6), manga: mat('tela', '#6d5a3c', 3, 0.8), pantalon: liso('#4e4030'), gorro: (c) => c.add(cabelloG(), malla(new THREE.ConeGeometry(0.105, 0.16, 12), mat('tela', '#4d6b3a', 3, 0.6), -0.02, 0.19, 0), pluma(liso('#efe8d6'), -0.02, 0.2, 0.09)), extra: (J) => { const a = arco(); a.position.y = -0.02; J.manoI.add(a); const c = barra(cuero(), [-0.12, 0.02, 0.07], [-0.14, 0.27, -0.07], 0.04, 0.045); J.torso.add(c); for (let i = 0; i < 4; i++) J.torso.add(barra(liso('#efe8d6'), [-0.14, 0.25, -0.05 - i * 0.012], [-0.15, 0.36, -0.08 - i * 0.014], 0.008)); },
  }) },
  tirador4: { lado: 270, radio: 1.25, anims: { ...PASOS, atacar: [8, disparar] }, armar: (anim) => persona({
    tunica: equipo(0.66), pantalon: liso('#d9d0b8'), bota: negro(), gorro: chaco, extra: (J) => { J.torso.add(casaca(0.66), correas(), mochila('#5a4632')); enMano(J, fusil(0.14), anim === 'atacar' ? 0.1 : 2.2); },
  }) },
  jinete3: { montado: true, lado: 420, radio: 1.6, anims: A_CABALLO_LANZA, armar: () => { const J = persona({
    tunica: equipo(0.68), pantalon: liso('#e4dcc6'), bota: negro(), gorro: chapska, hombrera: oro(), extra: (K) => { K.torso.add(correas()); K.lanza = grupo(lanza(1.45), poli_(equipo(0.92), [[0, 0.85, 0], [-0.24, 0.8, 0.02], [-0.24, 0.73, 0.02], [0, 0.66, 0]], 1)); K.manoD.add(K.lanza); },
  }); caballo(J, '#8d5a34'); return J; } },
  jinete4: { montado: true, lado: 350, radio: 1.35, anims: montado, armar: () => { const J = persona({
    tunica: equipo(0.6), pantalon: liso('#e4dcc6'), bota: negro(), gorro: crestado, hombrera: oro(), extra: (K) => { K.torso.add(coraza()); const e = sable(1.4); e.rotation.z = -PI / 2 + 0.5; K.manoD.add(e); },
  }); caballo(J, '#33271f'); J.caballo.add(malla(new THREE.CylinderGeometry(0.15, 0.13, 0.05, 16), acero(), 0.26, 0.06, 0)); return J; } },
  // ---- la tropa propia de cada facción ----
  mercenario: { lado: 250, anims: { ...PASOS, atacar: [8, hachar] }, armar: (anim) => persona({
    tunica: mat('tela', '#5b2f3a', 3, 0.6), manga: liso('#e2b64a'), pantalon: equipo(0.55), bota: cuero(), gorro: aludo, hombrera: oro(), barba: true, extra: (J) => { J.torso.add(coraza(metal('#8d8472')), capa(0.62, 0.3), bola(oro(), 0.045, 0.02, -0.06, 0.14)); enMano(J, mandoble(), anim === 'atacar' ? -0.2 : 0.9); },
  }) },
  escolta: { montado: true, lado: 350, radio: 1.35, anims: montado, armar: () => { const J = persona({
    tunica: mat('tela', '#efe4c8', 3, 0.5), manga: mat('tela', '#efe4c8', 3, 0.5), pantalon: liso('#6a5136'), gorro: (c) => c.add(bola(equipo(0.75), 0.108, -0.01, 0.135, 0, 1, 0.8, 1.02), malla(new THREE.TorusGeometry(0.09, 0.03, 8, 16), liso('#efe4c8'), 0, 0.12, 0).rotateX(PI / 2), poli_(equipo(0.7), [[-0.09, 0.14, -0.05], [-0.09, 0.14, 0.05], [-0.2, -0.05, 0.07], [-0.2, -0.05, -0.07]], 1)), extra: (K) => { K.torso.add(capa(0.7, 0.42)); const e = sable(1.3); e.rotation.z = -PI / 2 + 0.5; K.manoD.add(e); const r = rodela(0.16); r.rotation.set(-PI / 2, 0, 0); r.position.set(0.01, -0.03, -0.05); K.codoI.add(r); },
  }); caballo(J, '#d8cbb2'); return J; } },
  guardian: { lado: 240, anims: A_PIE, armar: () => persona({
    tunica: malla_(), manga: acero(), pantalon: metal('#8c9196'), bota: metal('#6f7378'), guante: acero(), gorro: yelmo, hombrera: acero(), extra: (J) => { J.torso.add(coraza(), tubo(equipo(0.75), 0.108, 0.16, 0.2, -0.08, 0.92, 1.07)); enMano(J, maza(), 0.25).scale.setScalar(0.85); enCodo(J, paves(), -0.04); },
  }) },
  prototipo: { lado: 340, radio: 1.6, anims: {
    quieto: [1, (J) => { pararse(J.P, 0.2); J.P.brazoD.rotation.z = 0.9; }], caminar: [4, (J, t) => { rodar(J, t); caminar(J.P, t); J.P.brazoD.rotation.z = J.P.brazoI.rotation.z = 1.1; }],
    atacar: [6, (J, t) => { J.pieza.position.x = -clave(t, [[0, 0], [0.2, 0.05], [0.35, 0], [0.5, 0.06], [0.65, 0], [0.8, 0.05], [1, 0]]); pararse(J.P, t); J.P.brazoD.rotation.z = 1.2 + sin(t * 4 * PI) * 0.3; J.P.torso.rotation.z = -0.2; }], morir: [3, desarmar] }, armar: organo },
  piquete: { lado: 290, radio: 1.3, anims: A_LANZA(golpear), armar: () => persona({
    tunica: mat('tela', '#5f7284', 3, 0.6), manga: mat('tela', '#5f7284', 3, 0.6), pantalon: liso('#3f3a34'), gorro: gorra, barba: true, extra: (J) => { J.torso.add(tubo(mat('tela', '#8a6a44', 3, 0.5), 0.13, 0.112, 0.15, 0.1), tubo(equipo(0.95), 0.07, 0.1, 0.05, 0.285, 1, 1)); J.lanza = grupo(barra(cabo(), [0, -0.3, 0], [0, 0.62, 0], 0.016), caja(liso('#efe4c8'), 0.02, 0.24, 0.36, 0.01, 0.5), caja(equipo(0.95), 0.026, 0.07, 0.3, 0.012, 0.62), caja(equipo(0.95), 0.026, 0.035, 0.22, 0.012, 0.54)); J.manoD.add(J.lanza); },
  }) },
  avanzada: { anims: A_PIE, armar: () => persona({
    tunica: mat('tela', '#77784a', 3, 0.7), manga: mat('tela', '#77784a', 3, 0.7), pantalon: liso('#55563a'), bota: negro(), gorro: boina(0.85), barba: true, extra: (J) => { J.torso.add(mochila('#5c5a3a'), correas(cuero()), tubo(equipo(0.95), 0.07, 0.105, 0.06, 0.285, 1, 1)); const f = fusil(); f.rotation.set(0, 0.35, 1.1); f.position.set(-0.17, 0.2, 0.05); J.torso.add(f); enMano(J, sable(0.95), 0.25); },
  }) },
  brigada: { lado: 250, anims: { ...PASOS, atacar: [8, hachar] }, armar: (anim) => persona({
    tunica: mat('tela', '#e2d9c2', 3, 0.5), pantalon: equipo(0.55), bota: cuero(), guante: cuero(), gorro: (c) => c.add(cabelloG(), bola(liso('#e8b53a', 0.5), 0.105, -0.005, 0.13, 0, 1, 0.78, 1), malla(new THREE.CylinderGeometry(0.12, 0.128, 0.016, 18), liso('#e8b53a', 0.5), 0.015, 0.115, 0)), extra: (J) => { J.torso.add(tubo(equipo(0.68), 0.124, 0.108, 0.13, 0.07), caja(equipo(0.68), 0.02, 0.14, 0.15, 0.105, 0.12, 0), barra(equipo(0.68), [0.09, 0.24, 0.07], [-0.09, 0.26, 0.07], 0.016), barra(equipo(0.68), [0.09, 0.24, -0.07], [-0.09, 0.26, -0.07], 0.016)); enMano(J, maza(), anim === 'atacar' ? -0.2 : 0.8); },
  }) },
  // Peón de obra pública: delantal de cuero, casco con farol, pala al hombro y soga.
  zapador: { lado: 260, anims: { ...PASOS, atacar: [8, hachar] }, armar: (anim) => persona({
    tunica: mat('tela', '#8a7b62', 3, 0.6), manga: mat('tela', '#e6dcc4', 3, 0.5), pantalon: liso('#3f4650'), bota: negro(), guante: cuero(), barba: true, gorro: (c) => c.add(cabelloG(), bola(acero(), 0.104, 0, 0.13, 0, 1, 0.72, 1), malla(new THREE.CylinderGeometry(0.15, 0.158, 0.016, 18), acero(), 0, 0.115, 0), bola(liso('#ffe28a', 0.3), 0.028, 0.105, 0.155, 0), caja(equipo(0.9), 0.2, 0.026, 0.205, -0.005, 0.125, 0)),
    extra: (J) => { J.torso.add(caja(cuero(), 0.022, 0.42, 0.18, 0.108, -0.18, 0), tubo(equipo(0.75), 0.124, 0.108, 0.15, 0.13), barra(cuero(), [0.09, 0.27, 0.07], [0.1, 0.16, 0.07], 0.012), barra(cuero(), [0.09, 0.27, -0.07], [0.1, 0.16, -0.07], 0.012), mochila('#6a5a40')); for (let i = 0; i < 3; i++) J.torso.add(malla(new THREE.TorusGeometry(0.07 + i * 0.008, 0.012, 6, 16).rotateY(PI / 2), liso('#cdb27a'), -0.27 + i * 0.012, 0.12, 0));
      const p = grupo(barra(cabo(), [0, -0.3, 0], [0, 0.42, 0], 0.016), caja(cabo(), 0.028, 0.028, 0.12, 0, -0.31, 0), caja(metal('#9aa0a5'), 0.022, 0.2, 0.15, 0, 0.4, 0), malla(new THREE.CylinderGeometry(0.075, 0.075, 0.022, 14).rotateZ(PI / 2), metal('#9aa0a5'), 0, 0.6, 0)); enMano(J, p, anim === 'atacar' ? -0.2 : 0.7); },
  }) },
  // Pollera larga, pañuelo y una bandera más alta que ella.
  abanderada: { lado: 370, radio: 1.6, anims: A_LANZA(golpear), armar: () => persona({
    tunica: mat('tela', '#efe4cc', 3, 0.5), manga: mat('tela', '#efe4cc', 3, 0.5), pantalon: liso('#4a3a36'), bota: negro(), gorro: (c) => c.add(bola(liso('#4a2a1a'), 0.1, -0.012, 0.115, 0, 1.02, 1, 1.05), bola(equipo(0.95), 0.106, -0.022, 0.15, 0, 1.02, 0.72, 1.06), bola(equipo(0.95), 0.036, -0.115, 0.07, 0, 1, 1.4, 1), bola(liso('#4a2a1a'), 0.05, -0.1, -0.02, 0, 0.8, 1.9, 0.9)),
    extra: (J) => { J.torso.add(tubo(mat('tela', '#5b4038', 3, 0.6), 0.104, 0.2, 0.34, -0.15, 0.95, 1.05), tubo(equipo(0.95), 0.112, 0.116, 0.06, 0.02), barra(equipo(0.95), [0.1, 0.04, 0.1], [0.07, 0.27, -0.09], 0.02));
      J.lanza = grupo(barra(cabo(), [0, -0.42, 0], [0, 0.96, 0], 0.016), bola(oro(), 0.03, 0, 0.99, 0), ...[0, 1, 2, 3, 4].map((i) => { const x = (k) => -k * 0.1, z = (k) => sin(k * 1.35) * 0.05, b = (k) => 0.54 - k * 0.012; return poli_(equipo(0.95 - (i % 2) * 0.1), [[x(i), 0.94, z(i)], [x(i + 1), 0.92, z(i + 1)], [x(i + 1), b(i + 1), z(i + 1)], [x(i), b(i), z(i)]], 1); })); J.manoD.add(J.lanza); },
  }) },
  agitador: { lado: 290, radio: 1.3, anims: { quieto: [4, conMegafono(pararse)], caminar: [8, conMegafono(caminar)], atacar: [8, conMegafono((J, t) => { golpear(J, t); J.torso.rotation.y *= 0.5; })], morir: A_PIE.morir }, armar: () => persona({
    tunica: mat('tela', '#3f3b46', 3, 0.6), pantalon: liso('#2f2b30'), bota: negro(), gorro: (c) => c.add(bola(liso('#5a3a22'), 0.1, -0.015, 0.12, 0, 1.05, 1, 1.12), bola(liso('#5a3a22'), 0.05, 0.05, 0.03, 0)), extra: (J) => { J.torso.add(tubo(mat('tela', '#3f3b46', 3, 0.6), 0.108, 0.18, 0.28, -0.11, 0.95, 1.05), tubo(equipo(0.95), 0.075, 0.105, 0.06, 0.285, 1, 1), barra(cabo(), [-0.13, -0.1, 0], [-0.16, 0.85, 0], 0.013), poli_(equipo(0.92), [[-0.16, 0.84, 0], [-0.52, 0.78, 0.06], [-0.52, 0.56, 0.06], [-0.155, 0.6, 0]], 1)); const m = malla(new THREE.CylinderGeometry(0.03, 0.1, 0.24, 16, 1, true), oro(), 0, -0.12, 0); J.manoI.add(m, barra(cabo(), [0, 0, 0], [0, -0.04, 0], 0.03)); enMano(J, grupo(barra(cabo(), [0, -0.05, 0], [0, 0.32, 0], 0.016), bola(oro(), 0.03, 0, 0.33, 0)), 0.3); },
  }) },

  trabajador: { lado: 224, anims: { quieto: A_PIE.quieto, caminar: A_PIE.caminar, acarrear: [8, acarrear], talar: [8, hachar], minar: [8, hachar], construir: [8, martillar], cosechar: [8, carpir], morir: A_PIE.morir }, armar: (anim) => persona({
    tunica: mat('tela', '#cdb78a', 3, 0.5), pantalon: liso('#6a5136'), gorro: sombrero, barba: true,
    extra: (J) => {
      // Chaleco y pañuelo del color del bando.
      const ch = malla(new THREE.CylinderGeometry(0.124, 0.106, 0.2, 14, 1, true, 0.55, 5.18), equipo(0.62), 0, 0.15, 0); ch.scale.set(0.84, 1, 1.13); ch.rotation.y = 0; J.torso.add(ch);
      if (anim === 'acarrear') { J.torso.add(bola(mat('tela', '#c2a878', 2, 0.6), 0.125, -0.1, 0.36, 0.12, 1.15, 0.85, 0.95)); return; }
      const h = anim === 'minar' ? pico() : anim === 'construir' ? martillo() : anim === 'cosechar' ? azada() : hacha();
      h.rotation.z = -PI / 2 - 0.2; J.manoD.add(h);
    } }) },
  milicia: { anims: { ...A_PIE, atacar2: [8, reves], morir2: [6, doblarse] }, armar: () => persona({
    manga: malla_(), pantalon: liso('#4c4a48'), gorro: casco, hombrera: metal('#9aa0a5'), barba: true,
    extra: (J) => { const e = espada(); e.rotation.z = -PI / 2 + 0.25; J.manoD.add(e); const r = rodela(); r.rotation.set(-PI / 2, 0, 0); r.position.set(0.01, -0.03, -0.045); J.codoI.add(r); },
  }) },
  tirador: { anims: { ...A_PIE, atacar: [8, disparar], morir2: [6, doblarse] }, armar: () => persona({
    tunica: mat('tela', '#6d5a3c', 3, 0.8), manga: equipo(0.6), pantalon: liso('#4e4030'), gorro: capelina,
    extra: (J) => {
      const b = ballesta(); b.rotation.z = -PI / 2 + 0.1; J.manoD.add(b);
      J.torso.add(barra(liso(CUERO), [0.08, 0.02, 0.1], [0.06, 0.25, -0.1], 0.014)); const c = barra(liso(CUERO), [-0.11, 0.02, 0.06], [-0.13, 0.24, -0.06], 0.036, 0.04); J.torso.add(c);
      for (let i = 0; i < 3; i++) J.torso.add(barra(liso('#e8dcc0'), [-0.13, 0.22, -0.05 - i * 0.012], [-0.14, 0.31, -0.07 - i * 0.012], 0.007));
      const f = malla(new THREE.CylinderGeometry(0.104, 0.146, 0.1, 14, 1, true), equipo(0.62), 0, -0.03, 0); f.scale.set(0.92, 1, 1.07); J.torso.add(f);
    },
  }) },
  jinete: { montado: true, lado: 336, radio: 1.3, anims: montado, armar: () => { const J = persona({
    manga: malla_(), pantalon: liso('#4c4a48'), gorro: casco, hombrera: metal('#9aa0a5'),
    extra: (K) => { const e = espada(); e.scale.setScalar(1.2); e.rotation.z = -PI / 2 + 0.5; K.manoD.add(e); const r = rodela(0.12); r.rotation.set(-PI / 2, 0, 0); r.position.set(0.01, -0.03, -0.045); K.codoI.add(r); },
  }); caballo(J); return J; } },
  lancero: { lado: 330, radio: 1.5, anims: { quieto: [4, conLanza(pararse, () => 0.06)], caminar: [8, conLanza(caminar, () => -0.35)], atacar: [8, conLanza(estocada, () => -PI / 2 + 0.12)], atacar2: [8, conLanza(golpear, (t) => clave(t, [[0, -0.5], [0.35, -0.9], [0.55, -PI / 2 - 0.1], [1, -0.5]]))], morir: [6, conLanza(caer, (t) => -0.4 - t * 0.6)], morir2: [6, conLanza(doblarse, (t) => -0.3 - t * 0.9)] }, armar: () => persona({
    tunica: equipo(0.6), manga: mat('tela', '#a89468', 3, 0.6), pantalon: liso('#5c4b34'), gorro: capelina,
    extra: (J) => {
      J.lanza = lanza(1.15); J.manoD.add(J.lanza);
      const e = grupo(caja(equipo(0.72), 0.24, 0.36, 0.03, 0, -0.18), caja(metal('#9aa0a5'), 0.26, 0.025, 0.036, 0, 0.17), caja(metal('#9aa0a5'), 0.26, 0.025, 0.036, 0, -0.19), ...[-1, 1].map((z) => { const b = caja(liso('#efe4c4'), 0.045, 0.3, 0.035, 0, -0.15); b.rotation.z = z * 0.62; return b; }), bola(metal(), 0.037, 0, 0, 0.022));
      e.rotation.set(0, PI, 0); e.position.set(0.01, -0.06, -0.06); J.codoI.add(e);
    },
  }) },
  sanitario: { anims: { quieto: A_PIE.quieto, caminar: A_PIE.caminar, atacar: [8, curar], morir: A_PIE.morir }, armar: () => persona({
    tunica: mat('tela', '#efe8d6', 3, 0.5), pantalon: liso('#6b6255'),
    gorro: (c) => c.add(bola(mat('tela', '#efe8d6', 3, 0.4), 0.098, -0.014, 0.112, 0, 1, 1, 1.02), malla(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 14), equipo(0.7), -0.004, 0.105, 0)),
    extra: (J) => {
      const f = malla(new THREE.CylinderGeometry(0.104, 0.165, 0.2, 14, 1, true), mat('tela', '#efe8d6', 3, 0.5), 0, -0.08, 0); f.scale.set(0.92, 1, 1.07); J.torso.add(f);
      J.torso.add(caja(equipo(0.68), 0.02, 0.26, 0.15, 0.108, -0.06, 0), barra(liso(CUERO), [0.07, 0.03, 0.12], [0.03, 0.26, -0.09], 0.014), caja(liso(CUERO), 0.12, 0.12, 0.07, 0, -0.06, 0.16), caja(liso('#efe8d6'), 0.06, 0.02, 0.012, 0, -0.01, 0.2), caja(liso('#efe8d6'), 0.02, 0.06, 0.012, 0, -0.03, 0.2));
    },
  }) },
  // Toga larga, faja del bando, libro abierto en una mano y la otra explicando.
  maestro: { anims: { quieto: [4, conLibro(pararse)], caminar: [8, conLibro(caminar)], atacar: [8, conLibro((J, t) => { pararse(J, t); const s = Math.sin(t * 2 * PI); J.brazoD.rotation.z = 1.75 + s * 0.35; J.brazoD.rotation.x = -0.25 + Math.cos(t * 2 * PI) * 0.25; J.codoD.rotation.z = 0.55 - s * 0.3; J.torso.rotation.y = s * 0.12; J.cabeza.rotation.z = -0.08 + s * 0.07; })], morir: A_PIE.morir }, armar: () => persona({
    tunica: mat('tela', '#4a4440', 3, 0.5), manga: mat('tela', '#4a4440', 3, 0.5), pantalon: liso('#3a3532'),
    gorro: (c) => c.add(bola(liso('#cfcac0'), 0.092, -0.02, 0.108, 0, 1, 1, 1.04), bola(liso('#cfcac0'), 0.066, 0.034, 0.045, 0, 0.95, 1.25, 1), bola(equipo(0.75), 0.105, -0.02, 0.165, 0.012, 1.1, 0.42, 1.15), bola(equipo(0.75), 0.016, -0.02, 0.213, 0.012)),
    extra: (J) => {
      const f = malla(new THREE.CylinderGeometry(0.108, 0.19, 0.34, 14, 1, true), mat('tela', '#4a4440', 3, 0.5), 0, -0.15, 0); f.scale.set(0.95, 1, 1.05); J.torso.add(f);
      const faja = malla(new THREE.CylinderGeometry(0.112, 0.116, 0.075, 14), equipo(0.85), 0, 0.03, 0); faja.scale.set(0.9, 1, 1.13); J.torso.add(faja, caja(equipo(0.85), 0.02, 0.3, 0.075, 0.13, -0.27, 0.06), caja(equipo(0.85), 0.03, 0.2, 0.06, 0.1, 0.08, 0.055), caja(equipo(0.85), 0.03, 0.2, 0.06, 0.1, 0.08, -0.055));
      const tapa = liso('#7a2f24'), hoja_ = liso('#f4ead0');
      const l = grupo(); for (const s of [-1, 1]) { const m = grupo(caja(tapa, 0.17, 0.012, 0.125, 0, 0, s * 0.062), caja(hoja_, 0.15, 0.022, 0.112, 0, 0.012, s * 0.06)); m.rotation.x = s * -0.22; l.add(m); }
      l.position.set(0.03, -0.02, 0); l.rotation.z = -1.35; J.manoI.add(l);
    },
  }) },
  explorador: { montado: true, lado: 384, radio: 1.5, anims: { ...solo(montado), quieto: [4, conLanza(montado.quieto[1], () => 0.05)], caminar: [8, conLanza(montado.caminar[1], () => -0.3)], atacar: [8, conLanza(montado.atacar[1], (t) => clave(t, [[0, -0.6], [0.38, -1.0], [0.58, -1.9], [1, -0.6]]))], morir: [6, conLanza(montado.morir[1], () => -0.8)] }, armar: () => { const J = persona({
    tunica: mat('tela', '#7a5a3a', 3, 0.7), manga: equipo(0.62), pantalon: liso('#4c4030'),
    gorro: (c) => c.add(cabelloG(), bola(equipo(0.6), 0.096, -0.02, 0.125, 0, 1.05, 0.8, 1), barra(liso('#efe8d6'), [-0.05, 0.17, 0.05], [-0.2, 0.27, 0.07], 0.012, 0.022)),
    extra: (K) => { K.lanza = grupo(lanza(1.2), poli_(equipo(0.8), [[0, 0.72, 0], [-0.26, 0.67, 0.02], [-0.26, 0.62, 0.02], [0, 0.56, 0]], 1)); K.manoD.add(K.lanza); K.torso.add(caja(liso(CUERO), 0.09, 0.1, 0.05, -0.08, -0.02, 0.13)); },
  }); caballo(J, '#b9a486'); return J; } },
  ariete: { lado: 340, radio: 1.7, anims: { quieto: [1, () => {}], caminar: [4, rodar], atacar: [6, (J, t) => { J.tronco.position.x = clave(t, [[0, 0], [0.4, -0.3], [0.58, 0.2], [1, 0]]); }], morir: [3, desarmar] }, armar: ariete },
  artilleria: { lado: 340, radio: 1.6, anims: {
    quieto: [1, (J) => { pararse(J.P, 0.2); J.P.brazoD.rotation.z = 0.5; }], caminar: [4, (J, t) => { rodar(J, t); caminar(J.P, t); J.P.brazoD.rotation.z = 0.9; }],
    atacar: [6, (J, t) => { J.pieza.position.x = -clave(t, [[0, 0], [0.42, 0], [0.5, 0.16], [1, 0]]); pararse(J.P, t); J.P.brazoD.rotation.z = clave(t, [[0, 0.6], [0.38, 1.3], [0.5, 1.6], [1, 0.6]]); J.P.torso.rotation.z = clave(t, [[0, -0.1], [0.42, -0.25], [0.5, 0.18], [1, -0.1]]); }], morir: [3, desarmar] }, armar: canon },
  bondi: { lado: 340, radio: 1.6, escala: 0.92, anims: {
    quieto: [2, (J, t) => { J.cuerpo.position.y = t * 0.012; }], caminar: [6, (J, t) => { J.cuerpo.position.y = Math.abs(sin(t * 2 * PI)) * 0.022; J.cuerpo.rotation.z = sin(t * 2 * PI) * 0.012; J.ruedas.forEach((r) => { r.rotation.z = -t * PI; }); }],
    atacar: [4, (J, t) => { J.cuerpo.position.x = sin(t * PI) * 0.16; J.cuerpo.rotation.z = -sin(t * PI) * 0.06; }],
    morir: [4, (J, t) => { const k = suave(t); J.raiz.rotation.x = k * 1.35; J.raiz.position.y = k * 0.2; }] }, armar: colectivo },
  caravana: { lado: 390, radio: 1.9, anims: {
    quieto: [2, (J, t) => { sentado(J.P); galope(J.mula, 0, 0); J.mula.cuello.rotation.z = -0.1 - t * 0.1; }], caminar: [8, (J, t) => { sentado(J.P); galope(J.mula, t, 0.55); J.ruedas.forEach((r) => { r.rotation.z = -t * PI / 2; }); J.P.torso.rotation.z = sin(t * 2 * PI) * 0.04; }],
    morir: [4, (J, t) => { sentado(J.P); const k = suave(t); galope(J.mula, 0, 0); J.mula.raiz.rotation.x = -k * 1.5; J.mula.raiz.position.y = k * 0.1; J.P.raiz.position.set(0.08 + k * 0.1, 0.26 * (1 - k), k * 0.5); J.P.raiz.rotation.z = k * 1.5; J.ruedas[1].rotation.x = k * 1.3; J.ruedas[1].position.y = 0.24 - k * 0.2; }] }, armar: carreta },
};

/** La mano izquierda sostiene el libro. */
function conLibro(f) { return (J, t) => { f(J, t); J.brazoI.rotation.z = 0.75; J.brazoI.rotation.x = 0; J.codoI.rotation.z = 0.75; }; }
/** El brazo izquierdo lleva el megáfono a la boca. */
function conMegafono(f) { return (J, t) => { f(J, t); J.brazoI.rotation.z = 1.55; J.brazoI.rotation.x = 0.35; J.codoI.rotation.z = 0.75; }; }
/** Hondero: revolea y suelta. */
function PASOS_HONDA() { return { ...{ quieto: [4, pararse], caminar: [8, caminar], morir: [6, caer] }, atacar: [8, (J, t) => { golpear(J, t); J.brazoI.rotation.z = 1.2; J.codoI.rotation.z = 0.1; }] }; }
/** El colectivo de las palabras mágicas: trompa redonda, ventanillas y filetes dorados. Mira hacia +x. */
function colectivo() {
  const raiz = grupo(), J = { raiz, ruedas: [], cuerpo: grupo() }, C = J.cuerpo, vidrio = liso('#27343a', 0.25, 0.3), crema = liso('#f1e4c3', 0.5), oro_ = liso('#d9a83a', 0.45, 0.4), goma = liso('#22201e'), cromo = liso('#c9ced2', 0.3, 0.6);
  raiz.add(C);
  C.add(caja(equipo(0.62), 1.02, 0.24, 0.52, -0.16, 0.17, 0), caja(crema, 1.0, 0.24, 0.5, -0.17, 0.41, 0), caja(equipo(0.7), 1.08, 0.05, 0.56, -0.16, 0.65, 0), caja(equipo(0.56), 0.9, 0.03, 0.44, -0.18, 0.7, 0));
  // Ventanillas de los dos lados, luneta y parabrisas.
  for (const z of [-0.256, 0.256]) for (let i = 0; i < 5; i++) C.add(caja(vidrio, 0.14, 0.15, 0.012, -0.57 + i * 0.185, 0.46, z));
  C.add(caja(vidrio, 0.012, 0.16, 0.4, 0.335, 0.46, 0), caja(vidrio, 0.012, 0.13, 0.32, -0.676, 0.47, 0), caja(crema, 0.03, 0.09, 0.34, 0.34, 0.66, 0), caja(liso('#2a2622'), 0.012, 0.05, 0.26, 0.36, 0.68, 0));
  // Trompa, parrilla y faros.
  C.add(caja(equipo(0.66), 0.3, 0.2, 0.36, 0.48, 0.17, 0), bola(equipo(0.68), 0.18, 0.48, 0.36, 0, 0.86, 0.42, 1), caja(cromo, 0.015, 0.17, 0.2, 0.635, 0.18, 0), bola(liso('#fff2c0', 0.3), 0.05, 0.62, 0.34, 0.17), bola(liso('#fff2c0', 0.3), 0.05, 0.62, 0.34, -0.17), barra(cromo, [0.68, 0.16, -0.27], [0.68, 0.16, 0.27], 0.022), barra(cromo, [-0.71, 0.16, -0.25], [-0.71, 0.16, 0.25], 0.022));
  // Filete: una línea y firuletes a cada lado.
  for (const z of [-0.264, 0.264]) { C.add(barra(oro_, [-0.66, 0.4, z], [0.34, 0.4, z], 0.012)); for (let i = 0; i < 6; i++) { const a = -0.58 + i * 0.17; C.add(barra(oro_, [a, 0.27, z], [a + 0.06, 0.33, z], 0.01), barra(oro_, [a + 0.06, 0.33, z], [a + 0.12, 0.27, z], 0.01), bola(liso(i % 2 ? '#e7433a' : '#3fa35a'), 0.02, a + 0.06, 0.25, z)); } }
  for (const x of [-0.42, 0.42]) for (const z of [-0.25, 0.25]) { C.add(bola(equipo(0.5), 0.17, x, 0.19, z * 0.98, 1, 0.8, 0.35)); const r = grupo(cilZ(goma, 0.13, 0.07), cilZ(cromo, 0.06, 0.08), barra(goma, [-0.05, 0, 0.042 * Math.sign(z)], [0.05, 0, 0.042 * Math.sign(z)], 0.012)); r.position.set(x, 0.13, z); J.ruedas.push(r); raiz.add(r); }
  return J;
}
function cilZ(m, r, l) { const o = malla(new THREE.CylinderGeometry(r, r, l, 16), m); o.rotation.x = PI / 2; return o; }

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
    pierna.add(bola(o.bota ?? liso(BOTA), 0.045, 0.028, -0.165, 0, 1.45, 0.75, 0.95));
    muslo.add(pierna); J.cadera.add(muslo);
    J['pierna' + k] = muslo; J['rodilla' + k] = pierna;
  }
  J.torso = grupo(); J.cadera.add(J.torso);
  const pecho = malla(new THREE.CylinderGeometry(0.118, 0.098, 0.25, 14), tunica, 0, 0.135, 0); pecho.scale.set(0.82, 1, 1.12);
  const faldon = malla(new THREE.CylinderGeometry(0.1, 0.142, 0.15, 14, 1, true), tunica, 0, -0.045, 0); faldon.scale.set(0.9, 1, 1.05);
  J.torso.add(pecho, faldon, bola(tunica, 0.115, 0, 0.255, 0, 0.84, 0.42, 1.14));
  const cinto = malla(new THREE.CylinderGeometry(0.105, 0.107, 0.035, 14), liso(CUERO), 0, 0.025, 0); cinto.scale.set(0.88, 1, 1.12); J.torso.add(cinto);
  for (const [k, s] of [['I', -1], ['D', 1]]) {
    const brazo = grupo(capsula(manga, 0.044, 0.13, 0.038), bola(o.hombrera ?? manga, 0.056)); brazo.position.set(0, 0.245, s * 0.142);
    const ante = grupo(capsula(o.guante ?? liso(PIEL), 0.036, 0.115, 0.031), bola(liso(PIEL), 0.036, 0, -0.135, 0)); ante.position.y = -0.13;
    brazo.add(ante); J.torso.add(brazo);
    J['brazo' + k] = brazo; J['codo' + k] = ante;
    J['mano' + k] = grupo(); J['mano' + k].position.y = -0.14; ante.add(J['mano' + k]);
  }
  J.cabeza = grupo(); J.cabeza.position.y = 0.3; J.torso.add(J.cabeza);
  J.cabeza.add(cil(liso(PIEL), 0.035, 0.035, 0.06, 0, -0.02), bola(liso(PIEL), 0.085, 0.005, 0.095, 0, 0.95, 1.08, 0.92), bola(liso(PIEL), 0.018, 0.085, 0.09, 0));
  for (const s of [-1, 1]) J.cabeza.add(bola(liso('#1a120c'), 0.011, 0.076, 0.112, s * 0.032));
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
const rodela = (r = 0.135) => { const d = malla(new THREE.CylinderGeometry(r, r * 0.96, 0.028, 20), equipo(0.72)); const g = grupo(d, malla(new THREE.TorusGeometry(r, 0.013, 6, 22), metal('#9aa0a5')).rotateX(PI / 2), bola(metal(), 0.036, 0, 0.016, 0)); return g; };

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
  g.add(manta, bola(liso(CUERO), 0.09, -0.02, 0.15, 0, 1.3, 0.5, 1));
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

export const UNIDADES = {
  trabajador: { anims: { quieto: A_PIE.quieto, caminar: A_PIE.caminar, talar: [8, hachar], atacar: [8, golpear], morir: A_PIE.morir }, armar: () => persona({
    tunica: mat('tela', '#cdb78a', 3, 0.5), pantalon: liso('#6a5136'), gorro: sombrero, barba: true,
    extra: (J) => {
      // Chaleco y pañuelo del color del bando.
      const ch = malla(new THREE.CylinderGeometry(0.124, 0.106, 0.2, 14, 1, true, 0.55, 5.18), equipo(0.62), 0, 0.15, 0); ch.scale.set(0.84, 1, 1.13); ch.rotation.y = 0; J.torso.add(ch);
      const h = hacha(); h.rotation.z = -PI / 2 - 0.2; J.manoD.add(h);
    } }) },
  milicia: { anims: A_PIE, armar: () => persona({
    manga: malla_(), pantalon: liso('#4c4a48'), gorro: casco, hombrera: metal('#9aa0a5'), barba: true,
    extra: (J) => { const e = espada(); e.rotation.z = -PI / 2 + 0.25; J.manoD.add(e); const r = rodela(); r.rotation.set(-PI / 2, 0, 0); r.position.set(0.01, -0.03, -0.045); J.codoI.add(r); },
  }) },
  tirador: { anims: { ...A_PIE, atacar: [8, disparar] }, armar: () => persona({
    tunica: mat('tela', '#6d5a3c', 3, 0.8), manga: equipo(0.6), pantalon: liso('#4e4030'), gorro: capelina,
    extra: (J) => {
      const b = ballesta(); b.rotation.z = -PI / 2 + 0.1; J.manoD.add(b);
      J.torso.add(barra(liso(CUERO), [0.08, 0.02, 0.1], [0.06, 0.25, -0.1], 0.014)); const c = barra(liso(CUERO), [-0.11, 0.02, 0.06], [-0.13, 0.24, -0.06], 0.036, 0.04); J.torso.add(c);
      for (let i = 0; i < 3; i++) J.torso.add(barra(liso('#e8dcc0'), [-0.13, 0.22, -0.05 - i * 0.012], [-0.14, 0.31, -0.07 - i * 0.012], 0.007));
      const f = malla(new THREE.CylinderGeometry(0.104, 0.146, 0.1, 14, 1, true), equipo(0.62), 0, -0.03, 0); f.scale.set(0.92, 1, 1.07); J.torso.add(f);
    },
  }) },
  jinete: { montado: true, lado: 300, anims: montado, armar: () => { const J = persona({
    manga: malla_(), pantalon: liso('#4c4a48'), gorro: casco, hombrera: metal('#9aa0a5'),
    extra: (K) => { const e = espada(); e.scale.setScalar(1.2); e.rotation.z = -PI / 2 + 0.5; K.manoD.add(e); const r = rodela(0.12); r.rotation.set(-PI / 2, 0, 0); r.position.set(0.01, -0.03, -0.045); K.codoI.add(r); },
  }); caballo(J); return J; } },
};
export { lanza };

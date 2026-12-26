/** Mapas chicos que alimentan al shader del terreno: qué material hay en cada punto. */
import { SIZE } from '../sim/data';

export const POR_CASILLA = 4;

const azar = (x: number, y: number) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Ruido suave, de -1 a 1. */
export function ruido(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j);
  const a = azar(i, j) * (1 - u) + azar(i + 1, j) * u, b = azar(i, j + 1) * (1 - u) + azar(i + 1, j + 1) * u;
  return (a * (1 - v) + b * v) * 2 - 1;
}

/**
 * Pinta los pesos: R agua, G arena, B tierra, A piso de bosque.
 * El ruido dobla los bordes para que no se note la cuadrícula.
 */
export function pesos(tiles: ArrayLike<number>, tierra: (x: number, y: number) => number): Uint8Array {
  const n = SIZE * POR_CASILLA, out = new Uint8Array(n * n * 4);
  const cerca = (pred: (t: number) => boolean) => {
    const m = new Float32Array(SIZE * SIZE);
    for (let i = 0; i < m.length; i++) m[i] = pred(tiles[i]) ? 1 : 0;
    return m;
  };
  const agua = cerca((t) => t === 1), bosque = cerca((t) => t === 4), mineral = cerca((t) => t === 2 || t === 5);
  // Orilla: casillas a una o dos de distancia del agua.
  const orilla = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    let d = 9;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (agua[(y + j) * SIZE + x + i] && x + i >= 0 && x + i < SIZE) d = Math.min(d, Math.hypot(i, j));
    orilla[y * SIZE + x] = Math.max(0, 1 - d / 2.3);
  }
  const lee = (m: Float32Array, x: number, y: number) => {
    x = Math.max(0, Math.min(SIZE - 1.001, x - 0.5)); y = Math.max(0, Math.min(SIZE - 1.001, y - 0.5));
    const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * SIZE + i;
    return (m[k] * (1 - u) + m[k + 1] * u) * (1 - v) + (m[k + SIZE] * (1 - u) + m[k + SIZE + 1] * u) * v;
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const px = (x + 0.5) / POR_CASILLA, py = (y + 0.5) / POR_CASILLA;
    const qx = px + ruido(px * 0.9, py * 0.9) * 0.55, qy = py + ruido(px * 0.9 + 40, py * 0.9) * 0.55;
    const k = (y * n + x) * 4, mancha = Math.max(0, ruido(px * 0.23 + 9, py * 0.23) - 0.42) * 1.5;
    out[k] = 255 * lee(agua, qx, qy);
    out[k + 1] = 255 * Math.min(1, lee(orilla, qx, qy) * 1.5);
    out[k + 2] = 255 * Math.min(1, Math.max(tierra(qx, qy), lee(mineral, qx, qy) * 0.85, mancha));
    out[k + 3] = 255 * lee(bosque, qx, qy);
  }
  return out;
}

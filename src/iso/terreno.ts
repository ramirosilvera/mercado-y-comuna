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
 * Pesos del terreno: R agua, G arena, B tierra, A piso de bosque.
 * El ruido dobla los bordes para que no se note la cuadrícula. Se puede
 * repintar solo un pedazo cuando se tala un árbol o aparece un edificio.
 */
export class Suelo {
  readonly n = SIZE * POR_CASILLA;
  readonly datos = new Uint8Array(this.n * this.n * 4);
  /** Cuánto pasto se gastó en cada casilla (alrededor de los edificios). */
  readonly gastado = new Float32Array(SIZE * SIZE);
  private agua = new Float32Array(SIZE * SIZE); private orilla = new Float32Array(SIZE * SIZE);
  private bosque = new Float32Array(SIZE * SIZE); private mineral = new Float32Array(SIZE * SIZE);

  constructor(tiles: ArrayLike<number>) {
    for (let i = 0; i < SIZE * SIZE; i++) { this.agua[i] = tiles[i] === 1 ? 1 : 0; this.casilla(i, tiles[i]); }
    this.orillar(0, 0, SIZE, SIZE);
    this.pintar(0, 0, SIZE, SIZE);
  }
  /** Orilla: casillas a una o dos de distancia del agua. */
  private orillar(x0: number, y0: number, x1: number, y1: number) {
    for (let y = Math.max(0, y0); y < Math.min(SIZE, y1); y++) for (let x = Math.max(0, x0); x < Math.min(SIZE, x1); x++) {
      let d = 9;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (this.agua[(y + j) * SIZE + x + i] && x + i >= 0 && x + i < SIZE) d = Math.min(d, Math.hypot(i, j));
      this.orilla[y * SIZE + x] = Math.max(0, 1 - d / 2.3);
    }
  }
  /** Cambió una casilla. Si entra o sale agua (la crecida), también cambia la orilla. */
  casilla(i: number, t: number) { const a = t === 1 ? 1 : 0; if (this.agua[i] !== a) { this.agua[i] = a; const x = i % SIZE, y = (i / SIZE) | 0; this.orillar(x - 2, y - 2, x + 3, y + 3); } this.bosque[i] = t === 4 ? 1 : 0; this.mineral[i] = t === 2 || t === 5 || t === 6 ? 1 : 0; }

  /** Gasta el pasto alrededor de un edificio de lado n. */
  pisar(bx: number, by: number, n: number, fuerza = 1) {
    for (let y = Math.max(0, by - 2); y < Math.min(SIZE, by + n + 2); y++) for (let x = Math.max(0, bx - 2); x < Math.min(SIZE, bx + n + 2); x++) {
      const d = Math.max(0, Math.hypot(x + 0.5 - bx - n / 2, y + 0.5 - by - n / 2) - n * 0.46);
      this.gastado[y * SIZE + x] = Math.max(this.gastado[y * SIZE + x], (1.1 - d * 0.72) * fuerza);
    }
  }

  private lee(m: Float32Array, x: number, y: number) {
    x = Math.max(0, Math.min(SIZE - 1.001, x - 0.5)); y = Math.max(0, Math.min(SIZE - 1.001, y - 0.5));
    const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * SIZE + i;
    return (m[k] * (1 - u) + m[k + 1] * u) * (1 - v) + (m[k + SIZE] * (1 - u) + m[k + SIZE + 1] * u) * v;
  }
  /** Repinta desde la casilla (x0, y0) hasta (x1, y1) sin incluirla. */
  pintar(x0: number, y0: number, x1: number, y1: number) {
    const { n, datos: out } = this;
    for (let y = y0 * POR_CASILLA; y < y1 * POR_CASILLA; y++) for (let x = x0 * POR_CASILLA; x < x1 * POR_CASILLA; x++) {
      const px = (x + 0.5) / POR_CASILLA, py = (y + 0.5) / POR_CASILLA;
      const qx = px + ruido(px * 0.9, py * 0.9) * 0.55, qy = py + ruido(px * 0.9 + 40, py * 0.9) * 0.55;
      const k = (y * n + x) * 4, mancha = Math.max(0, ruido(px * 0.23 + 9, py * 0.23) - 0.42) * 1.5;
      out[k] = 255 * this.lee(this.agua, qx, qy);
      out[k + 1] = 255 * Math.min(1, this.lee(this.orilla, qx, qy) * 1.5);
      out[k + 2] = 255 * Math.min(1, Math.max(this.lee(this.gastado, qx, qy), this.lee(this.mineral, qx, qy) * 0.85, mancha));
      out[k + 3] = 255 * this.lee(this.bosque, qx, qy);
    }
  }
}

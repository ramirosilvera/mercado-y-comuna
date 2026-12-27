/**
 * Lo que pasa en el Valle durante la partida: feria, cosecha, incendio, crecida, niebla y hallazgo.
 * Sale de la semilla y no toca el azar de la partida. Cada casilla que cambia tiene su espejo:
 * los dos bandos pierden o ganan lo mismo, a la misma distancia.
 */
import datos from '../../data/sucesos.json';
import { MAPAS, RULES, SIZE, BUILDINGS } from './data';
import { FOOD, FREE, idx, inMap, ORE, reachable, STONE, WATER, WOOD } from './map';
import type { SucesoId, State } from './types';

export const SUCESOS = datos;
export type FaseValle = 'aviso' | 'empieza' | 'termina';
const T = 10;

/** El suceso que está pasando ahora (no el que recién se anunció). */
export const pasa = (s: State, que: SucesoId) => { const a = s.valle?.ahora; return !!a && a.que === que && a.empezo; };
export const nuevoValle = () => ({ n: 0, prox: datos.primero * T });

/** Azar propio, para que prender o apagar los sucesos no cambie nada más de la partida. */
function azarDe(s: State) { let h = (Math.imul(s.seed ^ 0x9e3779b9, 2654435761) + Math.imul(s.valle!.n + 1, 40503)) | 0; return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const espejo = (i: number) => SIZE * SIZE - 1 - i;

function ocupadas(s: State) {
  const o = new Uint8Array(SIZE * SIZE);
  for (const e of s.ents) if (e.kind === 'building') { const n = BUILDINGS[e.type].size; for (let y = e.y; y < e.y + n; y++) for (let x = e.x; x < e.x + n; x++) if (inMap(x, y)) o[idx(x, y)] = 1; }
  return o;
}
const lejosDe = (s: State, i: number, a: { x: number; y: number }) => Math.hypot((i % SIZE) - a.x, ((i / SIZE) | 0) - a.y);
/** Distancia a la base más cercana. */
const aBase = (s: State, i: number) => Math.min(...s.starts.map((b) => lejosDe(s, i, b)));
const cercaDeFeria = (s: State, i: number) => s.ferias.some((f) => lejosDe(s, i, f) < 4);
/** ¿Se puede ir de una base a la otra y a las ferias si estas casillas se cierran? */
function sigueAbierto(s: State, cerrar: number[]) {
  const t = s.tiles.slice(); for (const i of cerrar) t[i] = WATER;
  const [a, b] = s.starts; for (const p of [a, b]) t[idx(p.x, p.y)] = FREE;
  return reachable(t, a, b) && s.ferias.every((f) => reachable(t, a, f));
}
/** Las casillas a menos de `r` de `c`, de la más cercana a la más lejana. */
const disco = (c: number, r: number) => { const cx = c % SIZE, cy = (c / SIZE) | 0, l: [number, number][] = []; for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = Math.hypot(x - cx, y - cy); if (inMap(x, y) && d <= r) l.push([d, idx(x, y)]); } return l.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((q) => q[1]); };

/** Elige dónde va a pasar. `null`: en este mapa, ahora, no hay lugar. */
function lugar(s: State, que: SucesoId): number[] | null {
  const r = azarDe(s), o = ocupadas(s), libre = (i: number) => s.tiles[i] === FREE && s.tiles[espejo(i)] === FREE && !o[i] && !o[espejo(i)];
  const todas = Array.from({ length: (SIZE * SIZE) / 2 }, (_, i) => i), al = <X>(l: X[]) => l[Math.floor(r() * l.length)];
  const conEspejo = (l: number[]) => l.flatMap((i) => [i, espejo(i)]);
  if (que === 'incendio') {
    const bosque = todas.filter((i) => s.tiles[i] === WOOD && s.tiles[espejo(i)] === WOOD && aBase(s, i) > 13);
    for (let v = 0; v < 12 && bosque.length; v++) {
      const l = disco(al(bosque), 3.6).filter((i) => s.tiles[i] === WOOD && s.tiles[espejo(i)] === WOOD && i < SIZE * SIZE / 2).slice(0, datos.incendio.casillas);
      if (l.length >= 5) return conEspejo(l);
    }
    return null;
  }
  if (que === 'crecida') {
    const agua = (x: number, y: number) => inMap(x, y) && s.tiles[idx(x, y)] === WATER;
    // Un vado: casilla libre con agua de los dos lados.
    const vado = (i: number) => { const x = i % SIZE, y = (i / SIZE) | 0; return [[1, 0], [0, 1], [1, 1], [1, -1]].some(([a, b]) => [1, -1].every((z) => [1, 2, 3, 4, 5].some((k) => agua(x + a * k * z, y + b * k * z)))); };
    const pasos = todas.filter((i) => libre(i) && aBase(s, i) > 10 && !cercaDeFeria(s, i));
    const vados = pasos.filter(vado);
    for (let v = 0; v < 14 && pasos.length; v++) {
      const c = al(vados.length ? vados : pasos.filter((i) => aBase(s, i) > 16)); if (c === undefined) return null;
      const l = conEspejo(disco(c, vados.length ? 4.2 : 3.4).filter((i) => libre(i) && (!vados.length || vado(i))));
      if (l.length >= 6 && sigueAbierto(s, l)) return [...new Set(l)];
    }
    return null;
  }
  if (que === 'cosecha') {
    const l: number[] = [], sitios = todas.filter((i) => { const b = aBase(s, i); return b > 8 && b < 22 && !cercaDeFeria(s, i) && disco(i, 1.5).every(libre); });
    for (let n = 0, v = 0; n < datos.cosecha.nuevos && v < 20 && sitios.length; v++) { const c = al(sitios); if (l.some((i) => Math.min(lejosDe(s, i, { x: c % SIZE, y: (c / SIZE) | 0 })) < 7)) continue; l.push(...conEspejo(disco(c, 1).slice(0, 4))); n++; }
    return l;
  }
  if (que === 'hallazgo') {
    const m = (SIZE - 1) / 2, d = (i: number) => Math.hypot((i % SIZE) - m, ((i / SIZE) | 0) - m), H = datos.hallazgo, n = H.metal + H.piedra;
    const l = todas.filter((i) => libre(i) && d(i) > 1.2 && d(i) < 9); if (l.length < n) return null;
    const c = al(l.sort((a, b) => d(a) - d(b) || a - b).slice(0, 12)), q = l.sort((a, b) => Math.hypot((a % SIZE) - (c % SIZE), ((a / SIZE) | 0) - ((c / SIZE) | 0)) - Math.hypot((b % SIZE) - (c % SIZE), ((b / SIZE) | 0) - ((c / SIZE) | 0)) || a - b).slice(0, n);
    const t = conEspejo(q); return sigueAbierto(s, t) ? t : null;
  }
  return [];
}

function empezar(s: State, a: NonNullable<NonNullable<State['valle']>['ahora']>) {
  // Entre el aviso y el comienzo alguien pudo construir ahí: esa casilla queda afuera, y su espejo también.
  const o = ocupadas(s), rinde = MAPAS[s.kind].rinde ?? 1;
  if (a.que !== 'incendio') a.tiles = a.tiles.filter((i) => s.tiles[i] === FREE && s.tiles[espejo(i)] === FREE && !o[i] && !o[espejo(i)]);
  const poner = (i: number, t: number, n: number) => { s.tiles[i] = t; s.amounts[i] = n; };
  if (a.que === 'crecida') { if (!sigueAbierto(s, a.tiles)) a.tiles = []; for (const i of a.tiles) poner(i, WATER, 0); }
  if (a.que === 'cosecha') {
    const tope = RULES.node.comida * rinde * datos.cosecha.repone;
    for (let i = 0; i < s.tiles.length; i++) if (s.tiles[i] === FOOD) s.amounts[i] = Math.max(s.amounts[i], tope);
    for (const i of a.tiles) poner(i, FOOD, RULES.node.comida * rinde);
  }
  if (a.que === 'hallazgo') a.tiles.forEach((i, k) => { const metal = (k >> 1) < datos.hallazgo.metal; poner(i, metal ? ORE : STONE, (metal ? RULES.node.metal : RULES.node.piedra) * datos.hallazgo.rinde); });
}

/** Un paso por segundo. Avisa por `cuenta` lo que hay que mostrar. */
export function pasoValle(s: State, cuenta: (que: SucesoId, fase: FaseValle, lugar?: { x: number; y: number }) => void) {
  const v = s.valle; if (!v || s.tick % T) return;
  const donde = (l: number[]) => (l.length ? { x: (l[0] % SIZE) + 0.5, y: ((l[0] / SIZE) | 0) + 0.5 } : undefined);
  if (!v.ahora) {
    if (s.tick < v.prox) return;
    const lista = MAPAS[s.kind].sucesos ?? [];
    for (let k = 0; k < lista.length; k++) {
      const que = lista[(v.n + k) % lista.length], tiles = lugar(s, que); if (!tiles) continue;
      const desde = s.tick + datos.aviso * T; v.ahora = { que, desde, hasta: desde + datos[que].dura * T, tiles, empezo: false, van: 0 };
      cuenta(que, 'aviso', donde(tiles)); return;
    }
    v.n++; v.prox = s.tick + datos.pausa * T; return;
  }
  const a = v.ahora;
  if (!a.empezo) { if (s.tick < a.desde) return; a.empezo = true; empezar(s, a); cuenta(a.que, 'empieza', donde(a.tiles)); }
  if (a.que === 'incendio') {
    // El fuego avanza de a pares y termina un poco antes que el suceso.
    const hasta = Math.min(a.tiles.length, Math.ceil(a.tiles.length * (s.tick - a.desde) / ((a.hasta - a.desde) * 0.8) / 2) * 2);
    for (; a.van < hasta; a.van++) { const i = a.tiles[a.van]; if (s.tiles[i] === WOOD) { s.tiles[i] = FREE; s.amounts[i] = 0; } }
  }
  if (s.tick < a.hasta) return;
  if (a.que === 'crecida') for (const i of a.tiles) if (s.tiles[i] === WATER) s.tiles[i] = FREE;
  delete v.ahora; v.n++; v.prox = s.tick + datos.pausa * T; cuenta(a.que, 'termina');
}

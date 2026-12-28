/**
 * Ovejas sueltas: son de quien las encuentra. Van solas hasta la Sede y ahí se vuelven comida;
 * si en el camino las cruza un rival y no hay nadie cuidándolas, cambian de dueño.
 */
import { DT, SIZE } from './data';
import { FREE, idx, inMap } from './map';
import { findPath } from './path';
import { distTo, rectOf, expand } from './state';
import type { Building, State } from './types';

export const OVEJA = { porBase: 3, medio: 1, comida: 50, vel: 0.95, ve: 3, roba: 2 };

/** Casillas donde nacen. Sale de la semilla y va en espejo: les quedan a los dos a la misma distancia. */
export function sueltas(s: State): NonNullable<State['ovejas']> {
  let h = Math.imul(s.seed ^ 0x51ed270b, 2654435761) | 0; const r = () => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x6d2b79f5 | 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  const l: NonNullable<State['ovejas']> = [], a = s.starts[0], ok = (x: number, y: number) => inMap(x, y) && inMap(SIZE - 1 - x, SIZE - 1 - y) && s.tiles[idx(x, y)] === FREE && s.tiles[idx(SIZE - 1 - x, SIZE - 1 - y)] === FREE && !l.some((o) => Math.hypot(o.x - x, o.y - y) < 4);
  const poner = (d0: number, d1: number, n: number) => { for (let v = 0, k = 0; v < 90 && k < n; v++) {
    const g = r() * Math.PI * 2, d = d0 + r() * (d1 - d0), x = Math.round(a.x + Math.cos(g) * d), y = Math.round(a.y + Math.sin(g) * d);
    if (!ok(x, y) || Math.hypot(x - s.starts[1].x, y - s.starts[1].y) < d) continue;
    l.push({ x: x + 0.5, y: y + 0.5, de: -1, camino: [] }, { x: SIZE - x - 0.5, y: SIZE - y - 0.5, de: -1, camino: [] }); k++;
  } };
  poner(8, 14, OVEJA.porBase); poner(17, 24, OVEJA.medio);
  return l;
}

export function pasoOvejas(s: State, grids: Uint8Array[], avisar: (que: 'suma' | 'llega' | 'roba', p: number, x: number, y: number) => void) {
  if (!s.ovejas?.length) return;
  let llego = false;
  for (const [i, o] of s.ovejas.entries()) {
    if ((s.tick + i * 3) % 5 === 0) {
      // Quién la ve de más cerca. Quien ya la tiene no la pierde mientras alguien suyo ande al lado.
      const cerca = [Infinity, Infinity];
      for (const e of s.ents) if (e.kind === 'unit' && e.hp > 0) cerca[e.owner] = Math.min(cerca[e.owner], Math.hypot(e.x - o.x, e.y - o.y));
      const q = cerca[0] === cerca[1] ? -1 : cerca[0] < cerca[1] ? 0 : 1;
      if (q >= 0 && q !== o.de && (o.de < 0 ? cerca[q] <= OVEJA.ve : cerca[q] <= OVEJA.roba && cerca[1 - q] > OVEJA.ve)) { avisar(o.de < 0 ? 'suma' : 'roba', q, o.x, o.y); o.de = q; o.camino = []; o.espera = 0; }
    }
    if (o.de < 0) continue;
    const sede = s.ents.find((e): e is Building => e.type === 'sede' && e.owner === o.de && e.hp > 0); if (!sede) continue;
    if (distTo(o.x, o.y, sede) <= 1) { const pl = s.players[o.de]; pl.res.comida += OVEJA.comida; pl.stats.gathered += OVEJA.comida; pl.stats.ovejas = (pl.stats.ovejas ?? 0) + 1; avisar('llega', o.de, o.x, o.y); o.de = -2; llego = true; continue; }
    const g = grids[o.de];
    if (!o.camino.length || g[o.camino[0]]) {
      if ((o.espera = (o.espera ?? 0) - 1) > 0) continue;
      o.camino = findPath(g, Math.floor(o.x), Math.floor(o.y), expand(rectOf(sede), 1)); o.espera = 20;
      if (!o.camino.length) continue;
    }
    const n = o.camino[0], tx = (n % SIZE) + 0.5, ty = ((n / SIZE) | 0) + 0.5, d = Math.hypot(tx - o.x, ty - o.y), v = OVEJA.vel * DT;
    if (d <= v) { o.x = tx; o.y = ty; o.camino.shift(); } else { o.x += ((tx - o.x) / d) * v; o.y += ((ty - o.y) / d) * v; }
  }
  if (llego) { s.ovejas = s.ovejas.filter((o) => o.de !== -2); }
}

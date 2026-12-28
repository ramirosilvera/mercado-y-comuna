/**
 * Los sellos del rey: tres piedras viejas que quedaron de cuando el Valle tenía dueño.
 * Las toma quien deja tropa al lado sin nadie enfrente, y mientras son suyas dan metal. No hacen ganar: dan motivo para salir.
 */
import { DT, SIZE, UNITS } from './data';
import { FREE, idx, inMap } from './map';
import type { State, Unit } from './types';

export const SELLO = { radio: 3, toma: 8, metal: 0.2 };
export type AvisoSello = 'toma' | 'pierde';

/** Uno al medio y dos en espejo, a los costados: les quedan a los dos a la misma distancia. */
export function colocarSellos(s: State): NonNullable<State['sellos']> {
  const libre = (x: number, y: number) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!inMap(x + dx, y + dy) || s.tiles[idx(x + dx, y + dy)] !== FREE) return false; return !s.ferias.some((f) => Math.hypot(f.x - x, f.y - y) < 4); };
  const cerca = (cx: number, cy: number, vale: (x: number, y: number) => boolean, R = 11) => { let m: { x: number; y: number } | null = null, md = R + 1; for (let y = cy - R; y <= cy + R; y++) for (let x = cx - R; x <= cx + R; x++) { const d = Math.hypot(x - cx, y - cy); if (d < md && libre(x, y) && vale(x, y)) { md = d; m = { x, y }; } } return m; };
  const [a, b] = s.starts, l: { x: number; y: number }[] = [], M = (SIZE - 1) / 2, dx = b.x - a.x, dy = b.y - a.y, D = Math.hypot(dx, dy), espejo = (q: { x: number; y: number }) => ({ x: SIZE - 1 - q.x, y: SIZE - 1 - q.y });
  // El del medio tiene que quedar parejo: sobre la línea donde los dos llegan igual.
  const medio = cerca(Math.round(M), Math.round(M), (x, y) => Math.abs(Math.hypot(x - a.x, y - a.y) - Math.hypot(x - b.x, y - b.y)) < 1.5, SIZE >> 1); if (medio) l.push(medio);
  const lado = cerca(Math.round(M - (dy / D) * SIZE * 0.3), Math.round(M + (dx / D) * SIZE * 0.3), (x, y) => { const e = espejo({ x, y }); return libre(e.x, e.y) && l.every((o) => Math.hypot(o.x - x, o.y - y) > 8); });
  if (lado) l.push(lado, espejo(lado));
  return l.map((q) => ({ x: q.x + 0.5, y: q.y + 0.5, de: -1, quien: -1, va: 0 }));
}
/** Cuentan los que pueden defenderlo: ni trabajadores, ni caravanas, ni el explorador. */
export const cuidaSello = (u: Unit) => UNITS[u.type].dmg > 0 && u.type !== 'trabajador' && u.type !== 'explorador' && u.type !== 'caravana';

export function pasoSellos(s: State, avisar: (que: AvisoSello, p: number, x: number, y: number) => void) {
  if (!s.sellos?.length || s.tick % 5) return;
  const paso = 5 * DT;
  for (const q of s.sellos) {
    const hay = [false, false];
    for (const e of s.ents) if (e.kind === 'unit' && e.hp > 0 && !hay[e.owner] && cuidaSello(e) && Math.hypot(e.x - q.x, e.y - q.y) <= SELLO.radio) hay[e.owner] = true;
    const p = hay[0] === hay[1] ? -1 : hay[0] ? 0 : 1;
    if (hay[0] && hay[1]) { /* en disputa: no avanza ni retrocede */ }
    else if (p >= 0 && p !== q.de) {
      if (q.quien !== p) { q.quien = p; q.va = 0; }
      if ((q.va += paso / SELLO.toma) >= 1 - 1e-6) { const antes = q.de; q.de = p; q.va = 0; q.quien = -1; if (antes >= 0) avisar('pierde', antes, q.x, q.y); avisar('toma', p, q.x, q.y); }
    } else if (q.va > 0) { q.va = Math.max(0, q.va - paso / SELLO.toma); if (!q.va) q.quien = -1; }
    if (q.de >= 0) { const pl = s.players[q.de]; pl.res.metal += SELLO.metal * paso; pl.stats.sellos = (pl.stats.sellos ?? 0) + SELLO.metal * paso; }
  }
}

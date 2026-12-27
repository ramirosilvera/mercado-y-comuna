/** Lo que hace distinta a la tropa propia de cada facción. Cada una depende de cómo se juega su facción. */
import { CIVS } from './data';
import { enHuelga, enTerreno, postsOf } from './rasgos';
import { distTo } from './state';
import type { State, Unit } from './types';

const cerca = (s: State, u: Unit, r: number, vale: (e: State['ents'][number]) => boolean) =>
  s.ents.some((e) => e.owner === u.owner && e !== u && e.hp > 0 && vale(e) && distTo(u.x, u.y, e) <= r);
const conCaravana = (s: State, u: Unit) => cerca(s, u, 7, (e) => e.type === 'caravana' || (e.type === 'lonja' && e.kind === 'building' && e.done));
const junto = (s: State, u: Unit) => postsOf(s, u.owner).some((q) => distTo(u.x, u.y, q) <= 10);
const piquetes = (s: State, u: Unit) => {
  let n = 0;
  for (const e of s.ents) if (e.kind === 'unit' && e.type === 'piquete' && e.owner === u.owner && e !== u && e.hp > 0 && Math.hypot(e.x - u.x, e.y - u.y) <= 4) n++;
  return Math.min(8, n);
};

/** Cuánto más pega ahora (1 = normal). */
export function golpePropio(s: State, u: Unit): number {
  // La huelga y la bandera empujan a toda su gente.
  if (s.players[u.owner].huelga) { const k = (enHuelga(s, u.owner) ? 1 + CIVS.huelga.golpe : 1) * (cerca(s, u, CIVS.huelga.banderaRadio, (e) => e.type === 'abanderada') ? 1 + CIVS.huelga.bandera : 1); if (k > 1) return k; }
  switch (u.type) {
    case 'escolta': return conCaravana(s, u) ? 1.25 : 1;
    case 'piquete': return 1 + 0.06 * piquetes(s, u);
    case 'avanzada': return junto(s, u) ? 1.15 : 1;
    default: return 1;
  }
}
/** Qué parte del daño recibe ahora (1 = todo). */
export function aguantePropio(s: State, u: Unit): number {
  if (u.type === 'guardian') return s.players[u.owner].civ === 'propiedad' && enTerreno(s, u.owner, u.x, u.y) ? 0.65 : 1;
  if (u.type === 'escolta') return conCaravana(s, u) ? 0.75 : 1;
  return 1;
}
export const pasoPropio = (s: State, u: Unit) => (u.type === 'avanzada' && junto(s, u) ? 1.3 : 1);
/** Un Agitador rival cerca le quita ganas de pelear. No se acumula. */
export const desanimado = (s: State, u: { x: number; y: number; owner: number }) =>
  s.ents.some((e) => e.kind === 'unit' && e.type === 'agitador' && e.owner !== u.owner && e.hp > 0 && Math.hypot(e.x - u.x, e.y - u.y) <= 5);
/** La Brigada sale más barata un rato después de cumplir una meta. */
export const costoPropio = (s: State, p: number, type: string) =>
  (type === 'brigada' && s.tick < (s.players[p].brigada ?? 0) ? 1 - CIVS.planificacion.brigadaMenos : 1);
/** Si la ventaja propia está activa, para mostrarla en la ficha. */
export const propiaActiva = (s: State, u: Unit) => golpePropio(s, u) > 1 || aguantePropio(s, u) < 1 || pasoPropio(s, u) > 1;

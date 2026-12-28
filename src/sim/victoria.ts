/**
 * Cómo se gana. Hay dos caminos: destruir la Sede rival, o cumplir la idea de tu facción.
 * El Mercado gana acumulando y la Comuna, organizando. Al llegar al 100% se levanta la obra
 * final, a la vista de todos, y corre una cuenta: el rival la frena derribándola.
 */
import ideas from '../../data/ideas.json';
import { BUILDINGS, DT, isTroop, RULES, UNITS, type CivId } from './data';
import { idx } from './map';
import { enTerreno, postsActive, postsOf } from './rasgos';
import { addBuilding, canPlace, centerOf, distTo, popUsed } from './state';
import type { Building, State } from './types';

export interface Idea { nombre: string; art: string; obra: string; meta: number; corto: string; que: string; frena: string }
export const IDEAS = ideas as unknown as Record<CivId, Idea> & { cuenta: number; espera: number; aviso: number };
export const textoIdea = (c: CivId) => IDEAS[c].que.replace('{n}', IDEAS[c].meta.toLocaleString('es-AR')).replace('{m}', String(IDEAS[c].meta / 60));
export const conIdeas = (s: State) => s.reglas === 'ideas';

/** Todo lo que se puede avanzar: las eras y las mejoras. */
export const TECNICA = RULES.eras.length - 1 + Object.keys(RULES.upgrades).length;
/** Cuánto lleva hecho, en la unidad de su objetivo. */
export function llevaHecho(s: State, p: number): number {
  const pl = s.players[p], st = pl.stats;
  switch (pl.civ) {
    case 'talleres': return st.gathered;
    case 'liga': return st.viajes ?? 0;
    case 'propiedad': return pl.idea?.terreno ?? 0;
    case 'destruccion': return pl.era - 1 + pl.upgrades.length + (pl.era < RULES.eras.length ? 0 : Math.min(IDEAS.destruccion.meta - TECNICA, s.ents.filter((e) => e.kind === 'unit' && e.owner === p && isTroop(e.type) && !e.vieja).length));
    case 'comuna': return popUsed(s, p) - s.ents.filter((e) => e.kind === 'unit' && e.owner === p && e.type === 'trabajador' && e.order.t === 'idle').length;
    case 'vanguardia': return (st.frente ?? 0) * DT;
    case 'planificacion': return st.metas ?? 0;
    case 'hegemonia': return st.sumadas ?? 0;
    case 'demanda': return (st.pleno ?? 0) * DT;
    case 'huelga': return st.huelguistas ?? 0;
  }
}
export const avanceIdea = (s: State, p: number) => Math.max(0, Math.min(1, llevaHecho(s, p) / IDEAS[s.players[p].civ].meta));
export const obraFinal = (s: State, p: number) => s.ents.find((e): e is Building => e.kind === 'building' && e.owner === p && e.type === 'obrafinal');

/** Parte del mapa transitable que cubre el terreno de La Propiedad Privada. */
function terrenoCubierto(s: State, p: number): number {
  let tierra = 0, mio = 0;
  // De a dos casillas: alcanza para medir y cuesta un cuarto.
  for (let y = 1; y < s.size; y += 2) for (let x = 1; x < s.size; x += 2) {
    const t = s.tiles[idx(x, y)]; if (t === 1 || t === 2) continue;
    tierra++; if (enTerreno(s, p, x, y)) mio++;
  }
  return (100 * mio) / Math.max(1, tierra);
}

function levantarObra(s: State, p: number): Building | null {
  const c = s.starts[p], n = BUILDINGS.obrafinal.size;
  for (let r = 3; r < 18; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = c.x + dx, y = c.y + dy;
    if (canPlace(s, p, 'obrafinal', x, y)) return addBuilding(s, p, 'obrafinal', x, y, true);
  }
  return null;
}

/** El rival se entera de dónde está aunque no la vea. */
function verObra(s: State, p: number, o: Building | null) {
  if (o) s.players[1 - p].seen[o.id] = { type: o.type, x: o.x, y: o.y, owner: p };
  return o;
}
function olvidar(s: State, p: number) { const v = s.players[1 - p].seen; for (const k of Object.keys(v)) if (v[k].type === 'obrafinal') delete v[k]; }

/** Hasta qué distancia de un edificio rival cuenta un puesto. */
const CERCA = 16;
export type AvisoIdea = (p: number, que: 'cerca' | 'obra' | 'frenada') => void;

/** Un paso de las reglas. Devuelve quién ganó por su idea, si alguien ganó. */
export function pasoIdeas(s: State, avisar: AvisoIdea): number | null {
  for (const p of [0, 1]) {
    const pl = s.players[p], I = (pl.idea ??= { falta: null, espera: 0, terreno: 0, cerca: false });
    if (pl.civ === 'propiedad' && s.tick % 20 === p * 10) I.terreno = terrenoCubierto(s, p);
    if (pl.civ === 'vanguardia' && postsActive(s, p)) {
      const rivales = s.ents.filter((e): e is Building => e.kind === 'building' && e.owner !== p && e.done && e.type !== 'puesto' && e.type !== 'muralla' && e.type !== 'puerta');
      pl.stats.frente = (pl.stats.frente ?? 0) + Math.min(3, postsOf(s, p).filter((q) => { const c = centerOf(q); return rivales.some((b) => distTo(c.x, c.y, b) <= CERCA); }).length);
    }
    if (s.tick % 5 !== 0 && I.falta === null) continue;
    const va = avanceIdea(s, p), obra = obraFinal(s, p);
    if (!I.cerca && va >= IDEAS.aviso) { I.cerca = true; avisar(p, 'cerca'); }
    if (I.falta === null) {
      // En la campaña el rival no gana por su idea antes del minuto 25 (35 en la batalla final): primero, que se pueda jugar el capítulo.
      if (va >= 1 && s.tick >= I.espera && (p === 0 || !s.campana?.ritmo || s.tick * DT >= (s.campana.final ? 35 : 25) * 60) && verObra(s, p, levantarObra(s, p))) { I.falta = IDEAS.cuenta / DT; avisar(p, 'obra'); }
      continue;
    }
    if (!obra) { I.falta = null; I.espera = s.tick + IDEAS.espera / DT; olvidar(s, p); avisar(p, 'frenada'); continue; }
    // Si el objetivo se deshizo (menos gente, menos terreno), la cuenta espera.
    if (va < 1) continue;
    if (--I.falta <= 0) return p;
  }
  return null;
}

export interface Puntos { economia: number; ejercito: number; tecnologia: number; pueblo: number; influencia: number; total: number }
/** Cuánto vale haber cumplido entera la idea propia. Es la misma cuenta para todas las facciones. */
const INFLUENCIA = 300, SELLO_VALE = 60;
/** Puntaje por rubro. No da ni quita nada en la partida: es para saber quién va mejor. */
export function puntos(s: State, p: number): Puntos {
  const pl = s.players[p], st = pl.stats;
  let tropa = 0, obras = 0;
  for (const e of s.ents) {
    if (e.owner !== p) continue;
    if (e.kind === 'unit') { if (isTroop(e.type)) tropa += UNITS[e.type].pop; }
    else { if (e.done && e.type !== 'muralla' && e.type !== 'puerta') obras++; for (const u of e.inside) if (isTroop(u.type)) tropa += UNITS[u.type].pop; }
  }
  const r = {
    economia: Math.round(st.gathered / 10),
    ejercito: Math.round(tropa * 15 + st.killed * 12 + st.razed * 50),
    tecnologia: (pl.era - 1) * 110 + pl.upgrades.length * 50,
    pueblo: popUsed(s, p) * 8 + obras * 15,
    influencia: (conIdeas(s) ? Math.round(avanceIdea(s, p) * INFLUENCIA) : 0) + (s.sellos?.filter((q) => q.de === p).length ?? 0) * SELLO_VALE,
  };
  return { ...r, total: r.economia + r.ejercito + r.tecnologia + r.pueblo + r.influencia };
}
export const ventajaTiempo = (s: State) => { const [a, b] = [avanceIdea(s, 0), avanceIdea(s, 1)]; return a !== b ? (a > b ? 0 : 1) : puntos(s, 0).total >= puntos(s, 1).total ? 0 : 1; };

/** Economía y reglas de los bloques. Lo propio de cada facción está en `rasgos.ts`. */
import { bloqueDe, BUILDINGS, DT, RESOURCES, RULES, SIZE, sueloDe, type Res } from './data';
import { idx } from './map';
import { setOrder, resOfTile, unitCost } from './commands';
import { GOLPES, parado } from './pensadores';
import { listos, RASGOS, rasgosDe } from './rasgos';
import type { Building, State, Unit } from './types';

export const workRes = (u: Unit): Res | null => (u.order.t === 'gather' ? u.order.res : u.order.t === 'farm' ? 'comida' : null);

/** Cantidad de trabajadores por tarea de cada jugador. */
export function taskCounts(s: State): Record<Res, number>[] {
  const out = s.players.map(() => ({ comida: 0, materiales: 0, metal: 0, piedra: 0 }));
  for (const e of s.ents) {
    if (e.kind !== 'unit') continue;
    const r = workRes(e);
    if (r) out[e.owner][r]++;
  }
  return out;
}

export function gatherMultiplier(s: State, u: Unit, res: Res, counts: Record<Res, number>[]): number {
  const pl = s.players[u.owner];
  let m = pl.upgrades.includes('herramientas') ? 1.15 : 1;
  if (res === 'metal' && listos(s, u.owner, 'fundicion')) m *= 1.2;
  if (pl.animo && s.tick < pl.animo.hasta) m *= 1 + pl.animo.k;
  if (pl.faena && s.tick < pl.faena) m *= 1 + GOLPES.faena.k!;
  const suelo = RASGOS[pl.civ].suelo;
  if (suelo.junta && u.order.t === 'gather' && sueloDe(s.kind) === suelo.tipo && counts[u.owner][res] >= suelo.junta.desde) m *= 1 + suelo.bono;
  for (let p = 0; p < s.players.length; p++) if (p !== u.owner) m *= rasgosDe(s, p).frenaJunta?.(s, p) ?? 1;
  return RASGOS[pl.civ].recolecta?.(s, u, res, counts, m) ?? m;
}

/** Velocidad de producción de un edificio (1 = normal). */
export function productionSpeed(s: State, b: Building): number {
  if (parado(s, b)) return 0;
  let v = (rasgosDe(s, b.owner).produccion?.(s, b, 1) ?? 1) * (s.players[b.owner].alambre ? 10 : 1);
  for (let p = 0; p < s.players.length; p++) if (p !== b.owner) v = rasgosDe(s, p).frena?.(s, p, b, v) ?? v;
  return v;
}

/** Nadie queda atrás: el fondo común de los comunistas devuelve parte de lo que costó una unidad caída. */
export function fondoComun(s: State, u: Unit, avisar: (p: number, res: Res, n: number) => void) {
  const pl = s.players[u.owner];
  if (bloqueDe(pl.civ) !== 'comuna') return;
  const cost = unitCost(s, u.owner, u.type);
  for (const r of RESOURCES) { const n = Math.round((cost[r] ?? 0) * RULES.bloques.devuelve); if (n > 0) { pl.res[r] += n; avisar(u.owner, r, n); } }
}

/** Interés, mantenimiento de los puestos y reparto automático. */
export function civTick(s: State, avisar: (p: number, res: Res, n: number) => void, plan: (p: number, ok: boolean) => void) {
  // El capital rinde: los capitalistas cobran interés por el metal guardado.
  const B = RULES.bloques;
  if (s.tick % (B.interesCada / DT) === 0) s.players.forEach((pl, p) => {
    const n = bloqueDe(pl.civ) === 'mercado' ? Math.floor(Math.min(B.interesTope, pl.res.metal * B.interes)) : 0;
    if (n > 0) { pl.res.metal += n; avisar(p, 'metal', n); }
  });
  // Los precios del mercado vuelven de a poco a lo normal.
  if (s.tick % 100 === 0) for (const r of RESOURCES) s.market[r] += (1 - s.market[r]) * 0.03;
  s.players.forEach((_, p) => rasgosDe(s, p).tick?.(s, p, avisar, plan));
}

/** Manda un trabajador a la fuente conocida más cercana de un recurso. */
export function assignTo(s: State, u: Unit, res: Res): boolean {
  if (res === 'comida') {
    const farm = s.ents.find((e): e is Building => e.kind === 'building' && e.owner === u.owner && e.done
      && !!BUILDINGS[e.type].farm && !s.ents.some((o) => o.id === e.farmer && o.kind === 'unit' && o.order.t === 'farm' && o.order.target === e.id));
    if (farm) { farm.farmer = u.id; setOrder(u, { t: 'farm', target: farm.id }); return true; }
  }
  const tile = nearestResource(s, u.owner, u.x, u.y, res);
  if (tile < 0) return false;
  setOrder(u, { t: 'gather', tile, res });
  return true;
}

/** Casilla del recurso más cercana, ya explorada y con un lado libre; -1 si no hay. */
export function nearestResource(s: State, p: number, x: number, y: number, res: Res, maxDist = 99): number {
  const explored = s.players[p].explored;
  let best = -1, bestD = maxDist * maxDist;
  for (let i = 0; i < s.tiles.length; i++) {
    if (!explored[i] || resOfTile(s.tiles[i]) !== res) continue;
    const tx = i % SIZE, ty = (i / SIZE) | 0;
    const d = (tx + 0.5 - x) ** 2 + (ty + 0.5 - y) ** 2;
    if (d >= bestD) continue;
    const open = (tx > 0 && s.tiles[idx(tx - 1, ty)] === 0) || (tx < SIZE - 1 && s.tiles[idx(tx + 1, ty)] === 0)
      || (ty > 0 && s.tiles[idx(tx, ty - 1)] === 0) || (ty < SIZE - 1 && s.tiles[idx(tx, ty + 1)] === 0);
    if (open) { best = i; bestD = d; }
  }
  return best;
}

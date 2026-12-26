/** Las reglas propias de cada civilización. */
import { bloqueDe, BUILDINGS, CIVS, DT, RESOURCES, RULES, SIZE, type Res } from './data';
import { idx } from './map';
import { setOrder, resOfTile, unitCost } from './commands';
import { centerOf, distTo } from './state';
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
  if (pl.civ === 'talleres') {
    if (counts[u.owner][res] >= CIVS.talleres.groupMin) m *= 1 + CIVS.talleres.groupBonus;
    if (u.taskTime >= CIVS.talleres.tiredAfter) m *= 1 - CIVS.talleres.tiredPenalty;
  } else if (pl.civ === 'liga') {
    m *= pl.favorite === res ? 1 + CIVS.liga.bonus : 1 - CIVS.liga.penalty;
  } else if (pl.civ === 'comuna' && pl.era >= 2) {
    m *= 1 + CIVS.comuna.gatherBonus;
  }
  return m;
}

export const postsOf = (s: State, p: number) =>
  s.ents.filter((e): e is Building => e.kind === 'building' && e.owner === p && e.type === 'puesto' && e.done);

/** Los puestos funcionan solo si se puede pagar el mantenimiento. */
export const postsActive = (s: State, p: number) => s.players[p].res.materiales > 0;

export function bureaucracy(s: State, p: number): number {
  if (s.players[p].civ !== 'vanguardia') return 0;
  const consejos = s.ents.filter((e) => e.kind === 'building' && e.owner === p && e.type === 'consejo' && e.done).length;
  const extra = postsOf(s, p).length - CIVS.vanguardia.freePosts - consejos;
  return Math.max(0, extra) * CIVS.vanguardia.bureaucracy;
}

/** Velocidad de producción de un edificio (1 = normal). */
export function productionSpeed(s: State, b: Building): number {
  const pl = s.players[b.owner];
  let v = 1;
  if (pl.civ === 'talleres') {
    const n = s.ents.filter((e) => e.kind === 'building' && e.owner === b.owner && e.type === 'manufactura' && e.done).length;
    v *= 1 + 0.12 * Math.min(2, n);
  }
  if (pl.civ === 'comuna' && pl.era === 1) v /= 1 + CIVS.comuna.slowEra1;
  v *= 1 - bureaucracy(s, b.owner);
  const c = centerOf(b);
  for (let p = 0; p < s.players.length; p++) {
    if (p === b.owner || s.players[p].civ !== 'vanguardia' || !postsActive(s, p)) continue;
    // No se acumula: con uno alcanza.
    if (postsOf(s, p).some((q) => distTo(c.x, c.y, q) <= CIVS.vanguardia.radius)) v *= 1 - CIVS.vanguardia.slow;
  }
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
export function civTick(s: State, avisar: (p: number, res: Res, n: number) => void) {
  // El capital rinde: los capitalistas cobran interés por el metal guardado.
  const B = RULES.bloques;
  if (s.tick % (B.interesCada / DT) === 0) s.players.forEach((pl, p) => {
    const n = bloqueDe(pl.civ) === 'mercado' ? Math.floor(Math.min(B.interesTope, pl.res.metal * B.interes)) : 0;
    if (n > 0) { pl.res.metal += n; avisar(p, 'metal', n); }
  });
  // Los precios del mercado vuelven de a poco a lo normal.
  if (s.tick % 100 === 0) for (const r of RESOURCES) s.market[r] += (1 - s.market[r]) * 0.03;
  for (let p = 0; p < s.players.length; p++) {
    const pl = s.players[p];
    if (pl.civ === 'vanguardia') {
      pl.res.materiales = Math.max(0, pl.res.materiales - postsOf(s, p).length * CIVS.vanguardia.upkeep * DT);
    }
    if (pl.civ === 'comuna' && pl.priorities && s.tick % 20 === p * 10) redistribute(s, p);
  }
}

function redistribute(s: State, p: number) {
  const weights = s.players[p].priorities!;
  const total = RESOURCES.reduce((a, r) => a + weights[r], 0);
  if (total <= 0) return;
  const workers = s.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === p && e.type === 'trabajador'
    && (e.order.t === 'idle' || e.order.t === 'gather' || e.order.t === 'farm'));
  const want = { comida: 0, materiales: 0, metal: 0, piedra: 0 };
  const rest = RESOURCES.map((r) => ({ r, f: (weights[r] / total) * workers.length }));
  let used = 0;
  for (const q of rest) { want[q.r] = Math.floor(q.f); used += want[q.r]; }
  rest.sort((a, b) => (b.f % 1) - (a.f % 1));
  for (let i = 0; used < workers.length; i++, used++) want[rest[i % rest.length].r]++;

  const have = { comida: 0, materiales: 0, metal: 0, piedra: 0 };
  const free: Unit[] = [];
  for (const u of workers) {
    const r = workRes(u);
    if (r && have[r] < want[r]) have[r]++;
    else free.push(u);
  }
  for (const u of free) {
    const needed = RESOURCES.filter((r) => have[r] < want[r]).sort((a, b) => want[b] - have[b] - (want[a] - have[a]));
    for (const r of needed) {
      if (assignTo(s, u, r)) { have[r]++; break; }
    }
  }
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

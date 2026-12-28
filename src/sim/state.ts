import { BUILDINGS, escalon, RESOURCES, RULES, SIZE, UNITS, useSize, type BuildingType, type CivId, type MapKind, type MapSize, type Res, type UnitType } from './data';
import { FREE, generateMap, idx, inMap } from './map';
import { RASGOS, rasgosDe } from './rasgos';
import { nuevoValle, pasa, SUCESOS } from './sucesos';
import { sueltas } from './ovejas';
import { colocarSellos } from './sellos';
import type { Building, Entity, Player, Rect, State, Unit } from './types';

export interface PlayerSetup { civ: CivId; bot: Player['bot']; favorite?: Res }

export interface MapSetup { kind?: MapKind; size?: MapSize; reglas?: State['reglas']; sucesos?: boolean; pensadores?: boolean; ovejas?: boolean; sellos?: boolean }

export function createGame(seed: number, setups: [PlayerSetup, PlayerSetup], m: MapSetup = {}): State {
  const { size, pop } = RULES.maps[m.size ?? 'chico'];
  useSize(size);
  const kind = m.kind ?? 'llanura';
  const map = generateMap(seed, kind);
  const s: State = {
    version: 2, eras: 4, reglas: m.reglas ?? 'ideas', puntaje: [], size, kind, popMax: pop, market: { comida: 1, materiales: 1, metal: 1, piedra: 1 }, history: [], seed, rng: (seed ^ 0x5f3759df) | 0, tick: 0, nextId: 1,
    ...map,
    players: setups.map((p) => newPlayer(p)),
    ents: [], winner: null, endReason: null, bots: [null, null],
  };
  if (m.sucesos) s.valle = nuevoValle();
  if (m.pensadores) for (const p of s.players) p.golpes = [];
  if (m.ovejas) s.ovejas = sueltas(s);
  if (m.sellos) s.sellos = colocarSellos(s);
  s.players.forEach((_, p) => {
    const st = s.starts[p];
    addBuilding(s, p, 'sede', st.x - 1, st.y - 1, true);
    const dir = p === 0 ? 2 : -2;
    for (let i = 0; i < RULES.start.workers; i++) addUnit(s, p, 'trabajador', st.x + dir + 0.5, st.y - 2 + i + 0.5);
    addUnit(s, p, 'explorador', st.x + dir * 1.5 + 0.5, st.y + 0.5);
  });
  updateFog(s);
  return s;
}

function newPlayer(p: PlayerSetup): Player {
  return {
    civ: p.civ, bot: p.bot,
    res: { comida: RULES.start.comida, materiales: RULES.start.materiales, metal: RULES.start.metal, piedra: RULES.start.piedra },
    era: 1, upgrades: [],
    favorite: p.favorite ?? 'comida',
    priorities: null, plan: null, castigo: 0, impulso: 0,
    explored: new Array(SIZE * SIZE).fill(0), visible: new Array(SIZE * SIZE).fill(0),
    seen: {}, alert: null,
    stats: { gathered: 0, trained: 0, lost: 0, killed: 0, built: 0, razed: 0, obras: 0 },
    ...RASGOS[p.civ].inicio?.(),
  };
}

/** Vida completa de una unidad, con el escalón de la tropa de su dueño. */
export const vidaMax = (s: State, u: { type: UnitType; owner: number }) => UNITS[u.type].hp * (UNITS[u.type].linea ? RULES.tropa.hp[escalon(s.players[u.owner].upgrades) - 1] : 1);

export function addUnit(s: State, owner: number, type: UnitType, x: number, y: number): Unit {
  const u: Unit = {
    id: s.nextId++, kind: 'unit', type, owner, x, y, hp: vidaMax(s, { type, owner }), order: { t: 'idle' },
    path: [], needPath: false, stuck: 0, retries: 0, cd: 0,
    carry: 0, carryRes: null, returning: false, taskRes: null, taskTime: 0, pause: 0,
    stance: s.players[owner]?.actitud ?? 'agresiva', resume: null,
  };
  s.ents.push(u);
  return u;
}

export function addBuilding(s: State, owner: number, type: BuildingType, x: number, y: number, done: boolean): Building {
  const def = BUILDINGS[type];
  const b: Building = {
    id: s.nextId++, kind: 'building', type, owner, x, y, hp: done ? def.hp : def.hp * 0.1,
    done, progress: done ? 1 : 0, queue: [], rally: null, cd: 0, farmer: 0, inside: [],
  };
  s.ents.push(b);
  return b;
}

export const sizeOf = (b: Building) => BUILDINGS[b.type].size;
export const rectOf = (b: Building): Rect => ({ x0: b.x, y0: b.y, x1: b.x + sizeOf(b) - 1, y1: b.y + sizeOf(b) - 1 });
export const expand = (r: Rect, k: number): Rect => ({ x0: r.x0 - k, y0: r.y0 - k, x1: r.x1 + k, y1: r.y1 + k });
export const centerOf = (e: Entity) => (e.kind === 'unit' ? { x: e.x, y: e.y } : { x: e.x + sizeOf(e) / 2, y: e.y + sizeOf(e) / 2 });

/** Distancia desde un punto al borde de la entidad. */
export function distTo(x: number, y: number, e: Entity): number {
  if (e.kind === 'unit') return Math.hypot(e.x - x, e.y - y);
  const n = sizeOf(e);
  return Math.hypot(Math.max(e.x - x, 0, x - e.x - n), Math.max(e.y - y, 0, y - e.y - n));
}

/** El trabajador que está sembrando esta granja ahora, si hay uno. */
export const labrador = (ents: Iterable<Entity>, b: Building): Unit | undefined => { for (const u of ents) if (u.id === b.farmer) return u.kind === 'unit' && u.owner === b.owner && u.hp > 0 && u.order.t === 'farm' && u.order.target === b.id ? u : undefined; return undefined; };

/**
 * Casillas por las que no se puede pasar. Las puertas dejan pasar a su dueño, y un cimiento
 * que nadie empezó no tapa nada: si no, un toque alcanzaría para encerrar a un ejército.
 */
export function blockedGrid(s: State, p = -1, out: Uint8Array = new Uint8Array(SIZE * SIZE)): Uint8Array {
  for (let i = 0; i < s.tiles.length; i++) out[i] = s.tiles[i] === FREE ? 0 : 1;
  for (const e of s.ents) {
    if (e.kind !== 'building' || BUILDINGS[e.type].farm || (e.type === 'puerta' && e.owner === p && e.done) || (!e.done && e.progress === 0)) continue;
    const n = sizeOf(e);
    for (let y = e.y; y < e.y + n; y++) for (let x = e.x; x < e.x + n; x++) out[y * SIZE + x] = 1;
  }
  return out;
}

export function canPlace(s: State, player: number, type: BuildingType, x: number, y: number): boolean {
  const n = BUILDINGS[type].size;
  if (!inMap(x, y)) return false;
  for (let ty = y; ty < y + n; ty++) for (let tx = x; tx < x + n; tx++) {
    if (!inMap(tx, ty) || s.tiles[idx(tx, ty)] !== FREE || !s.players[player].explored[idx(tx, ty)]) return false;
  }
  if (s.ferias.some((f) => x <= f.x + 1 && x + n > f.x - 1 && y <= f.y + 1 && y + n > f.y - 1)) return false;
  if (s.sellos?.some((q) => x < q.x + 1.5 && x + n > q.x - 1.5 && y < q.y + 1.5 && y + n > q.y - 1.5)) return false;
  // La puerta puede reemplazar un tramo de muralla propia.
  return !s.ents.some((e) => e.kind === 'building' && !(type === 'puerta' && e.type === 'muralla' && e.owner === player && e.done) && x < e.x + sizeOf(e) && x + n > e.x && y < e.y + sizeOf(e) && y + n > e.y);
}

export function popUsed(s: State, p: number): number {
  let n = 0;
  for (const e of s.ents) {
    if (e.owner !== p) continue;
    if (e.kind === 'unit') n += UNITS[e.type].pop;
    else for (const u of e.inside) n += UNITS[u.type].pop;
  }
  return n;
}
export function popCap(s: State, p: number): number {
  let n = 0;
  for (const e of s.ents) if (e.kind === 'building' && e.owner === p && e.done) n += BUILDINGS[e.type].pop ?? 0;
  return Math.min(s.popMax, n);
}

export const canAfford = (pl: Player, cost: Partial<Record<Res, number>>) => RESOURCES.every((r) => pl.res[r] >= (cost[r] ?? 0));
export function pay(pl: Player, cost: Partial<Record<Res, number>>, sign = 1) {
  for (const r of RESOURCES) {
    const n = sign * (cost[r] ?? 0);
    pl.res[r] -= n;
    if (pl.gasto !== undefined) pl.gasto = Math.max(0, pl.gasto + n);
  }
}

export function updateFog(s: State) {
  useSize(s.size);
  const corta = pasa(s, 'niebla') ? SUCESOS.niebla.vista : 1;
  s.players.forEach((pl, p) => {
    pl.visible.fill(pl.todo ? 1 : 0);
    for (const z of s.zonas ?? []) if (z.que === 'vista' && z.p === p && s.tick < z.hasta) for (let y = Math.floor(z.y - z.r); y <= z.y + z.r; y++) for (let x = Math.floor(z.x - z.r); x <= z.x + z.r; x++) if (inMap(x, y) && Math.hypot(x - z.x, y - z.y) <= z.r) { pl.visible[idx(x, y)] = 1; pl.explored[idx(x, y)] = 1; }
    for (const e of s.ents) {
      if (e.owner !== p) continue;
      const c = centerOf(e);
      const r = Math.max(2, Math.round((e.kind === 'unit' ? UNITS[e.type].sight : (BUILDINGS[e.type].sight ?? 5)) * corta));
      const cx = Math.floor(c.x), cy = Math.floor(c.y);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r + 1 || !inMap(cx + dx, cy + dy)) continue;
        const i = idx(cx + dx, cy + dy);
        pl.visible[i] = 1;
        pl.explored[i] = 1;
      }
    }
    const alive = new Set<string>();
    for (const e of s.ents) {
      if (e.kind !== 'building' || e.owner === p) continue;
      alive.add(String(e.id));
      if (buildingVisible(pl, e)) pl.seen[e.id] = { type: e.type, x: e.x, y: e.y, owner: e.owner };
    }
    // Un edificio recordado se olvida cuando se vuelve a mirar el lugar y ya no está.
    for (const [id, m] of Object.entries(pl.seen)) if (!alive.has(id) && pl.visible[idx(m.x, m.y)]) delete pl.seen[id];
  });
}

export function buildingVisible(pl: Player, b: Building): boolean {
  const n = sizeOf(b);
  for (let y = b.y; y < b.y + n; y++) for (let x = b.x; x < b.x + n; x++) if (pl.visible[idx(x, y)]) return true;
  return false;
}
export const entityVisible = (pl: Player, e: Entity) =>
  e.kind === 'unit' ? !!pl.visible[idx(Math.floor(e.x), Math.floor(e.y))] : buildingVisible(pl, e);

export const isTired = (s: State, u: Unit) =>
  u.taskTime >= (rasgosDe(s, u.owner).cansancio ?? Infinity);

export const serialize = (s: State) => JSON.stringify(s);
export function deserialize(text: string): State {
  const s = JSON.parse(text) as State;
  if (s.version !== 2 || !Array.isArray(s.ents)) throw new Error('Partida guardada incompatible');
  // Partidas guardadas antes de las facciones nuevas.
  for (const p of s.players) { p.plan ??= null; p.castigo ??= 0; p.impulso ??= 0; p.stats.obras ??= p.stats.built; }
  s.reglas ??= 'conquista'; s.puntaje ??= [];
  // Antes había tres eras: la segunda es Gremios y la última, Máquinas.
  if (!s.eras) {
    for (const p of s.players) { if (p.era === 3) { p.era = 4; for (const k of ['tropa2', 'tropa3'] as const) if (!p.upgrades.includes(k)) p.upgrades.push(k); } if (p.plan) p.plan.hasta = Math.max(p.plan.hasta, s.tick + 1); }
    s.eras = 4;
    for (const e of s.ents) for (const u of e.kind === 'unit' ? [e] : e.inside) u.hp *= vidaMax(s, u) / UNITS[u.type].hp;
  }
  useSize(s.size);
  return s;
}

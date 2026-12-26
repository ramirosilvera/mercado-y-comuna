/** Órdenes: la única forma de influir en la partida. La usan igual el jugador y el bot. */
import { BUILDINGS, CIVS, RESOURCES, RULES, SIZE, UNITS, type BuildingType, type Cost, type Res, type UnitType, type Upgrade } from './data';
import { FOOD, idx, inMap, ORE, WOOD } from './map';
import { addBuilding, canAfford, canPlace, pay, popCap, popUsed } from './state';
import type { Building, Entity, Job, Order, State, Unit } from './types';

export type Command =
  | { t: 'move' | 'amove'; ids: number[]; x: number; y: number }
  | { t: 'attack'; ids: number[]; target: number }
  | { t: 'gather'; ids: number[]; x: number; y: number }
  | { t: 'work'; ids: number[]; target: number }
  | { t: 'build'; ids: number[]; type: BuildingType; x: number; y: number }
  | { t: 'train'; building: number; unit: UnitType }
  | { t: 'age' }
  | { t: 'upgrade'; id: Upgrade }
  | { t: 'cancel'; building: number }
  | { t: 'rally'; building: number; x: number; y: number }
  | { t: 'stop'; ids: number[] }
  | { t: 'rotate' }
  | { t: 'priority'; weights: Record<Res, number> | null }
  | { t: 'surrender' };

export const resOfTile = (t: number): Res | null => (t === FOOD ? 'comida' : t === WOOD ? 'materiales' : t === ORE ? 'metal' : null);

export function setOrder(u: Unit, order: Order) {
  u.order = order;
  u.path = [];
  u.needPath = order.t !== 'idle';
  u.stuck = 0;
  u.retries = 0;
  u.returning = false;
}

/** Casillas en espiral para que un grupo no se amontone en un punto. */
export function spread(x: number, y: number, n: number): { x: number; y: number }[] {
  const out = [{ x, y }];
  for (let r = 1; out.length < n && r < 9; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r) out.push({ x: x + dx * 0.8, y: y + dy * 0.8 });
    }
  }
  return out;
}

/** La Vanguardia moviliza: sus tropas cuestan menos. */
export function unitCost(s: State, p: number, type: UnitType): Cost {
  const cost = UNITS[type].cost;
  if (s.players[p].civ !== 'vanguardia' || type === 'trabajador' || type === 'caravana') return cost;
  return Object.fromEntries(Object.entries(cost).map(([r, n]) => [r, Math.round(n * (1 - CIVS.vanguardia.discount))]));
}

export function jobCost(s: State, p: number, job: Pick<Job, 't' | 'id'>): Cost {
  if (job.t === 'unit') return unitCost(s, p, job.id as UnitType);
  if (job.t === 'upgrade') return RULES.upgrades[job.id as Upgrade].cost;
  return RULES.eras[s.players[p].era].cost ?? {};
}

const queuedAnywhere = (s: State, p: number, t: Job['t'], id?: string) =>
  s.ents.some((e) => e.kind === 'building' && e.owner === p && e.queue.some((j) => j.t === t && (!id || j.id === id)));

/** Motivo por el que no se puede encargar algo, o null si se puede. */
export function whyNot(s: State, p: number, b: Building, t: Job['t'], id: string): string | null {
  const pl = s.players[p];
  if (b.owner !== p || !b.done) return 'El edificio no está listo';
  if (b.queue.length >= 5) return 'La cola está llena';
  if (t === 'unit') {
    const def = UNITS[id as UnitType];
    if (def.at !== b.type) return 'Acá no se entrena';
    if (def.era > pl.era) return `Necesita la era ${RULES.eras[def.era - 1].nombre}`;
    if (popUsed(s, p) + def.pop > popCap(s, p)) return popCap(s, p) >= RULES.popMax ? 'Llegaste al máximo de población' : 'Falta población: construí una Vivienda';
  } else if (t === 'age') {
    if (b.type !== 'sede') return 'Se avanza desde la Sede';
    if (pl.era >= RULES.eras.length) return 'Ya estás en la última era';
    if (queuedAnywhere(s, p, 'age')) return 'Ya estás avanzando';
  } else {
    const def = RULES.upgrades[id as Upgrade];
    if (b.type !== 'taller') return 'Se investiga en el Taller';
    if (def.era > pl.era) return `Necesita la era ${RULES.eras[def.era - 1].nombre}`;
    if (pl.upgrades.includes(id as Upgrade) || queuedAnywhere(s, p, 'upgrade', id)) return 'Ya la tenés';
  }
  if (!canAfford(pl, jobCost(s, p, { t, id }))) return 'No alcanzan los recursos';
  return null;
}

export function whyNotBuild(s: State, p: number, type: BuildingType): string | null {
  const pl = s.players[p];
  const def = BUILDINGS[type];
  if (type === 'sede') return 'No se puede construir otra Sede';
  if (def.civ && def.civ !== pl.civ) return 'Es de otra civilización';
  if (def.era > pl.era) return `Necesita la era ${RULES.eras[def.era - 1].nombre}`;
  if (type === 'puesto' && s.ents.filter((e) => e.kind === 'building' && e.owner === p && e.type === 'puesto').length >= CIVS.vanguardia.maxPosts)
    return 'Llegaste al máximo de puestos';
  if (!canAfford(pl, def.cost)) return 'No alcanzan los recursos';
  return null;
}

function queue(s: State, p: number, b: Building, t: Job['t'], id: string): boolean {
  if (whyNot(s, p, b, t, id)) return false;
  pay(s.players[p], jobCost(s, p, { t, id }));
  const time = t === 'unit' ? UNITS[id as UnitType].time : t === 'upgrade' ? RULES.upgrades[id as Upgrade].time : RULES.eras[s.players[p].era].time!;
  b.queue.push({ t, id, left: time, total: time });
  return true;
}

export function command(s: State, p: number, c: Command): boolean {
  if (s.winner !== null) return false;
  const pl = s.players[p];
  const byId = new Map<number, Entity>(s.ents.map((e) => [e.id, e]));
  const units = 'ids' in c ? c.ids.map((i) => byId.get(i)).filter((e): e is Unit => !!e && e.kind === 'unit' && e.owner === p) : [];
  const workers = units.filter((u) => u.type === 'trabajador');
  const own = (id: number) => {
    const e = byId.get(id);
    return e && e.kind === 'building' && e.owner === p ? e : null;
  };
  switch (c.t) {
    case 'move':
    case 'amove': {
      if (!inMap(Math.floor(c.x), Math.floor(c.y))) return false;
      const movers = units.filter((u) => u.type !== 'caravana');
      const spots = spread(c.x, c.y, movers.length);
      movers.forEach((u, i) => {
        const q = spots[i] ?? spots[0];
        const x = Math.min(SIZE - 0.5, Math.max(0.5, q.x)), y = Math.min(SIZE - 0.5, Math.max(0.5, q.y));
        setOrder(u, { t: c.t === 'amove' && u.type !== 'trabajador' ? 'amove' : 'move', x, y });
      });
      return movers.length > 0;
    }
    case 'attack': {
      const target = byId.get(c.target);
      if (!target || target.owner === p) return false;
      for (const u of units) if (u.type !== 'caravana') setOrder(u, { t: 'attack', target: target.id });
      return units.length > 0;
    }
    case 'gather': {
      if (!inMap(c.x, c.y)) return false;
      const res = resOfTile(s.tiles[idx(c.x, c.y)]);
      if (!res) return false;
      for (const u of workers) setOrder(u, { t: 'gather', tile: idx(c.x, c.y), res });
      return workers.length > 0;
    }
    case 'work': {
      // Sobre un edificio propio: terminar, reparar o sembrar.
      const b = own(c.target);
      if (!b) return false;
      let farmerSet = !!byId.get(b.farmer);
      for (const u of workers) {
        if (b.done && BUILDINGS[b.type].farm) {
          if (!farmerSet) { b.farmer = u.id; farmerSet = true; setOrder(u, { t: 'farm', target: b.id }); }
        } else if (!b.done || b.hp < BUILDINGS[b.type].hp) setOrder(u, { t: 'build', target: b.id });
      }
      return workers.length > 0;
    }
    case 'build': {
      if (!workers.length || whyNotBuild(s, p, c.type) || !canPlace(s, p, c.type, c.x, c.y)) return false;
      pay(pl, BUILDINGS[c.type].cost);
      const b = addBuilding(s, p, c.type, c.x, c.y, false);
      for (const u of workers) setOrder(u, { t: 'build', target: b.id });
      return true;
    }
    case 'train': {
      const b = own(c.building);
      return !!b && queue(s, p, b, 'unit', c.unit);
    }
    case 'age': {
      const b = s.ents.find((e): e is Building => e.kind === 'building' && e.owner === p && e.type === 'sede');
      return !!b && queue(s, p, b, 'age', 'era');
    }
    case 'upgrade': {
      const b = s.ents.find((e): e is Building => e.kind === 'building' && e.owner === p && e.type === 'taller' && e.done && e.queue.length < 5);
      return !!b && queue(s, p, b, 'upgrade', c.id);
    }
    case 'cancel': {
      const b = own(c.building);
      if (!b) return false;
      const job = b.queue.pop();
      if (job) pay(pl, jobCost(s, p, job), -1);
      else if (!b.done) { pay(pl, BUILDINGS[b.type].cost, -1); b.hp = 0; }
      return true;
    }
    case 'rally': {
      const b = own(c.building);
      if (!b || !inMap(Math.floor(c.x), Math.floor(c.y))) return false;
      b.rally = { x: c.x, y: c.y };
      return true;
    }
    case 'stop':
      for (const u of units) setOrder(u, { t: 'idle' });
      return true;
    case 'rotate': {
      if (pl.civ !== 'talleres') return false;
      let n = 0;
      for (const e of s.ents) {
        if (e.kind !== 'unit' || e.owner !== p || e.taskTime < CIVS.talleres.tiredAfter) continue;
        e.taskTime = 0;
        e.pause = CIVS.talleres.rotatePause;
        n++;
      }
      return n > 0;
    }
    case 'priority': {
      if (pl.civ !== 'comuna') return false;
      if (c.weights && RESOURCES.some((r) => !(c.weights![r] >= 0))) return false;
      pl.priorities = c.weights ? { ...c.weights } : null;
      return true;
    }
    case 'surrender':
      s.winner = 1 - p;
      s.endReason = 'rendicion';
      return true;
  }
}

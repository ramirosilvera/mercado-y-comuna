/** Avance de la partida en pasos fijos de 1/10 de segundo. */
import { BUILDINGS, CIVS, DT, RESOURCES, RULES, SIZE, UNITS, type Res, type Upgrade, type UnitType } from './data';
import { resOfTile, setOrder } from './commands';
import { botStep } from './bot';
import { civTick, gatherMultiplier, nearestResource, productionSpeed, taskCounts, workRes } from './civ';
import { FREE, idx } from './map';
import { findPath, inRect } from './path';
import {
  addUnit, blockedGrid, centerOf, distTo, entityVisible, expand, popCap, popUsed, rectOf, updateFog,
} from './state';
import type { Building, Entity, Rect, State, Unit } from './types';

const PATHS_PER_TICK = 16;
const blocked = new Uint8Array(SIZE * SIZE);
let byId = new Map<number, Entity>();

export function step(s: State) {
  if (s.winner !== null) return;
  s.tick++;
  botStep(s, 0);
  botStep(s, 1);
  byId = new Map(s.ents.map((e) => [e.id, e]));
  blockedGrid(s, blocked);
  const counts = taskCounts(s);
  let budget = PATHS_PER_TICK;

  // La lista puede crecer mientras se recorre (unidades nuevas): se recorre una copia.
  for (const e of s.ents.slice()) {
    if (e.hp <= 0) continue;
    if (e.kind === 'building') { buildingTick(s, e); continue; }
    if (e.cd > 0) e.cd -= DT;
    if (e.pause > 0) { e.pause -= DT; continue; }
    act(s, e, counts);
    if (e.needPath && budget > 0 && (e.id + s.tick) % 2 === 0) { budget--; plan(s, e); }
    move(s, e);
  }
  separate(s);
  civTick(s);
  cleanup(s);
  if (s.tick % 5 === 0) updateFog(s);
  checkEnd(s);
}

// ---------- unidades ----------

function goalOf(s: State, u: Unit): Rect | null {
  const o = u.order;
  const tileRect = (i: number): Rect => { const x = i % SIZE, y = (i / SIZE) | 0; return { x0: x, y0: y, x1: x, y1: y }; };
  const point = (x: number, y: number): Rect => tileRect(idx(Math.floor(x), Math.floor(y)));
  switch (o.t) {
    case 'idle': return null;
    case 'move': case 'amove': return point(o.x, o.y);
    case 'attack': {
      const t = byId.get(o.target);
      if (!t) return null;
      const k = Math.max(1, Math.floor(UNITS[u.type].range / 1.42 + 0.5));
      return expand(t.kind === 'building' ? rectOf(t) : point(t.x, t.y), k);
    }
    case 'gather': {
      if (!u.returning) return expand(tileRect(o.tile), 1);
      const d = dropoff(s, u);
      return d ? expand(rectOf(d), 1) : null;
    }
    case 'farm': { const b = byId.get(o.target); return b && b.kind === 'building' ? rectOf(b) : null; }
    case 'build': { const b = byId.get(o.target); return b && b.kind === 'building' ? expand(rectOf(b), 1) : null; }
    case 'trade': {
      if (o.leg === 0) { const f = s.ferias[o.feria]; return expand({ x0: f.x, y0: f.y, x1: f.x, y1: f.y }, 1); }
      const b = byId.get(o.lonja);
      return b && b.kind === 'building' ? expand(rectOf(b), 1) : null;
    }
  }
}

function plan(s: State, u: Unit) {
  u.needPath = false;
  const goal = goalOf(s, u);
  if (!goal) return;
  const cx = Math.floor(u.x), cy = Math.floor(u.y);
  u.path = findPath(blocked, cx, cy, goal);
  // Ya está en una casilla válida pero en una punta, fuera de alcance: va al centro.
  if (!u.path.length && inRect(cx, cy, goal) && Math.hypot(u.x - cx - 0.5, u.y - cy - 0.5) > 0.1) u.path = [idx(cx, cy)];
  const o = u.order;
  // En movimientos, el último paso va al punto exacto.
  if ((o.t === 'move' || o.t === 'amove') && !u.path.length && Math.hypot(o.x - u.x, o.y - u.y) > 0.2
    && !blocked[idx(Math.floor(o.x), Math.floor(o.y))]) u.path = [idx(Math.floor(o.x), Math.floor(o.y))];
}

function move(s: State, u: Unit) {
  if (!u.path.length) return;
  const next = u.path[0];
  if (blocked[next]) { u.path = []; u.needPath = true; return; }
  let tx = (next % SIZE) + 0.5, ty = ((next / SIZE) | 0) + 0.5;
  const o = u.order;
  if (u.path.length === 1 && (o.t === 'move' || o.t === 'amove') && idx(Math.floor(o.x), Math.floor(o.y)) === next) { tx = o.x; ty = o.y; }
  const d = Math.hypot(tx - u.x, ty - u.y);
  const v = UNITS[u.type].speed * DT;
  const ox = u.x, oy = u.y;
  if (d <= v) { u.x = tx; u.y = ty; u.path.shift(); }
  else { u.x += ((tx - u.x) / d) * v; u.y += ((ty - u.y) / d) * v; }
  if (Math.hypot(u.x - ox, u.y - oy) < v * 0.25 && d > v) u.stuck++;
}

const stop = (u: Unit) => { u.path = []; u.needPath = false; };

/** Si llegó al final del camino y no alcanza, vuelve a buscar; tras varios fallos, desiste. */
function approach(u: Unit): boolean {
  if (u.path.length || u.needPath) return true;
  if (++u.retries > 6) return false;
  u.needPath = true;
  return true;
}

function act(s: State, u: Unit, counts: Record<Res, number>[]) {
  const def = UNITS[u.type];
  if (blocked[idx(Math.floor(u.x), Math.floor(u.y))]) eject(u);
  if (u.stuck > 12) { u.stuck = 0; u.retries++; u.path = []; u.needPath = true; }

  const r = workRes(u);
  if (r) {
    if (u.taskRes !== r) { u.taskRes = r; u.taskTime = 0; }
    u.taskTime += DT;
  }

  const o = u.order;
  const military = u.type !== 'trabajador' && u.type !== 'caravana';
  if (military && (o.t === 'idle' || o.t === 'amove') && (s.tick + u.id) % 5 === 0) {
    const t = acquire(s, u);
    if (t) { setOrder(u, { t: 'attack', target: t.id, back: o.t === 'amove' ? { x: o.x, y: o.y } : undefined }); return; }
  }

  switch (o.t) {
    case 'idle': return;
    case 'move': case 'amove': {
      if (Math.hypot(o.x - u.x, o.y - u.y) < 0.7) { stop(u); u.order = { t: 'idle' }; return; }
      if (!u.path.length && !u.needPath) {
        if (++u.retries > 3) u.order = { t: 'idle' };
        else u.needPath = true;
      }
      return;
    }
    case 'attack': {
      const t = byId.get(o.target);
      if (!t || t.hp <= 0) {
        if (o.back) setOrder(u, { t: 'amove', x: o.back.x, y: o.back.y });
        else { stop(u); u.order = { t: 'idle' }; }
        return;
      }
      const d = distTo(u.x, u.y, t);
      if (d <= def.range) {
        stop(u);
        u.retries = 0;
        if (u.cd <= 0) { u.cd = def.cd; hit(s, u, t); }
        return;
      }
      // Persecución: recalcular cada tanto porque el blanco se mueve.
      if (t.kind === 'unit' && (s.tick + u.id) % 10 === 0) u.needPath = true;
      if (!approach(u)) {
        if (o.back) setOrder(u, { t: 'amove', x: o.back.x, y: o.back.y });
        else u.order = { t: 'idle' };
      }
      return;
    }
    case 'gather': gather(s, u, o.tile, o.res, counts); return;
    case 'farm': {
      const b = byId.get(o.target);
      if (!b || b.kind !== 'building' || !b.done) { u.order = { t: 'idle' }; return; }
      if (distTo(u.x, u.y, b) <= 0.1) {
        stop(u);
        u.retries = 0;
        const gain = RULES.gather.farm * gatherMultiplier(s, u, 'comida', counts) * DT;
        s.players[u.owner].res.comida += gain;
        s.players[u.owner].stats.gathered += gain;
      } else if (!approach(u)) u.order = { t: 'idle' };
      return;
    }
    case 'build': construct(s, u, o.target); return;
    case 'trade': trade(s, u, o); return;
  }
}

function gather(s: State, u: Unit, tile: number, res: Res, counts: Record<Res, number>[]) {
  const pl = s.players[u.owner];
  if (u.carryRes && u.carryRes !== res) { u.carry = 0; }
  u.carryRes = res;
  if (u.returning) {
    const d = dropoff(s, u);
    if (!d) return;
    if (distTo(u.x, u.y, d) <= 0.9) {
      pl.res[res] += u.carry;
      pl.stats.gathered += u.carry;
      u.carry = 0; u.returning = false; u.retries = 0;
      u.path = []; u.needPath = true;
    } else if (!approach(u)) u.order = { t: 'idle' };
    return;
  }
  const retarget = () => {
    const next = nearestResource(s, u.owner, (tile % SIZE) + 0.5, ((tile / SIZE) | 0) + 0.5, res, 14);
    if (next >= 0 && next !== tile) setOrder(u, { t: 'gather', tile: next, res });
    else {
      const far = nearestResource(s, u.owner, u.x, u.y, res);
      if (far >= 0 && far !== tile) setOrder(u, { t: 'gather', tile: far, res });
      else u.order = { t: 'idle' };
    }
  };
  if (resOfTile(s.tiles[tile]) !== res) { retarget(); return; }
  const tx = tile % SIZE, ty = (tile / SIZE) | 0;
  const d = Math.hypot(Math.max(tx - u.x, 0, u.x - tx - 1), Math.max(ty - u.y, 0, u.y - ty - 1));
  if (d > 0.9) {
    if (!approach(u)) retarget();
    return;
  }
  stop(u);
  u.retries = 0;
  const take = Math.min(s.amounts[tile], RULES.gather[res] * gatherMultiplier(s, u, res, counts) * DT);
  s.amounts[tile] -= take;
  u.carry += take;
  if (s.amounts[tile] <= 0.001) { s.tiles[tile] = FREE; s.amounts[tile] = 0; }
  if (u.carry >= RULES.carry) { u.returning = true; u.needPath = true; }
}

function dropoff(s: State, u: Unit): Building | null {
  let best: Building | null = null, bestD = Infinity;
  for (const e of s.ents) {
    if (e.kind !== 'building' || e.owner !== u.owner || !e.done || !BUILDINGS[e.type].drop || e.hp <= 0) continue;
    const d = distTo(u.x, u.y, e);
    if (d < bestD) { best = e; bestD = d; }
  }
  return best;
}

function construct(s: State, u: Unit, target: number) {
  const b = byId.get(target);
  if (!b || b.kind !== 'building' || b.hp <= 0) { u.order = { t: 'idle' }; return; }
  const def = BUILDINGS[b.type];
  if (b.done && b.hp >= def.hp) {
    if (def.farm && !(byId.get(b.farmer) as Unit | undefined)?.order.t.startsWith('farm')) {
      b.farmer = u.id;
      setOrder(u, { t: 'farm', target: b.id });
    } else u.order = { t: 'idle' };
    stop(u);
    return;
  }
  if (distTo(u.x, u.y, b) > 0.9) {
    if (!approach(u)) u.order = { t: 'idle' };
    return;
  }
  stop(u);
  u.retries = 0;
  if (!b.done) {
    const rate = DT / def.time;
    b.progress = Math.min(1, b.progress + rate);
    b.hp = Math.min(def.hp, b.hp + def.hp * 0.9 * rate);
    if (b.progress >= 1) { b.done = true; s.players[b.owner].stats.built++; }
  } else b.hp = Math.min(def.hp, b.hp + def.hp * 0.015 * DT);
}

function trade(s: State, u: Unit, o: Extract<Unit['order'], { t: 'trade' }>) {
  const lonja = byId.get(o.lonja);
  if (!lonja || lonja.kind !== 'building' || lonja.hp <= 0) { u.order = { t: 'idle' }; return; }
  const f = s.ferias[o.feria];
  const d = o.leg === 0 ? Math.hypot(f.x + 0.5 - u.x, f.y + 0.5 - u.y) : distTo(u.x, u.y, lonja);
  if (d <= 1.6) {
    if (o.leg === 1) {
      const pl = s.players[u.owner];
      // Comercio: trae lo que más falta entre lo que no es la especialidad.
      const wanted = RESOURCES.filter((r) => r !== pl.favorite).sort((a, b) => pl.res[a] - pl.res[b])[0];
      const c = centerOf(lonja);
      const gain = Math.hypot(f.x - c.x, f.y - c.y) * CIVS.liga.caravanPerTile;
      pl.res[wanted] += gain;
      pl.stats.gathered += gain;
    }
    o.leg = o.leg === 0 ? 1 : 0;
    u.path = []; u.needPath = true; u.retries = 0;
  } else if (!approach(u)) { u.retries = 0; u.needPath = true; }
}

/** Saca a una unidad que quedó dentro de algo (por ejemplo, un edificio recién puesto). */
function eject(u: Unit) {
  const cx = Math.floor(u.x), cy = Math.floor(u.y);
  for (let r = 1; r < 6; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || blocked[idx(x, y)]) continue;
      u.x = x + 0.5; u.y = y + 0.5; u.path = []; u.needPath = u.order.t !== 'idle';
      return;
    }
  }
}

function acquire(s: State, u: Unit): Entity | null {
  const sight = UNITS[u.type].sight;
  const pl = s.players[u.owner];
  let best: Entity | null = null, bestScore = Infinity;
  for (const e of s.ents) {
    if (e.owner === u.owner || e.hp <= 0) continue;
    const d = distTo(u.x, u.y, e);
    if (d > sight || !entityVisible(pl, e)) continue;
    // Primero tropas y torres; después trabajadores; los edificios al final.
    let score = d;
    if (e.kind === 'building') score += e.type === 'torre' ? 1 : 8;
    else if (e.type === 'trabajador' || e.type === 'caravana') score += 3;
    if (u.type === 'artilleria') score = d + (e.kind === 'building' ? 0 : 4);
    else if (e.kind === 'unit' && UNITS[u.type].vs[e.type]) score -= 2;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}

// ---------- combate ----------

export const siegeMultiplier = (tick: number) =>
  1 + Math.max(0, tick * DT / 60 - RULES.siegeFromMin) * RULES.siegePerMin;

function hit(s: State, u: Unit, t: Entity) {
  const def = UNITS[u.type];
  const pl = s.players[u.owner];
  const power = def.dmg * (u.type !== 'trabajador' && pl.upgrades.includes('armas') ? 1.15 : 1);
  damage(s, u, t, power);
  if (def.splash) {
    const c = centerOf(t);
    for (const e of s.ents) {
      if (e === t || e.owner === u.owner || e.kind !== 'unit' || e.hp <= 0) continue;
      if (Math.hypot(e.x - c.x, e.y - c.y) <= def.splash) damage(s, u, e, power * 0.5);
    }
  }
}

function damage(s: State, attacker: Unit | Building, t: Entity, power: number) {
  const key = t.kind === 'building' ? 'edificio' : t.type;
  let amount = power;
  if (attacker.kind === 'unit') amount *= UNITS[attacker.type].vs[key] ?? 1;
  if (t.kind === 'building') amount *= RULES.buildingArmor * siegeMultiplier(s.tick);
  else if (s.players[t.owner].upgrades.includes('blindaje') && t.type !== 'trabajador') amount *= 0.85;
  const before = t.hp;
  t.hp -= amount;
  const owner = s.players[t.owner];
  const c = centerOf(t);
  owner.alert = { x: c.x, y: c.y, tick: s.tick };
  if (before > 0 && t.hp <= 0) {
    if (t.kind === 'unit') { owner.stats.lost++; s.players[attacker.owner].stats.killed++; }
    else s.players[attacker.owner].stats.razed++;
  }
  // Las tropas sin orden o avanzando responden a quien las ataca.
  if (t.kind === 'unit' && attacker.kind === 'unit' && t.type !== 'trabajador' && t.type !== 'caravana'
    && (t.order.t === 'idle' || t.order.t === 'amove')) {
    setOrder(t, { t: 'attack', target: attacker.id, back: t.order.t === 'amove' ? { x: t.order.x, y: t.order.y } : undefined });
  }
}

// ---------- edificios ----------

function buildingTick(s: State, b: Building) {
  if (!b.done) return;
  const def = BUILDINGS[b.type];
  if (def.dmg) {
    if (b.cd > 0) b.cd -= DT;
    else {
      const c = centerOf(b);
      let best: Unit | null = null, bestD = def.range!;
      for (const e of s.ents) {
        if (e.kind !== 'unit' || e.owner === b.owner || e.hp <= 0) continue;
        const d = Math.hypot(e.x - c.x, e.y - c.y);
        if (d <= bestD) { best = e; bestD = d; }
      }
      if (best) { b.cd = def.cd!; damage(s, b, best, def.dmg); }
      else b.cd = 0.3;
    }
  }
  const job = b.queue[0];
  if (b.type === 'sede') emergencyWorker(s, b);
  if (!job) return;
  const pl = s.players[b.owner];
  // Sin lugar en la población, la unidad espera terminada.
  const step = DT * productionSpeed(s, b);
  job.left = Math.max(0, job.left - step);
  if (job.left > 0) return;
  if (job.t === 'unit') {
    const type = job.id as UnitType;
    if (popUsed(s, b.owner) + UNITS[type].pop > popCap(s, b.owner)) return;
    spawn(s, b, type);
    pl.stats.trained++;
  } else if (job.t === 'age') pl.era++;
  else pl.upgrades.push(job.id as Upgrade);
  b.queue.shift();
}

/** Nadie queda trabado: sin trabajadores y sin comida para pagar uno, la Sede lo entrena gratis. */
function emergencyWorker(s: State, sede: Building) {
  const pl = s.players[sede.owner];
  if (pl.res.comida >= (UNITS.trabajador.cost.comida ?? 0)) return;
  if (sede.queue.some((j) => j.t === 'unit' && j.id === 'trabajador')) return;
  if (s.ents.some((e) => e.kind === 'unit' && e.owner === sede.owner && e.type === 'trabajador' && e.hp > 0)) return;
  sede.queue.unshift({ t: 'unit', id: 'trabajador', left: UNITS.trabajador.time, total: UNITS.trabajador.time });
}

function spawn(s: State, b: Building, type: UnitType) {
  const n = BUILDINGS[b.type].size;
  const goal = b.rally ?? { x: SIZE / 2, y: SIZE / 2 };
  let best = { x: b.x, y: b.y + n }, bestD = Infinity;
  for (let r = 1; r < 6 && bestD === Infinity; r++) {
    for (let y = b.y - r; y < b.y + n + r; y++) for (let x = b.x - r; x < b.x + n + r; x++) {
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || blocked[idx(x, y)]) continue;
      const d = Math.hypot(x + 0.5 - goal.x, y + 0.5 - goal.y);
      if (d < bestD) { best = { x, y }; bestD = d; }
    }
  }
  const u = addUnit(s, b.owner, type, best.x + 0.5, best.y + 0.5);
  if (type === 'caravana') {
    const c = centerOf(b);
    const feria = Math.hypot(s.ferias[0].x - c.x, s.ferias[0].y - c.y) <= Math.hypot(s.ferias[1].x - c.x, s.ferias[1].y - c.y) ? 0 : 1;
    setOrder(u, { t: 'trade', lonja: b.id, feria, leg: 0 });
    return;
  }
  if (!b.rally) return;
  const tx = Math.floor(b.rally.x), ty = Math.floor(b.rally.y);
  const res = resOfTile(s.tiles[idx(tx, ty)]);
  if (res && type === 'trabajador') setOrder(u, { t: 'gather', tile: idx(tx, ty), res });
  else setOrder(u, { t: type === 'trabajador' ? 'move' : 'amove', x: b.rally.x, y: b.rally.y });
}

// ---------- varios ----------

/** Empuja un poco a las unidades superpuestas, sin meterlas en obstáculos. */
function separate(s: State) {
  const cells = new Map<number, Unit[]>();
  const units: Unit[] = [];
  for (const e of s.ents) {
    if (e.kind !== 'unit') continue;
    units.push(e);
    const k = idx(Math.floor(e.x), Math.floor(e.y));
    const list = cells.get(k);
    if (list) list.push(e); else cells.set(k, [e]);
  }
  const push = (u: Unit, x: number, y: number) => {
    if (x > 0 && y > 0 && x < SIZE && y < SIZE && !blocked[idx(Math.floor(x), Math.floor(y))]) { u.x = x; u.y = y; }
  };
  for (const a of units) {
    const cx = Math.floor(a.x), cy = Math.floor(a.y);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      for (const b of cells.get(idx(cx + dx, cy + dy)) ?? []) {
        if (b.id <= a.id) continue;
        let vx = b.x - a.x, vy = b.y - a.y;
        let d = Math.hypot(vx, vy);
        if (d >= 0.55) continue;
        if (d < 0.01) { vx = (b.id % 2) - 0.5; vy = 0.5; d = Math.hypot(vx, vy); }
        const k = Math.min(0.08, (0.55 - d) * 0.5) / d;
        push(a, a.x - vx * k, a.y - vy * k);
        push(b, b.x + vx * k, b.y + vy * k);
      }
    }
  }
}

function cleanup(s: State) {
  if (s.ents.some((e) => e.hp <= 0)) s.ents = s.ents.filter((e) => e.hp > 0);
}

export function score(s: State, p: number): number {
  const st = s.players[p].stats;
  return st.gathered + st.killed * 60 + st.razed * 200;
}

function checkEnd(s: State) {
  if (s.winner !== null) return;
  const sede = [0, 1].map((p) => s.ents.find((e) => e.kind === 'building' && e.owner === p && e.type === 'sede'));
  const byScore = () => (score(s, 0) >= score(s, 1) ? 0 : 1);
  if (!sede[0] || !sede[1]) {
    s.winner = sede[0] ? 0 : sede[1] ? 1 : byScore();
    s.endReason = 'sede';
  } else if (s.tick * DT >= RULES.limitMin * 60) {
    const a = sede[0].hp, b = sede[1].hp;
    s.winner = a > b ? 0 : b > a ? 1 : byScore();
    s.endReason = 'tiempo';
  }
}

/** Avance de la partida en pasos fijos de 1/10 de segundo. */
import { aCaballo, bloqueDe, BUILDINGS, CIVS, contra, DT, ESCALONES, escalon, isRanged, isTroop, MAX_SIZE, RESOURCES, RULES, SIZE, UNITS, useSize, type Res, type Upgrade, type UnitType } from './data';
import { convencible, resOfTile, setOrder } from './commands';
import { botStep } from './bot';
import { civTick, fondoComun, gatherMultiplier, nearestResource, productionSpeed, taskCounts, workRes } from './civ';
import { FREE, idx, inMap } from './map';
import { aguantePropio, desanimado, golpePropio, pasoPropio } from './propias';
import { delSuelo, entregar, rasgosDe } from './rasgos';
import { conIdeas, pasoIdeas, puntos, ventajaTiempo } from './victoria';
import { pasa, pasoValle, SUCESOS, type FaseValle } from './sucesos';
import { findPath, inRect } from './path';
import { GOLPES, pasoGolpes, zona } from './pensadores';
import { pasoOvejas } from './ovejas';
import { pasoSellos, type AvisoSello } from './sellos';
import {
  addUnit, blockedGrid, centerOf, distTo, entityVisible, expand, popCap, popUsed, rectOf, updateFog, vidaMax,
  labrador,
} from './state';
import type { Building, Entity, GolpeId, Order, Proyectil, Rect, State, Suceso, SucesoId, Unit } from './types';

const PATHS_PER_TICK = 16;
/** Unidades que entraron a un edificio en este paso. */
const gone = new Set<number>();
let hayAgitador = false;
// Una grilla por bando: las puertas solo dejan pasar al dueño.
const grids = [new Uint8Array(MAX_SIZE * MAX_SIZE), new Uint8Array(MAX_SIZE * MAX_SIZE)];
/** Lo que pasó en el último paso, para dibujarlo y que suene. No es parte de la partida. */
export type SimEvent =
  | { t: 'tiro'; x0: number; y0: number; x1: number; y1: number; tipo: 'flecha' | 'bala'; id: number }
  /** `a`: a quién; `carga`: un Jinete que llegó corriendo; `frenada`: lo esperaba un Lancero quieto. */
  | { t: 'golpe'; x: number; y: number; id: number; a: number; edificio: boolean; carga?: boolean; frenada?: boolean }
  /** Llegó un tiro. Sin `a`, cayó en el piso. */
  | { t: 'impacto'; x: number; y: number; x0: number; y0: number; a?: number; bala: boolean; edificio: boolean }
  | { t: 'cae'; e: Entity }
  | { t: 'cura'; x: number; y: number }
  | { t: 'obra' | 'lista'; x: number; y: number; owner: number }
  | { t: 'tala' | 'mina'; x: number; y: number }
  /** La regla de un bloque le dio recursos a un bando. */
  | { t: 'rasgo'; p: number; res: Res; n: number }
  | { t: 'plan'; p: number; ok: boolean }
  /** Una huelga, un crédito nuevo o uno devuelto. */
  | { t: 'suceso'; p: number; que: Suceso }
  | { t: 'oveja'; que: 'suma' | 'llega' | 'roba'; p: number; x: number; y: number }
  | { t: 'sello'; que: AvisoSello; p: number; x: number; y: number }
  | { t: 'golpeIdea'; p: number; id: GolpeId; x: number; y: number }
  /** Un Maestro hablando; `suma`: la unidad cambió de bando y ahora es de `p`. */
  | { t: 'habla'; x: number; y: number; id: number }
  | { t: 'suma'; x: number; y: number; p: number; id: number }
  /** Camino a la victoria de `p`: falta poco, levantó la obra final o se la frenaron. */
  | { t: 'idea'; p: number; que: 'cerca' | 'obra' | 'frenada' }
  /** Terminó una mejora o una era. */
  | { t: 'mejora'; p: number; id: string }
  /** El Explorador automático terminó. */
  | { t: 'explorado'; p: number }
  /** Un suceso del Valle: se anuncia, empieza o termina. */
  | { t: 'valle'; que: SucesoId; fase: FaseValle; lugar?: { x: number; y: number } };
export const events: SimEvent[] = [];
const rasgo = (p: number, res: Res, n: number) => { events.push({ t: 'rasgo', p, res, n }); };
const avisoPlan = (p: number, ok: boolean) => { events.push({ t: 'plan', p, ok }); };
const has = (s: State, p: number, u: Upgrade) => s.players[p].upgrades.includes(u);
let byId = new Map<number, Entity>();
const builders = new Map<number, number>();

export function step(s: State) {
  if (s.winner !== null) return;
  useSize(s.size);
  events.length = 0;
  s.tick++;
  // Se alterna quién va primero, para que ningún lado saque ventaja del orden.
  const alReves = s.tick % 2 === 1;
  botStep(s, alReves ? 1 : 0);
  botStep(s, alReves ? 0 : 1);
  byId = new Map(s.ents.map((e) => [e.id, e]));
  blockedGrid(s, 0, grids[0]);
  blockedGrid(s, 1, grids[1]);
  builders.clear();
  for (const e of s.ents) if (e.kind === 'unit' && e.order.t === 'build') builders.set(e.order.target, (builders.get(e.order.target) ?? 0) + 1);
  const counts = taskCounts(s);
  hayAgitador = s.ents.some((e) => e.type === 'agitador');
  let budget = PATHS_PER_TICK;

  // La lista puede crecer mientras se recorre (unidades nuevas): se recorre una copia.
  const lista = s.ents.slice(); if (alReves) lista.reverse();
  for (const e of lista) {
    if (e.hp <= 0 || gone.has(e.id)) continue;
    if (e.kind === 'building') { buildingTick(s, e); continue; }
    if (e.cd > 0) e.cd -= DT;
    if (e.pause > 0) { e.pause -= DT; continue; }
    if (e.type === 'zapador' && (s.tick + e.id) % 10 === 0) reparar(s, e);
    act(s, e, counts);
    if (e.needPath && budget > 0 && (e.id + s.tick) % 2 === 0) { budget--; plan(s, e); }
    move(s, e);
  }
  if (gone.size) { s.ents = s.ents.filter((e) => !gone.has(e.id)); gone.clear(); }
  volar(s);
  separate(s);
  civTick(s, rasgo, avisoPlan);
  pasoGolpes(s); pasoOvejas(s, grids, (que, p, x, y) => { events.push({ t: 'oveja', que, p, x, y }); });
  pasoSellos(s, (que, p, x, y) => { events.push({ t: 'sello', que, p, x, y }); });
  if (s.golpeados) { for (const g of s.golpeados) events.push({ t: 'golpeIdea', ...g }); delete s.golpeados; }
  pasoValle(s, (que, fase, lugar) => { events.push({ t: 'valle', que, fase, lugar }); });
  s.players.forEach((pl, p) => { if (pl.sucesos) { for (const que of pl.sucesos) events.push({ t: 'suceso', p, que }); delete pl.sucesos; } });
  cleanup(s);
  if (s.tick % 5 === 0) updateFog(s);
  if (s.tick % 100 === 0) {
    s.history.push([0, 1].flatMap((p) => [popUsed(s, p),
      Math.round(s.ents.reduce((n, e) => n + (e.kind === 'unit' && e.owner === p && isTroop(e.type) ? UNITS[e.type].pop : 0), 0)),
      Math.round(s.players[p].stats.gathered)]));
    (s.puntaje ??= []).push([0, 1].map((p) => puntos(s, p).total));
  }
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
    case 'explora': return point(o.x, o.y);
    case 'patrol': return o.leg ? point(o.bx, o.by) : point(o.ax, o.ay);
    case 'garrison': { const b = byId.get(o.target); return b && b.kind === 'building' ? expand(rectOf(b), 1) : null; }
    case 'convence': { const t = byId.get(o.target); return t ? expand(point(centerOf(t).x, centerOf(t).y), 3) : null; }
    case 'escolta': { const t = byId.get(o.target); return t ? expand(point(centerOf(t).x, centerOf(t).y), 1) : null; }
    case 'heal': { const t = byId.get(o.target); return t ? expand(point(centerOf(t).x, centerOf(t).y), 2) : null; }
    case 'attack': {
      const t = byId.get(o.target);
      if (!t) return null;
      const k = Math.max(1, Math.floor(rangeOf(s, u) / 1.42 + 0.5));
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
  const blocked = grids[u.owner];
  const goal = goalOf(s, u);
  if (!goal) return;
  const cx = Math.floor(u.x), cy = Math.floor(u.y);
  u.path = findPath(blocked, cx, cy, goal);
  // Ya está en una casilla válida pero en una punta, fuera de alcance: va al centro.
  if (!u.path.length && inRect(cx, cy, goal) && Math.hypot(u.x - cx - 0.5, u.y - cy - 0.5) > 0.1) u.path = [idx(cx, cy)];
  const o = u.order;
  // En movimientos, el último paso va al punto exacto. Solo dentro de la misma casilla: sin camino
  // hasta un lugar lejano hay que quedarse, no salir derecho atravesando lo que haya en el medio.
  if ((o.t === 'move' || o.t === 'amove') && !u.path.length && Math.hypot(o.x - u.x, o.y - u.y) > 0.2
    && Math.floor(o.x) === cx && Math.floor(o.y) === cy) u.path = [idx(Math.floor(o.x), Math.floor(o.y))];
}

function move(s: State, u: Unit) {
  if (!u.path.length) { if (u.corre && u.order.t !== 'attack') u.corre = 0; return; }
  const x0 = u.x, y0 = u.y;
  avanzar(s, u);
  if (UNITS[u.type].carga) u.corre = Math.min(9, (u.corre ?? 0) + Math.hypot(u.x - x0, u.y - y0));
}
function avanzar(s: State, u: Unit) {
  const next = u.path[0];
  if (grids[u.owner][next]) { u.path = []; u.needPath = true; return; }
  let tx = (next % SIZE) + 0.5, ty = ((next / SIZE) | 0) + 0.5;
  const o = u.order;
  if (u.path.length === 1 && (o.t === 'move' || o.t === 'amove') && idx(Math.floor(o.x), Math.floor(o.y)) === next) { tx = o.x; ty = o.y; }
  const d = Math.hypot(tx - u.x, ty - u.y);
  const v = Math.min(speedOf(s, u), ('v' in o && o.v) || 99) * DT;
  const ox = u.x, oy = u.y;
  if (d <= v) { u.x = tx; u.y = ty; u.path.shift(); }
  else { u.x += ((tx - u.x) / d) * v; u.y += ((ty - u.y) / d) * v; }
  if (Math.hypot(u.x - ox, u.y - oy) < v * 0.25 && d > v) u.stuck++;
}

export const rangeOf = (s: State, u: Unit) => UNITS[u.type].range + (u.type === 'tirador' ? RULES.tropa.alcance[nivelDe(s, u) - 1] + (has(s, u.owner, 'punteria') ? 1 : 0) : 0);
/** Escalón de la tropa: 1 si no es de las que mejoran. */
const nivelDe = (s: State, u: { type: UnitType; owner: number }) => (UNITS[u.type].linea ? escalon(s.players[u.owner].upgrades) : 1);
export function speedOf(s: State, u: Unit): number {
  let v = UNITS[u.type].speed * (u.bondi ? 2 : 1);
  if (aCaballo(u.type) && has(s, u.owner, 'herraduras')) v *= 1.12;
  if (u.type === 'avanzada') v *= pasoPropio(s, u);
  if (u.type === 'trabajador' && has(s, u.owner, 'carros')) v *= 1.1;
  return v;
}
const carryOf = (s: State, u: Unit) => RULES.carry * (has(s, u.owner, 'carros') ? 1.5 : 1);

const stop = (u: Unit) => { u.path = []; u.needPath = false; };

/** Si llegó al final del camino y no alcanza, vuelve a buscar; tras varios fallos, desiste. */
function approach(u: Unit): boolean {
  if (u.path.length || u.needPath) return true;
  if (++u.retries > 6) return false;
  u.needPath = true;
  return true;
}

/** Hasta dónde se aleja una escolta por pelear. */
const LEJOS = 7;
function act(s: State, u: Unit, counts: Record<Res, number>[]) {
  const def = UNITS[u.type];
  if (grids[u.owner][idx(Math.floor(u.x), Math.floor(u.y))]) eject(s, u);
  if (u.stuck > 12) { u.stuck = 0; u.retries++; u.path = []; u.needPath = true; }

  const r = workRes(u);
  if (r) {
    if (u.taskRes !== r) { u.taskRes = r; u.taskTime = 0; }
    u.taskTime += DT;
  }

  if (u.order.t === 'idle' && u.cola) { const o = u.cola.shift(); if (!u.cola.length) delete u.cola; if (o) setOrder(u, o); }

  const o = u.order;
  if (isTroop(u.type) && (s.tick + u.id) % 5 === 0) {
    const waiting = o.t === 'idle' || o.t === 'amove' || o.t === 'patrol' || o.t === 'escolta';
    if (waiting) {
      const then = o.t !== 'idle' ? o : u.stance === 'defensiva' ? { t: 'move' as const, x: u.x, y: u.y } : undefined;
      if (def.heal) {
        const w = wounded(s, u);
        if (w) { setOrder(u, { t: 'heal', target: w.id, then: o.t === 'idle' ? undefined : o }); return; }
      } else if (def.convence) {
        const t = u.cd <= 0 ? oyente(s, u) : null;
        if (t) { setOrder(u, { t: 'convence', target: t.id, then, auto: { x: u.x, y: u.y } }); return; }
      } else {
        const t = acquire(s, u);
        if (t) { setOrder(u, { t: 'attack', target: t.id, then, auto: { x: u.x, y: u.y } }); return; }
      }
    } else if (o.t === 'attack' && o.auto && !def.solo && u.type !== 'artilleria' && byId.get(o.target)?.kind === 'building') {
      // Pegándole a un edificio por su cuenta: si aparece una tropa, la prefiere.
      const t = acquire(s, u);
      if (t && t.kind === 'unit') { setOrder(u, { ...o, target: t.id }); return; }
    }
  }

  switch (o.t) {
    case 'idle': return;
    case 'move': case 'amove': {
      if (Math.hypot(o.x - u.x, o.y - u.y) < (o.v ? 0.3 : 0.7)) { stop(u); u.order = { t: 'idle' }; return; }
      if (!u.path.length && !u.needPath) {
        if (++u.retries > 3) {
          // No hay paso: si lo tapa un edificio rival, las tropas lo derriban.
          const wall = o.t === 'amove' ? obstacle(s, u) : null;
          if (wall) setOrder(u, { t: 'attack', target: wall.id, then: { ...o } });
          else u.order = { t: 'idle' };
        } else u.needPath = true;
      }
      return;
    }
    case 'explora': explorar(s, u, o); return;
    case 'patrol': {
      const [x, y] = o.leg ? [o.bx, o.by] : [o.ax, o.ay];
      if (Math.hypot(x - u.x, y - u.y) < 0.8 || (!u.path.length && !u.needPath && ++u.retries > 3)) setOrder(u, { ...o, leg: o.leg ? 0 : 1 });
      else if (!u.path.length) u.needPath = true;
      return;
    }
    case 'attack': {
      const t = byId.get(o.target);
      const finish = () => { if (o.then) setOrder(u, o.then); else { stop(u); u.order = { t: 'idle' }; } };
      // También si el blanco se pasó a este bando.
      if (!t || t.hp <= 0 || gone.has(t.id) || t.owner === u.owner) return finish();
      const d = distTo(u.x, u.y, t);
      if (d <= rangeOf(s, u)) {
        stop(u);
        u.retries = 0;
        if (u.cd <= 0) { u.cd = def.cd; hit(s, u, t); }
        return;
      }
      // A quien se perdió de vista se lo busca donde estaba: seguirlo a ciegas sería ver en la niebla.
      if (!o.auto && t.kind === 'unit' && !entityVisible(s.players[u.owner], t)) { setOrder(u, o.then ?? { t: 'amove', x: t.x, y: t.y }); return; }
      if (o.auto) {
        // Escoltando no se deja solo al otro por perseguir a alguien.
        const q = o.then?.t === 'escolta' ? byId.get(o.then.target) : undefined;
        if (q && distTo(u.x, u.y, q) > LEJOS) return finish();
        const away = Math.hypot(u.x - o.auto.x, u.y - o.auto.y);
        if (u.stance === 'quieta' || u.stance === 'paz' || (u.stance === 'defensiva' && away > 6) || !entityVisible(s.players[u.owner], t)) return finish();
      }
      // Último paso: cuerpo a cuerpo se va derecho al blanco, que puede estar en diagonal.
      if (t.kind === 'unit' && !u.path.length && d < 2.3) {
        const k = Math.min(1, (speedOf(s, u) * DT) / d), x = u.x + (t.x - u.x) * k, y = u.y + (t.y - u.y) * k, g = grids[u.owner];
        if (!g[idx(Math.floor(x), Math.floor(y))] && !g[idx(Math.floor(x), Math.floor(u.y))] && !g[idx(Math.floor(u.x), Math.floor(y))]) {
          // Si un compañero ya ocupa ese lado, lo rodea en vez de empujarlo.
          const lado = rodeo(s, u, t);
          if (!lado) { u.x = x; u.y = y; } else { const lx = u.x - ((t.y - u.y) * k) * lado, ly = u.y + ((t.x - u.x) * k) * lado; if (inMap(Math.floor(lx), Math.floor(ly)) && !g[idx(Math.floor(lx), Math.floor(ly))]) { u.x = lx; u.y = ly; } }
          if (def.carga) u.corre = Math.min(9, (u.corre ?? 0) + speedOf(s, u) * DT);
          u.needPath = false; return;
        }
      }
      // Persecución: recalcular cada tanto porque el blanco se mueve.
      if (t.kind === 'unit' && (s.tick + u.id) % 10 === 0) u.needPath = true;
      if (!approach(u)) {
        const wall = obstacle(s, u);
        if (wall && wall !== t) setOrder(u, { t: 'attack', target: wall.id, then: { ...o } });
        else finish();
      }
      return;
    }
    case 'convence': convencer(s, u, o); return;
    case 'heal': {
      const t = byId.get(o.target);
      if (!t || t.kind !== 'unit' || t.owner !== u.owner || t.hp <= 0 || gone.has(t.id) || t.hp >= vidaMax(s, t)) { if (o.then) setOrder(u, o.then); else { stop(u); u.order = { t: 'idle' }; } return; }
      if (Math.hypot(t.x - u.x, t.y - u.y) <= def.range) {
        stop(u);
        u.retries = 0;
        t.hp = Math.min(vidaMax(s, t), t.hp + def.heal! * DT);
        if (u.cd <= 0) { u.cd = def.cd; events.push({ t: 'cura', x: t.x, y: t.y }); }
      } else {
        if ((s.tick + u.id) % 10 === 0) u.needPath = true;
        if (!approach(u)) { if (o.then) setOrder(u, o.then); else u.order = { t: 'idle' }; }
      }
      return;
    }
    case 'escolta': {
      const t = byId.get(o.target);
      if (!t || t.kind !== 'unit' || t.owner !== u.owner || t.hp <= 0 || gone.has(t.id)) { stop(u); u.order = { t: 'idle' }; return; }
      const d = distTo(u.x, u.y, t);
      if (d <= 1.8) { stop(u); u.retries = 0; }
      // Un margen entre frenar y arrancar, para no ir a los tirones.
      // Si no hay paso, espera cerca y vuelve a probar: no se olvida del encargo.
      else if ((d > 3 || u.path.length) && (s.tick + u.id) % 10 === 0) u.needPath = true;
      return;
    }
    case 'garrison': {
      const b = byId.get(o.target);
      if (!b || b.kind !== 'building' || b.hp <= 0 || !b.done || b.inside.length >= (BUILDINGS[b.type].hold ?? 0)) { const r = u.resume; setOrder(u, r ?? { t: 'idle' }); return; }
      if (distTo(u.x, u.y, b) <= 0.9) { stop(u); b.inside.push(u); gone.add(u.id); b.leaving = false; } else if (!approach(u)) { const r = u.resume; setOrder(u, r ?? { t: 'idle' }); }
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
        entregar(s, u.owner, 'comida', gain);
      } else if (!approach(u)) u.order = { t: 'idle' };
      return;
    }
    case 'build': construct(s, u, o.target); return;
    case 'trade': trade(s, u, o); return;
  }
}

/** Va a lo más cercano que falta ver, sin meterse en la boca del rival. Cuando no queda nada, para. */
function explorar(s: State, u: Unit, o: Extract<Order, { t: 'explora' }>) {
  const pl = s.players[u.owner], zona = (x: number, y: number) => (y >> 2) * 64 + (x >> 2);
  const falta = !pl.explored[idx(o.x, o.y)];
  if (falta && (u.path.length || u.needPath)) return;
  // Terminó el camino y sigue sin verse: ahí no se llega.
  const no = falta ? [...o.no, zona(o.x, o.y)] : o.no;
  const vistos = Object.values(pl.seen).filter((b) => b.owner !== u.owner && (b.type === 'torre' || b.type === 'sede'));
  let mejor = -1, md = Infinity;
  for (let y = 1; y < SIZE; y += 2) for (let x = 1; x < SIZE; x += 2) {
    if (pl.explored[idx(x, y)] || grids[u.owner][idx(x, y)] || no.includes(zona(x, y))) continue;
    if (vistos.some((b) => Math.hypot(b.x + 1 - x, b.y + 1 - y) < 10)) continue;
    const d = Math.hypot(x - u.x, y - u.y);
    if (d < md) { md = d; mejor = idx(x, y); }
  }
  if (mejor < 0) {
    // Terminó: vuelve a casa, en vez de quedar suelto al lado del rival.
    const sede = s.ents.find((e): e is Building => e.kind === 'building' && e.owner === u.owner && e.type === 'sede'), q = sede && exitSpot(sede, u);
    setOrder(u, q ? { t: 'move', x: q.x + 0.5, y: q.y + 0.5 } : { t: 'idle' });
    events.push({ t: 'explorado', p: u.owner });
    return;
  }
  setOrder(u, { t: 'explora', x: mejor % SIZE, y: (mejor / SIZE) | 0, no });
}

/** El Maestro le habla a una unidad rival; varios a la vez la convencen antes. */
function convencer(s: State, u: Unit, o: Extract<Unit['order'], { t: 'convence' }>) {
  const C = CIVS.hegemonia, def = UNITS[u.type], t = byId.get(o.target);
  const fin = () => { if (o.then) setOrder(u, o.then); else { stop(u); u.order = { t: 'idle' }; } };
  if (!t || !convencible(t) || t.hp <= 0 || t.owner === u.owner || gone.has(t.id)) return fin();
  const d = Math.hypot(t.x - u.x, t.y - u.y);
  if (o.auto && (!entityVisible(s.players[u.owner], t) || Math.hypot(u.x - o.auto.x, u.y - o.auto.y) > (u.stance === 'agresiva' ? 9 : u.stance === 'defensiva' ? 5 : 0.5))) return fin();
  if (d > def.range) {
    if ((u.stance === 'quieta' || u.stance === 'paz') && o.auto) return fin();
    if ((s.tick + u.id) % 10 === 0) u.needPath = true;
    if (!approach(u)) fin();
    return;
  }
  stop(u);
  u.retries = 0;
  if (u.cd > 0) return; // todavía recupera el aliento
  // Si lo dejaron de lado un rato, se enfría la duda.
  const solo = Math.max(0, s.tick - (t.dudaEn ?? s.tick) - 5) * DT;
  t.duda = Math.max(0, (t.duda ?? 0) - (solo * C.olvida) / C.segundos) + (DT / C.segundos) * (1 + (s.players[u.owner].civ === 'hegemonia' ? delSuelo(s, u.owner) : 0));
  t.dudaEn = s.tick;
  if ((s.tick + u.id) % 14 === 0) events.push({ t: 'habla', x: u.x, y: u.y, id: u.id });
  if (t.duda < 1) return;
  sumar(s, t, u.owner);
  // Todos los que le hablaban descansan antes de seguir con otro.
  for (const m of s.ents) if (m.kind === 'unit' && m.owner === u.owner && m.order.t === 'convence' && m.order.target === t.id) { m.cd = C.descanso; const { then } = m.order; setOrder(m, then ?? { t: 'idle' }); }
}

/** Una unidad cambia de bando: queda quieta, sin tareas ni marcas del bando anterior. */
function sumar(s: State, t: Unit, p: number) {
  s.players[t.owner].stats.lost++;
  s.players[p].stats.killed++;
  s.players[p].stats.sumadas = (s.players[p].stats.sumadas ?? 0) + 1;
  const parte = t.hp / vidaMax(s, t);
  t.owner = p; t.hp = parte * vidaMax(s, t);
  delete t.duda; delete t.dudaEn; delete t.vieja; delete t.cola;
  setOrder(t, { t: 'idle' });
  t.carry = 0; t.carryRes = null; t.taskRes = null; t.taskTime = 0; t.pause = 0; t.cd = 0; t.stance = s.players[p].actitud ?? 'agresiva';
  events.push({ t: 'suma', x: t.x, y: t.y, p, id: t.id });
}

/** A quién hablarle: el más cercano a la vista, y antes al que ya está dudando. */
function oyente(s: State, u: Unit): Unit | null {
  if (u.stance === 'paz') return null;
  const sight = u.stance === 'quieta' ? UNITS[u.type].range : u.stance === 'defensiva' ? 6 : UNITS[u.type].sight, pl = s.players[u.owner];
  let best: Unit | null = null, bestS = Infinity;
  for (const e of s.ents) {
    if (e.owner === u.owner || !convencible(e) || e.hp <= 0) continue;
    const d = Math.hypot(e.x - u.x, e.y - u.y);
    if (d > sight || !entityVisible(pl, e)) continue;
    const k = d - (e.duda ?? 0) * 4 - UNITS[e.type].pop + (isTroop(e.type) ? 0 : 1.5);
    if (k < bestS) { bestS = k; best = e; }
  }
  return best;
}

function gather(s: State, u: Unit, tile: number, res: Res, counts: Record<Res, number>[]) {
  const pl = s.players[u.owner];
  if (u.carryRes && u.carryRes !== res) { u.carry = 0; }
  u.carryRes = res;
  if (u.returning) {
    const d = dropoff(s, u);
    if (!d) return;
    if (distTo(u.x, u.y, d) <= 0.9) {
      entregar(s, u.owner, res, u.carry);
      u.carry = 0; u.returning = false; u.retries = 0;
      u.path = []; u.needPath = true;
    } else if (!approach(u)) { u.retries = 0; u.pause = 2; } // el paso está tapado: espera con la carga y vuelve a probar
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
  if ((s.tick + u.id) % 13 === 0) events.push({ t: res === 'materiales' ? 'tala' : 'mina', x: tx + 0.5, y: ty + 0.5 });
  if (u.carry >= carryOf(s, u)) { u.returning = true; u.needPath = true; }
}

/** El Zapador arregla los edificios de su bando que tiene cerca, pelee o no. */
function reparar(s: State, u: Unit) {
  for (const b of s.ents) if (b.kind === 'building' && b.owner === u.owner && b.done && b.hp > 0 && b.hp < BUILDINGS[b.type].hp && distTo(u.x, u.y, b) <= CIVS.demanda.reparaRadio) {
    b.hp = Math.min(BUILDINGS[b.type].hp, b.hp + CIVS.demanda.repara);
    if ((s.tick + u.id) % 20 === 0) { const c = centerOf(b); events.push({ t: 'obra', x: c.x, y: c.y, owner: b.owner }); }
    return;
  }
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
  const repairing = b.done && b.hp < def.hp;
  if (b.done && !repairing) return afterBuild(s, u, b);
  if (distTo(u.x, u.y, b) > 0.9) {
    if (!approach(u)) u.order = { t: 'idle' };
    return;
  }
  stop(u);
  u.retries = 0;
  if ((s.tick + u.id) % 9 === 0) { const c = centerOf(b); events.push({ t: 'obra', x: c.x, y: c.y, owner: b.owner }); }
  if (!b.done) {
    // Cada trabajador de más suma la mitad que el primero.
    const n = builders.get(b.id) ?? 1;
    const juntos = n > 1 && bloqueDe(s.players[b.owner].civ) === 'comuna' ? 1 + RULES.bloques.juntos : 1;
    const rate = (s.players[b.owner].alambre ? 10 : 1) * (DT / def.time) * ((1 + (n - 1) * 0.5) / n) * juntos;
    b.progress = Math.min(1, b.progress + rate);
    b.hp = Math.min(def.hp, b.hp + def.hp * 0.9 * rate);
    if (b.progress >= 1) {
      b.done = true; s.players[b.owner].stats.built++;
      if (b.type !== 'muralla' && b.type !== 'puerta') s.players[b.owner].stats.obras++;
      const c = centerOf(b); events.push({ t: 'lista', x: c.x, y: c.y, owner: b.owner });
      afterBuild(s, u, b);
    }
  } else b.hp = Math.min(def.hp, b.hp + def.hp * 0.015 * DT);
}

/** Al terminar: trabaja la granja, sigue con otra obra cercana o recolecta al lado del depósito nuevo. */
function afterBuild(s: State, u: Unit, b: Building) {
  stop(u);
  u.order = { t: 'idle' };
  if (u.cola?.length) return; // tiene otra cosa encargada
  const def = BUILDINGS[b.type];
  if (def.farm && !labrador(s.ents, b)) {
    b.farmer = u.id;
    setOrder(u, { t: 'farm', target: b.id });
    return;
  }
  let next: Building | null = null, bestD = 9;
  for (const e of s.ents) {
    if (e.kind !== 'building' || e.owner !== u.owner || e.done || e.hp <= 0) continue;
    const d = distTo(u.x, u.y, e) + (builders.get(e.id) ?? 0) * 3;
    if (d < bestD) { bestD = d; next = e; }
  }
  if (next) { builders.set(next.id, (builders.get(next.id) ?? 0) + 1); setOrder(u, { t: 'build', target: next.id }); return; }
  if (!def.drop) return;
  const c = centerOf(b);
  let tile = -1, best = 8;
  for (const r of RESOURCES) {
    const i = nearestResource(s, u.owner, c.x, c.y, r, best);
    if (i < 0) continue;
    const d = Math.hypot((i % SIZE) + 0.5 - c.x, ((i / SIZE) | 0) + 0.5 - c.y);
    if (d < best) { best = d; tile = i; }
  }
  if (tile >= 0) setOrder(u, { t: 'gather', tile, res: resOfTile(s.tiles[tile])! });
}

function trade(s: State, u: Unit, o: Extract<Unit['order'], { t: 'trade' }>) {
  const lonja = byId.get(o.lonja);
  if (!lonja || lonja.kind !== 'building' || lonja.hp <= 0) { u.order = { t: 'idle' }; return; }
  const f = s.ferias[o.feria];
  const d = o.leg === 0 ? Math.hypot(f.x + 0.5 - u.x, f.y + 0.5 - u.y) : distTo(u.x, u.y, lonja);
  if (d <= 1.6) {
    if (o.leg === 1) {
      const pl = s.players[u.owner];
      // Comercio: trae lo que más falta, salvo la especialidad y la piedra.
      const wanted = RESOURCES.filter((r) => r !== pl.favorite && r !== 'piedra').sort((a, b) => pl.res[a] - pl.res[b])[0];
      const c = centerOf(lonja);
      const gain = Math.hypot(f.x - c.x, f.y - c.y) * CIVS.liga.caravanPerTile * (1 + (pl.civ === 'liga' ? delSuelo(s, u.owner) : 0)) * (pasa(s, 'feria') ? SUCESOS.feria.ruta : 1);
      pl.res[wanted] += gain;
      pl.stats.gathered += gain;
      pl.stats.viajes = (pl.stats.viajes ?? 0) + 1;
    }
    o.leg = o.leg === 0 ? 1 : 0;
    u.path = []; u.needPath = true; u.retries = 0;
  } else if (!approach(u)) { u.retries = 0; u.needPath = true; }
}

/**
 * Saca a una unidad que quedó dentro de algo (por ejemplo, un edificio recién puesto).
 * Sale por el borde de eso mismo: buscar solo «lo más cerca» la haría saltar una muralla.
 */
function eject(s: State, u: Unit) {
  const cx = Math.floor(u.x), cy = Math.floor(u.y), g = grids[u.owner];
  const b = s.ents.find((e): e is Building => e.kind === 'building' && e.hp > 0 && inRect(cx, cy, rectOf(e)));
  const r0 = b ? rectOf(b) : { x0: cx, y0: cy, x1: cx, y1: cy };
  for (let r = 1; r < 8; r++) {
    let mejor: { x: number; y: number } | null = null, md = Infinity;
    for (let y = r0.y0 - r; y <= r0.y1 + r; y++) for (let x = r0.x0 - r; x <= r0.x1 + r; x++) {
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || g[idx(x, y)]) continue;
      const d = Math.hypot(x + 0.5 - u.x, y + 0.5 - u.y);
      if (d < md) { md = d; mejor = { x, y }; }
    }
    if (!mejor) continue;
    u.x = mejor.x + 0.5; u.y = mejor.y + 0.5; u.path = []; u.needPath = u.order.t !== 'idle';
    return;
  }
}

/** Con una espera así de larga, una tropa ni busca pelea: lo usan las escenas de la campaña. */
export const EN_PAZ = 99;
function acquire(s: State, u: Unit): Entity | null {
  if (u.cd > 90 || u.stance === 'paz') return null;
  const def = UNITS[u.type], range = rangeOf(s, u);
  const sight = u.stance === 'quieta' ? range : u.stance === 'defensiva' ? Math.min(def.sight, range + 3) : def.sight;
  const pl = s.players[u.owner];
  let best: Entity | null = null, bestScore = Infinity;
  for (const e of s.ents) {
    if (e.owner === u.owner || e.hp <= 0 || (def.solo && e.kind === 'unit')) continue;
    const d = distTo(u.x, u.y, e);
    if (d > sight || !entityVisible(pl, e)) continue;
    // Primero tropas y torres; después trabajadores; los edificios al final y las murallas solo si molestan.
    let score = d;
    if (e.kind === 'building') score += e.type === 'torre' ? 1 : e.type === 'muralla' || e.type === 'puerta' ? 14 : 8;
    else if (!isTroop(e.type)) score += 3;
    if (u.type === 'artilleria' && e.type !== 'muralla') score = d + (e.kind === 'building' ? 0 : 4);
    else if (e.kind === 'unit' && contra(u.type, e.type) > 1) score -= 2;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  // Nadie abandona una marcha para picar una muralla: eso lo decide el que no encuentra paso.
  return best && (best.type === 'muralla' || best.type === 'puerta') ? null : best;
}

function wounded(s: State, u: Unit): Unit | null {
  let best: Unit | null = null, bestS = 0.97;
  for (const e of s.ents) {
    if (e.kind !== 'unit' || e.owner !== u.owner || e === u || e.hp <= 0 || UNITS[e.type].maquina) continue;
    const d = Math.hypot(e.x - u.x, e.y - u.y);
    if (d > UNITS[u.type].sight) continue;
    const k = e.hp / vidaMax(s, e) + d * 0.01;
    if (k < bestS) { bestS = k; best = e; }
  }
  return best;
}

/** Edificio rival pegado a la unidad, para abrirse paso. */
function obstacle(s: State, u: Unit): Building | null {
  if (UNITS[u.type].dmg <= 0) return null;
  let best: Building | null = null, bestD = 2.5 + (isRanged(u.type) ? 2 : 0);
  for (const e of s.ents) {
    if (e.kind !== 'building' || e.owner === u.owner || e.hp <= 0) continue;
    const d = distTo(u.x, u.y, e);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

// ---------- combate ----------

export const siegeMultiplier = (tick: number) =>
  1 + Math.max(0, tick * DT / 60 - RULES.siegeFromMin) * RULES.siegePerMin;

function hit(s: State, u: Unit, t: Entity) {
  const def = UNITS[u.type];
  const power = def.dmg * (u.type !== 'trabajador' && has(s, u.owner, 'armas') ? 1.15 : 1) * RULES.tropa.dmg[nivelDe(s, u) - 1] * golpePropio(s, u) * (hayAgitador && desanimado(s, u) ? 0.85 : 1) * (s.zonas && zona(s, 'animo', u.owner, u.x, u.y) ? 1 + GOLPES.animo.k! : 1) * (u.bondi ? 3 : 1);
  const at = centerOf(t);
  if (def.range > 2) return disparar(s, u, u.x, u.y, t, power);
  const carga = !!def.carga && (u.corre ?? 0) > 3 && t.kind === 'unit', frenada = carga && t.type === 'lancero' && !t.path.length;
  events.push({ t: 'golpe', x: at.x, y: at.y, id: u.id, a: t.id, edificio: t.kind === 'building', ...(carga && { carga }), ...(frenada && { frenada }) });
  if (def.carga) u.corre = 0;
  if (frenada) damage(s, t, u, UNITS.lancero.dmg * RULES.tropa.dmg[nivelDe(s, t) - 1]);
  damage(s, u, t, power * (carga && !frenada ? def.carga! : 1));
}

/** Un compañero que ya le pega al mismo blanco está en el camino: +1 o −1, el lado por el que conviene rodear. */
function rodeo(s: State, u: Unit, t: Unit): number {
  const dx = t.x - u.x, dy = t.y - u.y, d = Math.hypot(dx, dy) || 1;
  for (const e of s.ents) {
    if (e.kind !== 'unit' || e === u || e.owner !== u.owner || e.hp <= 0) continue;
    const ex = e.x - u.x, ey = e.y - u.y, frente = (ex * dx + ey * dy) / d, costado = (ex * dy - ey * dx) / d;
    if (frente > 0 && frente < d && Math.abs(costado) < radioDe(u) + radioDe(e) - 0.08 && Math.hypot(ex, ey) < 0.95) return costado > 0 ? 1 : costado < 0 ? -1 : u.id % 2 ? 1 : -1;
  }
  return 0;
}

// ---------- tiros ----------

/** Lanza un tiro hacia donde está el blanco, adelantándose en parte a su marcha. */
function disparar(s: State, de: Unit | Building, x0: number, y0: number, t: Entity, poder: number) {
  const bala = de.type === 'artilleria', c = centerOf(t), v = bala ? RULES.tiro.bala : RULES.tiro.flecha;
  let { x, y } = c;
  if (t.kind === 'unit' && t.path.length) {
    const n = t.path[0], dx = (n % SIZE) + 0.5 - t.x, dy = ((n / SIZE) | 0) + 0.5 - t.y, d = Math.hypot(dx, dy) || 1;
    const lejos = speedOf(s, t) * (Math.hypot(x - x0, y - y0) / v) * (has(s, de.owner, 'punteria') ? 0.9 : 0.6);
    x += (dx / d) * lejos; y += (dy / d) * lejos;
  }
  const falta = Math.max(1, Math.round(Math.hypot(x - x0, y - y0) / v / DT));
  events.push({ t: 'tiro', x0, y0, x1: x, y1: y, tipo: bala ? 'bala' : 'flecha', id: de.id });
  (s.tiros ??= []).push({ x0, y0, x, y, falta, blanco: t.id, poder, de: { id: de.id, kind: de.kind, type: de.type, owner: de.owner } });
}

function volar(s: State) {
  if (!s.tiros?.length) return;
  const llegan: Proyectil[] = [], siguen: Proyectil[] = [];
  for (const p of s.tiros) (--p.falta <= 0 ? llegan : siguen).push(p);
  s.tiros = siguen;
  for (const p of llegan) {
    const bala = p.de.type === 'artilleria', t = byId.get(p.blanco), aviso = (a?: Entity) => events.push({ t: 'impacto', x: p.x, y: p.y, x0: p.x0, y0: p.y0, ...(a && { a: a.id }), bala, edificio: a?.kind === 'building' });
    const vivo = (e: Entity | undefined): e is Entity => !!e && e.hp > 0 && e.owner !== p.de.owner && !gone.has(e.id);
    let a: Entity | undefined;
    if (vivo(t) && (t.kind === 'building' || Math.hypot(t.x - p.x, t.y - p.y) <= RULES.tiro.margen)) a = t;
    // Le erró: si justo hay otro rival en ese lugar, le toca a él.
    else for (const e of s.ents) if (e.kind === 'unit' && vivo(e) && Math.hypot(e.x - p.x, e.y - p.y) <= 0.4) { a = e; break; }
    aviso(a);
    if (a) damage(s, p.de, a, p.poder);
    const splash = p.de.kind === 'unit' ? UNITS[p.de.type as UnitType].splash : 0;
    if (splash) for (const e of s.ents) if (e !== a && e.kind === 'unit' && vivo(e) && Math.hypot(e.x - p.x, e.y - p.y) <= splash) damage(s, p.de, e, p.poder * 0.5);
  }
}

function damage(s: State, attacker: Unit | Building | Proyectil['de'], t: Entity, power: number) {
  if (gone.has(t.id)) return; // recién entró a un refugio
  const key = t.kind === 'building' ? 'edificio' : t.type;
  let amount = power;
  if (attacker.kind === 'unit') amount *= t.kind === 'building' ? UNITS[attacker.type as UnitType].vs[key] ?? 1 : contra(attacker.type as UnitType, t.type);
  if (t.kind === 'building') amount *= RULES.buildingArmor * siegeMultiplier(s.tick) * (has(s, t.owner, 'mamposteria') ? 0.8 : 1) / (rasgosDe(s, t.owner).aguante ?? 1);
  else {
    if (has(s, t.owner, 'blindaje') && isTroop(t.type)) amount *= 0.85;
    const flecha = attacker.kind === 'building' || isRanged(attacker.type as UnitType) && attacker.type !== 'artilleria';
    if (flecha) amount *= UNITS[t.type].pierce ?? 1;
    // La armadura resta parejo: contra golpes chicos se nota más. Nunca frena más de dos tercios.
    if (attacker.type !== 'artilleria') amount = Math.max(amount / 3, amount - (UNITS[t.type].armadura?.[flecha ? 1 : 0] ?? 0) - RULES.tropa.armadura[nivelDe(s, t) - 1][flecha ? 1 : 0]);
    if (t.vieja) amount /= 1 - (t.type === 'prototipo' ? CIVS.destruccion.viejaPrototipo : CIVS.destruccion.vieja);
    amount *= aguantePropio(s, t);
  }
  const before = t.hp;
  t.hp -= amount;
  const owner = s.players[t.owner];
  const c = centerOf(t);
  owner.alert = { x: c.x, y: c.y, tick: s.tick };
  if (!s.hitos?.some((k) => k.q === 'ataque') && t.owner !== attacker.owner) (s.hitos ??= []).push({ t: s.tick, p: attacker.owner, q: 'ataque' });
  if (before > 0 && t.hp <= 0) {
    if (t.kind === 'unit') { owner.stats.lost++; s.players[attacker.owner].stats.killed++; }
    // Puestos y murallas son obras chicas: derribarlos no puntúa como arrasar un edificio.
    else if (t.type !== 'puesto' && t.type !== 'muralla' && t.type !== 'puerta') s.players[attacker.owner].stats.razed++;
  }
  // Las tropas sin orden o avanzando responden a quien las ataca.
  if (t.kind === 'unit' && attacker.kind === 'unit' && isTroop(t.type) && UNITS[t.type].dmg > 0 && !UNITS[t.type].solo && t.stance !== 'quieta' && t.stance !== 'paz'
    && (t.order.t === 'idle' || t.order.t === 'amove' || t.order.t === 'patrol' || t.order.t === 'escolta')) {
    setOrder(t, { t: 'attack', target: attacker.id, then: t.order.t === 'idle' ? undefined : t.order, auto: { x: t.x, y: t.y } });
  }
}

// ---------- edificios ----------

function buildingTick(s: State, b: Building) {
  if (!b.done) return;
  const def = BUILDINGS[b.type];
  if (b.inside.length) {
    for (const u of b.inside) u.hp = Math.min(vidaMax(s, u), u.hp + 1.5 * DT);
    if (b.sale) { release(s, b, b.inside.shift()!); if (!--b.sale) delete b.sale; }
    else if (b.leaving) {
      // Salen de a uno, y los trabajadores vuelven a lo que hacían.
      if (s.tick % 2 === 0) release(s, b, b.inside.shift()!);
      if (!b.inside.length) b.leaving = false;
    }
  }
  if (b.type === 'hospital' && s.tick % 10 === 0) for (const u of s.ents) if (u.kind === 'unit' && u.owner === b.owner && u.hp > 0 && !UNITS[u.type].maquina && distTo(u.x, u.y, b) <= 7) u.hp = Math.min(vidaMax(s, u), u.hp + 1.5);
  if (def.dmg) {
    if (b.cd > 0) b.cd -= DT;
    else {
      const c = centerOf(b);
      let best: Unit | null = null, bestD = def.range! + (has(s, b.owner, 'punteria') ? 1 : 0);
      for (const e of s.ents) {
        if (e.kind !== 'unit' || e.owner === b.owner || e.hp <= 0) continue;
        const d = Math.hypot(e.x - c.x, e.y - c.y);
        if (d <= bestD) { best = e; bestD = d; }
      }
      if (best) {
        b.cd = def.cd!;
        // Cada refugiado suma su tiro.
        disparar(s, b, c.x, c.y, best, def.dmg * (1 + 0.25 * b.inside.length));
      }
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
  } else {
    if (job.t === 'age') { pl.era++; (s.hitos ??= []).push({ t: s.tick, p: b.owner, q: 'era', n: pl.era }); }
    else if (ESCALONES.includes(job.id as Upgrade)) subirTropa(s, b.owner, job.id as Upgrade);
    else pl.upgrades.push(job.id as Upgrade);
    rasgosDe(s, b.owner).progresa?.(s, b.owner, job.t === 'age' ? 'era' : 'mejora');
    events.push({ t: 'mejora', p: b.owner, id: job.id });
  }
  b.queue.shift();
}

/** Toda la tropa del Cuartel cambia de equipo a la vez, y conserva la parte de vida que tenía. */
function subirTropa(s: State, p: number, id: Upgrade) {
  const mias = s.ents.flatMap((e) => (e.owner !== p ? [] : e.kind === 'unit' ? [e] : e.inside)).filter((u) => UNITS[u.type].linea);
  const antes = mias.map((u) => vidaMax(s, u));
  s.players[p].upgrades.push(id);
  mias.forEach((u, i) => { u.hp *= vidaMax(s, u) / antes[i]; if (u.type !== 'prototipo') delete u.vieja; });
}

/** Nadie queda trabado: sin trabajadores y sin comida para pagar uno, la Sede lo entrena gratis. */
function emergencyWorker(s: State, sede: Building) {
  const pl = s.players[sede.owner];
  if (pl.res.comida >= (UNITS.trabajador.cost.comida ?? 0)) return;
  if (sede.queue.some((j) => j.t === 'unit' && j.id === 'trabajador')) return;
  if (s.ents.some((e) => e.kind === 'unit' && e.owner === sede.owner && e.type === 'trabajador' && e.hp > 0)) return;
  if (s.ents.some((e) => e.kind === 'building' && e.owner === sede.owner && e.inside.some((u) => u.type === 'trabajador'))) return;
  sede.queue.unshift({ t: 'unit', id: 'trabajador', left: UNITS.trabajador.time, total: UNITS.trabajador.time, pago: {} });
}

/** Casilla libre al lado del edificio, del lado de `goal`. */
function exitSpot(b: Building, goal: { x: number; y: number }) {
  const n = BUILDINGS[b.type].size;
  let best = { x: b.x, y: b.y + n }, bestD = Infinity;
  for (let r = 1; r < 6 && bestD === Infinity; r++) {
    for (let y = b.y - r; y < b.y + n + r; y++) for (let x = b.x - r; x < b.x + n + r; x++) {
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || grids[b.owner][idx(x, y)]) continue;
      const d = Math.hypot(x + 0.5 - goal.x, y + 0.5 - goal.y);
      if (d < bestD) { best = { x, y }; bestD = d; }
    }
  }
  return best;
}

function release(s: State, b: Building, u: Unit) {
  const q = exitSpot(b, b.rally ?? { x: SIZE / 2, y: SIZE / 2 });
  u.x = q.x + 0.5; u.y = q.y + 0.5;
  s.ents.push(u);
  const resume = u.resume;
  setOrder(u, resume ?? { t: 'idle' });
}

/** Un edificio propio en esa casilla que necesita un trabajador. */
const encargo = (s: State, e: Entity, p: number, x: number, y: number) => e.kind === 'building' && e.owner === p && e.hp > 0 && inRect(x, y, rectOf(e))
  && (!e.done || (!!BUILDINGS[e.type].farm && !labrador(s.ents, e)));

function spawn(s: State, b: Building, type: UnitType) {
  const best = exitSpot(b, b.rally ?? { x: SIZE / 2, y: SIZE / 2 });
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
  else if (type === 'trabajador' && s.ents.some((e) => encargo(s, e, b.owner, tx, ty))) {
    // Reunión sobre una obra o una granja: nace con trabajo.
    const e = s.ents.find((e) => encargo(s, e, b.owner, tx, ty)) as Building;
    if (e.done) e.farmer = u.id;
    setOrder(u, { t: e.done ? 'farm' : 'build', target: e.id });
  }
  else {
    // Sobre un refugio propio, entra directo.
    const r = UNITS[type].maquina ? undefined : s.ents.find((e): e is Building => e.kind === 'building' && e.owner === b.owner && e.done && e.hp > 0 && (BUILDINGS[e.type].hold ?? 0) > e.inside.length && inRect(tx, ty, rectOf(e)));
    setOrder(u, r ? { t: 'garrison', target: r.id } : { t: isTroop(type) ? 'amove' : 'move', x: b.rally.x, y: b.rally.y });
  }
}

// ---------- varios ----------

const radioDe = (u: Unit) => UNITS[u.type].radio ?? 0.38;
/** Cada unidad ocupa su lugar: aparta a las superpuestas, sin meterlas en obstáculos. */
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
    if (x > 0 && y > 0 && x < SIZE && y < SIZE && !grids[u.owner][idx(Math.floor(x), Math.floor(y))]) { u.x = x; u.y = y; }
  };
  for (const a of units) {
    const cx = Math.floor(a.x), cy = Math.floor(a.y);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      for (const b of cells.get(idx(cx + dx, cy + dy)) ?? []) {
        if (b.id <= a.id) continue;
        let vx = b.x - a.x, vy = b.y - a.y;
        let d = Math.hypot(vx, vy);
        // Los que trabajan se aprietan más: si no, se traban alrededor de un depósito.
        const min = isTroop(a.type) && isTroop(b.type) ? radioDe(a) + radioDe(b) : 0.5;
        if (d >= min) continue;
        if (d < 0.01) { vx = (b.id % 2) - 0.5; vy = 0.5; d = Math.hypot(vx, vy); }
        const k = Math.min(0.1, (min - d) * 0.5) / d;
        push(a, a.x - vx * k, a.y - vy * k);
        push(b, b.x + vx * k, b.y + vy * k);
      }
    }
  }
}

function cleanup(s: State) {
  const dead = s.ents.filter((e) => e.hp <= 0);
  if (!dead.length) return;
  for (const e of dead) {
    events.push({ t: 'cae', e });
    // Si cae un refugio, los de adentro salen.
    if (e.kind === 'building') for (const u of e.inside) release(s, e, u);
    else if (!e.despedida) fondoComun(s, e, rasgo);
  }
  s.ents = s.ents.filter((e) => e.hp > 0);
}

export function score(s: State, p: number): number {
  const st = s.players[p].stats;
  return st.gathered + st.killed * 60 + st.razed * 200;
}

function checkEnd(s: State) {
  const alive = [0, 1].map((p) => s.ents.some((e) => e.owner === p && e.type === 'sede'));
  if (!alive[0] || !alive[1]) {
    s.winner = alive[0] ? 0 : alive[1] ? 1 : score(s, 0) >= score(s, 1) ? 0 : 1;
    s.endReason = 'sede';
    return;
  }
  if (conIdeas(s)) {
    const w = pasoIdeas(s, (p, que) => { events.push({ t: 'idea', p, que }); if (que === 'obra') (s.hitos ??= []).push({ t: s.tick, p, q: 'obra' }); });
    if (w !== null) { s.winner = w; s.endReason = 'idea'; return; }
  }
  if (s.tick * DT >= RULES.limitMin * 60) {
    if (conIdeas(s)) s.winner = ventajaTiempo(s);
    else {
      const hp = [0, 1].map((p) => s.ents.find((e) => e.owner === p && e.type === 'sede')!.hp);
      const r = hp[0] !== hp[1] ? hp : [score(s, 0), score(s, 1)];
      s.winner = r[0] >= r[1] ? 0 : 1;
    }
    s.endReason = 'tiempo';
  }
}

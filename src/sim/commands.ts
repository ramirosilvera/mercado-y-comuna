/** Órdenes: la única forma de influir en la partida. La usan igual el jugador y el bot. */
import { pasa, SUCESOS } from './sucesos';
import { ESCALONES, seInvestiga, BUILDINGS, CIVS, isTroop, RESOURCES, RULES, SIZE, UNITS, useSize, type BuildingType, type Cost, type MetaId, type Res, type UnitType, type Upgrade } from './data';
import { costoPropio } from './propias';
import { nearestResource } from './civ';
import { FOOD, idx, inMap, ORE, STONE, WOOD } from './map';
import { elegirMeta, delSuelo, llamarHuelga, pedirCredito, rasgosDe } from './rasgos';
import { addBuilding, blockedGrid, canAfford, canPlace, labrador, pay, popCap, popUsed } from './state';
import { usarCodigo, type CodigoId } from './codigos';
import { elegirPensador, golpear } from './pensadores';
import type { Building, Entity, GolpeId, Job, Order, Stance, State, Unit } from './types';

export type Formation = 'linea' | 'cuadro' | 'suelta';

/** `luego`: se suma a la cadena en vez de reemplazar lo que la unidad está haciendo. */
export type Command = Orden & { luego?: boolean };
type Orden =
  | { t: 'move' | 'amove'; ids: number[]; x: number; y: number; f?: Formation }
  | { t: 'patrol'; ids: number[]; x: number; y: number }
  | { t: 'stance'; ids: number[]; stance: Stance }
  /** Con qué actitud nacen las próximas. */
  | { t: 'nacen'; stance: Stance }
  | { t: 'garrison'; ids: number[]; target: number }
  | { t: 'heal'; ids: number[]; target: number }
  | { t: 'escolta'; ids: number[]; target: number }
  /** Con `unit`, sale solo esa. */
  | { t: 'leave'; building: number; unit?: number }
  | { t: 'explora'; ids: number[] }
  /** Dejar la carga en un depósito y seguir juntando. */
  | { t: 'entrega'; ids: number[] }
  /** Demoler un edificio o despedir unidades propias. */
  | { t: 'demoler'; ids: number[] }
  | { t: 'bell' }
  | { t: 'wall'; ids: number[]; x0: number; y0: number; x1: number; y1: number }
  | { t: 'market'; sell: Res; buy: Res }
  | { t: 'attack'; ids: number[]; target: number }
  | { t: 'gather'; ids: number[]; x: number; y: number }
  | { t: 'work'; ids: number[]; target: number }
  | { t: 'build'; ids: number[]; type: BuildingType; x: number; y: number }
  | { t: 'train'; building: number; unit: UnitType }
  | { t: 'age' }
  | { t: 'upgrade'; id: Upgrade }
  /** Sin `i`, saca lo último de la cola. */
  | { t: 'cancel'; building: number; i?: number }
  | { t: 'rally'; building: number; x: number; y: number }
  | { t: 'stop'; ids: number[] }
  | { t: 'rotate' }
  | { t: 'priority'; weights: Record<Res, number> | null }
  | { t: 'plan'; meta: MetaId }
  | { t: 'credito' }
  | { t: 'huelga' }
  /** Elegir al pensador de esta era, y usar el golpe que dejó. */
  | { t: 'pensador'; id: GolpeId }
  | { t: 'golpe'; id: GolpeId; x?: number; y?: number }
  | { t: 'codigo'; id: CodigoId }
  | { t: 'surrender' };

export const resOfTile = (t: number): Res | null => (t === FOOD ? 'comida' : t === WOOD ? 'materiales' : t === ORE ? 'metal' : t === STONE ? 'piedra' : null);

const limpia = (o: Order) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Order;
export function setOrder(u: Unit, order: Order) {
  // Sin claves vacías: la partida guardada tiene que quedar idéntica a la que está en memoria.
  u.order = limpia(order);
  u.path = [];
  u.needPath = order.t !== 'idle';
  u.stuck = 0;
  u.retries = 0;
  u.returning = false;
  u.resume = null;
}

/** Órdenes que no terminan solas: si hay una, lo que se encadena la reemplaza. */
const SIN_FIN = new Set<Order['t']>(['idle', 'gather', 'farm', 'patrol', 'trade', 'explora', 'escolta']);
export const MAX_CADENA = 12;
/** Nadie se queda sin Sede por un toque, y la obra final no se levanta a mano. */
export const demolible = (e: Entity) => e.kind === 'unit' || (e.type !== 'sede' && e.type !== 'obrafinal');

const FILA: Partial<Record<UnitType, number>> = { tirador: 1, sanitario: 2, maestro: 2, ariete: 2, artilleria: 2 };

/**
 * Lugar de cada unidad al llegar a (x, y): filas mirando hacia el avance, con la
 * infantería y los jinetes adelante. Devuelve los puntos en el orden de `units`.
 */
export function formation(units: { x: number; y: number; type: UnitType }[], x: number, y: number, f: Formation = 'cuadro') {
  const n = units.length;
  if (n === 1) return [{ x, y }];
  const cx = units.reduce((a, u) => a + u.x, 0) / n, cy = units.reduce((a, u) => a + u.y, 0) / n;
  const d = Math.hypot(x - cx, y - cy) || 1, dx = (x - cx) / d, dy = (y - cy) / d;
  const sep = f === 'suelta' ? 1.7 : 0.9;
  const ancho = Math.max(1, Math.ceil(Math.sqrt(n) * (f === 'linea' ? 1.9 : 1)));
  const lado = (u: { x: number; y: number }) => -dy * (u.x - cx) + dx * (u.y - cy);
  // Primero por fila; dentro de la fila, cada uno al lugar que tiene más cerca de costado.
  const mixta = units.some((u) => ALA.has(u.type)) && units.filter((u) => !ALA.has(u.type)).length >= 4;
  if (mixta) return conAlas(units, x, y, f, dx, dy, lado);
  const orden = units.map((u, i) => ({ i, k: FILA[u.type] ?? 0, l: lado(u) })).sort((a, b) => a.k - b.k || a.i - b.i);
  const out = new Array<{ x: number; y: number }>(n), filas = Math.ceil(n / ancho);
  for (let q = 0; q < filas; q++) {
    const fila = orden.slice(q * ancho, (q + 1) * ancho).sort((a, b) => a.l - b.l || a.i - b.i);
    fila.forEach((o, j) => {
      const l = (j - (fila.length - 1) / 2) * sep, a = ((filas - 1) / 2 - q) * sep;
      out[o.i] = { x: x + dx * a - dy * l, y: y + dy * a + dx * l };
    });
  }
  return out;
}

const ALA = new Set<UnitType>(['jinete', 'explorador']);
/** Mezcla de infantería y caballería: el cuerpo al medio y los montados repartidos a los costados, un paso adelante. */
function conAlas(units: { x: number; y: number; type: UnitType }[], x: number, y: number, f: Formation, dx: number, dy: number, lado: (u: { x: number; y: number }) => number) {
  const out = new Array<{ x: number; y: number }>(units.length), pie = units.map((_, i) => i).filter((i) => !ALA.has(units[i].type));
  // Se le pasa el rumbo del grupo entero moviendo el cuerpo a su propia formación.
  const mx = pie.reduce((a, i) => a + units[i].x, 0) / pie.length, my = pie.reduce((a, i) => a + units[i].y, 0) / pie.length;
  formation(pie.map((i) => ({ x: units[i].x - mx + x - dx * 10, y: units[i].y - my + y - dy * 10, type: units[i].type })), x, y, f).forEach((q, j) => { out[pie[j]] = q; });
  const de = (q: { x: number; y: number }) => -dy * (q.x - x) + dx * (q.y - y), al = (q: { x: number; y: number }) => dx * (q.x - x) + dy * (q.y - y);
  const borde = Math.max(...pie.map((i) => Math.abs(de(out[i])))), frente = Math.max(...pie.map((i) => al(out[i])));
  const montados = units.map((_, i) => i).filter((i) => ALA.has(units[i].type)).sort((a, b) => lado(units[a]) - lado(units[b]) || a - b), mitad = Math.ceil(montados.length / 2);
  montados.forEach((i, k) => {
    const izq = k < mitad, n = izq ? k : k - mitad, l = (borde + 1.3 + (n % 2) * 1.1) * (izq ? -1 : 1), a = frente + 0.4 - (n >> 1) * 1.1;
    out[i] = { x: x + dx * a - dy * l, y: y + dy * a + dx * l };
  });
  return out;
}

/** Casillas de una línea recta, contiguas por el costado para que la muralla quede cerrada. */
export function wallLine(x0: number, y0: number, x1: number, y1: number): { x: number; y: number }[] {
  const out = [{ x: x0, y: y0 }], dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0);
  let x = x0, y = y0, ix = 0, iy = 0;
  while (ix < dx || iy < dy) {
    if ((0.5 + ix) * dy < (0.5 + iy) * dx) { x += sx; ix++; } else { y += sy; iy++; }
    out.push({ x, y });
  }
  return out;
}

/** Lo que paga este jugador por una unidad. */
export function unitCost(s: State, p: number, type: UnitType): Cost {
  return parte(UNITS[type].cost, (rasgosDe(s, p).costo?.(type) ?? 1) * costoPropio(s, p, type));
}

const parte = (cost: Cost, k: number): Cost => (k === 1 ? cost : Object.fromEntries(Object.entries(cost).map(([r, n]) => [r, Math.round(n * k)])));
/** Lo que paga este jugador por una mejora, y en qué era se le abre. */
export const upgradeCost = (s: State, p: number, id: Upgrade) => parte(RULES.upgrades[id].cost, (rasgosDe(s, p).mejora ?? 1) * (s.players[p].civ === 'destruccion' ? 1 - delSuelo(s, p) : 1));
export const upgradeEra = (s: State, p: number, id: Upgrade) => Math.max(1, RULES.upgrades[id].era - (RULES.upgrades[id].at ? 0 : rasgosDe(s, p).adelanto ?? 0));

/** Edificios que no cuentan para pasar de era: los tiene cualquiera o se repiten. */
const NO_CUENTAN: BuildingType[] = ['sede', 'vivienda', 'muralla', 'puerta', 'puesto', 'obrafinal'];
/** Para pasar de era hacen falta dos edificios distintos de la era en la que estás. */
export function requisitoEra(s: State, p: number): { hay: BuildingType[]; faltan: number; opciones: BuildingType[] } {
  const pl = s.players[p], sirven = (Object.keys(BUILDINGS) as BuildingType[]).filter((t) => BUILDINGS[t].era === pl.era && !NO_CUENTAN.includes(t) && (!BUILDINGS[t].civ || BUILDINGS[t].civ === pl.civ));
  const hay = sirven.filter((t) => s.ents.some((e) => e.kind === 'building' && e.owner === p && e.done && e.type === t));
  return { hay, faltan: Math.max(0, Math.min(sirven.length, RULES.edificiosPorEra) - hay.length), opciones: sirven.filter((t) => !hay.includes(t)) };
}
const lista = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(', ')} o ${n[n.length - 1]}` : n[0] ?? '');

export function jobCost(s: State, p: number, job: Pick<Job, 't' | 'id'>): Cost {
  if (job.t === 'unit') return unitCost(s, p, job.id as UnitType);
  if (job.t === 'upgrade') return upgradeCost(s, p, job.id as Upgrade);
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
    if (def.civ && def.civ !== pl.civ) return 'Es de otra facción';
    if (def.era > pl.era) return `Necesita la era ${RULES.eras[def.era - 1].nombre}`;
    if (popUsed(s, p) + def.pop > popCap(s, p)) return popCap(s, p) >= s.popMax ? 'Llegaste al máximo de población' : 'Falta población: construí una Vivienda';
  } else if (t === 'age') {
    if (b.type !== 'sede') return 'Se avanza desde la Sede';
    if (pl.era >= RULES.eras.length) return 'Ya estás en la última era';
    if (queuedAnywhere(s, p, 'age')) return 'Ya estás avanzando';
    const r = requisitoEra(s, p);
    if (r.faltan) return `Falta${r.faltan > 1 ? 'n 2 edificios' : ' 1 edificio'} de esta era: ${lista(r.opciones.map((t) => BUILDINGS[t].nombre))}`;
  } else {
    const era = upgradeEra(s, p, id as Upgrade);
    const sube = ESCALONES.indexOf(id as Upgrade);
    if (!seInvestiga(id as Upgrade, b.type)) return sube >= 0 ? 'Se pide en el Cuartel' : 'Se investiga en el Taller';
    if (sube > 0 && !pl.upgrades.includes(ESCALONES[sube - 1])) return `Primero: ${RULES.upgrades[ESCALONES[sube - 1]].nombre}`;
    if (era > pl.era) return `Necesita la era ${RULES.eras[era - 1].nombre}`;
    if (pl.upgrades.includes(id as Upgrade) || queuedAnywhere(s, p, 'upgrade', id)) return 'Ya la tenés';
  }
  if (!canAfford(pl, jobCost(s, p, { t, id }))) return 'No alcanzan los recursos';
  return null;
}

export function whyNotBuild(s: State, p: number, type: BuildingType): string | null {
  const pl = s.players[p];
  const def = BUILDINGS[type];
  if (type === 'sede') return 'No se puede construir otra Sede';
  if (type === 'obrafinal') return 'Se levanta sola al cumplir tu objetivo';
  if (def.civ && def.civ !== pl.civ) return 'Es de otra civilización';
  if (def.era > pl.era) return `Necesita la era ${RULES.eras[def.era - 1].nombre}`;
  const { tope } = rasgosDe(s, p);
  if (tope?.type === type && s.ents.filter((e) => e.kind === 'building' && e.owner === p && e.type === type).length >= tope.max) return tope.motivo;
  if (!canAfford(pl, def.cost)) return 'No alcanzan los recursos';
  return null;
}

/** Lo que se devuelve al cancelar una obra: la parte que todavía no se hizo. */
export const porCancelar = (b: Building): Cost => parte(BUILDINGS[b.type].cost, 1 - b.progress);

function queue(s: State, p: number, b: Building, t: Job['t'], id: string): boolean {
  if (whyNot(s, p, b, t, id)) return false;
  const pago = jobCost(s, p, { t, id });
  pay(s.players[p], pago);
  const time = t === 'unit' ? UNITS[id as UnitType].time : t === 'upgrade' ? RULES.upgrades[id as Upgrade].time : RULES.eras[s.players[p].era].time!;
  b.queue.push({ t, id, left: time, total: time, pago });
  return true;
}

/** A quién le puede hablar un Maestro: gente, no máquinas ni otros Maestros. */
export const convencible = (e: Entity): e is Unit => e.kind === 'unit' && !UNITS[e.type].maquina && e.type !== 'maestro';
export const canGarrison = (u: Unit) => !UNITS[u.type].maquina;
const workOrder = (u: Unit): Order | null => (['gather', 'farm', 'build'].includes(u.order.t) ? u.order : u.resume);

/** Cuánto se recibe por vender un lote en el mercado. */
export function marketGain(s: State, p: number, sell: Res, buy: Res): number {
  const { lot, fee, step } = RULES.market;
  // Al precio del medio del lote: con el de antes, ir y volver muchas veces daba ganancia.
  return Math.round(lot * ((s.market[sell] * (1 - step / 2)) / s.market[buy]) * (1 - (rasgosDe(s, p).comision ?? fee) * (pasa(s, 'feria') ? SUCESOS.feria.comision : 1)));
}

export function command(s: State, p: number, c: Command): boolean {
  if (s.winner !== null) return false;
  useSize(s.size);
  const pl = s.players[p];
  const byId = new Map<number, Entity>(s.ents.map((e) => [e.id, e]));
  const units = 'ids' in c ? c.ids.map((i) => byId.get(i)).filter((e): e is Unit => !!e && e.kind === 'unit' && e.owner === p) : [];
  const workers = units.filter((u) => u.type === 'trabajador');
  const own = (id: number) => {
    const e = byId.get(id);
    return e && e.kind === 'building' && e.owner === p ? e : null;
  };
  const dar = (u: Unit, o: Order) => {
    if (!c.luego || (SIN_FIN.has(u.order.t) && !u.cola?.length)) { delete u.cola; return setOrder(u, o); }
    const cola = (u.cola ??= []);
    if (cola.length && SIN_FIN.has(cola[cola.length - 1].t)) cola.pop();
    if (cola.length < MAX_CADENA) cola.push(limpia(o));
  };
  switch (c.t) {
    case 'move':
    case 'amove': {
      if (!inMap(Math.floor(c.x), Math.floor(c.y))) return false;
      const movers = units.filter((u) => u.type !== 'caravana');
      if (!movers.length) return false;
      const spots = formation(movers, c.x, c.y, c.f);
      const blocked = movers.length > 1 ? blockedGrid(s, p) : null;
      // En formación, todos van al paso del más lento.
      const v = c.f && movers.length > 1 ? Math.min(...movers.map((u) => UNITS[u.type].speed)) : undefined;
      movers.forEach((u, i) => {
        let x = Math.min(SIZE - 0.5, Math.max(0.5, spots[i].x)), y = Math.min(SIZE - 0.5, Math.max(0.5, spots[i].y));
        if (blocked?.[idx(Math.floor(x), Math.floor(y))]) { x = c.x; y = c.y; }
        dar(u, { t: c.t === 'amove' && isTroop(u.type) ? 'amove' : 'move', x, y, v });
      });
      return true;
    }
    case 'patrol': {
      const list = units.filter((u) => isTroop(u.type));
      if (!inMap(Math.floor(c.x), Math.floor(c.y)) || !list.length) return false;
      const spots = formation(list, c.x, c.y);
      list.forEach((u, i) => {
        const q = inMap(Math.floor(spots[i].x), Math.floor(spots[i].y)) ? spots[i] : c;
        dar(u, { t: 'patrol', ax: u.x, ay: u.y, bx: q.x, by: q.y, leg: 1 });
      });
      return true;
    }
    case 'nacen':
      pl.actitud = c.stance;
      return true;
    case 'stance':
      for (const u of units) {
        u.stance = c.stance;
        // Al frenarlas se suelta en el acto la pelea que habían elegido solas.
        if ((c.stance === 'paz' || c.stance === 'quieta') && (u.order.t === 'attack' || u.order.t === 'convence') && u.order.auto) setOrder(u, u.order.then ?? { t: 'idle' });
      }
      return units.length > 0;
    case 'attack': {
      const target = byId.get(c.target);
      if (!target || target.owner === p) return false;
      let n = 0;
      for (const u of units) {
        if (UNITS[u.type].convence) { if (convencible(target)) { dar(u, { t: 'convence', target: target.id }); n++; } continue; }
        if (u.type === 'caravana' || UNITS[u.type].heal || (UNITS[u.type].solo && target.kind === 'unit')) continue;
        dar(u, { t: 'attack', target: target.id });
        n++;
      }
      return n > 0;
    }
    case 'heal': {
      const target = byId.get(c.target);
      if (!target || target.owner !== p || target.kind !== 'unit') return false;
      const medics = units.filter((u) => UNITS[u.type].heal && u !== target);
      for (const u of medics) dar(u, { t: 'heal', target: target.id });
      return medics.length > 0;
    }
    case 'escolta': {
      const t = byId.get(c.target); if (!t || t.owner !== p || t.kind !== 'unit') return false;
      const l = units.filter((u) => u !== t && u.type !== 'caravana');
      for (const u of l) dar(u, { t: 'escolta', target: t.id });
      return l.length > 0;
    }
    case 'garrison': {
      const b = own(c.target);
      if (!b || !b.done || !BUILDINGS[b.type].hold) return false;
      const list = units.filter((u) => canGarrison(u)).slice(0, BUILDINGS[b.type].hold! - b.inside.length);
      for (const u of list) { const resume = workOrder(u); dar(u, { t: 'garrison', target: b.id }); if (u.order.t === 'garrison') u.resume = resume; }
      return list.length > 0;
    }
    case 'leave': {
      const b = own(c.building);
      if (!b || !b.inside.length) return false;
      if (c.unit !== undefined) {
        const i = b.inside.findIndex((u) => u.id === c.unit);
        if (i < 0) return false;
        // Pasa adelante y sale solo; el resto se queda.
        b.inside.unshift(...b.inside.splice(i, 1)); b.sale = 1;
        return true;
      }
      b.leaving = true;
      return true;
    }
    case 'bell': {
      // Campana: los trabajadores se refugian. Si ya hay refugiados, salen y vuelven a lo suyo.
      const shelters = s.ents.filter((e): e is Building => e.kind === 'building' && e.owner === p && e.done && !!BUILDINGS[e.type].hold);
      if (shelters.some((b) => b.inside.some((u) => u.type === 'trabajador'))) {
        for (const b of shelters) if (b.inside.length) b.leaving = true;
        return true;
      }
      const room = new Map(shelters.map((b) => [b.id, BUILDINGS[b.type].hold! - b.inside.length]));
      let n = 0;
      for (const u of s.ents) {
        if (u.kind !== 'unit' || u.owner !== p || u.type !== 'trabajador' || u.order.t === 'garrison') continue;
        const best = shelters.filter((b) => room.get(b.id)! > 0).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];
        if (!best) break;
        room.set(best.id, room.get(best.id)! - 1);
        const resume = workOrder(u);
        delete u.cola;
        setOrder(u, { t: 'garrison', target: best.id });
        u.resume = resume;
        n++;
      }
      return n > 0;
    }
    case 'market': {
      if (c.sell === c.buy || !s.ents.some((e) => e.kind === 'building' && e.owner === p && e.type === 'mercado' && e.done)) return false;
      const { lot, step } = RULES.market;
      if (pl.res[c.sell] < lot) return false;
      const recibe = marketGain(s, p, c.sell, c.buy);
      pl.res[c.buy] += recibe;
      pl.res[c.sell] -= lot;
      s.market[c.sell] = Math.max(0.3, s.market[c.sell] * (1 - step));
      s.market[c.buy] = Math.min(3, s.market[c.buy] * (1 + (step * recibe) / lot));
      return true;
    }
    case 'gather': {
      if (!inMap(c.x, c.y)) return false;
      const res = resOfTile(s.tiles[idx(c.x, c.y)]);
      if (!res) return false;
      for (const u of workers) dar(u, { t: 'gather', tile: idx(c.x, c.y), res });
      return workers.length > 0;
    }
    case 'work': {
      // Sobre un edificio propio: terminar, reparar o sembrar.
      const b = own(c.target);
      if (!b) return false;
      let farmerSet = !!labrador(s.ents, b);
      for (const u of workers) {
        if (b.done && BUILDINGS[b.type].farm) {
          if (!farmerSet) { b.farmer = u.id; farmerSet = true; dar(u, { t: 'farm', target: b.id }); }
        } else if (!b.done || b.hp < BUILDINGS[b.type].hp) dar(u, { t: 'build', target: b.id });
      }
      return workers.length > 0;
    }
    case 'build': {
      if (!workers.length || whyNotBuild(s, p, c.type) || !canPlace(s, p, c.type, c.x, c.y)) return false;
      pay(pl, BUILDINGS[c.type].cost);
      if (c.type === 'puerta') s.ents = s.ents.filter((e) => !(e.kind === 'building' && e.type === 'muralla' && e.x === c.x && e.y === c.y));
      const b = addBuilding(s, p, c.type, c.x, c.y, false);
      for (const u of workers) dar(u, { t: 'build', target: b.id });
      return true;
    }
    case 'wall': {
      if (!workers.length || ![[c.x0, c.y0], [c.x1, c.y1]].every(([x, y]) => inMap(x, y))) return false;
      const made: Building[] = [];
      for (const q of wallLine(c.x0, c.y0, c.x1, c.y1)) {
        if (whyNotBuild(s, p, 'muralla') || !canPlace(s, p, 'muralla', q.x, q.y)) continue;
        pay(pl, BUILDINGS.muralla.cost);
        made.push(addBuilding(s, p, 'muralla', q.x, q.y, false));
      }
      // Cada trabajador arranca por un tramo distinto; al terminar sigue con el más cercano.
      workers.forEach((u, i) => { if (made.length) dar(u, { t: 'build', target: made[Math.floor((i * made.length) / workers.length)].id }); });
      return made.length > 0;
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
      const b = s.ents.find((e): e is Building => e.kind === 'building' && e.owner === p && seInvestiga(c.id, e.type) && e.done && e.queue.length < 5 && !whyNot(s, p, e, 'upgrade', c.id));
      return !!b && queue(s, p, b, 'upgrade', c.id);
    }
    case 'cancel': {
      const b = own(c.building);
      if (!b) return false;
      if (c.i !== undefined && !b.queue[c.i]) return false;
      const [job] = b.queue.splice(c.i ?? b.queue.length - 1, 1);
      if (job) pay(pl, job.pago ?? jobCost(s, p, job), -1);
      // Lo ya construido no se recupera: si no, levantar y cancelar sería una muralla gratis.
      else if (!b.done) { pay(pl, porCancelar(b), -1); b.hp = 0; }
      return true;
    }
    case 'rally': {
      const b = own(c.building);
      if (!b || !inMap(Math.floor(c.x), Math.floor(c.y))) return false;
      b.rally = { x: c.x, y: c.y };
      return true;
    }
    case 'stop':
      for (const u of units) { delete u.cola; setOrder(u, { t: 'idle' }); }
      return true;
    case 'explora': {
      const l = units.filter((u) => u.type === 'explorador');
      for (const u of l) dar(u, { t: 'explora', x: Math.floor(u.x), y: Math.floor(u.y), no: [] });
      return l.length > 0;
    }
    case 'entrega': {
      const l = workers.filter((u) => u.carry > 0 && u.carryRes && !(u.returning && !c.luego));
      for (const u of l) {
        const res = u.carryRes!;
        // Quien ya juntaba vuelve a lo suyo; el resto sigue con lo más cercano de lo mismo.
        const tile = u.order.t === 'gather' && u.order.res === res ? u.order.tile : Math.max(0, nearestResource(s, p, u.x, u.y, res));
        delete u.cola; setOrder(u, { t: 'gather', tile, res }); u.returning = true;
      }
      return l.length > 0;
    }
    case 'demoler': {
      const l = c.ids.map((i) => byId.get(i)).filter((e): e is Entity => !!e && e.owner === p && demolible(e));
      // Al demoler se devuelve lo que estaba encargado y no salió.
      for (const e of l) { e.hp = 0; if (e.kind === 'unit') e.despedida = true; else for (const j of e.queue.splice(0)) pay(pl, j.pago ?? {}, -1); }
      return l.length > 0;
    }
    case 'rotate': {
      const { cansancio } = rasgosDe(s, p);
      if (!cansancio) return false;
      let n = 0;
      for (const e of s.ents) {
        if (e.kind !== 'unit' || e.owner !== p || e.taskTime < cansancio) continue;
        e.taskTime = 0;
        e.pause = CIVS.talleres.rotatePause;
        n++;
      }
      return n > 0;
    }
    case 'priority': {
      if (!rasgosDe(s, p).prioridades) return false;
      if (c.weights && RESOURCES.some((r) => !(c.weights![r] >= 0))) return false;
      pl.priorities = c.weights ? { ...c.weights } : null;
      return true;
    }
    case 'plan': return elegirMeta(s, p, c.meta);
    case 'credito': return pedirCredito(s, p);
    case 'huelga': return llamarHuelga(s, p);
    case 'pensador': return elegirPensador(s, p, c.id);
    case 'golpe': return golpear(s, p, c.id, c.x, c.y);
    case 'codigo': return usarCodigo(s, p, c.id);
    case 'surrender':
      s.winner = 1 - p;
      s.endReason = 'rendicion';
      return true;
  }
}

/**
 * Lo que distingue a cada facción, en una sola tabla. El motor, el bot y la interfaz
 * preguntan acá: sumar una facción es sumar una entrada, sin tocar el resto.
 */
import type { Bot } from './bot';
import { BUILDINGS, CIVS, DT, isTroop, RESOURCES, RULES, type BuildingType, type CivId, type Res, type UnitType } from './data';
import { assignTo, workRes } from './civ';
import { command, whyNotBuild } from './commands';
import { centerOf, distTo } from './state';
import type { Building, Player, State, Unit } from './types';

export interface Rasgos {
  /** Con qué arranca el jugador, además de lo común. */
  inicio?: () => Partial<Player>;
  /** Rendimiento de un trabajador: recibe el valor hasta acá y devuelve el corregido. */
  recolecta?: (s: State, u: Unit, res: Res, counts: Record<Res, number>[], m: number) => number;
  /** Velocidad de producción de un edificio propio. */
  produccion?: (s: State, b: Building, v: number) => number;
  /** Lo que la facción `p` le hace a la producción de un edificio rival. */
  frena?: (s: State, p: number, b: Building, v: number) => number;
  /** Parte del costo que se paga por cada unidad (1 = todo). */
  costo?: (type: UnitType) => number;
  /** Máximo de un edificio, con el motivo que se muestra. */
  tope?: { type: BuildingType; max: number; motivo: string };
  /** Comisión del mercado, si no es la común. */
  comision?: number;
  /** Lo que pasa en cada paso. */
  tick?: (s: State, p: number) => void;
  /** Los trabajadores se reparten solos según prioridades. */
  prioridades?: boolean;
  /** Los trabajadores se cansan después de estos segundos en la misma tarea. */
  cansancio?: number;
  /** Elige un recurso que rinde más antes de empezar. */
  especialidad?: boolean;
  bot: {
    /** Vivienda que prefiere la primera vez. */
    casa?: BuildingType;
    /** Su edificio propio, cuando toca; `luego` va después de las torres. */
    edificio?: (b: Bot) => BuildingType | null;
    luego?: (b: Bot) => BuildingType | null;
    /** Jugada propia en cada decisión. */
    jugada?: (b: Bot) => void;
  };
}

export const postsOf = (s: State, p: number) =>
  s.ents.filter((e): e is Building => e.kind === 'building' && e.owner === p && e.type === 'puesto' && e.done);

/** Los puestos funcionan solo si se puede pagar el mantenimiento. */
export const postsActive = (s: State, p: number) => s.players[p].res.materiales > 0;

const listos = (s: State, p: number, type: BuildingType) => s.ents.filter((e) => e.kind === 'building' && e.owner === p && e.type === type && e.done).length;

export function bureaucracy(s: State, p: number): number {
  if (s.players[p].civ !== 'vanguardia') return 0;
  const extra = postsOf(s, p).length - CIVS.vanguardia.freePosts - listos(s, p, 'consejo');
  return Math.max(0, extra) * CIVS.vanguardia.bureaucracy;
}

export const RASGOS: Record<CivId, Rasgos> = {
  talleres: {
    cansancio: CIVS.talleres.tiredAfter,
    recolecta(s, u, res, counts, m) {
      if (counts[u.owner][res] >= CIVS.talleres.groupMin) m *= 1 + CIVS.talleres.groupBonus;
      if (u.taskTime >= CIVS.talleres.tiredAfter) m *= 1 - CIVS.talleres.tiredPenalty;
      return m;
    },
    produccion: (s, b, v) => v * (1 + 0.12 * Math.min(2, listos(s, b.owner, 'manufactura'))),
    bot: {
      edificio: (b) => (b.workers.length >= 10 && b.count('manufactura') < (b.pl.era > 1 ? 2 : 1) ? 'manufactura' : null),
      jugada: (b) => { command(b.s, b.p, { t: 'rotate' }); },
    },
  },
  liga: {
    especialidad: true,
    comision: RULES.market.feeLiga,
    recolecta: (s, u, res, _c, m) => m * (s.players[u.owner].favorite === res ? 1 + CIVS.liga.bonus : 1 - CIVS.liga.penalty),
    bot: { edificio: (b) => (b.workers.length >= 9 && !b.count('lonja') ? 'lonja' : null) },
  },
  comuna: {
    prioridades: true,
    inicio: () => ({ priorities: { comida: 45, materiales: 40, metal: 15, piedra: 0 } }),
    recolecta: (s, u, _r, _c, m) => (s.players[u.owner].era >= 2 ? m * (1 + CIVS.comuna.gatherBonus) : m),
    produccion: (s, b, v) => (s.players[b.owner].era === 1 ? v / (1 + CIVS.comuna.slowEra1) : v),
    tick(s, p) { if (s.players[p].priorities && s.tick % 20 === p * 10) redistribute(s, p); },
    bot: { casa: 'comunal', edificio: (b) => (b.workers.length >= 10 && !b.count('comunal') ? 'comunal' : null) },
  },
  vanguardia: {
    // La Revolución Permanente moviliza: sus tropas cuestan menos.
    costo: (type) => (isTroop(type) ? 1 - CIVS.vanguardia.discount : 1),
    tope: { type: 'puesto', max: CIVS.vanguardia.maxPosts, motivo: 'Llegaste al máximo de puestos' },
    produccion: (s, b, v) => v * (1 - bureaucracy(s, b.owner)),
    frena(s, p, b, v) {
      if (!postsActive(s, p)) return v;
      const c = centerOf(b);
      // No se acumula: con uno alcanza.
      return postsOf(s, p).some((q) => distTo(c.x, c.y, q) <= CIVS.vanguardia.radius) ? v * (1 - CIVS.vanguardia.slow) : v;
    },
    tick(s, p) {
      const pl = s.players[p];
      pl.res.materiales = Math.max(0, pl.res.materiales - postsOf(s, p).length * CIVS.vanguardia.upkeep * DT);
    },
    bot: {
      luego: (b) => (b.pl.era >= 2 && b.count('consejo') < 1 && b.count('puesto') >= CIVS.vanguardia.freePosts && b.workers.length >= 14 ? 'consejo' : null),
      jugada: plantarPuesto,
    },
  },
};

export const rasgosDe = (s: State, p: number) => RASGOS[s.players[p].civ];

/** El bot planta un puesto cerca de un edificio rival conocido mientras ataca. */
function plantarPuesto(b: Bot) {
  if (b.m.turn % 4 !== 0 || b.m.mode === 'defensa') return;
  const limit = CIVS.vanguardia.freePosts + b.blds.filter((q) => q.type === 'consejo' && q.done).length;
  if (b.count('puesto') >= limit || b.m.mode !== 'ataque' || whyNotBuild(b.s, b.p, 'puesto')) return;
  if (!b.affordKeeping(BUILDINGS.puesto.cost)) return;
  const targets = Object.values(b.pl.seen).filter((q) => q.type === 'sede' || q.type === 'cuartel' || q.type === 'taller');
  const free = targets.find((t) => !b.blds.some((q) => q.type === 'puesto' && Math.hypot(q.x - t.x, q.y - t.y) < 10));
  if (!free) return;
  const d = Math.hypot(b.home.x - free.x, b.home.y - free.y);
  // A 7 casillas del blanco: alcanza a frenarlo sin quedar bajo sus disparos.
  b.place('puesto', { x: Math.round(free.x + ((b.home.x - free.x) / d) * 8), y: Math.round(free.y + ((b.home.y - free.y) / d) * 8) }, 0);
}

/** Reparte a los trabajadores según las prioridades de la asamblea. */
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

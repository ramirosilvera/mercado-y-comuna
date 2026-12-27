/**
 * Lo que distingue a cada facción, en una sola tabla. El motor, el bot y la interfaz
 * preguntan acá: sumar una facción es sumar una entrada, sin tocar el resto.
 */
import type { Bot } from './bot';
import { BUILDINGS, CIVS, DT, isTroop, RESOURCES, RULES, METAS, sueloDe, type BuildingType, type CivId, type MetaId, type Res, type Suelo, type UnitType } from './data';
import { assignTo, workRes } from './civ';
import { command, whyNotBuild } from './commands';
import { conIdeas } from './victoria';
import { idx } from './map';
import { centerOf, distTo } from './state';
import type { Building, Player, State, Unit } from './types';

export interface Rasgos {
  /** Con qué arranca el jugador, además de lo común. */
  inicio?: () => Partial<Player>;
  /** Rendimiento de un trabajador: recibe el valor hasta acá y devuelve el corregido. */
  recolecta?: (s: State, u: Unit, res: Res, counts: Record<Res, number>[], m: number) => number;
  /** Lo que aprovecha de un tipo de terreno; en los demás mapas no hace nada. Con `junta`, es lo que recolecta de más si hay `desde` o más en ese recurso; si no, cada facción lo usa en lo suyo. */
  suelo: { tipo: Suelo; bono: number; junta?: { desde: number } };
  /** Velocidad de producción de un edificio propio. */
  produccion?: (s: State, b: Building, v: number) => number;
  /** Lo que la facción `p` le hace a la producción de un edificio rival. */
  frena?: (s: State, p: number, b: Building, v: number) => number;
  /** Parte del costo que se paga por cada unidad (1 = todo). */
  costo?: (type: UnitType) => number;
  /** Parte del costo que se paga por cada mejora. */
  mejora?: number;
  /** Cuántas eras antes se abren las mejoras. */
  adelanto?: number;
  /** Pasa al terminar una mejora o una era. */
  progresa?: (s: State, p: number, que: 'era' | 'mejora') => void;
  /** Máximo de un edificio, con el motivo que se muestra. */
  tope?: { type: BuildingType; max: number; motivo: string };
  /** Comisión del mercado, si no es la común. */
  comision?: number;
  /** Lo que pasa en cada paso. */
  tick?: (s: State, p: number, avisar: (p: number, res: Res, n: number) => void, plan: (p: number, ok: boolean) => void) => void;
  /** Lo que la facción `p` le hace al trabajo de los rivales (1 = nada). */
  frenaJunta?: (s: State, p: number) => number;
  /** Pide crédito y lo devuelve con lo que junta. */
  credito?: boolean;
  /** Puede llamar a la huelga. */
  huelga?: boolean;
  /** Cuánto más daño aguantan sus edificios (1,25 = 25% más). */
  aguante?: number;
  /** Lo que rodea a sus edificios es terreno propio. */
  terreno?: boolean;
  /** Elige metas con plazo. */
  metas?: boolean;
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
    /** Torres de más que levanta. */
    torres?: number;
    /** A qué distancia de un depósito considera que hace falta otro (7 si no dice). */
    acopio?: number;
    luego?: (b: Bot) => BuildingType | null;
    /** Jugada propia en cada decisión. */
    jugada?: (b: Bot) => void;
  };
}

export const postsOf = (s: State, p: number) =>
  s.ents.filter((e): e is Building => e.kind === 'building' && e.owner === p && e.type === 'puesto' && e.done);

/** Los puestos funcionan solo si se puede pagar el mantenimiento. */
export const postsActive = (s: State, p: number) => s.players[p].res.materiales > 0 || postsOf(s, p).length <= CIVS.vanguardia.gratis;

export const listos = (s: State, p: number, type: BuildingType) => s.ents.filter((e) => e.kind === 'building' && e.owner === p && e.type === type && e.done).length;

const caravanas = (s: State, p: number) => s.ents.filter((e) => e.type === 'caravana' && e.owner === p).length;
/** Los que trabajan cerca de un Ateneo se organizan mejor. */
export const cercaDelAteneo = (s: State, u: Unit) => s.ents.some((e) => e.type === 'ateneo' && e.kind === 'building' && e.owner === u.owner && e.done && distTo(u.x, u.y, e) <= CIVS.hegemonia.aulaRadio);

export function bureaucracy(s: State, p: number): number {
  if (s.players[p].civ !== 'vanguardia') return 0;
  const extra = postsOf(s, p).length - CIVS.vanguardia.freePosts - listos(s, p, 'consejo');
  return Math.max(0, extra) * CIVS.vanguardia.bureaucracy;
}

/** Cuánto suma el terreno a la facción de p; cero si el mapa no es el suyo. */
export const delSuelo = (s: State, p: number) => { const q = RASGOS[s.players[p].civ].suelo; return sueloDe(s.kind) === q.tipo ? q.bono : 0; };

export const RASGOS: Record<CivId, Rasgos> = {
  talleres: {
    suelo: { tipo: 'grande', bono: CIVS.talleres.suelo.bono, junta: { desde: CIVS.talleres.groupMin } },
    cansancio: CIVS.talleres.tiredAfter,
    recolecta(s, u, res, counts, m) {
      if (counts[u.owner][res] >= CIVS.talleres.groupMin) m *= 1 + CIVS.talleres.groupBonus + CIVS.talleres.porManufactura * Math.min(2, listos(s, u.owner, 'manufactura'));
      if (u.taskTime >= CIVS.talleres.tiredAfter) m *= 1 - CIVS.talleres.tiredPenalty;
      return m;
    },
    produccion: (s, b, v) => v * (1 + CIVS.talleres.ritmo * Math.min(2, listos(s, b.owner, 'manufactura'))),
    bot: {
      edificio: (b) => (b.workers.length >= 10 && b.count('manufactura') < (b.pl.era > 1 ? 2 : 1) ? 'manufactura' : null),
      jugada: (b) => { command(b.s, b.p, { t: 'rotate' }); },
    },
  },
  liga: {
    suelo: { tipo: 'ruta', bono: CIVS.liga.suelo.bono },
    especialidad: true,
    comision: RULES.market.feeLiga,
    recolecta: (s, u, res, _c, m) => m * (s.players[u.owner].favorite === res ? 1 + CIVS.liga.bonus + CIVS.liga.porCaravana * Math.min(CIVS.liga.topeCaravanas, caravanas(s, u.owner)) : 1 - CIVS.liga.penalty),
    bot: { edificio: (b) => (b.workers.length >= 9 && !b.count('lonja') ? 'lonja' : null) },
  },
  propiedad: {
    suelo: { tipo: 'parcelas', bono: CIVS.propiedad.suelo.bono },
    terreno: true,
    aguante: CIVS.propiedad.aguante,
    recolecta: (s, u, _r, _c, m) => m * (enTerreno(s, u.owner, u.x, u.y) ? 1 + CIVS.propiedad.bonus + delSuelo(s, u.owner) + CIVS.propiedad.porRegistro * Math.min(CIVS.propiedad.maxRegistros, listos(s, u.owner, 'registro')) : 1 - CIVS.propiedad.penalty),
    bot: { torres: 1, acopio: 5, edificio: (b) => (b.workers.length >= 10 && b.count('registro') < (b.pl.era > 1 ? 2 : 1) ? 'registro' : null), jugada: ampliarTerreno },
  },
  destruccion: {
    suelo: { tipo: 'veta', bono: CIVS.destruccion.suelo.bono },
    mejora: 1 - CIVS.destruccion.descuento,
    adelanto: 1,
    produccion: (s, b, v) => (s.tick < s.players[b.owner].impulso ? v * (1 + CIVS.destruccion.impulso) : v),
    progresa(s, p, que) {
      s.players[p].impulso = s.tick + CIVS.destruccion.dura / DT;
      if (que === 'era') for (const e of s.ents) {
        if (e.owner !== p) continue;
        if (e.kind === 'unit') { if (isTroop(e.type)) e.vieja = true; } else for (const u of e.inside) if (isTroop(u.type)) u.vieja = true;
      }
    },
    bot: { edificio: (b) => (b.workers.length >= 9 && !b.count('laboratorio') ? 'laboratorio' : null) },
  },
  demanda: {
    suelo: { tipo: 'seco', bono: CIVS.demanda.suelo.bono },
    credito: true,
    inicio: () => ({ gasto: 0, deuda: 0, credito: 0 }),
    recolecta: (s, u, _r, _c, m) => m * (1 + CIVS.demanda.tope * rueda(s, u.owner)),
    tick(s, p) {
      const pl = s.players[p];
      pl.gasto = (pl.gasto ?? 0) * (1 - DT / 60);
      if (s.tick % 5 === 0 && plenoEmpleo(s, p)) pl.stats.pleno = (pl.stats.pleno ?? 0) + 5;
    },
    bot: { edificio: (b) => (b.workers.length >= 9 && !b.count('tesoro') ? 'tesoro' : null), jugada: (b) => { if (b.m.mode !== 'defensa' || b.army.length) command(b.s, b.p, { t: 'credito' }); } },
  },
  comuna: {
    suelo: { tipo: 'chico', bono: CIVS.comuna.suelo.bono, junta: { desde: 1 } },
    prioridades: true,
    inicio: () => ({ priorities: { comida: 45, materiales: 40, metal: 15, piedra: 0 } }),
    recolecta: (s, u, _r, _c, m) => m * (1 + CIVS.comuna.organizacion[s.players[u.owner].era - 1]),
    tick(s, p) { if (s.players[p].priorities && s.tick % 20 === p * 10) redistribute(s, p); },
    bot: { casa: 'comunal', edificio: (b) => (b.workers.length >= 10 && !b.count('comunal') ? 'comunal' : null) },
  },
  vanguardia: {
    suelo: { tipo: 'pasos', bono: CIVS.vanguardia.suelo.bono },
    // La Revolución Permanente moviliza: sus tropas cuestan menos.
    costo: (type) => (isTroop(type) ? 1 - CIVS.vanguardia.discount : 1),
    tope: { type: 'puesto', max: CIVS.vanguardia.maxPosts, motivo: 'Llegaste al máximo de puestos' },
    produccion: (s, b, v) => v * (1 - bureaucracy(s, b.owner)),
    frena(s, p, b, v) {
      if (!postsActive(s, p)) return v;
      const c = centerOf(b);
      // No se acumula: con uno alcanza.
      return postsOf(s, p).some((q) => distTo(c.x, c.y, q) <= CIVS.vanguardia.radius) ? v * (1 - CIVS.vanguardia.slow * (1 + delSuelo(s, p))) : v;
    },
    tick(s, p) {
      const pl = s.players[p];
      pl.res.materiales = Math.max(0, pl.res.materiales - Math.max(0, postsOf(s, p).length - CIVS.vanguardia.gratis) * CIVS.vanguardia.upkeep * DT);
    },
    bot: {
      luego: (b) => (b.pl.era >= 2 && b.count('consejo') < 1 && b.count('puesto') >= CIVS.vanguardia.freePosts && b.workers.length >= 14 ? 'consejo' : null),
      jugada: plantarPuesto,
    },
  },
  planificacion: {
    suelo: { tipo: 'llano', bono: CIVS.planificacion.suelo.bono },
    metas: true,
    recolecta: (s, u, _r, _c, m) => (s.tick < s.players[u.owner].castigo ? m * (1 - CIVS.planificacion.falla) : m),
    produccion: (s, b, v) => (s.tick < s.players[b.owner].castigo ? v * (1 - CIVS.planificacion.falla) : v),
    tick(s, p, avisar, aviso) {
      const pl = s.players[p], q = pl.plan;
      if (!q) return;
      if (!q.cumplida && avancePlan(pl) >= q.objetivo) {
        q.cumplida = true; pl.brigada = s.tick + CIVS.planificacion.brigadaDura / DT; pl.stats.metas = (pl.stats.metas ?? 0) + 1;
        const res = CIVS.planificacion.metas[q.meta].premio as Res, n = premioCon(s, p, q.premio);
        pl.res[res] += n; avisar(p, res, n); aviso(p, true);
      }
      if (s.tick < q.hasta) return;
      if (!q.cumplida) { pl.castigo = s.tick + CIVS.planificacion.castigo / DT; aviso(p, false); }
      pl.plan = null;
    },
    bot: { edificio: (b) => (b.workers.length >= 9 && !b.count('oficina') ? 'oficina' : null), jugada: (b) => { if (!b.pl.plan) command(b.s, b.p, { t: 'plan', meta: metaPosible(b) }); } },
  },
  hegemonia: {
    suelo: { tipo: 'plaza', bono: CIVS.hegemonia.suelo.bono },
    recolecta: (s, u, _r, _c, m) => (cercaDelAteneo(s, u) ? m * (1 + CIVS.hegemonia.aula) : m),
    bot: { edificio: (b) => (b.workers.length >= 10 && !b.count('ateneo') ? 'ateneo' : null) },
  },
  huelga: {
    suelo: { tipo: 'cordon', bono: CIVS.huelga.suelo.bono },
    huelga: true,
    inicio: () => ({ huelga: { hasta: 0, lista: 0, n: 0 } }),
    recolecta: (s, u, _r, _c, m) => (enHuelga(s, u.owner) ? 0 : m * (1 + aprendido(s.players[u.owner]))),
    frena: (s, p, _b, v) => (enHuelga(s, p) ? v * (1 - CIVS.huelga.frenaTaller) : v),
    frenaJunta: (s, p) => (enHuelga(s, p) ? 1 - CIVS.huelga.frenaJunta : 1),
    bot: { edificio: (b) => (b.workers.length >= 9 && !b.count('sindicato') ? 'sindicato' : null), jugada: (b) => { if (b.workers.length >= 9) command(b.s, b.p, { t: 'huelga' }); } },
  },
};

// ---------- La Demanda Efectiva ----------
/** Qué tan llena está la rueda (0 a 1): lo gastado en el último minuto contra lo que puede juntar su gente. */
export function rueda(s: State, p: number): number {
  let n = 0;
  for (const e of s.ents) if (e.kind === 'unit' && e.owner === p && e.type === 'trabajador') n++;
  return Math.min(1, (s.players[p].gasto ?? 0) / Math.max(1, n * CIVS.demanda.porTrabajador));
}
/** La rueda bien arriba y nadie sin tarea. Con menos de ocho trabajadores todavía no hay un pueblo. */
export function plenoEmpleo(s: State, p: number): boolean {
  let n = 0;
  for (const e of s.ents) if (e.kind === 'unit' && e.owner === p && e.type === 'trabajador') { if (e.order.t === 'idle') return false; n++; }
  return n >= 8 && rueda(s, p) >= CIVS.demanda.pleno;
}
/** Lo que trae el crédito hoy, y cuánto hay que devolver. */
export function creditoDe(s: State, p: number): { trae: Record<Res, number>; devuelve: number } {
  const C = CIVS.demanda.credito, n = C.monto[s.players[p].era - 1], k = n * (1 + delSuelo(s, p)), trae = { comida: Math.round(k), materiales: Math.round(k), metal: Math.round(k / 2), piedra: 0 };
  return { trae, devuelve: Math.round(n * 2.5 * (1 + C.interes)) };
}
export function porQueNoCredito(s: State, p: number): string | null {
  const pl = s.players[p];
  if (!RASGOS[pl.civ].credito) return 'Tu facción no pide crédito';
  if (!listos(s, p, 'tesoro')) return 'Falta el Tesoro Público';
  if ((pl.deuda ?? 0) > 0) return `Primero hay que devolver ${Math.ceil(pl.deuda!)}`;
  if (s.tick < (pl.credito ?? 0)) return `Se puede pedir otro en ${Math.ceil((pl.credito! - s.tick) * DT)} segundos`;
  return null;
}
export function pedirCredito(s: State, p: number): boolean {
  if (porQueNoCredito(s, p)) return false;
  const pl = s.players[p], c = creditoDe(s, p);
  for (const r of RESOURCES) pl.res[r] += c.trae[r];
  pl.deuda = c.devuelve; pl.stats.creditos = (pl.stats.creditos ?? 0) + 1;
  (pl.sucesos ??= []).push('credito');
  return true;
}
/** Lo que entra al depósito: si hay deuda, una parte se va en devolverla. */
export function entregar(s: State, p: number, res: Res, n: number) {
  const pl = s.players[p]; pl.stats.gathered += n;
  if ((pl.deuda ?? 0) > 0) {
    const paga = Math.min(pl.deuda!, n * CIVS.demanda.credito.cuota);
    pl.deuda! -= paga; n -= paga;
    if (pl.deuda! <= 0) { pl.deuda = 0; pl.credito = s.tick + CIVS.demanda.credito.espera / DT; (pl.sucesos ??= []).push('saldado'); }
  }
  pl.res[res] += n;
}

// ---------- La Huelga General ----------
export const enHuelga = (s: State, p: number) => s.tick < (s.players[p].huelga?.hasta ?? 0);
/** Lo que le dejaron las huelgas que ya hizo. */
export const aprendido = (pl: Player) => CIVS.huelga.aprende * Math.min(CIVS.huelga.maxAprende, pl.huelga?.n ?? 0);
/** Segundos entre el final de una huelga y la siguiente. */
export const esperaHuelga = (s: State, p: number) => CIVS.huelga.cada * (1 - delSuelo(s, p));
export function porQueNoHuelga(s: State, p: number): string | null {
  const pl = s.players[p];
  if (!pl.huelga) return 'Tu facción no llama a la huelga';
  if (!listos(s, p, 'sindicato')) return 'Falta el Sindicato';
  if (enHuelga(s, p)) return 'Ya están parados';
  if (s.tick < pl.huelga.lista) return `Se puede volver a parar en ${Math.ceil((pl.huelga.lista - s.tick) * DT)} segundos`;
  return null;
}
export function llamarHuelga(s: State, p: number): boolean {
  if (porQueNoHuelga(s, p)) return false;
  const pl = s.players[p], q = pl.huelga!, n = s.ents.filter((e) => e.kind === 'unit' && e.owner === p && e.type === 'trabajador').length;
  q.hasta = s.tick + CIVS.huelga.dura / DT; q.lista = q.hasta + Math.round(esperaHuelga(s, p) / DT); q.n++;
  pl.stats.huelguistas = (pl.stats.huelguistas ?? 0) + n;
  (pl.sucesos ??= []).push('huelga');
  return true;
}

/** Hasta dónde llega el terreno alrededor de cada edificio de La Propiedad Privada. */
export const radioTerreno = (s: State, p: number) => CIVS.propiedad.radius + CIVS.propiedad.ampliar * Math.min(CIVS.propiedad.maxRegistros, listos(s, p, 'registro'));
/** Las murallas y puertas no hacen terreno: si no, se estiraría gratis. */
export const haceTerreno = (e: State['ents'][number], p: number): e is Building => e.kind === 'building' && e.owner === p && e.done && e.type !== 'muralla' && e.type !== 'puerta';
export function enTerreno(s: State, p: number, x: number, y: number): boolean {
  const r = radioTerreno(s, p);
  return s.ents.some((e) => haceTerreno(e, p) && distTo(x, y, e) <= r);
}

/** Lo que lleva hecho de una meta desde que la eligió. */
const cuenta = (pl: Player, m: MetaId) => (m === 'cosecha' ? pl.stats.gathered : m === 'obra' ? pl.stats.obras : pl.stats.trained);
export const avancePlan = (pl: Player) => (pl.plan ? cuenta(pl, pl.plan.meta) - pl.plan.desde : 0);
/** Meta y premio según la era: cuanto más avanzado, más se pide y más se gana. */
export const metaDe = (s: State, p: number, m: MetaId) => { const e = s.players[p].era - 1; return { objetivo: Math.round(CIVS.planificacion.metas[m].objetivo[e] * (1 - delSuelo(s, p))), premio: CIVS.planificacion.premio[e] }; };
/** Cuántos segundos dura cada meta. */
export const cicloPlan = (s: State, p: number) => CIVS.planificacion.cada * (1 - delSuelo(s, p));
export const premioCon = (s: State, p: number, n: number) => Math.round(n * (listos(s, p, 'oficina') ? 1 + CIVS.planificacion.oficina : 1));
export function elegirMeta(s: State, p: number, meta: MetaId): boolean {
  const pl = s.players[p];
  if (!RASGOS[pl.civ].metas || pl.plan || !METAS.includes(meta)) return false;
  pl.plan = { meta, ...metaDe(s, p, meta), desde: cuenta(pl, meta), hasta: s.tick + Math.round(cicloPlan(s, p) / DT), cumplida: false };
  return true;
}
/** El bot elige, entre las metas a las que calcula llegar, la que premia con lo que más le falta. */
function metaPosible(b: Bot): MetaId {
  // Con metas más cortas hay menos tiempo: se compara contra lo que se llega a hacer en ese rato.
  const w = b.workers.length, obj = (m: MetaId) => metaDe(b.s, b.p, m).objetivo * (CIVS.planificacion.cada / cicloPlan(b.s, b.p));
  // Medido en partidas de bots: cada trabajador junta unos 135 en 4 minutos; al principio llegan sumándose.
  const llega: Record<MetaId, boolean> = {
    cosecha: Math.max(w, 9) * 120 >= obj('cosecha'),
    obra: w < 10 && b.pl.era === 1,
    tropa: b.blds.filter((q) => q.type === 'cuartel' && q.done).length * 9 + 2 >= obj('tropa') && w * 100 >= obj('tropa') * 70,
  };
  const premio = (m: MetaId) => b.pl.res[CIVS.planificacion.metas[m].premio as Res];
  return METAS.filter((m) => llega[m]).sort((x, y) => premio(x) - premio(y))[0] ?? 'cosecha';
}

export const rasgosDe = (s: State, p: number) => RASGOS[s.players[p].civ];

/** El bot de La Propiedad estira su terreno con depósitos hacia los bordes. */
function ampliarTerreno(b: Bot) {
  if (!conIdeas(b.s) || b.m.turn % 6 !== 0 || b.pl.era < 2 || b.m.mode === 'defensa' || b.workers.length < 14) return;
  if (whyNotBuild(b.s, b.p, 'deposito') || !b.affordKeeping(BUILDINGS.deposito.cost) || b.blds.some((q) => !q.done && q.type === 'deposito')) return;
  const r = radioTerreno(b.s, b.p), rival = b.s.starts[b.enemyP];
  let mejor: { x: number; y: number } | null = null, menos = Infinity;
  for (let i = 0; i < 16; i++) for (const d of [r * 1.6, r * 2.6, r * 3.6]) {
    const x = Math.round(b.home.x + Math.cos((i * Math.PI) / 8) * d), y = Math.round(b.home.y + Math.sin((i * Math.PI) / 8) * d);
    if (x < 3 || y < 3 || x > b.s.size - 4 || y > b.s.size - 4 || enTerreno(b.s, b.p, x, y)) continue;
    const k = d - Math.hypot(x - rival.x, y - rival.y) * 0.5;
    if (k < menos) { menos = k; mejor = { x, y }; }
  }
  if (mejor) b.place('deposito', mejor, 0);
}

/**
 * El bot planta puestos: junto a los edificios rivales cuando su tropa ya está ahí para cubrirlo,
 * y por los costados de la base rival, sin llamar la atención, para ganar por su idea.
 */
function plantarPuesto(b: Bot) {
  if (b.m.turn % 4 !== 0 || b.m.mode === 'defensa') return;
  const limit = CIVS.vanguardia.freePosts + b.blds.filter((q) => q.type === 'consejo' && q.done).length;
  if (b.count('puesto') >= limit || whyNotBuild(b.s, b.p, 'puesto') || !b.affordKeeping(BUILDINGS.puesto.cost)) return;
  const lejos = (x: number, y: number, r: number) => !b.blds.some((q) => q.type === 'puesto' && Math.hypot(q.x - x, q.y - y) < r);
  if (b.m.mode === 'ataque') {
    const t = Object.values(b.pl.seen).find((q) => (q.type === 'sede' || q.type === 'cuartel' || q.type === 'taller') && lejos(q.x, q.y, 10)
      && b.army.filter((u) => Math.hypot(u.x - q.x, u.y - q.y) < 11).length >= 3);
    if (t) {
      const d = Math.hypot(b.home.x - t.x, b.home.y - t.y);
      // A 7 casillas del blanco: alcanza a frenarlo sin quedar bajo sus disparos.
      b.place('puesto', { x: Math.round(t.x + ((b.home.x - t.x) / d) * 8), y: Math.round(t.y + ((b.home.y - t.y) / d) * 8) }, 0);
      return;
    }
  }
  if (!conIdeas(b.s) || b.m.turn % 12 !== 0 || b.workers.length < 12) return;
  const e = b.s.starts[b.enemyP], a = Math.atan2(b.home.y - e.y, b.home.x - e.x);
  for (let k = 0; k < 6; k++) {
    const g = a + [0.75, -0.75, 1.05, -1.05, 0.4, -0.4][(k + (b.m.turn / 12)) % 6], x = Math.round(e.x + Math.cos(g) * 17), y = Math.round(e.y + Math.sin(g) * 17);
    if (x < 3 || y < 3 || x > b.s.size - 4 || y > b.s.size - 4 || !b.pl.explored[idx(x, y)] || !lejos(x, y, 9)) continue;
    b.place('puesto', { x, y }, 0); return;
  }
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

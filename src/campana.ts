/** Campaña «¿De quién es el Valle?»: capítulos, objetivos, dilemas y las tarjetas que explican. Solo reglas; la pantalla está en ui/campana.ts. */
import datos from '../data/campana.json';
import { taskCounts } from './sim/civ';
import { command } from './sim/commands';
import { bloqueDe, CIV_IDS, CIVS, DT, isTroop, MAPAS, RESOURCES, SIZE, type BloqueId, type CivId, type MapKind, type Res, type UnitType } from './sim/data';
import { idx } from './sim/map';
import { bureaucracy, enHuelga, enTerreno, listos, postsOf, rueda } from './sim/rasgos';
import { addUnit, blockedGrid, createGame, isTired, popUsed, updateFog } from './sim/state';
import type { State, Unit } from './sim/types';

export interface Ficha { pregunta: string; concepto: string; juego: string; teoria: string; critica: string; simplifica: string; obra: string; preguntas: string[] }
export type TarjetaId = 'bono' | 'concepto' | 'precio' | 'critica' | 'idea';
export interface Efecto { res?: Partial<Record<Res, number>>; animo?: [k: number, segundos: number]; gente?: number; descansa?: boolean; impulso?: number; asalto?: [UnitType, number]; llega?: [UnitType, number] }
export interface Opcion { texto: string; efecto: Efecto; dice: string }
export interface Dilema { paso: number; pregunta: string; opciones: Opcion[] }
export type Medida = 'grupos' | 'edificio' | 'descansados' | 'junta' | 'prioridades' | 'era' | 'gente' | 'enRes' | 'unidad' | 'viajes' | 'eligio' | 'metas' | 'terreno' | 'tropas' | 'puestos' | 'frente' | 'mejoras' | 'sumadas' | 'creditos' | 'saldada' | 'pleno' | 'huelgas' | 'huelguistas';
export interface Mision { texto: string; mide: Medida; n: number; que?: string }
export interface Capitulo { civ: CivId; rival: CivId; titulo: string; seed: number; intro: string; mision: Mision[]; dilemas: Dilema[]; cierre: string; favorito?: Res; da?: Efecto; /** En qué terreno se juega; sin nada, en la llanura. */ mapa?: MapKind }
interface Consejero { nombre: string; oficio: string; quien: string }

export const CAMPANA = datos as unknown as { titulo: string; presenta: string; consejeros: Record<BloqueId, Consejero>; epilogo: { titulo: string; texto: string }; fichas: Record<CivId, Ficha>; tarjetas: Record<CivId, Record<TarjetaId, string>>; capitulos: Capitulo[] };
export const TARJETAS: TarjetaId[] = ['bono', 'concepto', 'precio', 'critica', 'idea'];
export const otroBando = (b: BloqueId): BloqueId => (b === 'mercado' ? 'comuna' : 'mercado');
/** La fortaleza la cuenta el del propio bando; el precio y la crítica, siempre el del otro. */
export const quienDice = (c: CivId, t: TarjetaId | 'intro' | 'cierre'): BloqueId => (t === 'precio' || t === 'critica' || t === 'cierre' ? otroBando(bloqueDe(c)) : bloqueDe(c));
export const capituloDe = (c: CivId) => CAMPANA.capitulos.find((k) => k.civ === c)!;

export function crearCapitulo(c: CivId): State {
  const k = capituloDe(c), s = createGame(k.seed, [{ civ: c, bot: null, favorite: k.favorito }, { civ: k.rival, bot: 'facil' }], { kind: k.mapa });
  s.campana = { cap: c, paso: 0, eligio: [], cansados: false, prioridades: JSON.stringify(s.players[0].priorities) };
  aplicar(s, { res: { comida: 200, materiales: 250, metal: 150, piedra: 100 }, ...k.da });
  return s;
}
/** El mismo Valle desde el otro lado: jugás con quien era tu rival, y la facción del capítulo juega en su terreno. */
export function crearRevancha(c: CivId): State {
  const k = capituloDe(c), s = createGame(k.seed, [{ civ: k.rival, bot: null }, { civ: c, bot: 'facil', favorite: k.favorito }], { kind: k.mapa });
  s.revancha = c;
  return s;
}
/** Solo tiene sentido donde el terreno le conviene a alguien. */
export const hayRevancha = (c: CivId) => MAPAS[capituloDe(c).mapa ?? 'llanura'].favorece === c;

// ---------- objetivos ----------
const mias = (s: State) => s.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === 0);
export function mide(s: State, m: Mision): number {
  const pl = s.players[0], st = pl.stats, c = s.campana!;
  switch (m.mide) {
    case 'grupos': { const n = taskCounts(s)[0]; return RESOURCES.filter((r) => n[r] >= CIVS.talleres.groupMin).length; }
    case 'edificio': return s.ents.filter((e) => e.kind === 'building' && e.owner === 0 && e.type === m.que && e.done).length;
    case 'descansados': return c.cansados && !mias(s).some((u) => isTired(s, u)) ? 1 : 0;
    case 'junta': return Math.floor(st.gathered);
    case 'prioridades': return JSON.stringify(pl.priorities) !== c.prioridades ? 1 : 0;
    case 'era': return pl.era;
    case 'gente': return popUsed(s, 0);
    case 'enRes': return taskCounts(s)[0][m.que as Res];
    case 'unidad': return mias(s).filter((u) => u.type === m.que).length;
    case 'viajes': return st.viajes ?? 0;
    case 'eligio': return pl.plan ? 1 : 0;
    case 'metas': return st.metas ?? 0;
    case 'terreno': return Math.floor(pl.idea?.terreno ?? 0);
    case 'tropas': return mias(s).filter((u) => isTroop(u.type)).length;
    case 'puestos': return postsOf(s, 0).length && (st.frente ?? 0) > 0 ? 1 : 0;
    case 'frente': return Math.floor((st.frente ?? 0) * DT);
    case 'mejoras': return pl.upgrades.length;
    case 'sumadas': return st.sumadas ?? 0;
    case 'creditos': return st.creditos ?? 0;
    case 'saldada': return (st.creditos ?? 0) > 0 && (pl.deuda ?? 0) <= 0 ? 1 : 0;
    case 'pleno': return Math.floor((st.pleno ?? 0) * DT);
    case 'huelgas': return pl.huelga?.n ?? 0;
    case 'huelguistas': return st.huelguistas ?? 0;
  }
}
export const dilemaDe = (s: State): Dilema | null => {
  const c = s.campana; if (!c) return null;
  const l = capituloDe(c.cap).dilemas; const d = l[c.eligio.length];
  return d && d.paso <= c.paso ? d : null;
};
/** Mira si el objetivo de ahora ya está. Se llama desde la pantalla, no desde las reglas. */
export function pasoCampana(s: State): 'objetivo' | 'fin' | null {
  const c = s.campana; if (!c) return null;
  const M = capituloDe(c.cap).mision;
  if (c.paso >= M.length) return null;
  if (!c.cansados && c.cap === 'talleres' && mias(s).some((u) => isTired(s, u))) c.cansados = true;
  if (mide(s, M[c.paso]) < M[c.paso].n) return null;
  return ++c.paso >= M.length ? 'fin' : 'objetivo';
}

// ---------- dilemas ----------
/** Un lugar libre lo más cerca posible. */
function lugar(s: State, x: number, y: number): { x: number; y: number } {
  const b = blockedGrid(s);
  for (let r = 0; r < 14; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
    const u = Math.floor(x) + i, v = Math.floor(y) + j;
    if (u > 0 && v > 0 && u < SIZE - 1 && v < SIZE - 1 && !b[idx(u, v)]) return { x: u + 0.5, y: v + 0.5 };
  }
  return { x, y };
}
export function aplicar(s: State, e: Efecto) {
  const pl = s.players[0], st = s.starts[0], en = s.starts[1], d = Math.hypot(en.x - st.x, en.y - st.y) || 1;
  for (const [r, n] of Object.entries(e.res ?? {}) as [Res, number][]) pl.res[r] = Math.max(0, pl.res[r] + n);
  if (e.animo) pl.animo = { k: e.animo[0], hasta: s.tick + e.animo[1] / DT };
  if (e.descansa) for (const u of mias(s)) u.taskTime = 0;
  if (e.impulso) pl.impulso = Math.max(pl.impulso, s.tick + e.impulso / DT);
  const pone = (p: number, tipo: UnitType, n: number, lejos: number) => Array.from({ length: n }, (_, i) => { const l = lugar(s, st.x + ((en.x - st.x) / d) * lejos + i, st.y + ((en.y - st.y) / d) * lejos); return addUnit(s, p, tipo, l.x, l.y); });
  if (e.gente) pone(0, 'trabajador', e.gente, 4);
  if (e.llega) pone(0, e.llega[0], e.llega[1], 4);
  if (e.asalto) { const l = pone(1, e.asalto[0], e.asalto[1], 17); command(s, 1, { t: 'amove', ids: l.map((u) => u.id), x: st.x, y: st.y }); }
  updateFog(s);
}
export function elegir(s: State, i: number): Opcion | null {
  const d = dilemaDe(s); if (!d) return null;
  s.campana!.eligio.push(i); aplicar(s, d.opciones[i].efecto);
  return d.opciones[i];
}

// ---------- tarjetas ----------
/** La mecánica propia ya se está viendo. */
export function seVe(s: State, c: CivId): boolean {
  const pl = s.players[0], min = s.tick * DT;
  switch (c) {
    case 'talleres': { const n = taskCounts(s)[0]; return min > 40 && RESOURCES.some((r) => n[r] >= CIVS.talleres.groupMin); }
    case 'liga': return min > 40 && taskCounts(s)[0][pl.favorite] >= 3;
    case 'propiedad': return min > 40 && mias(s).some((u) => u.type === 'trabajador' && u.order.t === 'gather' && enTerreno(s, 0, u.x, u.y));
    case 'destruccion': return pl.upgrades.length > 0;
    case 'comuna': return min > 60 && !!pl.priorities;
    case 'vanguardia': return mias(s).filter((u) => isTroop(u.type)).length >= 3;
    case 'planificacion': return (pl.stats.metas ?? 0) > 0;
    case 'hegemonia': return listos(s, 0, 'ateneo') > 0;
    case 'demanda': return min > 40 && rueda(s, 0) >= 0.7;
    case 'huelga': return (pl.huelga?.n ?? 0) > 0;
  }
}
/** El punto débil propio se está sintiendo de verdad. */
export function seSufre(s: State, c: CivId): boolean {
  const pl = s.players[0], min = s.tick * DT, m = mias(s);
  switch (c) {
    case 'talleres': return m.some((u) => isTired(s, u));
    case 'liga': return m.some((u) => u.type === 'caravana') && RESOURCES.some((r) => r !== pl.favorite && r !== 'piedra' && pl.res[r] < 60);
    case 'propiedad': return m.filter((u) => u.type === 'trabajador' && u.order.t === 'gather' && !enTerreno(s, 0, u.x, u.y)).length >= 3;
    case 'destruccion': return m.some((u) => u.vieja);
    case 'comuna': return min > 200 && pl.era === 1;
    case 'vanguardia': return bureaucracy(s, 0) > 0 || postsOf(s, 0).length > CIVS.vanguardia.gratis;
    case 'planificacion': return s.tick < pl.castigo || (!!pl.plan && !pl.plan.cumplida && (pl.plan.hasta - s.tick) * DT < 40);
    case 'demanda': return min > 90 && ((pl.deuda ?? 0) > 0 || rueda(s, 0) < 0.25);
    case 'huelga': return enHuelga(s, 0) && (pl.huelga!.hasta - s.tick) * DT < CIVS.huelga.dura - 6;
    case 'hegemonia': { const l = m.filter((u) => u.type === 'maestro'); return l.length > 0 && l.every((u) => !m.some((q) => isTroop(q.type) && Math.hypot(q.x - u.x, q.y - u.y) < 5)); }
  }
}
export type Explica = 'no' | 'breves' | 'completas';
/** Entre una tarjeta y la otra pasa al menos esto (segundos de reloj). */
export const PAUSA = 60;
/** Cuál toca ahora. Nunca en combate, de a una y sin repetir. `antes`: las que ya vio en otras partidas. */
export function queTarjeta(s: State, modo: Explica, dichas: Set<TarjetaId>, desde: number, pelea: boolean, antes: (t: TarjetaId) => boolean): TarjetaId | null {
  if (modo === 'no' || pelea || s.winner !== null || (dichas.size && desde < PAUSA)) return null;
  const c = s.players[0].civ, ya = (t: TarjetaId) => dichas.has(t), todas = !!s.campana || modo === 'completas';
  const puede = (t: TarjetaId) => !ya(t) && (todas || ((t === 'bono' || t === 'precio') && !antes(t)));
  if (puede('bono') && seVe(s, c)) return 'bono';
  if (puede('precio') && seSufre(s, c)) return 'precio';
  if (puede('concepto') && ya('bono')) return 'concepto';
  if (puede('critica') && ya('precio')) return 'critica';
  return null;
}

// ---------- lo que se dice en voz alta ----------
/** Clave → [quién, texto]. De acá salen los audios (tools/voces.py lee el mismo archivo). */
export const DICHOS: Record<string, [BloqueId, string]> = Object.fromEntries(CIV_IDS.flatMap((c) => {
  const k = capituloDe(c);
  return [[`c-${c}-intro`, [quienDice(c, 'intro'), k.intro]], ...TARJETAS.map((t) => [`c-${c}-${t}`, [quienDice(c, t), CAMPANA.tarjetas[c][t]]]), [`c-${c}-cierre`, [quienDice(c, 'cierre'), k.cierre]]] as [string, [BloqueId, string]][];
}));

// ---------- progreso guardado en el aparato ----------
export interface Progreso { hechos: CivId[]; vistas: string[]; epilogo: boolean; revanchas?: CivId[] }
export const progresoVacio = (): Progreso => ({ hechos: [], vistas: [], epilogo: false });
/** El capítulo que sigue: el primero sin terminar. Todos están abiertos igual. */
export const siguiente = (p: Progreso): CivId | null => CAMPANA.capitulos.find((k) => !p.hechos.includes(k.civ))?.civ ?? null;

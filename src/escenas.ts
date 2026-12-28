/** Escenas de la campaña: el mismo juego, actuado solo a partir de un guion (data/escenas.json). Acá las reglas; la pantalla está en ui/cine.ts. */
import datos from '../data/escenas.json';
import { command } from './sim/commands';
import { bloqueDe, CIVS, DT, RESOURCES, SIZE, type BloqueId, type BuildingType, type CivId, type MapKind, type MetaId, type Res, type UnitType, type Upgrade, UNITS } from './sim/data';
import { FOOD, idx, inMap, ORE, STONE, WOOD } from './sim/map';
import { aprendido, avancePlan, bureaucracy, creditoDe, enHuelga, enTerreno, listos, postsOf, rueda } from './sim/rasgos';
import { addBuilding, addUnit, createGame, updateFog } from './sim/state';
import { EN_PAZ } from './sim/step';
import type { State } from './sim/types';
import { CAMPANA, capituloDe } from './campana';

export type Momento = 'apertura' | 'cierre';
/** Qué se cuenta: un capítulo, la batalla final de una campaña, o su prólogo (apertura) y su epílogo (cierre). */
export type Pieza = CivId | `final_${BloqueId}` | `campana_${BloqueId}`;
type Lugar = [x: number, y: number, zoom: number];
/** Qué hace cada uno. El primer número es en qué paso de la toma (diez por segundo). Las órdenes las da el dueño del grupo. */
type Accion = ['va', string, number, number] | ['pelea', string, number, number] | ['trabaja', string, BuildingType] | ['junta', string, number, number] | ['obra', string, BuildingType, number, number] | ['cerca', string, number, number, number, number]
  | ['ataca', string, string] | ['para', string] | ['entrena', number] | ['mejora', Upgrade] | ['meta', MetaId] | ['era'] | ['credito'] | ['huelga'] | ['asamblea'] | ['calma'];
export interface Toma { seg: number; dice: BloqueId; texto: string; tinte: number; de: Lugar; a: Lugar; /** A la vista, un dato de verdad de esa facción (medidorDe). */ dato?: boolean; rotulo?: string; hace: [number, ...Accion][] }
export interface Guion {
  titulo: string; semilla: number; mapa: MapKind; era: number; musica: 'calma' | 'prospera' | 'acecho' | 'batalla'; res: Record<Res, number>;
  /** Con quién y contra quién; si no dice, los del capítulo. */ civ?: CivId; rival?: CivId;
  /** El cuarto dato es el dueño: 1, el rival. */ edificios: [BuildingType, number, number, (0 | 1)?][]; /** Tipo, cuántos, dónde, dueño y a qué distancia uno de otro. */ gente: Record<string, [UnitType, number, number, number, (0 | 1)?, number?]>;
  /** Manchones de recurso: lugar, radio y de qué. */ suelo?: [number, number, number, Res][]; feria?: [number, number];
  antes: (Accion | number)[]; tomas: Toma[];
}
export const ESCENAS = datos as unknown as Partial<Record<Pieza, Record<Momento, Guion>>>;
export const guionDe = (c: Pieza, m: Momento): Guion | null => ESCENAS[c]?.[m] ?? null;
export const vozDe = (c: Pieza, m: Momento, i: number) => `c-esc-${c}-${m}-${i + 1}`;
export const bandoDe = (c: Pieza): BloqueId => (c.includes('_') ? (c.split('_')[1] as BloqueId) : bloqueDe(c as CivId));
/** Quiénes actúan: la facción que cuenta y la de enfrente. */
export const elenco = (c: Pieza, g: Guion): [CivId, CivId] => { const f = c.includes('_') ? CAMPANA.campanas[bandoDe(c)].final : { civ: c as CivId, rival: capituloDe(c as CivId).rival }; return [g.civ ?? f.civ, g.rival ?? f.rival]; };
const DE_SUELO: Record<Res, number> = { comida: FOOD, materiales: WOOD, metal: ORE, piedra: STONE };

export interface Dato { texto: string; lleno: number; nota: string }
const signo = (n: number) => `${n < 0 ? '−' : '+'}${Math.round(Math.abs(n) * 100)}%`;
/** El número que muestra cada idea. Sale del motor, no del guion: si la idea no funcionara, se vería. */
export function medidorDe(s: State): Dato {
  const pl = s.players[0], mios = s.ents.filter((e) => e.kind === 'unit' && e.owner === 0), gente = mios.filter((e) => e.type === 'trabajador'), n = gente.length || 1;
  switch (pl.civ) {
    case 'talleres': {
      const C = CIVS.talleres, por = (r: Res) => gente.filter((u) => u.kind === 'unit' && u.order.t === 'gather' && u.order.res === r).length, junto = RESOURCES.some((r) => por(r) >= C.groupMin), b = junto ? C.groupBonus + C.porManufactura * Math.min(2, listos(s, 0, 'manufactura')) : 0;
      const c = gente.filter((u) => u.kind === 'unit' && u.taskTime >= C.tiredAfter).length;
      return { texto: `Repartidos rinden ${signo(b)}`, lleno: b / (C.groupBonus + 2 * C.porManufactura), nota: c ? `Cansados: ${c} de ${gente.length}` : junto ? 'Todos en la misma tarea' : 'Cada uno por su lado' };
    }
    case 'liga': { const k = mios.filter((e) => e.type === 'caravana').length, v = pl.stats.viajes ?? 0; return { texto: `Caravanas en camino: ${k}`, lleno: k / CIVS.liga.topeCaravanas, nota: v ? `Volvieron cargadas: ${v}` : k ? 'Todavía no volvió ninguna' : 'Nadie cruza el Valle' }; }
    case 'propiedad': { let t = 0, a = 0; for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (Math.hypot(x - CENTRO, y - CENTRO) < CLARO) { t++; if (enTerreno(s, 0, x, y)) a++; } return { texto: `Con dueño: ${Math.round((a / t) * 100)}%`, lleno: a / t, nota: `Adentro ${signo(CIVS.propiedad.bonus + CIVS.propiedad.porRegistro * listos(s, 0, 'registro'))}, afuera ${signo(-CIVS.propiedad.penalty)}` }; }
    case 'destruccion': { const v = mios.filter((e) => e.kind === 'unit' && e.vieja).length, k = pl.upgrades.length; return { texto: `Inventos: ${k}`, lleno: k / 3, nota: v ? `Quedaron viejos: ${v}` : s.tick < pl.impulso ? `Entrenan ${signo(CIVS.destruccion.impulso)}` : 'Todo como siempre' }; }
    case 'demanda': { const g = rueda(s, 0), d = Math.ceil(pl.deuda ?? 0); return { texto: `La rueda: ${Math.round(g * 100)}%`, lleno: g, nota: d ? `Deben ${d} de ${creditoDe(s, 0).devuelve}` : 'Nadie gasta, nadie cobra' }; }
    case 'comuna': { const o = CIVS.comuna.organizacion[pl.era - 1], a = gente.filter((u) => u.kind === 'unit' && u.order.t !== 'idle' && u.order.t !== 'move').length; return { texto: `Trabajando: ${a} de ${gente.length}`, lleno: a / n, nota: a ? `Organizados rinden ${signo(o)}` : 'Cada uno por su lado' }; }
    case 'huelga': { const h = enHuelga(s, 0), q = aprendido(pl); return { texto: h ? `Parados: ${gente.length} de ${gente.length}` : 'Parados: 0', lleno: h ? 1 : 0, nota: h ? `El rival junta ${signo(-CIVS.huelga.frenaJunta)}` : q ? `Lo aprendido: ${signo(q)}` : 'Se trabaja callado' }; }
    case 'vanguardia': { const p = postsOf(s, 0).length, b = bureaucracy(s, 0); return { texto: `Puestos: ${p}`, lleno: p / CIVS.vanguardia.maxPosts, nota: b ? `Burocracia: ${signo(-b)}` : p ? `Sus talleres, ${signo(-CIVS.vanguardia.slow)}` : 'La montaña está cerrada' }; }
    case 'planificacion': { const q = pl.plan, a = Math.min(q?.objetivo ?? 0, avancePlan(pl)); return q ? { texto: `Obras: ${a} de ${q.objetivo}`, lleno: a / q.objetivo, nota: q.cumplida ? 'Meta cumplida' : 'Escrito en el pizarrón' } : { texto: 'Obras: sin meta', lleno: 0, nota: 'El pizarrón está en blanco' }; }
    case 'hegemonia': { const k = pl.stats.sumadas ?? 0; return { texto: `Cambiaron de idea: ${k}`, lleno: k / 5, nota: 'Nadie tiró una piedra' }; }
  }
}
const CENTRO = 32, CLARO = 13;
const pasos = (t: Toma) => Math.round(t.seg / DT);

export class Funcion {
  s: State; toma = 0; private desde: number; private grupos: Record<string, number[]> = {};
  private pelean = new Set<number>(); private enPaz = false;
  /** Órdenes que el motor no aceptó: en las pruebas tiene que quedar vacío. */
  fallas: string[] = [];
  constructor(public pieza: Pieza, public momento: Momento, public g: Guion) {
    const s = this.s = createGame(g.semilla, elenco(pieza, g).map((civ) => ({ civ, bot: null })) as [{ civ: CivId; bot: null }, { civ: CivId; bot: null }], { kind: g.mapa });
    const pl = s.players[0]; pl.era = g.era; for (const q of s.players) q.priorities = null; Object.assign(pl.res, g.res);
    // El pueblo se arma en el medio, con monte alrededor; el rival queda lejos, solo para que la partida no termine.
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (Math.hypot(x - CENTRO, y - CENTRO) < CLARO + Math.sin(x * 1.7 + y) * 1.2) s.tiles[idx(x, y)] = 0;
    for (const [x, y, radio, res] of g.suelo ?? []) for (let j = -radio; j <= radio; j++) for (let i = -radio; i <= radio; i++) if (Math.hypot(i, j) <= radio + 0.2) { const k = idx(CENTRO + x + i, CENTRO + y + j); s.tiles[k] = DE_SUELO[res]; s.amounts[k] = 400; }
    if (g.feria) s.ferias = [0, 1].map(() => ({ x: CENTRO + g.feria![0], y: CENTRO + g.feria![1] }));
    s.ents = s.ents.filter((e) => e.owner === 1);
    for (const [t, x, y, de = 0] of g.edificios) addBuilding(s, de, t, CENTRO + x, CENTRO + y, true);
    for (const [k, [t, n, x, y, de = 0, aire = 0.9]] of Object.entries(g.gente)) this.grupos[k] = Array.from({ length: n }, (_, i) => { const u = addUnit(s, de, t, CENTRO + x + (i % 3) * aire, CENTRO + y + ((i / 3) | 0) * aire); u.stance = 'quieta'; return u.id; });
    // Las caravanas ya van y vienen: es lo que hacen apenas salen de la Lonja.
    const lonja = s.ents.find((e) => e.owner === 0 && e.type === 'lonja'); if (lonja) for (const e of s.ents) if (e.kind === 'unit' && e.type === 'caravana') { e.order = { t: 'trade', lonja: lonja.id, feria: 0, leg: 0 }; e.needPath = true; }
    // Unos árboles sueltos, donde no estorban a nadie: sin ellos el claro parece una mesa.
    const lejos = (x: number, y: number) => s.ents.every((e) => e.owner === 1 || Math.hypot(e.x - x, e.y - y) > 3.4) && Math.hypot(x - CENTRO, y - CENTRO) > 5.5;
    for (let y = CENTRO - CLARO; y < CENTRO + CLARO; y++) for (let x = CENTRO - CLARO; x < CENTRO + CLARO; x++) if ((x * 37 + y * 91 + x * y) % 7 === 0 && !s.tiles[idx(x, y)] && !(g.feria && Math.hypot(x - CENTRO - g.feria[0], y - CENTRO - g.feria[1]) < 3) && lejos(x, y) && x + y < CENTRO * 2 + 5) s.tiles[idx(x, y)] = WOOD;
    updateFog(s); this.desde = 0;
    this.antes = [...g.antes];
  }
  /** Lo que ya venían haciendo cuando se abre el telón. */
  antes: (Accion | number)[];
  prepara(avanza: (s: State) => void) { for (const a of this.antes) if (typeof a === 'number') for (let i = 0; i < a; i++) avanza(this.s); else this.hacer(a); this.antes = []; this.desde = this.s.tick; }
  get actual() { return this.g.tomas[this.toma]; }
  /** De 0 a 1, cuánto va de la toma; `resto` es la parte del paso que ya se ve. */
  va(resto = 0) { return Math.min(1, (this.s.tick - this.desde + resto) / pasos(this.actual)); }
  /** Antes de cada paso del motor. Devuelve si cambió la toma o si terminó todo. */
  paso(): 'toma' | 'fin' | null {
    let que: 'toma' | null = null;
    // Donde no hay batalla nadie pega: ni la Sede les tira a los que pasan, ni un guardia al que tiene al lado.
    const paz = !this.pelean.size;
    if (paz || this.enPaz) for (const e of this.s.ents) if (e.kind === 'building' || UNITS[e.type].dmg > 0) e.cd = paz ? EN_PAZ : 0;
    this.enPaz = paz;
    // El que cambió de idea no sale a pegarle al de al lado.
    for (const e of this.s.ents) if (e.kind === 'unit' && e.stance !== 'quieta' && !this.pelean.has(e.id)) e.stance = 'quieta';
    if (this.s.tick - this.desde >= pasos(this.actual)) { if (this.toma + 1 >= this.g.tomas.length) return 'fin'; this.toma++; this.desde = this.s.tick; que = 'toma'; }
    for (const [en, ...a] of this.actual.hace) if (en === this.s.tick - this.desde) this.hacer(a as Accion);
    return que;
  }
  camara(resto = 0): { x: number; y: number; zoom: number } {
    const { de, a } = this.actual, t = this.va(resto), k = t * t * (3 - 2 * t), m = (i: number) => de[i] + (a[i] - de[i]) * k;
    return { x: CENTRO + m(0), y: CENTRO + m(1), zoom: m(2) };
  }
  private hacer(a: Accion) {
    const s = this.s, ids = (k: string) => this.grupos[k].filter((id) => s.ents.some((e) => e.id === id)), quien = (k: string) => (this.g.gente[k][4] ?? 0) as number;
    const lugar = (x: number, y: number) => ({ x: CENTRO + x, y: CENTRO + y }), sede = () => s.ents.find((e) => e.owner === 0 && e.type === 'sede')!.id; let bien = true;
    switch (a[0]) {
      case 'va': bien = command(s, quien(a[1]), { t: 'move', ids: ids(a[1]), ...lugar(a[2], a[3]), f: 'cuadro' }); break;
      case 'pelea': for (const e of s.ents) if (e.kind === 'unit' && this.grupos[a[1]].includes(e.id)) { e.stance = 'agresiva'; this.pelean.add(e.id); } bien = command(s, quien(a[1]), { t: 'amove', ids: ids(a[1]), ...lugar(a[2], a[3]) }); break;
      case 'trabaja': { const d = s.ents.filter((e) => e.owner === quien(a[1]) && e.type === a[2]); bien = d.length > 0; ids(a[1]).forEach((id, i) => { bien = command(s, quien(a[1]), { t: 'work', ids: [id], target: d[i % d.length].id }) && bien; }); break; }
      case 'junta': bien = command(s, quien(a[1]), { t: 'gather', ids: ids(a[1]), ...lugar(a[2], a[3]) }); break;
      case 'obra': { const q = lugar(a[3], a[4]); bien = inMap(q.x, q.y) && command(s, quien(a[1]), { t: 'build', ids: ids(a[1]), type: a[2], ...q }); break; }
      case 'cerca': { const p = lugar(a[2], a[3]), q = lugar(a[4], a[5]); bien = command(s, quien(a[1]), { t: 'wall', ids: ids(a[1]), x0: p.x, y0: p.y, x1: q.x, y1: q.y }); break; }
      case 'ataca': { const d = ids(a[2]); bien = d.length > 0; ids(a[1]).forEach((id, i) => { bien = command(s, quien(a[1]), { t: 'attack', ids: [id], target: d[i % d.length] }) && bien; }); break; }
      case 'para': bien = command(s, quien(a[1]), { t: 'stop', ids: ids(a[1]) }); break;
      case 'entrena': for (let i = 0; i < a[1]; i++) bien = command(s, 0, { t: 'train', building: sede(), unit: 'trabajador' }) && bien; break;
      case 'mejora': bien = command(s, 0, { t: 'upgrade', id: a[1] }); break;
      case 'meta': bien = command(s, 0, { t: 'plan', meta: a[1] }); break;
      // Se terminó la pelea: nadie sigue hasta el pueblo del otro, y los que perdieron se van.
      case 'calma': this.pelean.clear(); for (const p of [0, 1]) { const l = s.ents.filter((e) => e.kind === 'unit' && e.owner === p && e.type !== 'trabajador' && Math.hypot(e.x - CENTRO, e.y - CENTRO) < CLARO).map((e) => e.id); command(s, p, { t: 'stop', ids: l }); if (p) command(s, p, { t: 'move', ids: l, ...lugar(10, -9) }); } break;
      case 'asamblea': bien = command(s, 0, { t: 'priority', weights: { comida: 40, materiales: 40, metal: 20, piedra: 0 } }); break;
      case 'era': bien = command(s, 0, { t: 'age' }); break;
      default: bien = command(s, 0, { t: a[0] });
    }
    if (!bien) this.fallas.push(`${s.tick}: ${a.join(' ')}`);
  }
}

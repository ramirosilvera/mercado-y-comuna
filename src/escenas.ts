/** Escenas de la campaña: el mismo juego, actuado solo a partir de un guion (data/escenas.json). Acá las reglas; la pantalla está en ui/cine.ts. */
import datos from '../data/escenas.json';
import { command } from './sim/commands';
import { DT, SIZE, type BloqueId, type BuildingType, type CivId, type MapKind, type Res, type UnitType } from './sim/data';
import { inMap, WOOD } from './sim/map';
import { addBuilding, addUnit, createGame, updateFog } from './sim/state';
import type { State } from './sim/types';
import { capituloDe } from './campana';

export type Momento = 'apertura' | 'cierre';
type Lugar = [x: number, y: number, zoom: number];
/** Qué hace cada uno. El primer número es en qué paso de la toma (diez por segundo). */
type Accion = ['va', string, number, number] | ['trabaja', string, BuildingType] | ['obra', string, BuildingType, number, number] | ['entrena', number] | ['credito'];
export interface Toma { seg: number; dice: BloqueId; texto: string; tinte: number; de: Lugar; a: Lugar; /** A la vista, la rueda y la deuda de verdad. */ rueda?: boolean; rotulo?: string; hace: [number, ...Accion][] }
export interface Guion { titulo: string; semilla: number; mapa: MapKind; era: number; musica: 'calma' | 'prospera'; res: Record<Res, number>; edificios: [BuildingType, number, number][]; gente: Record<string, [UnitType, number, number, number]>; antes: (Accion | number)[]; tomas: Toma[] }
export const ESCENAS = datos as unknown as Partial<Record<CivId, Record<Momento, Guion>>>;
export const guionDe = (c: CivId, m: Momento): Guion | null => ESCENAS[c]?.[m] ?? null;
export const vozDe = (c: CivId, m: Momento, i: number) => `c-esc-${c}-${m}-${i + 1}`;
const CENTRO = 32, CLARO = 13;
const pasos = (t: Toma) => Math.round(t.seg / DT);

export class Funcion {
  s: State; toma = 0; private desde: number; private grupos: Record<string, number[]> = {};
  /** Órdenes que el motor no aceptó: en las pruebas tiene que quedar vacío. */
  fallas: string[] = [];
  constructor(public civ: CivId, public momento: Momento, public g: Guion) {
    const s = this.s = createGame(g.semilla, [{ civ, bot: null }, { civ: capituloDe(civ).rival, bot: null }], { kind: g.mapa });
    const pl = s.players[0]; pl.era = g.era; Object.assign(pl.res, g.res);
    // El pueblo se arma en el medio, con monte alrededor; el rival queda lejos, solo para que la partida no termine.
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (Math.hypot(x - CENTRO, y - CENTRO) < CLARO + Math.sin(x * 1.7 + y) * 1.2) s.tiles[y * SIZE + x] = 0;
    s.ents = s.ents.filter((e) => e.owner === 1);
    for (const [t, x, y] of g.edificios) addBuilding(s, 0, t, CENTRO + x, CENTRO + y, true);
    for (const [k, [t, n, x, y]] of Object.entries(g.gente)) this.grupos[k] = Array.from({ length: n }, (_, i) => addUnit(s, 0, t, CENTRO + x + (i % 3) * 0.9, CENTRO + y + ((i / 3) | 0) * 0.9).id);
    // Unos árboles sueltos, donde no estorban a nadie: sin ellos el claro parece una mesa.
    const lejos = (x: number, y: number) => s.ents.every((e) => e.owner === 1 || Math.hypot(e.x - x, e.y - y) > 3.4) && Math.hypot(x - CENTRO, y - CENTRO) > 5.5;
    for (let y = CENTRO - CLARO; y < CENTRO + CLARO; y++) for (let x = CENTRO - CLARO; x < CENTRO + CLARO; x++) if ((x * 37 + y * 91 + x * y) % 7 === 0 && lejos(x, y) && x + y < CENTRO * 2 + 5) s.tiles[y * SIZE + x] = WOOD;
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
    if (this.s.tick - this.desde >= pasos(this.actual)) { if (this.toma + 1 >= this.g.tomas.length) return 'fin'; this.toma++; this.desde = this.s.tick; que = 'toma'; }
    for (const [en, ...a] of this.actual.hace) if (en === this.s.tick - this.desde) this.hacer(a as Accion);
    return que;
  }
  camara(resto = 0): { x: number; y: number; zoom: number } {
    const { de, a } = this.actual, t = this.va(resto), k = t * t * (3 - 2 * t), m = (i: number) => de[i] + (a[i] - de[i]) * k;
    return { x: CENTRO + m(0), y: CENTRO + m(1), zoom: m(2) };
  }
  private hacer(a: Accion) {
    const s = this.s, ids = (k: string) => this.grupos[k], de = (t: BuildingType) => s.ents.filter((e) => e.owner === 0 && e.type === t); let bien: unknown = true;
    if (a[0] === 'va') bien = command(s, 0, { t: 'move', ids: ids(a[1]), x: CENTRO + a[2], y: CENTRO + a[3], f: 'cuadro' });
    else if (a[0] === 'trabaja') { const d = de(a[2]); ids(a[1]).forEach((id, i) => { bien = command(s, 0, { t: 'work', ids: [id], target: d[i % d.length].id }) && bien; }); }
    else if (a[0] === 'obra') { const x = CENTRO + a[3], y = CENTRO + a[4]; bien = inMap(x, y) && command(s, 0, { t: 'build', ids: ids(a[1]), type: a[2], x, y }); }
    else if (a[0] === 'entrena') for (let i = 0; i < a[1]; i++) bien = command(s, 0, { t: 'train', building: de('sede')[0].id, unit: 'trabajador' }) && bien;
    else bien = command(s, 0, { t: 'credito' });
    if (!bien) this.fallas.push(`${s.tick}: ${a.join(' ')}`);
  }
}

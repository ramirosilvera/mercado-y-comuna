/** Dibuja la partida en isométrico: terreno, edificios, unidades, efectos, niebla y minimapa. */
import { BUILDINGS, CIV_IDS, ESCALONES, escalon, CIVS, rgbDe, RULES, SIZE, UNITS, type BuildingType, type CivId, type UnitType, type Upgrade } from '../sim/data';
import { enHuelga, haceTerreno, radioTerreno, RASGOS } from '../sim/rasgos';
import { centerOf, entityVisible, isTired, sizeOf, vidaMax } from '../sim/state';
import type { SimEvent } from '../sim/step';
import type { Building, Order, State, Unit } from '../sim/types';
import { SELLO } from '../sim/sellos';
import { BAJA, RAZON, SUBE } from './camara';
import type { Arte, Cuadro } from './arte';
import { Iso, type Camara, type RGB, type Calidad } from './gl';
import { Suelo } from './terreno';
import { Ambiente, type Animal } from './ambiente';

export interface Vista extends Camara {
  selection: Set<number>;
  /** Dónde caería un golpe de ideas mientras se apunta con el mouse. */
  apunta?: { x: number; y: number; r: number } | null;
  ghost: { type: BuildingType; ok: boolean; x: number; y: number; /** tramo de muralla */ cells?: { x: number; y: number; ok: boolean }[] } | null;
  box: { x0: number; y0: number; x1: number; y1: number } | null;
  /** Lo que está bajo el dedo apoyado. */ toca?: { id?: number; casilla?: number } | null;
  marker: { x: number; y: number; t: number; color: RGB } | null;
  /** Qué bando ve: 0 o 1. Con -1 se ve todo (espectador). */
  lado: number;
}
/** Colores de los dos bandos en juego. Salen de la facción: `pintar` los cambia al abrir una partida. */
export const EQUIPO: RGB[] = [[48, 116, 246], [224, 58, 44]];
export const COLOR_CSS = ['#4c8dff', '#ff5a48'];
/** Cuando juegan dos facciones iguales, la segunda va de blanco. */
export const GEMELO = { css: '#efece2', rgb: [226, 222, 208] as RGB };
export function pintar(civs: readonly CivId[]) {
  civs.forEach((c, p) => { const g = p === 1 && civs[0] === c; EQUIPO[p] = g ? GEMELO.rgb : rgbDe(c); COLOR_CSS[p] = g ? GEMELO.css : CIVS[c].color; });
}
const BLANCO: RGB = [255, 255, 255], VERDE: RGB = [110, 230, 100], ROJO: RGB = [240, 70, 55], NEGRO: RGB = [18, 14, 9];
const ORO: RGB = [255, 224, 120], SIN_DUEÑO: RGB = [196, 184, 156];
const HUMO: RGB = [90, 84, 78], VAPOR: RGB = [208, 203, 194], FUEGO: RGB = [255, 132, 34], BRASA: RGB = [255, 214, 96], POLVO: RGB = [176, 152, 112];
const TAM = 1.04; // las personas, algo más grandes que a escala: de lejos tienen que distinguirse
/** El aspecto de cada tropa según su escalón. */
const ASPECTO: Partial<Record<UnitType, string[]>> = { milicia: ['milicia', 'milicia2', 'milicia3', 'milicia4'], lancero: ['lancero', 'lancero2', 'lancero3', 'lancero4'], tirador: ['tirador1', 'tirador2', 'tirador', 'tirador4'], jinete: ['jinete', 'jinete', 'jinete3', 'jinete4'] };
export const aspecto = (t: UnitType, nivel: number): string => ASPECTO[t]?.[nivel - 1] ?? t;
/** El molde de un dibujo de edificio, sin su era: de ahí salen su altura y su chimenea. */
const molde = (nom: string) => { const [, k, e] = /^(.+)_(\d)$/.exec(nom) ?? []; return !k ? nom : k === 'sede' ? ['sede1', 'sede', 'sede3', 'sede3'][+e - 1] : (k === 'vivienda' || k === 'viviendac') && e > '1' ? `${k}2` : k; };
/** Lo que cada bando levanta a su manera: la Comuna vive en casas compartidas y siembra sin cercos. */
const DE_COMUNA: Partial<Record<BuildingType, string>> = { vivienda: 'viviendac', granja: 'granjaComun' };
export const deSuBando = (t: string, civ: CivId) => (CIVS[civ].bloque === 'comuna' && DE_COMUNA[t as BuildingType]) || t;
const GRANDE: Partial<Record<UnitType, number>> = { jinete: 0.6, explorador: 0.6, ariete: 0.95, artilleria: 0.8, caravana: 0.95, escolta: 0.6, prototipo: 0.75 };
const ALTO: Partial<Record<UnitType, number>> = { jinete: 0.92, explorador: 0.92, ariete: 0.72, artilleria: 0.66, caravana: 0.72, escolta: 0.92, prototipo: 0.8, agitador: 1.0 };
const PASO: Partial<Record<UnitType, number>> = { jinete: 1.5, explorador: 1.6, ariete: 0.24, artilleria: 0.33, caravana: 1.1, escolta: 1.5, prototipo: 0.33 };
/** Chimeneas: dónde sale humo de cada dibujo (x, altura, z respecto del centro). */
const CHIMENEA: Record<string, [number, number, number]> = {
  vivienda: [-0.45, 1.5, -0.42], vivienda2: [-0.5, 1.85, -0.42], viviendac: [-0.4, 1.42, -0.55], viviendac2: [-0.5, 1.7, -0.58], sede: [0.62, 2.0, -0.42], comunal: [0.75, 1.95, -1.05], registro: [-0.75, 1.75, -0.8],
  sindicato: [-0.7, 1.85, -1.0], manufactura: [-1.0, 2.85, -1.0], laboratorio: [-0.8, 2.5, -0.95], ateneo: [-0.75, 2.15, -0.85], taller: [-0.62, 2.25, -0.95], sede1: [0.42, 0.35, 1.02], hospital: [-0.6, 2.0, -0.6], fundicion: [-0.75, 3.1, -0.75],
};
/** Altura visible de cada dibujo, para barras de vida y para saber si tapa a alguien. */
const ALTURA: Record<string, number> = { sede1: 1.9, sede: 2.6, sede3: 3.2, vivienda: 1.4, vivienda2: 1.7, viviendac: 1.3, viviendac2: 1.6, granjaComun: 0.4, deposito: 1.4, granja: 0.4, cuartel: 1.7, torre: 2.6, taller: 1.8, mercado: 1.1, hospital: 1.7, fundicion: 3.1, manufactura: 1.6, tesoro: 2.3, sindicato: 2.0, lonja: 2.2, comunal: 1.6, consejo: 1.7, registro: 1.5, oficina: 2.6, laboratorio: 2.4, ateneo: 2.0, puesto: 1.6, muralla: 0.9, puerta: 1.3, ...Object.fromEntries(CIV_IDS.map((c) => [`o_${c}`, 3.4])) };

interface Pose { dir: number; fase: number; anim: string; x: number; y: number; t: number; /** está haciendo el segundo golpe */ otro?: boolean; cd?: number }
interface Caido { tipo: string; dir: number; x: number; y: number; eq: number; t: number; segunda: boolean }
interface Ruina { n: number; x: number; y: number; t: number }
interface Chispa { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; t: number; d: number; r0: number; r1: number; c: RGB; a: number; luz: number }
/** Cuánto quedan los cuerpos y las flechas clavadas. */
const CUERPO = 35, CLAVADA = 9;
interface Tiro { x0: number; y0: number; x1: number; y1: number; t: number; d: number; bala: boolean }
interface Cosa { k: number; x: number; y: number; q: number; i: number; esc: number }

const azar = (n: number) => { let h = Math.imul(n ^ (n >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Las hojas de dibujos que hacen falta ahora: la era y el escalón de cada bando, y lo que está por llegar. */
const hojasDe = (s: State, arte: Arte) => {
  const quiero = new Set(['fijos', 'trabajador', 'explorador', ...s.ents.flatMap((e) => (e.kind === 'unit' ? [e.bondi ? 'bondi' : aspecto(e.type, escalon(s.players[e.owner].upgrades))] : []))]);
  s.players.forEach((pl, p) => {
    const n = escalon(pl.upgrades); let era = pl.era, sube = n;
    for (const e of s.ents) if (e.kind === 'building' && e.owner === p) for (const q of e.queue) { if (q.t === 'age') era++; if (ESCALONES.includes(q.id as Upgrade)) sube++; }
    quiero.add(`civ_${pl.civ}`);
    // En las escenas de la campaña aparecen pueblos de otras facciones.
    for (const e of s.ents) if (e.kind === 'building' && e.owner === p && BUILDINGS[e.type].civ) quiero.add(`civ_${BUILDINGS[e.type].civ}`);
    for (let e = pl.era; e <= era; e++) quiero.add(`era${e}`);
    for (let e = n; e <= sube; e++) for (const t of ['milicia', 'lancero', 'tirador'] as const) quiero.add(aspecto(t, e));
    for (const [t, d] of Object.entries(UNITS) as [UnitType, typeof UNITS[UnitType]][]) if (t !== 'milicia' && t !== 'lancero' && t !== 'tirador' && d.era <= era && (!d.civ || d.civ === pl.civ) && (!BUILDINGS[d.at].civ || BUILDINGS[d.at].civ === pl.civ)) for (let e = n; e <= sube; e++) quiero.add(aspecto(t, e));
  });
  return Object.keys(arte.hojas).filter((k) => quiero.has(k) || quiero.has(k.replace(/_\d+$/, '')));
};

export class Escena {
  readonly iso: Iso;
  private Q: Cuadro[]; private F: Record<string, number>; private U: Arte['unidades'];
  private suelo!: Suelo; private tiles: number[] = [];
  private natura: Cosa[] = []; private tocones: Cosa[] = [];
  private poses = new Map<number, Pose>();
  /** Dónde se dibujó cada unidad en el último cuadro: entre un paso del motor y el siguiente no es donde dice el motor. */
  private dibujadas = new Map<number, { x: number; y: number }>();
  private caidos: Caido[] = []; private ruinas: Ruina[] = []; private chispas: Chispa[] = []; private tiros: Tiro[] = [];
  private clavadas: { x: number; y: number; dx: number; dy: number; t: number }[] = []; private golpeados = new Map<number, number>();
  private vistos = new Set<number>();
  private nieb = new Uint8Array(0); private nivel = new Float32Array(0); private nieblaT = 0;
  private temblor = 0; private vivo = new Ambiente();
  private mini = document.createElement('canvas');
  private reloj = 0;
  /** Barras de vida siempre a la vista (opción). */
  barras = false;
  /** El fondo del menú no lleva barras: se dibujaban encima del título. */
  sinBarras = false; /** En una escena actuada tampoco van los aros de cada bando. */ sinAros = false;

  constructor(canvas: HTMLCanvasElement, arte: Arte, calidad: Calidad) {
    this.iso = new Iso(canvas, arte, calidad);
    this.Q = arte.cuadros; this.F = arte.fijos; this.U = arte.unidades;
    for (let i = 0; i < 5; i++) this.esArbol.add(this.F[`arbol${i}`]);
  }

  /** Prepara el mapa de una partida nueva o cargada. */
  abrir(s: State) {
    pintar(s.players.map((p) => p.civ));
    void this.iso.usar(hojasDe(s, this.iso.arte));
    this.suelo = new Suelo(s.tiles);
    this.tiles = s.tiles.slice();
    this.natura = []; this.tocones = []; this.caidos = []; this.ruinas = []; this.chispas = []; this.tiros = []; this.clavadas = []; this.golpeados.clear();
    this.poses.clear(); this.vistos.clear();
    this.nieb = new Uint8Array(SIZE * SIZE); this.nivel = new Float32Array(SIZE * SIZE).fill(-1); this.temblor = 0;
    this.mini.width = this.mini.height = SIZE;
    for (let i = 0; i < s.tiles.length; i++) this.plantar(i, s.tiles[i]);
    this.natura.sort((a, b) => a.k - b.k);
    for (const f of s.ferias) this.suelo.pisar(f.x - 1, f.y - 1, 3);
    // Lo que gastó la gente antes de que empezara la partida: la plaza vieja y las rutas a las ferias.
    if (s.kind === 'plaza') this.suelo.pisar(SIZE / 2 - 7, SIZE / 2 - 7, 14);
    if (s.kind === 'camino') for (const b of s.starts) for (const f of s.ferias) for (let k = 0.12; k < 0.95; k += 0.02) this.suelo.pisar(Math.round(b.x + (f.x - b.x) * k), Math.round(b.y + (f.y - b.y) * k), 1, 0.85);
    this.vivo.abrir(s);
    this.suelo.pintar(0, 0, SIZE, SIZE);
    this.iso.terreno(this.suelo.datos);
  }

  private plantar(i: number, t: number) {
    if (t < 2) return;
    const x = i % SIZE, y = (i / SIZE) | 0, a = azar(i * 7 + 1), b = azar(i * 7 + 2), c = azar(i * 7 + 3);
    const poner = (k: string, dx: number, dy: number, esc = 1) => { const px = x + 0.5 + dx, py = y + 0.5 + dy; this.natura.push({ k: px + py, x: px, y: py, q: this.F[k], i, esc }); };
    if (t === 4) {
      const pino = azar((x >> 3) * 31 + (y >> 3) * 977) + (a - 0.5) * 0.7 > 0.55;
      const cual = (r: number) => (pino ? `arbol${3 + (r * 2 | 0)}` : `arbol${r * 3 | 0}`);
      poner(cual(b), (a - 0.5) * 0.6, (c - 0.5) * 0.6, 0.86 + b * 0.24);
      if (c > 0.55) poner(cual(a), (b > 0.5 ? 0.42 : -0.42), (a - 0.5) * 0.9, 0.72 + a * 0.2);
    } else if (t === 3) poner('arbusto0', (a - 0.5) * 0.25, (b - 0.5) * 0.25, 0.92 + c * 0.2);
    else poner(t === 5 ? `metal${a > 0.5 ? 1 : 0}` : t === 6 ? `piedra${a > 0.5 ? 1 : 0}` : `roca${a > 0.5 ? 1 : 0}`, (b - 0.5) * 0.2, (c - 0.5) * 0.2, 0.95 + c * 0.15);
  }

  /** Repinta lo que cambió: recursos agotados y edificios recién vistos. */
  private actualizarSuelo(s: State, v: Vista) {
    let x0 = 99, y0 = 99, x1 = -1, y1 = -1;
    const toca = (x: number, y: number, n: number) => { x0 = Math.min(x0, x - 3); y0 = Math.min(y0, y - 3); x1 = Math.max(x1, x + n + 3); y1 = Math.max(y1, y + n + 3); };
    if (s.tick !== this.tickSuelo) {
      this.tickSuelo = s.tick;
      const fuera = new Set<number>(), arde = s.valle?.ahora?.que === 'incendio', brota: number[] = [];
      for (let i = 0; i < s.tiles.length; i++) if (s.tiles[i] !== this.tiles[i]) {
        const x = i % SIZE, y = (i / SIZE) | 0;
        if (this.tiles[i] === 4) this.tocones.push({ k: x + y + 1, x: x + 0.5, y: y + 0.5, q: this.F.tocon, i, esc: 0.9 });
        this.tiles[i] = s.tiles[i]; this.suelo.casilla(i, s.tiles[i]); fuera.add(i); toca(x, y, 1);
        if (arde) this.suelo.pisar(x, y, 1, 0.9);
        if (s.tiles[i] > 1) brota.push(i);
      }
      if (fuera.size) {
        if (!arde) for (const c of this.natura) if (fuera.has(c.i) && this.esArbol.has(c.q)) this.vivo.talar(c.x, c.y, c.q, c.esc);
        this.natura = this.natura.filter((c) => !fuera.has(c.i));
        // Lo que aparece con un suceso: arbustos nuevos o una veta.
        if (brota.length) { for (const i of brota) { this.plantar(i, s.tiles[i]); this.nube((i % SIZE) + 0.5, ((i / SIZE) | 0) + 0.5, 0.4, 6, 0.3, s.tiles[i] === 3 ? [150, 190, 90] : BRASA); } this.natura.sort((a, b) => a.k - b.k); }
      }
      for (const e of s.ents) if (e.kind === 'building' && !this.vistos.has(e.id) && (v.lado < 0 || e.owner === v.lado || entityVisible(s.players[v.lado], e))) {
        this.vistos.add(e.id);
        const n = sizeOf(e); this.suelo.pisar(e.x, e.y, n, n === 1 ? 0.6 : 1); toca(e.x, e.y, n);
        this.tocones = this.tocones.filter((c) => c.x < e.x || c.y < e.y || c.x > e.x + n || c.y > e.y + n);
      }
    }
    if (x1 < 0) return;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(SIZE, x1); y1 = Math.min(SIZE, y1);
    this.suelo.pintar(x0, y0, x1, y1);
    const k = this.suelo.n / SIZE;
    this.iso.terrenoParcial(x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k);
  }
  private tickSuelo = -1; private esArbol = new Set<number>();

  /** Convierte lo que pasó en la partida en efectos a la vista. */
  sucesos(s: State, v: Vista, evs: readonly SimEvent[]) {
    const ve = (x: number, y: number) => v.lado < 0 || !!s.players[v.lado].visible[Math.min(SIZE - 1, Math.max(0, y | 0)) * SIZE + Math.min(SIZE - 1, Math.max(0, x | 0))];
    for (const e of evs) {
      if (e.t === 'cae') {
        const c = centerOf(e.e);
        if (!ve(c.x, c.y)) continue;
        if (e.e.kind === 'unit') {
          this.caidos.push({ tipo: this.piel(s, e.e), dir: this.poses.get(e.e.id)?.dir ?? 1, x: e.e.x, y: e.e.y, eq: e.e.owner, t: 0, segunda: azar(e.e.id) < 0.5 }); if (this.caidos.length > 90) this.caidos.shift();
          this.nube(c.x, c.y, 0.15, 3, 0.22, POLVO);
          if (UNITS[e.e.type].pop > 2) this.nube(c.x, c.y, 0.2, 6, 0.5, HUMO);
        } else {
          const n = sizeOf(e.e);
          if (BUILDINGS[e.e.type].farm) continue;
          this.ruinas.push({ n, x: c.x, y: c.y, t: 0 });
          if (e.e.done) this.vivo.derrumbar(this.F[this.dibujo(s, e.e.type, e.e.owner, e.e.x, e.e.y)], c.x, c.y, n, EQUIPO[e.e.owner]);
          this.nube(c.x, c.y, n * 0.45, n * 11, n * 0.4, POLVO); this.nube(c.x, c.y, n * 0.4, n * 6, n * 0.35, HUMO);
          if (n > 1) this.temblor = Math.max(this.temblor, n * 1.6);
        }
      } else if (e.t === 'tiro') {
        if (!ve(e.x1, e.y1) && !ve(e.x0, e.y0)) continue;
        const d = Math.hypot(e.x1 - e.x0, e.y1 - e.y0), bala = e.tipo === 'bala';
        if (bala) this.vivo.espantar(e.x0, e.y0, 7);
        this.tiros.push({ x0: e.x0, y0: e.y0, x1: e.x1, y1: e.y1, t: 0, d: Math.max(0.08, d / (bala ? RULES.tiro.bala : RULES.tiro.flecha)), bala });
        if (bala) {
          const x = e.x0 + ((e.x1 - e.x0) / (d || 1)) * 0.7, y = e.y0 + ((e.y1 - e.y0) / (d || 1)) * 0.7;
          this.chispas.push({ x, y, z: 0.4, vx: 0, vy: 0, vz: 0, g: 0, t: 0, d: 0.12, r0: 0.9, r1: 0.5, c: BRASA, a: 1, luz: 1 });
          this.nube(x, y, 0.1, 9, 0.35, VAPOR); this.temblor = Math.max(this.temblor, 1.2);
        }
      } else if (e.t === 'golpe') {
        if (!ve(e.x, e.y)) continue;
        this.golpeados.set(e.a, this.reloj);
        if (e.carga) { this.saltar(e.x, e.y, 0.4, 7, e.frenada ? BRASA : POLVO, e.frenada ? 1 : 0); this.nube(e.x, e.y, 0.3, 6, 0.32, POLVO); }
        else this.saltar(e.x, e.y, e.edificio ? 0.25 : 0.42, 3, e.edificio ? POLVO : BRASA, e.edificio ? 0 : 1);
      } else if (e.t === 'impacto') {
        if (!ve(e.x, e.y) || e.bala) continue;
        if (e.a !== undefined) { this.golpeados.set(e.a, this.reloj); if (!e.edificio) this.saltar(e.x, e.y, 0.4, 2, BRASA, 1); }
        else {
          // Al piso: levanta un poco de tierra y queda clavada un rato.
          const d = Math.hypot(e.x - e.x0, e.y - e.y0) || 1; this.nube(e.x, e.y, 0.06, 2, 0.14, POLVO);
          this.clavadas.push({ x: e.x, y: e.y, dx: (e.x - e.x0) / d, dy: (e.y - e.y0) / d, t: 0 }); if (this.clavadas.length > 80) this.clavadas.shift();
        }
      } else if (e.t === 'cura') {
        for (let i = 0; i < 4; i++) this.chispas.push({ x: e.x + (Math.random() - 0.5) * 0.5, y: e.y + (Math.random() - 0.5) * 0.5, z: 0.1, vx: 0, vy: 0, vz: 0.8, g: 0, t: 0, d: 0.8, r0: 0.09, r1: 0.05, c: VERDE, a: 0.9, luz: 0.6 });
      } else if (e.t === 'habla') {
        if (ve(e.x, e.y)) this.chispas.push({ x: e.x, y: e.y, z: 0.85, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3, vz: 0.35, g: 0, t: 0, d: 1.1, r0: 0.09, r1: 0.2, c: ORO, a: 0.75, luz: 0.7 });
      } else if (e.t === 'suma') {
        if (!ve(e.x, e.y)) continue;
        for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; this.chispas.push({ x: e.x + Math.cos(a) * 0.35, y: e.y + Math.sin(a) * 0.35, z: 0.1, vx: Math.cos(a) * 0.25, vy: Math.sin(a) * 0.25, vz: 1.1, g: 0, t: 0, d: 0.9, r0: 0.08, r1: 0.04, c: EQUIPO[e.p], a: 1, luz: 0.7 }); }
      } else if (e.t === 'obra' || e.t === 'lista') {
        if (!ve(e.x, e.y)) continue;
        if (e.t === 'lista') this.nube(e.x, e.y, 0.9, 14, 0.4, POLVO);
      } else if (e.t === 'tala' || e.t === 'mina') { if (ve(e.x, e.y)) this.saltar(e.x, e.y, 0.35, 3, e.t === 'tala' ? [196, 150, 92] : [200, 196, 186], 0); }
    }
  }
  /** Destello del sello que ya tiene dueño. */
  private brillo(x: number, y: number, tw: number, n: number) { const f = 0.5 + 0.5 * Math.sin(this.reloj * 2.2 + n); this.iso.marca('suave', x, y, tw * (0.09 + f * 0.05), tw * (0.09 + f * 0.05), ORO, 0.25 + f * 0.3); }
  /** Ovejas para juntar: cómo se ve cada una entre un paso del motor y el siguiente. */
  private lana = new WeakMap<object, Animal>();
  private rebano(s: State, dt: number, orden: { k: number; an?: Animal }[], ve: (x: number, y: number) => boolean, aro: (x: number, y: number, de: number) => void) {
    for (const o of s.ovejas!) {
      let a = this.lana.get(o); if (!a) { a = { q: 'oveja', x: o.x, y: o.y, cx: 0, cy: 0, tx: 0, ty: 0, dir: Math.floor(azar(o.x * 77 + o.y * 31) * 4), fase: 0, espera: 0, anda: false, susto: 0 }; this.lana.set(o, a); }
      const f = Math.min(1, dt * 9), dx = (o.x - a.x) * f, dy = (o.y - a.y) * f, d = Math.hypot(dx, dy); a.x += dx; a.y += dy;
      a.anda = d > 0.002; if (a.anda) { a.fase = (a.fase + d * 2.6) % 1; a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; }
      if (!ve(a.x, a.y)) continue;
      aro(a.x, a.y, o.de); orden.push({ k: a.x + a.y, an: a });
    }
  }
  /** Un golpe de ideas: columna de luz, onda y chispas del color de quien lo usa. */
  rayo(x: number, y: number, p: number, r: number) {
    const c = EQUIPO[p];
    for (let i = 0; i < 26; i++) this.chispas.push({ x, y, z: i * 0.22, vx: 0, vy: 0, vz: 0, g: 0, t: -i * 0.008, d: 0.75, r0: 0.75 - i * 0.012, r1: 0.1, c: i % 3 ? c : BRASA, a: 0.85, luz: 1 });
    for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.283; this.chispas.push({ x: x + Math.cos(a) * 0.4, y: y + Math.sin(a) * 0.4, z: 0.12, vx: Math.cos(a) * r * 1.1, vy: Math.sin(a) * r * 1.1, vz: 0.1, g: 0, t: 0, d: 0.9, r0: 0.2, r1: 0.05, c: i % 2 ? c : ORO, a: 0.9, luz: 0.8 }); }
    this.temblor = Math.max(this.temblor, 1.4);
  }
  /** Fuegos y papelitos sobre la Sede al pasar de era. */
  festejar(x: number, y: number, p: number) {
    for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, v = 0.4 + Math.random() * 1.3; this.chispas.push({ x, y, z: 2.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1.6 + Math.random() * 2, g: 2.2, t: -Math.random() * 0.9, d: 1.8, r0: 0.09, r1: 0.05, c: i % 3 ? EQUIPO[p] : ORO, a: 1, luz: 0.5 }); }
    this.nube(x, y, 1.6, 26, 0.5, POLVO);
  }
  private nube(x: number, y: number, radio: number, n: number, tam: number, c: RGB) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * radio; this.chispas.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, z: Math.random() * 0.5, vx: Math.cos(a) * 0.35, vy: Math.sin(a) * 0.35, vz: 0.25 + Math.random() * 0.5, g: 0, t: -Math.random() * 0.25, d: 0.9 + Math.random() * 0.9, r0: tam * 0.5, r1: tam * 1.7, c, a: 0.55, luz: 0 }); }
  }
  private saltar(x: number, y: number, z: number, n: number, c: RGB, luz: number) {
    for (let i = 0; i < n; i++) this.chispas.push({ x, y, z, vx: (Math.random() - 0.5) * 1.6, vy: (Math.random() - 0.5) * 1.6, vz: 0.9 + Math.random(), g: 5, t: 0, d: 0.4, r0: 0.05, r1: 0.03, c, a: 1, luz });
  }

  /** Nombre del dibujo de un edificio según su era y sus vecinos. */
  dibujo(s: State, type: BuildingType, owner: number, x: number, y: number): string {
    const deEra = (k: string) => this.deEra(s, k, owner);
    if (type === 'obrafinal') return `o_${s.players[owner].civ}`;
    if (type !== 'muralla' && type !== 'puerta') return deEra(deSuBando(type, s.players[owner].civ));
    const m = (dx: number, dy: number) => this.muros.has((y + dy) * SIZE + x + dx) ? 1 : 0;
    const h = m(1, 0) + m(-1, 0), w = m(0, 1) + m(0, -1);
    if (type === 'puerta') return deEra(w > h ? 'puertaY' : 'puertaX');
    return deEra(h === 2 && !w ? 'muroX' : w === 2 && !h ? 'muroY' : h + w === 1 ? (h ? 'muroX' : 'muroY') : 'muroC');
  }
  /** El dibujo de su era; si todavía se está cargando, el de la anterior. */
  private deEra(s: State, k: string, owner: number) {
    const era = s.players[owner].era; let hay = '';
    for (const e of [era, era - 1, era - 2, era - 3, era + 1, era + 2]) { const n = `${k}_${e}`, i = this.F[n]; if (i === undefined) continue; if (this.Q[i][0] >= 0) return n; hay ||= n; }
    return hay || k;
  }
  /** El dibujo de una unidad según el escalón de su bando. */
  private piel(s: State, u: Unit): string {
    if (u.bondi) return this.U.bondi && this.Q[this.U.bondi.quieto[0]][0] >= 0 ? 'bondi' : 'jinete';
    if (!ASPECTO[u.type]) return u.type;
    for (let n = escalon(s.players[u.owner].upgrades); n > 0; n--) { const k = aspecto(u.type, n); if (this.Q[this.U[k].quieto[0]][0] >= 0) return k; }
    return aspecto(u.type, 1);
  }
  private muros = new Set<number>(); private revisa = 0;

  private posar(s: State, u: Unit, x: number, y: number, vel: number, alpha: number, dt: number): Pose {
    let p = this.poses.get(u.id);
    if (!p) { p = { dir: u.owner ? 4 : 1, fase: azar(u.id), anim: 'quieto', x, y, t: 0 }; this.poses.set(u.id, p); }
    const def = UNITS[u.type], o = u.order;
    const mirar = (tx: number, ty: number) => { if (Math.hypot(tx - x, ty - y) > 0.05) p!.dir = Math.round(Math.atan2(ty - y, tx - x) / (Math.PI / 4)) & 7; };
    const mover = Math.hypot(x - p.x, y - p.y);
    p.t = vel > 0.012 ? 0.18 : Math.max(0, p.t - dt);
    let anim = 'quieto';
    if (p.t > 0) {
      anim = u.type === 'trabajador' && u.carry >= 3 ? 'acarrear' : 'caminar';
      if (mover > 0.004) {
        // Con un poco de histéresis para que no titile entre dos direcciones.
        const a = Math.atan2(y - p.y, x - p.x) / (Math.PI / 4), d = ((a - p.dir + 12) % 8) - 4;
        if (Math.abs(d) > 0.62) p.dir = Math.round(a) & 7;
      }
      p.fase = (p.fase + mover / (PASO[u.type] ?? 0.78)) % 1;
    } else {
      const t = o.t === 'attack' || o.t === 'heal' || (o.t === 'convence' && u.cd <= 0) ? s.ents.find((e) => e.id === o.target) : null;
      if (t) {
        const c = centerOf(t), cd = Math.max(0, u.cd - alpha * 0.1); mirar(c.x, c.y);
        anim = u.type === 'trabajador' ? 'construir' : 'atacar';
        if (o.t === 'convence') { p.fase = (p.fase + dt / 1.6) % 1; p.x = x; p.y = y; p.anim = anim; return p; }
        // El golpe (mitad de la animación) cae justo cuando el motor lo aplica.
        p.fase = (0.5 + (def.cd - cd) / def.cd) % 1;
      } else if ((o.t === 'gather' || o.t === 'farm') && !u.returning && enHuelga(s, u.owner)) { p.fase = (p.fase + dt * 0.45) % 1; // brazos caídos
      } else if (o.t === 'gather' && !u.returning) {
        mirar((o.tile % SIZE) + 0.5, ((o.tile / SIZE) | 0) + 0.5);
        anim = o.res === 'materiales' ? 'talar' : o.res === 'comida' ? 'cosechar' : 'minar'; p.fase = (p.fase + dt / 1.25) % 1;
      } else if (o.t === 'farm') { anim = 'cosechar'; p.fase = (p.fase + dt / 1.5) % 1; }
      else if (o.t === 'build') { const b = s.ents.find((e) => e.id === o.target); if (b) { const c = centerOf(b); mirar(c.x, c.y); } anim = 'construir'; p.fase = (p.fase + dt / 0.9) % 1; }
      else p.fase = (p.fase + dt * 0.45) % 1;
    }
    // Al empezar cada golpe elige uno de los dos ataques.
    const dib = this.U[this.piel(s, u)];
    if (anim === 'atacar' && dib.atacar2) { if (u.cd > (p.cd ?? 0) + 0.2) p.otro = azar(u.id * 31 + s.tick) < 0.5; p.cd = u.cd; if (p.otro) anim = 'atacar2'; }
    p.x = x; p.y = y; p.anim = dib[anim] ? anim : 'quieto';
    return p;
  }

  aPantalla(v: Vista, x: number, y: number) { return this.iso.aPantalla(v, x, y); }
  aMundo(v: Vista, x: number, y: number) { return this.iso.aMundo(v, x, y); }
  dondeSeVe(u: Unit) { return this.dibujadas.get(u.id) ?? u; }
  /** A cuántos puntos quedó el dedo del cuerpo dibujado, de los pies a la cabeza. */
  distancia(v: Vista, u: Unit, sx: number, sy: number) {
    const d = this.dondeSeVe(u), p = this.iso.aPantalla(v, d.x, d.y), alto = v.tw * (ALTO[u.type] ?? 0.66) * 0.9, ancho = v.tw * (GRANDE[u.type] ?? 0.42) * 0.3;
    return Math.hypot(Math.max(0, Math.abs(p.x - sx) - ancho), Math.max(0, p.y - alto - sy, sy - p.y));
  }
  /** El árbol, arbusto o yacimiento dibujado bajo el dedo: el de más adelante o, si no cayó sobre ninguno, el más cercano. */
  naturaEn(v: Vista, sx: number, sy: number, alcance: number, vale: (casilla: number) => boolean): { i: number; d: number } | null {
    const k = v.tw / this.iso.arte.tw; let mejor: { i: number; d: number } | null = null;
    for (const c of this.natura) {
      const p = this.iso.aPantalla(v, c.x, c.y); if (Math.abs(p.x - sx) > v.tw * 1.5 || sy > p.y + v.tw || sy < p.y - v.tw * 3) continue;
      const q = this.Q[c.q], e = k * c.esc, dx = Math.max(0, Math.abs(p.x - sx) - q[3] * e * 0.36), dy = Math.max(0, p.y - q[6] * e * 0.9 - sy, sy - p.y - v.tw * 0.12), d = Math.hypot(dx, dy);
      if (d <= alcance && (!mejor || d <= mejor.d) && vale(c.i)) mejor = { i: c.i, d };
    }
    return mejor;
  }
  /** Ya están en la placa de video los dibujos de esta partida. */
  get lista() { return this.iso.lista; }
  get w() { return this.iso.w; } get h() { return this.iso.h; }

  dibujar(s: State, vista: Vista, prev: Map<number, { x: number; y: number }>, alpha: number, dt: number, ahora: number) {
    const I = this.iso;
    if (I.perdido) return;
    dt = Math.min(0.1, dt); this.reloj += dt;
    if (this.reloj > this.revisa) { this.revisa = this.reloj + 0.5; void I.sumar(hojasDe(s, I.arte)); }
    const { Q, F } = this, pl = vista.lado < 0 ? null : s.players[vista.lado];
    this.actualizarSuelo(s, vista);
    this.temblor = Math.max(0, this.temblor - dt * 9);
    const v: Vista = this.temblor > 0.05 ? { ...vista, x: vista.x + (Math.random() - 0.5) * this.temblor * 0.03, y: vista.y + (Math.random() - 0.5) * this.temblor * 0.03 } : vista;
    const tw = v.tw, k = tw / this.iso.arte.tw, ku = (tw / this.iso.arte.twU) * TAM, P = (x: number, y: number) => I.aPantalla(v, x, y);
    I.empezar(v, this.reloj);

    const rival = (o: number) => (vista.lado < 0 ? o === 1 : o !== vista.lado);
    const marco = tw * 2.4, enPant = (p: { x: number; y: number }, m = marco) => p.x > -m && p.x < I.w + m && p.y > -m * 0.5 && p.y < I.h + m;
    const explorado = (x: number, y: number) => !pl || !!pl.explored[Math.min(SIZE - 1, y | 0) * SIZE + Math.min(SIZE - 1, x | 0)];

    const minimo = I.fluida, aLaVista = (x: number, y: number) => !pl || !!pl.visible[Math.max(0, Math.min(SIZE - 1, y | 0)) * SIZE + Math.max(0, Math.min(SIZE - 1, x | 0))];
    this.vivo.paso(s, dt, v, I.w, I.h, minimo);

    // ---- qué se ve ----
    const edif: Building[] = [], uni: Unit[] = [];
    this.muros.clear();
    for (const e of s.ents) {
      if (e.kind === 'building') { if (e.type === 'muralla' || e.type === 'puerta') this.muros.add(e.y * SIZE + e.x); }
      if (pl && e.owner !== vista.lado && !entityVisible(pl, e)) continue;
      if (e.kind === 'building') edif.push(e); else uni.push(e);
    }

    // ---- capa del piso ----
    const losa = (x: number, y: number, c: RGB, a: number) => { const p = P(x + 0.5, y + 0.5); I.marca('losa', p.x, p.y, tw * 0.96, tw * 0.96 * RAZON, c, a); };
    const borde = (x: number, y: number, n: number) => { const m = 0.12, q = [[x - m, y - m], [x + n + m, y - m], [x + n + m, y + n + m], [x - m, y + n + m]].map(([a, b]) => P(a, b)); q.forEach((a, i) => { const b = q[(i + 1) % 4]; I.linea(a.x, a.y, b.x, b.y, 2.2, BLANCO, 0.95); }); };
    const lugar = (nombre: string, type: BuildingType, x: number, y: number, eq: number, alfa = 1, corte = 1) => { const n = BUILDINGS[type].size, p = P(x + n / 2, y + n / 2); if (enPant(p, tw * (n + 1))) I.sprite(Q[F[nombre]], p.x, p.y, k, EQUIPO[eq], alfa, 0, corte); };
    if (!minimo) this.vivo.piso(I, v, this.reloj, aLaVista);
    for (const c of this.tocones) if (explorado(c.x, c.y)) { const p = P(c.x, c.y); if (enPant(p)) I.sprite(Q[c.q], p.x, p.y, k * c.esc, BLANCO); }
    for (const e of edif) if (BUILDINGS[e.type].farm) {
      if (vista.selection.has(e.id)) borde(e.x, e.y, 2);
      lugar(deSuBando(e.type, s.players[e.owner].civ), e.type, e.x, e.y, e.owner, e.done ? 1 : 0.3 + e.progress * 0.5);
    }
    for (const r of this.ruinas) { const p = P(r.x, r.y); if (enPant(p)) I.sprite(Q[F[`ruina${r.n}`]], p.x, p.y, k, BLANCO, Math.min(1, (45 - r.t) / 6)); }
    if (!this.sinAros) for (const e of edif) if (e.type === 'puesto' && e.done) this.circulo(v, e.x + 0.5, e.y + 0.5, CIVS.vanguardia.radius, EQUIPO[e.owner], 0.4);

    for (const f of this.clavadas) {
      const p = P(f.x, f.y), q = P(f.x - f.dx * 0.16, f.y - f.dy * 0.16), a = Math.min(1, (CLAVADA - f.t) / 2);
      if (enPant(p)) { I.linea(p.x, p.y, q.x, q.y - tw * 0.13, Math.max(1.2, tw * 0.02), [96, 70, 42], a); I.linea(q.x, q.y - tw * 0.13, q.x + (q.x - p.x) * 0.3, q.y - tw * 0.17, Math.max(1.8, tw * 0.035), [226, 216, 190], a); }
    }

    // ---- zonas de los golpes de ideas ----
    for (const z of s.zonas ?? []) {
      if (z.que === 'vista' && vista.lado >= 0 && z.p !== vista.lado) continue;
      const queda = (z.hasta - s.tick) / 10, a = Math.min(1, queda / 2), c = z.que === 'corte' ? VAPOR : EQUIPO[z.p];
      for (let i = 0; i < 2; i++) { const f = (this.reloj * 0.35 + i / 2) % 1; this.circulo(v, z.x, z.y, z.r * (0.5 + f * 0.5), c, a * (1 - f) * 0.5); }
      this.circulo(v, z.x, z.y, z.r, c, a * 0.75);
    }
    // ---- sellos del rey: hasta dónde hay que acercarse y cuánto falta para que cambien de mano ----
    for (const w of s.sellos ?? []) if (aLaVista(w.x, w.y)) {
      this.circulo(v, w.x, w.y, SELLO.radio, w.de < 0 ? BLANCO : EQUIPO[w.de], 0.28); if (w.va > 0 && w.quien >= 0) this.circulo(v, w.x, w.y, SELLO.radio * w.va, EQUIPO[w.quien], 0.95);
    }
    if (vista.apunta) this.circulo(v, vista.apunta.x, vista.apunta.y, vista.apunta.r, BLANCO, 0.85);

    // ---- posturas y marcas de selección ----
    const orden: { k: number; c?: Cosa; b?: Building; u?: Unit; p?: Pose; m?: Caido; w?: NonNullable<State['sellos']>[number]; f?: { x: number; y: number }; an?: Animal; r?: { type: BuildingType; x: number; y: number; owner: number }; }[] = [];
    const pos = new Map<number, { x: number; y: number }>(); this.dibujadas.clear();
    for (const u of uni) {
      const a = prev.get(u.id), x = a ? a.x + (u.x - a.x) * alpha : u.x, y = a ? a.y + (u.y - a.y) * alpha : u.y;
      const p = P(x, y), vel = a ? Math.hypot(u.x - a.x, u.y - a.y) : 0, pose = this.posar(s, u, x, y, vel, alpha, dt);
      if (!enPant(p, tw)) continue;
      pos.set(u.id, p); this.dibujadas.set(u.id, { x, y });
      const sel = vista.selection.has(u.id), w = tw * (GRANDE[u.type] ?? 0.42) * 1.15;
      if (!this.sinAros) I.marca(rival(u.owner) ? 'rombo' : 'aro', p.x, p.y, w * (sel ? 1.12 : 1), w * (sel ? 1.12 : 1) * RAZON, sel ? BLANCO : EQUIPO[u.owner], sel ? 1 : 0.5);
      orden.push({ k: x + y, u, p: pose });
    }
    for (const e of edif) if (!BUILDINGS[e.type].farm) {
      const n = sizeOf(e), c = P(e.x + n / 2, e.y + n / 2);
      if (!enPant(c, tw * (n + 1.2))) continue;
      if (vista.selection.has(e.id)) borde(e.x, e.y, n);
      orden.push({ k: e.x + e.y + n, b: e });
    }
    if (pl) {
      const vivos = new Set(edif.map((e) => e.id));
      for (const [id, m] of Object.entries(pl.seen)) if (!vivos.has(+id)) { const n = BUILDINGS[m.type].size; if (BUILDINGS[m.type].farm) lugar(deSuBando(m.type, s.players[m.owner].civ), m.type, m.x, m.y, m.owner); else orden.push({ k: m.x + m.y + n, r: m }); }
    }
    for (const f of s.ferias) if (explorado(f.x, f.y)) orden.push({ k: f.x + f.y + 1, f });
    for (const w of s.sellos ?? []) if (explorado(w.x | 0, w.y | 0)) orden.push({ k: w.x + w.y + 0.2, w });
    if (s.ovejas) this.rebano(s, dt, orden, (x, y) => aLaVista(x, y), (x, y, de) => { const p = P(x, y); if (de >= 0 && enPant(p)) I.marca('aro', p.x, p.y, tw * 0.3, tw * 0.3 * RAZON, EQUIPO[de], 0.75); });
    for (const m of this.caidos) orden.push({ k: m.x + m.y - (m.t > 0.7 ? 0.6 : 0), m });
    if (!minimo) for (const an of this.vivo.animales) if (aLaVista(an.x, an.y)) orden.push({ k: an.x + an.y, an });
    orden.sort((a, b) => a.k - b.k);

    // ---- de atrás hacia adelante, mezclando con la naturaleza que ya está ordenada ----
    const N = this.natura; let ni = 0;
    const natura = (hasta: number) => {
      for (; ni < N.length && N[ni].k <= hasta; ni++) {
        const c = N[ni], a = c.x - v.x, b = c.y - v.y, sx = I.w / 2 + ((a - b) * tw) / 2, sy = I.h / 2 + (a + b) * tw * BAJA;
        if (sx < -tw || sx > I.w + tw || sy < -tw * 0.3 || sy > I.h + tw * 1.7 || !explorado(c.x, c.y)) continue;
        I.sprite(Q[c.q], sx, sy, k * c.esc, BLANCO);
      }
    };
    const tapan: { k: number; x0: number; x1: number; y0: number; y1: number }[] = [], humos: Building[] = [];
    for (const o of orden) {
      natura(o.k);
      if (o.b) {
        const b = o.b, n = sizeOf(b), nom = this.dibujo(s, b.type, b.owner, b.x, b.y), c = P(b.x + n / 2, b.y + n / 2);
        if (b.done) {
          lugar(nom, b.type, b.x, b.y, b.owner);
          // El monumento de la facción, en la esquina derecha de su Sede.
          if (b.type === 'sede') { const civ = s.players[b.owner].civ, q = P(b.x + 3.05, b.y + 0.35); I.sprite(Q[F[`m_${civ}`]], q.x, q.y, k * 0.9, EQUIPO[b.owner]); if (civ === 'vanguardia') this.antorcha(q.x, q.y - tw * 0.66, tw); }
        }
        else {
          if (b.progress > 0.12) lugar(nom, b.type, b.x, b.y, b.owner, 1, 0.12 + b.progress * 0.86);
          I.sprite(Q[F[`obra${n}`]], c.x, c.y, k, EQUIPO[b.owner], b.progress > 0.9 ? (1 - b.progress) * 10 : 1);
        }
        if (b.done) humos.push(b);
        const alto = (ALTURA[molde(nom)] ?? 1) * SUBE * tw * (b.done ? 1 : b.progress);
        if (n > 1 || b.type === 'puerta') tapan.push({ k: o.k, x0: c.x - n * tw * 0.4, x1: c.x + n * tw * 0.4, y0: c.y - alto, y1: c.y + n * tw * 0.12 });
      } else if (o.r) { const r = o.r; lugar(this.dibujo(s, r.type, r.owner, r.x, r.y), r.type, r.x, r.y, r.owner); if (r.type === 'sede') { const q = P(r.x + 3.05, r.y + 0.35); I.sprite(Q[F[`m_${s.players[r.owner].civ}`]], q.x, q.y, k * 0.9, EQUIPO[r.owner]); } }
      else if (o.an) { const p = P(o.an.x, o.an.y); if (enPant(p)) this.vivo.animal(I, Q, F, o.an, p.x, p.y, k); }
      else if (o.w) { const w = o.w, p = P(w.x, w.y); if (enPant(p, tw * 2) && F.sello !== undefined) { I.sprite(Q[F.sello], p.x, p.y, k, w.de < 0 ? SIN_DUEÑO : EQUIPO[w.de]); if (w.de >= 0) this.brillo(p.x, p.y - tw * 0.78, tw, w.x); } }
      else if (o.f) { const p = P(o.f.x + 0.5, o.f.y + 0.5); if (enPant(p, tw * 4)) I.sprite(Q[F.feria], p.x, p.y, k, BLANCO); }
      else if (o.m) {
        const m = o.m, [ini, cant] = (m.segunda && this.U[m.tipo].morir2) || this.U[m.tipo].morir, p = P(m.x, m.y), dura = cant > 4 ? 9 : 5;
        if (enPant(p)) I.sprite(Q[ini + m.dir * cant + Math.min(cant - 1, Math.floor(m.t * dura))], p.x, p.y + Math.max(0, m.t - CUERPO + 8) * tw * 0.01, ku, EQUIPO[m.eq], Math.min(1, (CUERPO - m.t) / 5));
      } else if (o.u) this.unidad(o.u, o.p!, pos.get(o.u.id)!, ku, tw, this.piel(s, o.u));
    }
    natura(Infinity);

    // ---- silueta de las unidades tapadas por un edificio ----
    for (const o of orden) if (o.u) {
      const p = pos.get(o.u.id)!, y = p.y - tw * 0.25;
      if (tapan.some((t) => t.k > o.k && p.x > t.x0 && p.x < t.x1 && y > t.y0 && y < t.y1)) {
        const [ini, cant] = this.U[this.piel(s, o.u)][o.p!.anim] ?? this.U[this.piel(s, o.u)].quieto;
        I.sprite(Q[ini + o.p!.dir * cant + (Math.floor(o.p!.fase * cant) % cant)], p.x, p.y, ku, EQUIPO[o.u.owner], 0.5, 1);
      }
    }
    this.vivo.caidas(I, Q, v, k, aLaVista);
    this.humear(v, s, humos, dt);
    this.particulas(v, dt);
    this.vivo.cielo(I, s, v, this.reloj, aLaVista, minimo);
    if (pl) { this.niebla(pl.visible, pl.explored, dt, ahora); I.taparConNiebla(v, this.reloj); }

    // ---- por encima de la niebla: ayudas para jugar ----
    const vida = (x: number, y: number, w: number, f: number) => { if (this.sinBarras) return; const g = Math.max(2.5, tw * 0.05); I.linea(x - w / 2 - 1, y, x + w / 2 + 1, y, g + 2, NEGRO, 0.8); if (f > 0) I.linea(x - w / 2, y, x - w / 2 + w * f, y, g, f > 0.6 ? VERDE : f > 0.3 ? [238, 196, 60] : ROJO); };
    for (const o of orden) {
      if (o.u) {
        const u = o.u, max = vidaMax(s, u), p = pos.get(u.id)!, y = p.y - tw * (ALTO[u.type] ?? 0.66) * 1.2;
        if (vista.selection.has(u.id) || u.hp < max || this.barras) vida(p.x, y, Math.max(20, tw * 0.4), u.hp / max);
        if (u.duda && s.tick - (u.dudaEn ?? 0) < 20 && !this.sinBarras) { const g = Math.max(3, tw * 0.055), w = tw * 0.44, yy = y - g * 2.2; I.linea(p.x - w / 2 - 1, yy, p.x + w / 2 + 1, yy, g + 2, NEGRO, 0.85); I.linea(p.x - w / 2, yy, p.x - w / 2 + w * Math.min(1, u.duda), yy, g, ORO); }
        if (u.type === 'trabajador' && enHuelga(s, u.owner)) { const b = Math.sin(this.reloj * 5 + azar(u.id) * 6) * tw * 0.02, w = tw * 0.13, h = tw * 0.1; I.linea(p.x, y + tw * 0.06, p.x, y - tw * 0.13 + b, Math.max(1.5, tw * 0.018), NEGRO, 0.9); I.linea(p.x - w / 2, y - tw * 0.13 + b, p.x + w / 2, y - tw * 0.13 + b, h, [255, 246, 220], 1); I.linea(p.x - w * 0.32, y - tw * 0.13 + b, p.x + w * 0.32, y - tw * 0.13 + b, h * 0.3, EQUIPO[u.owner], 1); }
        if (isTired(s, u) && (u.owner === vista.lado || vista.lado < 0)) { const t = (this.reloj * 0.6 + azar(u.id)) % 1; I.marca('punto', p.x + tw * (0.12 + t * 0.12), y - tw * (0.06 + t * 0.2), tw * 0.07, tw * 0.07, [255, 220, 110], 1 - t); }
      } else if (o.b) this.barraEdificio(v, o.b, vista.selection.has(o.b.id), !rival(o.b.owner), vida, s);
    }
    for (const id of vista.selection) {
      const b = edif.find((e) => e.id === id);
      if (!b?.rally || (vista.lado >= 0 && b.owner !== vista.lado)) continue;
      const c = centerOf(b), a = P(c.x, c.y), z = P(b.rally.x, b.rally.y), L = Math.hypot(z.x - a.x, z.y - a.y), paso = 14, off = (this.reloj * 18) % paso;
      for (let d = off; d < L; d += paso) { const f = d / L, g = Math.min(1, (d + 7) / L); I.linea(a.x + (z.x - a.x) * f, a.y + (z.y - a.y) * f, a.x + (z.x - a.x) * g, a.y + (z.y - a.y) * g, 2, BLANCO, 0.75); }
      I.linea(z.x, z.y, z.x, z.y - tw * 0.55, 2.5, [90, 62, 34]); for (let i = 0; i < 6; i++) I.linea(z.x + i * tw * 0.05, z.y - tw * (0.54 - Math.sin(this.reloj * 5 + i) * 0.015), z.x + i * tw * 0.05, z.y - tw * 0.36, tw * 0.055, EQUIPO[b.owner]);
    }
    // Órdenes en cadena: por dónde van a pasar, con un punto en cada parada.
    let cadenas = 0;
    for (const u of uni) {
      if (!u.cola?.length || !vista.selection.has(u.id) || u.owner !== vista.lado || cadenas++ > 7) continue;
      const donde = (q: Order): { x: number; y: number; c: RGB } | null => {
        if (q.t === 'move' || q.t === 'amove') return { x: q.x, y: q.y, c: BLANCO };
        if (q.t === 'patrol') return { x: q.bx, y: q.by, c: BLANCO };
        if (q.t === 'gather') return { x: (q.tile % SIZE) + 0.5, y: ((q.tile / SIZE) | 0) + 0.5, c: ORO };
        if (!('target' in q)) return null;
        const e = s.ents.find((e) => e.id === q.target); return e ? { ...centerOf(e), c: q.t === 'attack' ? ROJO : VERDE } : null;
      };
      let a = P(u.x, u.y);
      for (const q of [u.order, ...u.cola]) {
        const d = donde(q); if (!d) continue; const z = P(d.x, d.y), L = Math.hypot(z.x - a.x, z.y - a.y);
        for (let k = 0; k < L; k += 12) { const f = k / L, h = Math.min(1, (k + 6) / L); I.linea(a.x + (z.x - a.x) * f, a.y + (z.y - a.y) * f, a.x + (z.x - a.x) * h, a.y + (z.y - a.y) * h, 1.8, d.c, 0.6); }
        I.marca('punto', z.x, z.y, tw * 0.16, tw * 0.16 * RAZON, d.c, 0.95); a = z;
      }
    }
    const g = vista.ghost;
    if (!g && vista.lado >= 0 && [...vista.selection].some((id) => edif.some((e) => e.id === id && haceTerreno(e, vista.lado)))) this.terreno(v, s, vista.lado);
    if (g) {
      const celdas = g.cells ?? [{ x: g.x, y: g.y, ok: g.ok }], n = BUILDINGS[g.type].size;
      for (const c of celdas) {
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) losa(c.x + i, c.y + j, c.ok ? VERDE : ROJO, 0.45);
        lugar(g.cells ? this.deEra(s, 'muroC', Math.max(0, vista.lado)) : this.dibujo(s, g.type, Math.max(0, vista.lado), c.x, c.y), g.type, c.x, c.y, Math.max(0, vista.lado), 0.7);
      }
      if (vista.lado >= 0 && g.type !== 'muralla' && g.type !== 'puerta') this.terreno(v, s, vista.lado, { x: g.x, y: g.y, n });
      if (g.type === 'puesto') this.circulo(v, g.x + 0.5, g.y + 0.5, CIVS.vanguardia.radius, BLANCO, 0.8);
      if (g.type === 'torre') this.circulo(v, g.x + 1, g.y + 1, BUILDINGS.torre.range! + 1, BLANCO, 0.5);
    }
    // Lo que hay bajo el dedo, marcado apenas se apoya: se ve qué se va a tocar.
    const T = vista.toca;
    if (T?.id !== undefined) {
      const u = uni.find((e) => e.id === T.id), b = u ? null : edif.find((e) => e.id === T.id);
      if (u) { const p = pos.get(u.id), w = tw * (GRANDE[u.type] ?? 0.42) * 1.15 + 14, c = rival(u.owner) ? ROJO : BLANCO; if (p) for (const f of [1, 0.88]) I.marca('aro', p.x, p.y, w * f, w * f * RAZON, c, 1); }
      if (b) borde(b.x, b.y, sizeOf(b));
    } else if (T?.casilla !== undefined) { const p = P((T.casilla % SIZE) + 0.5, ((T.casilla / SIZE) | 0) + 0.5); for (const f of [1.25, 1.1]) I.marca('aro', p.x, p.y, tw * f, tw * f * RAZON, ORO, 1); }
    const mk = vista.marker;
    if (mk && ahora - mk.t < 550) { const f = (ahora - mk.t) / 550, p = P(mk.x, mk.y), w = tw * (0.9 - f * 0.6); I.marca('aro', p.x, p.y, w, w * RAZON, mk.color, 1 - f); I.marca('aro', p.x, p.y, w * 0.5, w * 0.5 * RAZON, mk.color, 1 - f); }
    if (vista.box) { const { x0, y0, x1, y1 } = vista.box; I.marca('lleno', (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, BLANCO, 0.12); for (const [a, b, c, d] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]) I.linea(a, b, c, d, 1.5, BLANCO, 0.95); }
    I.vaciar();

    if (this.poses.size > uni.length * 2 + 60) { const ids = new Set(s.ents.map((e) => e.id)); for (const id of this.poses.keys()) if (!ids.has(id)) this.poses.delete(id); }
  }

  private unidad(u: Unit, p: Pose, en: { x: number; y: number }, ku: number, tw: number, piel: string) {
    const [ini, cant] = this.U[piel][p.anim] ?? this.U[piel].quieto;
    const q = this.Q[ini + p.dir * cant + (Math.floor(p.fase * cant) % cant)], c = EQUIPO[u.owner];
    // De lejos, un filo del color del bando: si no, no se sabe de quién es cada una.
    if (tw < 72) { const g = 1.1, a = Math.min(0.9, (72 - tw) / 16); for (const [dx, dy] of [[-g, 0], [g, 0], [0, -g]]) this.iso.sprite(q, en.x + dx, en.y + dy, ku, c, a, 1); }
    // El que recibe un golpe se aclara un instante.
    const g = this.golpeados.get(u.id), luz = g === undefined ? 0 : Math.max(0, 0.6 * (1 - (this.reloj - g) / 0.16));
    this.iso.sprite(q, en.x, en.y, ku, c, 1, luz);
  }

  private barraEdificio(v: Vista, b: Building, sel: boolean, mio: boolean, vida: (x: number, y: number, w: number, f: number) => void, s: State) {
    if (this.sinBarras) return;
    const n = sizeOf(b), c = this.iso.aPantalla(v, b.x + n / 2, b.y + n / 2), max = BUILDINGS[b.type].hp, tw = v.tw, w = tw * (0.35 + n * 0.32);
    const y = c.y - (ALTURA[molde(this.dibujo(s, b.type, b.owner, b.x, b.y))] ?? 1) * SUBE * tw - tw * 0.16;
    if (!b.done) { const g = Math.max(3, tw * 0.055); this.iso.linea(c.x - w / 2 - 1, y, c.x + w / 2 + 1, y, g + 2, NEGRO, 0.8); this.iso.linea(c.x - w / 2, y, c.x - w / 2 + w * b.progress, y, g, [250, 236, 200]); return; }
    if (sel || b.hp < max || this.barras) vida(c.x, y, w, b.hp / max);
    if (mio && b.queue.length && b.queue[0].total > 0) { const f = 1 - b.queue[0].left / b.queue[0].total, y2 = y + Math.max(5, tw * 0.1); this.iso.linea(c.x - w / 2 - 1, y2, c.x + w / 2 + 1, y2, 5, NEGRO, 0.75); this.iso.linea(c.x - w / 2, y2, c.x - w / 2 + w * f, y2, 3, [150, 205, 255]); }
  }

  private antorcha(x: number, y: number, tw: number) {
    for (let j = 0; j < 5; j++) { const t = (this.reloj * 1.3 + j / 5) % 1, r = tw * 0.26 * (1 - t * 0.7); this.iso.marca('suave', x + Math.sin(this.reloj * 6 + j * 2) * r * 0.2, y - t * r * 1.9, r, r * 1.3, t < 0.35 ? BRASA : FUEGO, (1 - t) * 0.6, 0.9); }
  }
  /** Borde del terreno propio de La Propiedad Privada; con `mas`, cómo quedaría sumando ese edificio. */
  private terreno(v: Vista, s: State, p: number, mas?: { x: number; y: number; n: number }) {
    if (!RASGOS[s.players[p].civ].terreno) return;
    const r = radioTerreno(s, p), rects = s.ents.filter((e) => haceTerreno(e, p)).map((e) => ({ x: e.x, y: e.y, n: sizeOf(e as Building) })), I = this.iso;
    if (mas) rects.push(mas);
    const de = new Uint8Array(SIZE * SIZE), es = (x: number, y: number) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && de[y * SIZE + x] === 1;
    for (const q of rects) for (let y = Math.max(0, Math.floor(q.y - r)); y < Math.min(SIZE, q.y + q.n + r); y++) for (let x = Math.max(0, Math.floor(q.x - r)); x < Math.min(SIZE, q.x + q.n + r); x++) {
      if (Math.hypot(Math.max(q.x - x - 0.5, 0, x + 0.5 - q.x - q.n), Math.max(q.y - y - 0.5, 0, y + 0.5 - q.y - q.n)) <= r) de[y * SIZE + x] = 1;
    }
    const lado = (x0: number, y0: number, x1: number, y1: number) => { const a = I.aPantalla(v, x0, y0), b = I.aPantalla(v, x1, y1); I.linea(a.x, a.y, b.x, b.y, 4.5, NEGRO, 0.35); I.linea(a.x, a.y, b.x, b.y, 2.5, EQUIPO[p], 0.95); };
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (es(x, y)) {
      if (!es(x - 1, y)) lado(x, y, x, y + 1); if (!es(x + 1, y)) lado(x + 1, y, x + 1, y + 1);
      if (!es(x, y - 1)) lado(x, y, x + 1, y); if (!es(x, y + 1)) lado(x, y + 1, x + 1, y + 1);
    }
  }
  private circulo(v: Vista, x: number, y: number, r: number, c: RGB, a: number) {
    let q = this.iso.aPantalla(v, x + r, y);
    for (let i = 1; i <= 48; i++) { const t = (i / 48) * Math.PI * 2, p = this.iso.aPantalla(v, x + Math.cos(t) * r, y + Math.sin(t) * r); if (i % 2) this.iso.linea(q.x, q.y, p.x, p.y, 2, c, a); q = p; }
  }

  /** Humo de chimeneas y fuego en lo que está dañado. */
  private humear(v: Vista, s: State, bs: Building[], _dt: number) {
    const I = this.iso, tw = v.tw, R = this.reloj;
    for (const b of bs) {
      const n = sizeOf(b), cx = b.x + n / 2, cy = b.y + n / 2, nom = molde(this.dibujo(s, b.type, b.owner, b.x, b.y)), f = b.hp / BUILDINGS[b.type].hp, ch = CHIMENEA[nom];
      const pluma = (x: number, z: number, y: number, cant: number, c: RGB, a: number, gordo: number, sem: number) => {
        const p = I.aPantalla(v, cx + x, cy + y);
        for (let i = 0; i < cant; i++) { const t = (R * 0.16 + i / cant + sem) % 1, r = tw * (0.1 + t * 0.4) * gordo; I.marca('suave', p.x + (t * t * 0.75 + Math.sin(t * 6 + i) * 0.05) * tw, p.y - (z * SUBE + t * 1.1) * tw, r, r, c, Math.sin(t * Math.PI) * a); }
      };
      if (ch && f > 0.66 && (nom !== 'taller' && nom !== 'manufactura' || b.queue.length || nom === 'manufactura')) pluma(ch[0], ch[1], ch[2], 5, nom === 'manufactura' ? [120, 114, 108] : VAPOR, 0.38, 1, azar(b.id));
      if (f > 0.66 || BUILDINGS[b.type].size < 2) continue;
      const alto = (ALTURA[nom] ?? 1) * 0.55, focos = f < 0.33 ? n * 2 : n;
      for (let i = 0; i < focos; i++) {
        const x = (azar(b.id * 13 + i) - 0.5) * n * 0.6, y = (azar(b.id * 13 + i + 50) - 0.5) * n * 0.6, z = alto * (0.6 + azar(b.id + i * 5) * 0.6);
        pluma(x, z, y, 4, HUMO, 0.55, 1.35, i * 0.3);
        if (f > 0.5) continue;
        const p = I.aPantalla(v, cx + x, cy + y), g = f < 0.33 ? 1.25 : 0.85;
        for (let j = 0; j < 4; j++) { const t = (R * 1.5 + j / 4 + i * 0.21) % 1, r = tw * 0.32 * g * (1 - t * 0.7); I.marca('suave', p.x + Math.sin(R * 7 + j * 2 + i) * tw * 0.03, p.y - (z * SUBE + t * 0.42 * g) * tw, r, r * 1.35, t < 0.35 ? BRASA : FUEGO, (1 - t) * 0.75, 0.85); }
      }
    }
  }

  private particulas(v: Vista, dt: number) {
    const I = this.iso, tw = v.tw;
    for (const c of this.chispas) {
      c.t += dt; if (c.t < 0) continue;
      c.x += c.vx * dt; c.y += c.vy * dt; c.z = Math.max(0, c.z + c.vz * dt); c.vz -= c.g * dt;
      const f = c.t / c.d; if (f >= 1) continue;
      const p = I.aPantalla(v, c.x, c.y), r = tw * (c.r0 + (c.r1 - c.r0) * f);
      I.marca(c.r0 < 0.12 ? 'punto' : 'suave', p.x, p.y - c.z * SUBE * tw, r, r, c.c, c.a * (1 - f), c.luz);
    }
    this.chispas = this.chispas.filter((c) => c.t < c.d); if (this.chispas.length > 500) this.chispas.splice(0, this.chispas.length - 500);
    for (const b of this.tiros) {
      b.t += dt; const f = Math.min(1, b.t / b.d), g = Math.min(1, f + (b.bala ? 0 : 0.35 / Math.max(1, Math.hypot(b.x1 - b.x0, b.y1 - b.y0))));
      const alto = (z: number) => tw * (0.32 * (1 - z * 0.45) + Math.sin(z * Math.PI) * (b.bala ? 0.5 : 0.14));
      const p = I.aPantalla(v, b.x0 + (b.x1 - b.x0) * f, b.y0 + (b.y1 - b.y0) * f), q = I.aPantalla(v, b.x0 + (b.x1 - b.x0) * g, b.y0 + (b.y1 - b.y0) * g);
      if (b.bala) { I.marca('punto', p.x, p.y - alto(f), tw * 0.11, tw * 0.11, [40, 38, 36]); if (f >= 1) { this.nube(b.x1, b.y1, 0.35, 8, 0.3, POLVO); this.saltar(b.x1, b.y1, 0.2, 6, BRASA, 1); } }
      else I.linea(p.x, p.y - alto(f), q.x, q.y - alto(g), Math.max(1.3, tw * 0.018), [112, 82, 48]);
    }
    this.tiros = this.tiros.filter((b) => b.t < b.d);
    for (const m of this.caidos) m.t += this.sinAros ? dt * 6 : dt; this.caidos = this.caidos.filter((m) => m.t < CUERPO);
    for (const f of this.clavadas) f.t += dt; this.clavadas = this.clavadas.filter((f) => f.t < CLAVADA);
    for (const [id, t] of this.golpeados) if (this.reloj - t > 0.2) this.golpeados.delete(id);
    for (const r of this.ruinas) r.t += dt; this.ruinas = this.ruinas.filter((r) => r.t < 45);
  }

  private niebla(visible: number[], explored: number[], dt: number, ahora: number) {
    const f = Math.min(1, dt * 5), L = this.nivel;
    for (let i = 0; i < L.length; i++) { const m = visible[i] ? 255 : explored[i] ? 128 : 0; L[i] = L[i] < 0 ? m : L[i] + (m - L[i]) * f; }
    if (ahora - this.nieblaT < 45) return;
    this.nieblaT = ahora;
    for (let i = 0; i < L.length; i++) this.nieb[i] = L[i];
    this.iso.verNiebla(this.nieb);
  }

  /** Minimapa en rombo, orientado igual que la pantalla. */
  minimapa(lienzo: HTMLCanvasElement, s: State, v: Vista, ahora: number, peleas: readonly { x: number; y: number }[] = []) {
    const m = this.mini.getContext('2d')!, pl = v.lado < 0 ? null : s.players[v.lado], img = m.createImageData(SIZE, SIZE), d = img.data;
    const col = [[104, 122, 58], [52, 104, 138], [132, 126, 114], [206, 78, 92], [44, 74, 40], [226, 170, 64], [206, 198, 178]];
    for (let i = 0; i < s.tiles.length; i++) {
      if (pl && !pl.explored[i]) { d[i * 4 + 3] = 255; d[i * 4] = 14; d[i * 4 + 1] = 12; d[i * 4 + 2] = 9; continue; }
      const c = col[s.tiles[i]], f = pl && !pl.visible[i] ? 0.55 : 1;
      d[i * 4] = c[0] * f; d[i * 4 + 1] = c[1] * f; d[i * 4 + 2] = c[2] * f; d[i * 4 + 3] = 255;
    }
    m.putImageData(img, 0, 0);
    for (const w of s.sellos ?? []) if (!pl || pl.explored[(w.y | 0) * SIZE + (w.x | 0)]) { const u = SIZE / 64; m.fillStyle = '#2a1c0c'; m.fillRect(w.x - 1.9 * u, w.y - 1.9 * u, 3.8 * u, 3.8 * u); m.fillStyle = w.de < 0 ? '#f3d27e' : COLOR_CSS[w.de]; m.fillRect(w.x - 1.2 * u, w.y - 1.2 * u, 2.4 * u, 2.4 * u); }
    for (const f of s.ferias) if (!pl || pl.explored[f.y * SIZE + f.x]) { m.fillStyle = '#fff2b0'; m.fillRect(f.x - 1, f.y - 1, 3, 3); }
    if (pl) for (const b of Object.values(pl.seen)) { m.fillStyle = COLOR_CSS[b.owner]; const n = BUILDINGS[b.type].size; m.fillRect(b.x, b.y, n, n); }
    for (const e of s.ents) {
      if (pl && e.owner !== v.lado && !entityVisible(pl, e)) continue;
      m.fillStyle = COLOR_CSS[e.owner];
      if (e.kind === 'unit') m.fillRect(e.x - 0.8, e.y - 0.8, 1.7, 1.7); else m.fillRect(e.x, e.y, sizeOf(e), sizeOf(e));
    }
    for (const o of s.ovejas ?? []) if (!pl || pl.visible[(o.y | 0) * SIZE + (o.x | 0)]) { m.fillStyle = o.de < 0 ? '#ffffff' : COLOR_CSS[o.de]; m.fillRect(o.x - 0.6, o.y - 0.6, 1.3, 1.3); }
    const W = lienzo.width, H = lienzo.height, g = lienzo.getContext('2d')!, k = W / (2 * SIZE);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.setTransform(k, k * H / W, -k, k * H / W, W / 2, 0); g.imageSmoothingEnabled = true; g.drawImage(this.mini, 0, 0);
    // Dónde se está peleando: aros que laten.
    const late = (ahora / 900) % 1, sitios: { x: number; y: number }[] = [];
    for (const q of peleas) if ((!pl || pl.visible[Math.min(SIZE - 1, q.y | 0) * SIZE + Math.min(SIZE - 1, q.x | 0)]) && !sitios.some((z) => Math.hypot(z.x - q.x, z.y - q.y) < 9)) sitios.push(q);
    for (const q of sitios.slice(0, 6)) { g.strokeStyle = `rgba(255,86,62,${1 - late * 0.7})`; g.lineWidth = 1.5; g.beginPath(); g.arc(q.x, q.y, 2.5 + late * 4.5, 0, 7); g.stroke(); }
    const al = pl?.alert;
    if (al && s.tick - al.tick < 40 && Math.floor(ahora / 250) % 2) { g.strokeStyle = '#ffd35a'; g.lineWidth = 1.6; g.beginPath(); g.arc(al.x, al.y, 5, 0, 7); g.stroke(); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W, H / 2); g.lineTo(W / 2, H); g.lineTo(0, H / 2); g.closePath(); g.save(); g.clip();
    const cx = W / 2 + (v.x - v.y) * k, cy = ((v.x + v.y) * k * H) / W, rw = (this.w / v.tw) * 2 * k, rh = (this.h / v.tw / BAJA) * k * H / W;
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(cx - rw / 2, cy - rh / 2, rw, rh); g.restore();
  }
  /** Punto del mapa que corresponde a un toque en el minimapa (0 a 1 en cada eje). */
  desdeMinimapa(fx: number, fy: number) { const a = (fx - 0.5) * 2 * SIZE, b = fy * 2 * SIZE; return { x: (a + b) / 2, y: (b - a) / 2 }; }
}

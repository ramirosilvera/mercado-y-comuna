import units from '../../data/units.json';
import buildings from '../../data/buildings.json';
import rules from '../../data/rules.json';
import civs from '../../data/civs.json';
import historia from '../../data/historia.json';
import type { SucesoId } from './types';
import mapas from '../../data/mapas.json';

export type Res = 'comida' | 'materiales' | 'metal' | 'piedra';
export const RESOURCES: Res[] = ['comida', 'materiales', 'metal', 'piedra'];
export type Cost = Partial<Record<Res, number>>;
export type UnitType = 'trabajador' | 'milicia' | 'lancero' | 'explorador' | 'tirador' | 'jinete' | 'sanitario' | 'ariete' | 'artilleria' | 'caravana' | 'maestro'
  | 'mercenario' | 'escolta' | 'guardian' | 'prototipo' | 'piquete' | 'avanzada' | 'brigada' | 'agitador' | 'zapador' | 'abanderada';
export type BuildingType = 'sede' | 'vivienda' | 'deposito' | 'granja' | 'cuartel' | 'taller' | 'torre' | 'mercado' | 'hospital' | 'fundicion' | 'muralla' | 'puerta'
  | 'manufactura' | 'lonja' | 'comunal' | 'consejo' | 'puesto' | 'registro' | 'oficina' | 'laboratorio' | 'ateneo' | 'tesoro' | 'sindicato' | 'obrafinal';
export type CivId = 'talleres' | 'liga' | 'propiedad' | 'destruccion' | 'demanda' | 'comuna' | 'vanguardia' | 'planificacion' | 'hegemonia' | 'huelga';
/** Metas de La Planificación. */
export type MetaId = 'cosecha' | 'obra' | 'tropa';
export type Upgrade = 'herramientas' | 'carros' | 'armas' | 'punteria' | 'mamposteria' | 'blindaje' | 'herraduras' | 'tropa2' | 'tropa3' | 'tropa4';
export type MapKind = 'llanura' | 'rios' | 'bosque' | 'cuenca' | 'mosaico' | 'camino' | 'quintas' | 'veta' | 'pasos' | 'llano' | 'plaza' | 'seca' | 'cordon';
/** Los mapas. `favorece`: la facción que aprovecha mejor ese terreno; se dice siempre en pantalla. */
export interface Mapa { nombre: string; terreno: string; favorece: CivId | null; porque?: string; freno?: string; rinde?: number; /** Lo que puede pasar, en orden. */ sucesos?: SucesoId[]; suelo?: Suelo; /** Para el bot: cuántos depósitos levanta y a qué distancia pide otro. */ depositos?: number; acopio?: number }
export type MapSize = 'chico' | 'grande';

export interface UnitDef {
  nombre: string; hp: number; dmg: number; cd: number; range: number; speed: number; sight: number;
  cost: Cost; time: number; pop: number; era: number; at: BuildingType; vs: Record<string, number>;
  splash?: number; pierce?: number; /** lo que se le resta a cada golpe y a cada flecha */ armadura?: [golpe: number, flecha: number]; /** cuánto ocupa */ radio?: number; /** cuánto multiplica el primer golpe si llega corriendo */ carga?: number; solo?: boolean; heal?: number; /** no pega: suma unidades rivales */ convence?: boolean; /** sube de escalón con las mejoras del Cuartel */ linea?: boolean; maquina?: boolean; /** la tropa propia de una facción */ civ?: CivId; /** a qué tropa se parece para saber quién le gana */ como?: UnitType; desc: string;
}
export interface BuildingDef {
  nombre: string; size: number; hp: number; cost: Cost; time: number; era: number; desc: string;
  pop?: number; drop?: boolean; farm?: boolean; sight?: number; dmg?: number; cd?: number; range?: number; civ?: string; hold?: number;
}

export const UNITS = units as unknown as Record<UnitType, UnitDef>;
export const BUILDINGS = buildings as unknown as Record<BuildingType, BuildingDef>;
export const RULES = rules as unknown as Omit<typeof rules, 'upgrades'> & { upgrades: Record<Upgrade, { nombre: string; era: number; at?: BuildingType; cost: Cost; time: number; desc: string }> };
/** Cuánto más pega `t` contra esta unidad: las tropas propias cuentan como la tropa a la que se parecen. */
export const contra = (t: UnitType, blanco: UnitType) => UNITS[t].vs[blanco] ?? UNITS[t].vs[UNITS[blanco].como ?? blanco] ?? 1;
/** Mejoras que hacen subir de escalón a la tropa del Cuartel, en orden. */
export const ESCALONES: Upgrade[] = ['tropa2', 'tropa3', 'tropa4'];
export const escalon = (upgrades: readonly Upgrade[]) => 1 + ESCALONES.filter((k) => upgrades.includes(k)).length;
/** Cómo se llama una tropa según su escalón. */
export const nombreDe = (t: UnitType, upgrades: readonly Upgrade[]) => (RULES.tropa.nombres as Partial<Record<UnitType, string[]>>)[t]?.[escalon(upgrades) - 1] ?? UNITS[t].nombre;
/** Contra quién conviene mandar a esta unidad y de quién hay que cuidarla. Sale de los números, no de un texto aparte. */
export function ventajas(t: UnitType): { gana: UnitType[]; pierde: UnitType[] } {
  const pelean = (Object.keys(UNITS) as UnitType[]).filter((k) => UNITS[k].dmg > 0 && k !== 'trabajador' && k !== 'explorador' && !UNITS[k].civ);
  return { gana: pelean.filter((k) => contra(t, k) >= 1.3), pierde: pelean.filter((k) => contra(k, t) >= 1.3) };
}
export const CIVS = civs;
/** Cómo son los yacimientos de un mapa: hay facciones que aprovechan mejor los grandes o los chicos. */
export type Suelo = 'comun' | 'grande' | 'chico' | 'ruta' | 'parcelas' | 'veta' | 'pasos' | 'llano' | 'plaza' | 'seco' | 'cordon';
export const sueloDe = (k: MapKind): Suelo => MAPAS[k].suelo ?? 'comun';
export const MAPAS = mapas as Record<MapKind, Mapa>;
export const METAS = Object.keys(civs.planificacion.metas) as MetaId[];
/** Los dos bloques: capitalistas (mercado) y comunistas (comuna). */
export type BloqueId = 'mercado' | 'comuna';
export const HISTORIA = historia;
export const bloqueDe = (c: CivId) => CIVS[c].bloque as BloqueId;
export const rgbDe = (c: CivId) => CIVS[c].rgb as unknown as [number, number, number];
export const CIV_IDS: CivId[] = ['talleres', 'liga', 'propiedad', 'destruccion', 'demanda', 'comuna', 'vanguardia', 'planificacion', 'hegemonia', 'huelga'];
export const DT = 1 / rules.tickRate;
/** Lado del mapa en juego. Cambia con la partida: cada entrada al motor llama a `useSize`. */
export let SIZE = 64;
export const MAX_SIZE = 96;
export const useSize = (n: number) => { SIZE = n; };
export const isTroop = (t: UnitType) => t !== 'trabajador' && t !== 'caravana';
export const isRanged = (t: UnitType) => UNITS[t].range > 2 && !UNITS[t].heal && !UNITS[t].convence;
/** Apoyo: no ataca, acompaña. */
export const isApoyo = (t: UnitType) => !!UNITS[t].heal || !!UNITS[t].convence;
/** Edificios que sacan unidades: tienen punto de reunión. */
export const entrena = (t: BuildingType) => Object.values(UNITS).some((u) => u.at === t);
/** Edificios donde se investigan mejoras. */
export const investiga = (t: BuildingType) => t === 'taller' || t === 'laboratorio';
/** Si esta mejora se pide en este edificio. */
export const seInvestiga = (id: Upgrade, t: BuildingType) => (RULES.upgrades[id].at ? RULES.upgrades[id].at === t : investiga(t));
export const aCaballo = (t: UnitType) => t === 'explorador' || (UNITS[t].como ?? t) === 'jinete';

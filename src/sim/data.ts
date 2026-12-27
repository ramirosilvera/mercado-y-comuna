import units from '../../data/units.json';
import buildings from '../../data/buildings.json';
import rules from '../../data/rules.json';
import civs from '../../data/civs.json';
import historia from '../../data/historia.json';

export type Res = 'comida' | 'materiales' | 'metal' | 'piedra';
export const RESOURCES: Res[] = ['comida', 'materiales', 'metal', 'piedra'];
export type Cost = Partial<Record<Res, number>>;
export type UnitType = 'trabajador' | 'milicia' | 'lancero' | 'explorador' | 'tirador' | 'jinete' | 'sanitario' | 'ariete' | 'artilleria' | 'caravana' | 'maestro';
export type BuildingType = 'sede' | 'vivienda' | 'deposito' | 'granja' | 'cuartel' | 'taller' | 'torre' | 'mercado' | 'muralla' | 'puerta'
  | 'manufactura' | 'lonja' | 'comunal' | 'consejo' | 'puesto' | 'registro' | 'oficina' | 'laboratorio' | 'ateneo' | 'obrafinal';
export type CivId = 'talleres' | 'liga' | 'propiedad' | 'destruccion' | 'comuna' | 'vanguardia' | 'planificacion' | 'hegemonia';
/** Metas de La Planificación. */
export type MetaId = 'cosecha' | 'obra' | 'tropa';
export type Upgrade = 'herramientas' | 'carros' | 'armas' | 'punteria' | 'mamposteria' | 'blindaje' | 'herraduras';
export type MapKind = 'llanura' | 'rios' | 'bosque';
export type MapSize = 'chico' | 'grande';

export interface UnitDef {
  nombre: string; hp: number; dmg: number; cd: number; range: number; speed: number; sight: number;
  cost: Cost; time: number; pop: number; era: number; at: BuildingType; vs: Record<string, number>;
  splash?: number; pierce?: number; /** lo que se le resta a cada golpe y a cada flecha */ armadura?: [golpe: number, flecha: number]; /** cuánto ocupa */ radio?: number; /** cuánto multiplica el primer golpe si llega corriendo */ carga?: number; solo?: boolean; heal?: number; /** no pega: suma unidades rivales */ convence?: boolean; desc: string;
}
export interface BuildingDef {
  nombre: string; size: number; hp: number; cost: Cost; time: number; era: number; desc: string;
  pop?: number; drop?: boolean; farm?: boolean; sight?: number; dmg?: number; cd?: number; range?: number; civ?: string; hold?: number;
}

export const UNITS = units as unknown as Record<UnitType, UnitDef>;
export const BUILDINGS = buildings as unknown as Record<BuildingType, BuildingDef>;
export const RULES = rules as unknown as Omit<typeof rules, 'upgrades'> & { upgrades: Record<Upgrade, { nombre: string; era: number; cost: Cost; time: number; desc: string }> };
/** Contra quién conviene mandar a esta unidad y de quién hay que cuidarla. Sale de los números, no de un texto aparte. */
export function ventajas(t: UnitType): { gana: UnitType[]; pierde: UnitType[] } {
  const pelean = (Object.keys(UNITS) as UnitType[]).filter((k) => UNITS[k].dmg > 0 && k !== 'trabajador' && k !== 'explorador');
  return { gana: pelean.filter((k) => (UNITS[t].vs[k] ?? 1) >= 1.3), pierde: pelean.filter((k) => (UNITS[k].vs[t] ?? 1) >= 1.3) };
}
export const CIVS = civs;
export const METAS = Object.keys(civs.planificacion.metas) as MetaId[];
/** Los dos bloques: capitalistas (mercado) y comunistas (comuna). */
export type BloqueId = 'mercado' | 'comuna';
export const HISTORIA = historia;
export const bloqueDe = (c: CivId) => CIVS[c].bloque as BloqueId;
export const rgbDe = (c: CivId) => CIVS[c].rgb as unknown as [number, number, number];
export const CIV_IDS: CivId[] = ['talleres', 'liga', 'propiedad', 'destruccion', 'comuna', 'vanguardia', 'planificacion', 'hegemonia'];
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

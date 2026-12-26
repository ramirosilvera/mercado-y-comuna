import units from '../../data/units.json';
import buildings from '../../data/buildings.json';
import rules from '../../data/rules.json';
import civs from '../../data/civs.json';

export type Res = 'comida' | 'materiales' | 'metal';
export const RESOURCES: Res[] = ['comida', 'materiales', 'metal'];
export type Cost = Partial<Record<Res, number>>;
export type UnitType = 'trabajador' | 'milicia' | 'tirador' | 'jinete' | 'artilleria' | 'caravana';
export type BuildingType = 'sede' | 'vivienda' | 'deposito' | 'granja' | 'cuartel' | 'taller' | 'torre'
  | 'manufactura' | 'lonja' | 'comunal' | 'consejo' | 'puesto';
export type CivId = 'talleres' | 'liga' | 'comuna' | 'vanguardia';
export type Upgrade = 'herramientas' | 'armas' | 'blindaje';

export interface UnitDef {
  nombre: string; hp: number; dmg: number; cd: number; range: number; speed: number; sight: number;
  cost: Cost; time: number; pop: number; era: number; at: BuildingType; vs: Record<string, number>;
  splash?: number; desc: string;
}
export interface BuildingDef {
  nombre: string; size: number; hp: number; cost: Cost; time: number; era: number; desc: string;
  pop?: number; drop?: boolean; farm?: boolean; sight?: number; dmg?: number; cd?: number; range?: number; civ?: string;
}

export const UNITS = units as unknown as Record<UnitType, UnitDef>;
export const BUILDINGS = buildings as unknown as Record<BuildingType, BuildingDef>;
export const RULES = rules;
export const CIVS = civs;
export const CIV_IDS: CivId[] = ['talleres', 'liga', 'comuna', 'vanguardia'];
export const DT = 1 / rules.tickRate;
export const SIZE = rules.mapSize;

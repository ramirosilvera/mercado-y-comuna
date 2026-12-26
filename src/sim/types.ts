import type { BuildingType, CivId, Res, UnitType, Upgrade } from './data';

export interface Rect { x0: number; y0: number; x1: number; y1: number }

/** Orden vigente de una unidad. */
export type Order =
  | { t: 'idle' }
  | { t: 'move'; x: number; y: number }
  | { t: 'amove'; x: number; y: number }
  | { t: 'attack'; target: number; back?: { x: number; y: number } }
  | { t: 'gather'; tile: number; res: Res }
  | { t: 'farm'; target: number }
  | { t: 'build'; target: number }
  | { t: 'trade'; lonja: number; feria: number; leg: 0 | 1 };

export interface Unit {
  id: number; kind: 'unit'; type: UnitType; owner: number; x: number; y: number; hp: number;
  order: Order;
  path: number[]; // casillas pendientes
  needPath: boolean; stuck: number; retries: number;
  cd: number;
  carry: number; carryRes: Res | null; returning: boolean;
  taskRes: Res | null; taskTime: number; pause: number;
}

export interface Job { t: 'unit' | 'age' | 'upgrade'; id: string; left: number; total: number }

export interface Building {
  id: number; kind: 'building'; type: BuildingType; owner: number; x: number; y: number; hp: number;
  done: boolean; progress: number; queue: Job[];
  rally: { x: number; y: number } | null;
  cd: number; farmer: number;
}

export type Entity = Unit | Building;

export interface Player {
  civ: CivId;
  bot: 'facil' | 'normal' | 'dificil' | null;
  res: Record<Res, number>;
  era: number;
  upgrades: Upgrade[];
  favorite: Res;                         // Liga de Puertos
  priorities: Record<Res, number> | null; // La Comuna
  explored: number[];
  visible: number[];
  seen: Record<string, { type: BuildingType; x: number; y: number; owner: number }>;
  alert: { x: number; y: number; tick: number } | null;
  stats: { gathered: number; trained: number; lost: number; killed: number; built: number; razed: number };
}

export interface State {
  version: 1;
  seed: number;
  rng: number;
  tick: number;
  nextId: number;
  /** 0 libre, 1 agua, 2 roca, 3 comida, 4 materiales, 5 metal */
  tiles: number[];
  amounts: number[];
  ferias: { x: number; y: number }[];
  starts: { x: number; y: number }[];
  players: Player[];
  ents: Entity[];
  winner: number | null;
  endReason: 'sede' | 'rendicion' | 'tiempo' | null;
  bots: unknown[];
}

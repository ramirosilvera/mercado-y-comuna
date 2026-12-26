import type { CivId } from '../src/sim/data';
import { createGame } from '../src/sim/state';
import { step } from '../src/sim/step';
import type { Building, State, Unit } from '../src/sim/types';

export const game = (a: CivId = 'talleres', b: CivId = 'liga', seed = 7) =>
  createGame(seed, [{ civ: a, bot: null }, { civ: b, bot: null }]);
export const run = (s: State, seconds: number) => { for (let i = 0; i < seconds * 10; i++) step(s); };
export const units = (s: State, p: number, type?: string) =>
  s.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === p && (!type || e.type === type));
export const buildings = (s: State, p: number, type?: string) =>
  s.ents.filter((e): e is Building => e.kind === 'building' && e.owner === p && (!type || e.type === type));

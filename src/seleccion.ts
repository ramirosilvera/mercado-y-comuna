/** Qué queda elegido al encerrar unidades propias en un recuadro. */
import { isTroop } from './sim/data';
import type { Unit } from './sim/types';

export function porRecuadro(dentro: Unit[]): Unit[] {
  // Las tropas tienen prioridad. El Explorador solo no: arranca pegado a los trabajadores y se los tapaba.
  if (dentro.some((u) => isTroop(u.type) && u.type !== 'explorador')) return dentro.filter((u) => isTroop(u.type));
  const obreros = dentro.filter((u) => u.type === 'trabajador');
  return obreros.length ? obreros : dentro;
}

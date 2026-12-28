/** Palabras mágicas: solo contra bots, y la partida queda marcada. Son propias de este juego. */
import { BUILDINGS } from './data';
import { addUnit, vidaMax } from './state';
import type { State } from './types';

export type CodigoId = keyof typeof CODIGOS;
export const CODIGOS = {
  asado: { dice: ['asado con cuero'], hace: 'Mil de comida. Aplauso para el asador.' },
  lena: { dice: ['leña al fuego', 'lena al fuego'], hace: 'Mil de madera.' },
  plata: { dice: ['plata dulce'], hace: 'Mil de metal. Después no digas que no te avisaron.' },
  canto: { dice: ['canto rodado'], hace: 'Mil de piedra.' },
  libre: { dice: ['piedra libre'], hace: 'Se ve todo el mapa. ¡Piedra libre para todos los compañeros!' },
  alambre: { dice: ['lo atamos con alambre', 'atado con alambre'], hace: 'Tus obras y encargos salen diez veces más rápido.' },
  mate: { dice: ['mate y bizcochitos'], hace: 'Toda tu gente queda como nueva.' },
  bondi: { dice: ['donde para el bondi', 'el bondi'], hace: '¡Suben, suben! Llegó el colectivo.' },
} as const;
const llano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
export const codigoDe = (texto: string): CodigoId | null => (Object.keys(CODIGOS) as CodigoId[]).find((k) => CODIGOS[k].dice.some((d) => llano(d) === llano(texto))) ?? null;

export function usarCodigo(s: State, p: number, id: CodigoId): boolean {
  const pl = s.players[p], c = s.starts[p];
  if (!CODIGOS[id] || pl.bot || !s.players[1 - p].bot) return false;
  s.trampa = true;
  if (id === 'asado') pl.res.comida += 1000;
  if (id === 'lena') pl.res.materiales += 1000;
  if (id === 'plata') pl.res.metal += 1000;
  if (id === 'canto') pl.res.piedra += 1000;
  if (id === 'libre') { pl.explored.fill(1); pl.todo = true; }
  if (id === 'alambre') pl.alambre = true;
  if (id === 'mate') for (const e of s.ents) if (e.owner === p) { if (e.kind === 'unit') e.hp = vidaMax(s, e); else for (const u of e.inside) u.hp = vidaMax(s, u); }
  if (id === 'bondi') { const n = BUILDINGS.sede.size; addUnit(s, p, 'jinete', c.x + n, c.y + n).bondi = true; }
  return true;
}

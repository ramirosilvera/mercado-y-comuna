/** Logros: se guardan en este aparato. Con palabras mágicas la partida no cuenta, salvo los de las palabras mágicas. */
import { bloqueDe, BUILDINGS, CIV_IDS, SIZE, type BloqueId } from './sim/data';
import { popUsed } from './sim/state';
import type { State } from './sim/types';

export type LogroId = keyof typeof LOGROS;
export const LOGROS = {
  primera: ['Primera piedra', 'Ganá una partida.'],
  mercado: ['Dueño del Valle', 'Ganá con las cinco facciones del Mercado.'],
  comuna: ['El Valle es de todos', 'Ganá con las cinco facciones de la Comuna.'],
  idea: ['Con la idea alcanza', 'Ganá cumpliendo la idea de tu facción.'],
  conquista: ['A la vieja usanza', 'Ganá derribando la Sede rival.'],
  calle: ['Tiene calle', 'Ganale a un rival difícil.'],
  pelo: ['Por un pelo', 'Ganá con tu Sede a menos de un cuarto de vida.'],
  postre: ['Antes del postre', 'Ganá en menos de 12 minutos a un rival normal o difícil.'],
  sobremesa: ['Larga sobremesa', 'Ganá una partida de más de 35 minutos.'],
  pastor: ['Pastor de multitudes', 'Llevá 6 ovejas a tu Sede en una partida.'],
  lectura: ['Tres libros leídos', 'Usá tres golpes de ideas en una partida.'],
  rincon: ['No queda rincón', 'Recorré casi todo el Valle en una partida.'],
  alfiler: ['No entra un alfiler', 'Llegá a la población máxima.'],
  sellos: ['Heredero de nadie', 'Tené los tres sellos del rey al mismo tiempo.'],
  convence: ['Hablando se entiende la gente', 'Convencé a 10 unidades rivales en una partida.'],
  campanas: ['Las dos campanas', 'Terminá las dos campañas.'],
  risa: ['Once', 'Hay un número que hace reír desde hace años.', 'secreto'],
  parada: ['Parada equivocada', 'Encontrá algo que no tendría que estar en el Valle.', 'secreto'],
} as const satisfies Record<string, readonly [string, string, 'secreto'?]>;
export const LOGRO_IDS = Object.keys(LOGROS) as LogroId[];
export interface Hazañas { tiene: LogroId[]; civs: string[] }

/** Lo que se puede cumplir en medio de la partida. */
export function enPartida(s: State): LogroId[] {
  if (s.trampa) return [];
  const pl = s.players[0], l: LogroId[] = [];
  if ((pl.stats.ovejas ?? 0) >= 6) l.push('pastor');
  if ((pl.golpes ?? []).filter((g) => g.usado !== undefined).length >= 3) l.push('lectura');
  if (s.sellos?.length && s.sellos.every((q) => q.de === 0)) l.push('sellos');
  if ((pl.stats.sumadas ?? 0) >= 10) l.push('convence');
  if (popUsed(s, 0) >= s.popMax) l.push('alfiler');
  if (s.tick % 50 === 0) { let n = 0; for (const x of pl.explored) n += x ? 1 : 0; if (n >= SIZE * SIZE * 0.95) l.push('rincon'); }
  return l;
}
/** Al terminar. Suma la facción a la cuenta y dice cuáles corresponden. */
export function alGanar(s: State, H: Hazañas): LogroId[] {
  if (s.winner !== 0 || s.trampa) return [];
  const min = s.tick / 600, sede = s.ents.find((e) => e.owner === 0 && e.type === 'sede'), bot = s.players[1].bot, civ = s.players[0].civ, l: LogroId[] = ['primera'];
  if (!H.civs.includes(civ)) H.civs.push(civ);
  const todas = (b: BloqueId) => CIV_IDS.filter((c) => bloqueDe(c) === b).every((c) => H.civs.includes(c));
  if (todas('mercado')) l.push('mercado'); if (todas('comuna')) l.push('comuna');
  if (s.endReason === 'idea') l.push('idea'); if (s.endReason === 'sede') l.push('conquista');
  if (bot === 'dificil') l.push('calle'); if (min < 12 && bot !== 'facil') l.push('postre'); if (min > 35) l.push('sobremesa');
  if (sede && sede.hp < BUILDINGS.sede.hp * 0.25) l.push('pelo');
  return l;
}
/** El título que te llevás, como en las tablas de puntaje de antes: según el puntaje, y propio de cada bando. */
const TITULOS: Record<BloqueId, string[]> = {
  mercado: ['Changarín', 'Vendedor ambulante', 'Almacenero de barrio', 'Comerciante respetable', 'Fabricante', 'Capitán de industria', 'Magnate', 'Leyenda del Mercado'],
  comuna: ['Vecino nuevo', 'Voz en la asamblea', 'Delegado de cuadra', 'Tesorero de la cooperativa', 'Referente del barrio', 'Vocero de la Comuna', 'Conciencia del Valle', 'Leyenda de la Comuna'],
};
const PISOS = [0, 1500, 2500, 3500, 5000, 7000, 9500, 13000];
export const titulo = (b: BloqueId, puntos: number) => TITULOS[b][PISOS.filter((x) => puntos >= x).length - 1] ?? TITULOS[b][0];

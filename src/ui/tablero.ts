/** Quién va ganando: el tablero chico de la partida y el detalle por rubro. */
import { CIVS } from '../sim/data';
import type { State } from '../sim/types';
import { avanceIdea, conIdeas, IDEAS, llevaHecho, obraFinal, puntos, textoIdea, type Puntos } from '../sim/victoria';
import { COLOR_CSS } from '../iso/escena';
import { h, reloj } from './dom';
import { emblema, icono, type Icono } from './iconos';

const num = (n: number) => n.toLocaleString('es-AR');
const porciento = (s: State, p: number) => Math.floor(avanceIdea(s, p) * 100);
/** Lo que falta de la cuenta final, si está corriendo. */
export const cuentaFinal = (s: State, p: number) => { const f = s.players[p].idea?.falta; return f === null || f === undefined ? null : f; };
export const lider = (s: State): number => { const a = puntos(s, 0).total, b = puntos(s, 1).total; return a === b ? -1 : a > b ? 0 : 1; };

/** Dos renglones, el que va arriba primero: avance hacia su victoria y puntaje. */
export function filasTablero(s: State, mirando: boolean) {
  const ideas = conIdeas(s), t = [0, 1].map((p) => puntos(s, p).total), orden = t[1] > t[0] ? [1, 0] : [0, 1];
  const clave = orden.map((p) => [p, t[p], porciento(s, p), Math.ceil((cuentaFinal(s, p) ?? -10) / 10)].join()).join('|');
  const nombre = (p: number) => (mirando ? CIVS[s.players[p].civ].corto : p ? 'Rival' : 'Vos');
  return { clave, hacer: () => orden.map((p, i) => {
    const f = cuentaFinal(s, p), va = ideas ? porciento(s, p) : Math.round((100 * t[p]) / Math.max(1, t[0] + t[1]));
    return h('span', { class: `renglon ${f !== null ? 'gana' : ''}`, style: `--c:${COLOR_CSS[p]}` },
      h('i', { class: 'punto' }, i ? '' : t[0] !== t[1] ? '★' : ''), h('span', { class: 'quien' }, nombre(p)), h('b', {}, num(t[p])),
      h('span', { class: 'riel' }, h('i', { style: `width:${va}%` })), h('small', {}, f !== null ? reloj(f) : ideas ? `${va}%` : ''));
  }) };
}

const RUBROS: [keyof Puntos, string, Icono, string][] = [
  ['economia', 'Economía', 'metal', 'Lo que juntaste'], ['ejercito', 'Ejército', 'ejercito', 'Tropas, derrotados y edificios destruidos'],
  ['tecnologia', 'Tecnología', 'era', 'Eras y mejoras'], ['pueblo', 'Pueblo', 'poblacion', 'Gente y edificios en pie'],
  ['influencia', 'Influencia', 'reunion', 'Cuánto avanzaste hacia la victoria de tu facción, y los sellos del rey que tenés'],
];
/** Puntaje por rubro, con una barra por bando: se ve de un vistazo dónde se saca ventaja. */
export function tablaPuntos(s: State, n: [string, string]) {
  // En solo conquista nadie avanza hacia su idea: ese renglón no va.
  const rubros = RUBROS.filter(([k]) => k !== 'influencia' || conIdeas(s) || !!s.sellos?.length);
  const P = [puntos(s, 0), puntos(s, 1)], tope = Math.max(1, ...rubros.flatMap(([k]) => [P[0][k], P[1][k]]));
  return h('div', { class: 'puntos' },
    h('div', { class: 'fila-p cab' }, h('span', {}, 'Puntaje'), ...[0, 1].map((p) => h('b', { style: `color:${COLOR_CSS[p]}` }, n[p], ' ', h('em', {}, num(P[p].total))))),
    ...rubros.map(([k, t, i, que]) => h('div', { class: 'fila-p', title: que }, h('span', {}, icono(i), t), ...[0, 1].map((p) => h('span', { class: `barra-p ${P[p][k] > P[1 - p][k] ? 'mas' : ''}`, style: `--c:${COLOR_CSS[p]}` }, h('i', { style: `width:${Math.round((P[p][k] / tope) * 70)}%` }), num(P[p][k]))))));
}

/** El camino de cada bando a su victoria: qué tiene que hacer, cuánto lleva y cómo frenarlo. */
export function caminos(s: State, mirando: boolean) {
  if (!conIdeas(s)) return h('p', { class: 'nota' }, 'Partida de solo conquista: gana quien destruye la Sede rival.');
  return h('div', { class: 'dos caminos' }, ...[0, 1].map((p) => {
    const c = s.players[p].civ, I = IDEAS[c], va = Math.min(I.meta, llevaHecho(s, p)), f = cuentaFinal(s, p), mio = !mirando && p === 0;
    const dato = c === 'demanda' ? `${reloj(va * 10)} de ${reloj(I.meta * 10)}` : c === 'vanguardia' ? `${reloj(va * 10)} de ${reloj(I.meta * 10)}` : `${num(Math.floor(va))} de ${num(I.meta)}${c === 'propiedad' ? '%' : ''}`;
    return h('div', { class: 'camino', style: `--c:${COLOR_CSS[p]}` }, emblema(c, '', COLOR_CSS[p]),
      h('div', {}, h('b', {}, mirando ? CIVS[c].corto : mio ? 'Tu objetivo' : 'El rival', `: ${I.nombre}`), h('p', {}, textoIdea(c)),
        h('div', { class: 'riel' }, h('i', { style: `width:${porciento(s, p)}%` })),
        h('small', {}, f !== null ? `${I.art === 'el' ? 'El' : 'La'} ${I.obra} está en pie: gana en ${reloj(f)}.` : s.tick < (s.players[p].idea?.espera ?? 0) && avanceIdea(s, p) >= 1 ? `Se la frenaron: puede volver a levantarla en ${reloj(s.players[p].idea!.espera - s.tick)}.` : dato, !mio && !mirando && h('em', {}, ` Para frenarlo: ${I.frena}`))));
  }));
}
export const obraDe = (s: State): { p: number; falta: number; x: number; y: number } | null => {
  // Si hay dos, importa la que termina antes.
  const v = [0, 1].flatMap((p) => { const f = cuentaFinal(s, p), o = obraFinal(s, p); return f !== null && o ? [{ p, falta: f, x: o.x + 1.5, y: o.y + 1.5 }] : []; });
  return v.sort((a, b) => a.falta - b.falta)[0] ?? null;
};

/** Menús y pantallas fuera de la partida. */
import { CIV_IDS, CIVS, DT, RESOURCES, type CivId, type Res } from '../sim/data';
import { popUsed } from '../sim/state';
import type { Player, State } from '../sim/types';
import { h } from './dom';

export interface Options { volume: number; speed: number }
export interface Setup { civ: CivId; rival: CivId; level: NonNullable<Player['bot']>; favorite: Res }

export const RES_NAME: Record<Res, string> = { comida: 'Comida', materiales: 'Materiales', metal: 'Metal' };
const LEVELS: [NonNullable<Player['bot']>, string][] = [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']];

export const screen = (...children: (Node | null | false)[]) => h('div', { class: 'pantalla' }, h('div', { class: 'caja' }, ...children));
export const button = (text: string, onclick: () => void, cls = '') => h('button', { class: cls, onclick }, text);

export function menu(o: { canContinue: boolean; ios: boolean; play(): void; resume(): void; tutorial(): void; civs(): void; options(): void; sample(): void; install(): void }) {
  return screen(
    h('h1', {}, 'Mercado y Comuna'),
    h('p', { class: 'sub' }, 'Cuatro ideas sobre cómo organizar el trabajo, en el campo de batalla.'),
    h('div', { class: 'columna' },
      o.canContinue && button('Continuar partida', o.resume, 'principal'),
      button('Jugar', o.play, o.canContinue ? '' : 'principal'),
      button('Muestra gráfica nueva', o.sample),
      button('Tutorial', o.tutorial),
      button('Civilizaciones', o.civs),
      button('Opciones', o.options),
      o.ios && button('Cómo instalarlo en el iPhone', o.install)),
  );
}

export function civCard(id: CivId) {
  const c = CIVS[id];
  return h('div', { class: 'ficha', style: `border-color:${c.color}` },
    h('h3', {}, c.nombre),
    h('p', { class: 'base' }, c.base),
    h('p', {}, h('b', {}, 'Ventaja: '), c.plus),
    h('p', {}, h('b', {}, 'Desventaja: '), c.minus),
    h('p', { class: 'nota' }, c.ficha));
}

export const civsScreen = (back: () => void) =>
  screen(h('h2', {}, 'Civilizaciones'), h('div', { class: 'fichas' }, ...CIV_IDS.map(civCard)), button('Volver', back));

export function setupScreen(initial: Setup, start: (s: Setup) => void, back: () => void) {
  const s = { ...initial };
  const root = h('div', { class: 'pantalla' });
  const choices = <T extends string>(title: string, items: [T, string][], value: T, set: (v: T) => void) =>
    h('div', { class: 'grupo titulada' }, h('span', {}, title),
      h('div', { class: 'fila' }, ...items.map(([v, label]) => button(label, () => { set(v); render(); }, v === value ? 'elegido' : ''))));
  const civs = CIV_IDS.map((id) => [id, CIVS[id].nombre] as [CivId, string]);
  const render = () => {
    const c = CIVS[s.civ];
    const scroll = root.firstElementChild?.scrollTop ?? 0;
    root.replaceChildren(h('div', { class: 'caja nueva' },
      h('h2', {}, 'Nueva partida'),
      choices('Tu civilización', civs, s.civ, (v) => { s.civ = v; }),
      h('p', { class: 'resumen' }, `${c.plus} ${c.minus}`),
      s.civ === 'liga' ? choices('Tu especialidad', RESOURCES.map((r) => [r, RES_NAME[r]] as [Res, string]), s.favorite, (v) => { s.favorite = v; }) : null,
      choices('Rival', civs, s.rival, (v) => { s.rival = v; }),
      choices('Dificultad', LEVELS, s.level, (v) => { s.level = v; }),
      h('div', { class: 'fila pie' }, button('Volver', back), button('Empezar', () => start(s), 'principal'))));
    root.firstElementChild!.scrollTop = scroll;
  };
  render();
  return root;
}

export function optionsScreen(o: Options, change: () => void, back: () => void) {
  const slider = (label: string, min: number, max: number, step: number, value: number, set: (v: number) => void, fmt: (v: number) => string) => {
    const out = h('b', {}, fmt(value));
    const input = h('input', { type: 'range', min, max, step, value });
    input.addEventListener('input', () => { set(Number(input.value)); out.textContent = fmt(Number(input.value)); change(); });
    return h('label', { class: 'grupo' }, h('span', {}, `${label}: `, out), input);
  };
  return screen(h('h2', {}, 'Opciones'),
    slider('Volumen', 0, 1, 0.1, o.volume, (v) => { o.volume = v; }, (v) => `${Math.round(v * 100)}%`),
    slider('Velocidad del juego', 0.5, 2, 0.25, o.speed, (v) => { o.speed = v; }, (v) => `${v}×`),
    button('Volver', back));
}

export const installScreen = (back: () => void) => screen(
  h('h2', {}, 'Instalar en el iPhone'),
  h('ol', {},
    h('li', {}, 'Abrí esta página en Safari.'),
    h('li', {}, 'Tocá el botón Compartir (el cuadrado con una flecha hacia arriba).'),
    h('li', {}, 'Elegí “Agregar a inicio” y confirmá.'),
    h('li', {}, 'Abrí el juego desde el ícono nuevo. Después de la primera vez anda sin internet.')),
  h('p', { class: 'nota' }, 'Instalalo antes de empezar a jugar: la app instalada no comparte la partida guardada con Safari.'),
  button('Entendido', back, 'principal'));

export function endScreen(s: State, again: () => void, back: () => void) {
  const won = s.winner === 0;
  const secs = Math.floor(s.tick * DT);
  const reason = s.endReason === 'rendicion' ? 'Te rendiste.' : s.endReason === 'tiempo'
    ? 'Se cumplieron los 40 minutos: ganó la Sede con más vida.' : won ? 'Destruiste la Sede rival.' : 'Perdiste la Sede.';
  const row = (label: string, a: number, b: number) => h('tr', {}, h('td', {}, label), h('td', {}, String(Math.round(a))), h('td', {}, String(Math.round(b))));
  const [a, b] = s.players.map((p) => p.stats);
  return screen(
    h('h1', {}, won ? '¡Ganaste!' : 'Perdiste'),
    h('p', { class: 'sub' }, `${reason} Duración: ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}.`),
    h('table', {},
      h('tr', {}, h('th', {}, ''), h('th', {}, 'Vos'), h('th', {}, 'Rival')),
      row('Recursos recolectados', a.gathered, b.gathered),
      row('Unidades entrenadas', a.trained, b.trained),
      row('Unidades derrotadas', a.killed, b.killed),
      row('Unidades perdidas', a.lost, b.lost),
      row('Edificios construidos', a.built, b.built),
      row('Edificios destruidos', a.razed, b.razed),
      row('Población al final', popUsed(s, 0), popUsed(s, 1))),
    h('div', { class: 'fila' }, button('Menú', back), button('Otra partida', again, 'principal')));
}

/** Menús y pantallas fuera de la partida. */
import { COLOR_CSS } from '../iso/escena';
import { BUILDINGS, CIV_IDS, CIVS, RESOURCES, RULES, UNITS, type BuildingType, type CivId, type Cost, type MapKind, type MapSize, type Res, type UnitType, type Upgrade } from '../sim/data';
import { popUsed } from '../sim/state';
import type { Player, State } from '../sim/types';
import { h, reloj } from './dom';
import { grafico } from './grafico';
import { costo } from './hud';
import { icono, retrato, type Icono } from './iconos';

export interface Options { efectos: number; musica: number; speed: number; escala: number; barras: boolean; bordes: boolean }
export type Nivel = NonNullable<Player['bot']>;
export interface Setup { mirar: boolean; civ: CivId; rival: CivId; nivelA: Nivel; level: Nivel; favorite: Res; favoriteB: Res; kind: MapKind; size: MapSize; semilla: string }

export const RES_NAME: Record<Res, string> = { comida: 'Comida', materiales: 'Madera', metal: 'Metal', piedra: 'Piedra' };
export const NIVELES: [Nivel, string][] = [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']];

type Hijo = Node | string | null | false | undefined;
export const screen = (...children: Hijo[]) => h('div', { class: 'pantalla' }, h('div', { class: 'caja' }, ...children));
export const button = (text: string | Node, onclick: () => void, cls = '') => h('button', { class: cls, onclick }, text);

export function menu(o: { canContinue: boolean; ios: boolean; pc: boolean; play(): void; observe(): void; resume(): void; tutorial(): void; civs(): void; options(): void; install(): void; quit(): void }) {
  return h('div', { class: 'pantalla portada' }, h('div', { class: 'caja' },
    h('h1', {}, 'Mercado y Comuna'),
    h('p', { class: 'sub' }, 'Cuatro ideas sobre cómo organizar el trabajo, en el campo de batalla.'),
    h('div', { class: 'columna' },
      o.canContinue && button('Continuar partida', o.resume, 'principal'),
      button('Jugar', o.play, o.canContinue ? '' : 'principal'),
      button('Observar', o.observe),
      button('Tutorial', o.tutorial),
      button('Civilizaciones', o.civs),
      button('Opciones', o.options),
      o.ios && button('Instalar en el iPhone', o.install),
      o.pc && button('Salir', o.quit))));
}

export function setupScreen(initial: Setup, start: (s: Setup) => void, back: () => void) {
  const s = { ...initial }, root = h('div', { class: 'pantalla' });
  const choices = <T extends string>(title: string, items: [T, string][], value: T, set: (v: T) => void) =>
    h('div', { class: 'grupo' }, h('span', {}, title), h('div', { class: 'juntos ancho' }, ...items.map(([v, label]) => h('button', { class: v === value ? 'elegido' : '', 'aria-pressed': String(v === value), onclick: () => { set(v); render(); } }, label))));
  const bando = (p: 0 | 1) => {
    const civ = p ? s.rival : s.civ, bot = p === 1 || s.mirar;
    return h('div', { class: 'bando-caja', style: `--c:${COLOR_CSS[p]}` },
      h('h3', {}, s.mirar ? (p ? 'Bando rojo' : 'Bando azul') : p ? 'Rival' : 'Vos'),
      h('div', { class: 'cuatro' }, ...CIV_IDS.map((id) => h('button', { class: id === civ ? 'elegido' : '', 'aria-pressed': String(id === civ), onclick: () => { if (p) s.rival = id; else s.civ = id; render(); } }, CIVS[id].nombre))),
      h('p', { class: 'resumen' }, h('b', {}, 'A favor: '), CIVS[civ].plus, ' ', h('b', {}, 'En contra: '), CIVS[civ].minus),
      civ === 'liga' && choices('Especialidad', RESOURCES.map((r) => [r, RES_NAME[r]] as [Res, string]), p ? s.favoriteB : s.favorite, (v) => { if (p) s.favoriteB = v; else s.favorite = v; }),
      bot && choices('Dificultad', NIVELES, p ? s.level : s.nivelA, (v) => { if (p) s.level = v; else s.nivelA = v; }));
  };
  const semilla = h('input', { type: 'text', inputmode: 'numeric', maxlength: 9, placeholder: 'al azar', 'aria-label': 'Semilla del mapa', value: s.semilla });
  semilla.addEventListener('input', () => { s.semilla = semilla.value = semilla.value.replace(/\D/g, ''); });
  const render = () => {
    const scroll = root.firstElementChild?.scrollTop ?? 0;
    root.replaceChildren(h('div', { class: 'caja nueva' },
      h('div', { class: 'juntos pestañas' }, button('Jugar', () => { s.mirar = false; render(); }, s.mirar ? '' : 'elegido'), button('Observar dos bots', () => { s.mirar = true; render(); }, s.mirar ? 'elegido' : '')),
      h('div', { class: 'dos' }, bando(0), bando(1)),
      h('div', { class: 'dos' },
        choices('Mapa', Object.entries(RULES.kinds) as [MapKind, string][], s.kind, (v) => { s.kind = v; }),
        h('div', { class: 'dos' }, choices('Tamaño', (['chico', 'grande'] as MapSize[]).map((k) => [k, RULES.maps[k].nombre] as [MapSize, string]), s.size, (v) => { s.size = v; }),
          h('div', { class: 'grupo' }, h('span', {}, 'Número de mapa'), semilla))),
      h('div', { class: 'fila pie' }, button('Volver', back), button(s.mirar ? 'Mirar la partida' : 'Empezar', () => start(s), 'principal'))));
    root.firstElementChild!.scrollTop = scroll;
  };
  render();
  return root;
}

// ---------- civilizaciones y árbol ----------
export function civsScreen(back: () => void, inicial: CivId = 'talleres') {
  const root = h('div', { class: 'pantalla' });
  const render = (civ: CivId) => {
    const c = CIVS[civ], detalle = h('div', { class: 'detalle' }, h('p', {}, 'Tocá un dibujo para ver qué hace.'));
    const ver = (nombre: string, cost: Cost, desc: string) => { detalle.replaceChildren(h('b', {}, nombre), costo(cost), h('p', {}, desc)); };
    const pieza = (img: Node, nombre: string, cost: Cost, desc: string, propia = false) => h('button', { class: `pieza ${propia ? 'propia' : ''}`, onclick: () => ver(nombre, cost, desc) }, img, h('span', {}, nombre));
    const foto = (t: UnitType | BuildingType, era: number) => h('img', { src: retrato(t, 0, era), alt: '' });
    const eras = RULES.eras.map((e, i) => {
      const n = i + 1;
      return h('div', { class: 'era-col' }, h('h3', {}, `${n}. ${e.nombre}`), e.cost ? costo(e.cost) : h('span', { class: 'costo' }, 'Desde el principio'),
        h('div', { class: 'piezas' },
          ...(Object.entries(BUILDINGS) as [BuildingType, typeof BUILDINGS[BuildingType]][]).filter(([, d]) => d.era === n && (!d.civ || d.civ === civ)).map(([t, d]) => pieza(foto(t, n), d.nombre, d.cost, d.desc, !!d.civ)),
          ...(Object.entries(UNITS) as [UnitType, typeof UNITS[UnitType]][]).filter(([t, d]) => d.era === n && (t !== 'caravana' || civ === 'liga')).map(([t, d]) => pieza(foto(t, n), d.nombre, d.cost, `${d.desc} Vida ${d.hp}, ataque ${d.dmg}.`, t === 'caravana')),
          ...(Object.entries(RULES.upgrades) as [Upgrade, typeof RULES.upgrades[Upgrade]][]).filter(([, d]) => d.era === n).map(([t, d]) => pieza(icono(t as Icono, 'ico grande'), d.nombre, d.cost, `${d.desc} Se investiga en el Taller.`))));
    });
    root.replaceChildren(h('div', { class: 'caja arbol' },
      h('div', { class: 'juntos pestañas' }, ...CIV_IDS.map((id) => button(CIVS[id].nombre, () => render(id), id === civ ? 'elegido' : ''))),
      h('div', { class: 'ficha', style: `border-color:${c.color}` }, h('p', { class: 'base' }, c.base), h('p', {}, h('b', {}, 'A favor: '), c.plus, ' ', h('b', {}, 'En contra: '), c.minus), h('p', { class: 'nota' }, c.ficha)),
      h('div', { class: 'eras' }, ...eras), h('div', { class: 'pie' }, detalle, button('Volver', back, 'principal'))));
  };
  render(inicial);
  return root;
}

export function optionsScreen(o: Options, pc: boolean, change: () => void, back: () => void) {
  const slider = (label: string, min: number, max: number, step: number, value: number, set: (v: number) => void, fmt: (v: number) => string) => {
    const out = h('b', {}, fmt(value)), input = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
    input.addEventListener('input', () => { set(Number(input.value)); out.textContent = fmt(Number(input.value)); change(); });
    return h('label', { class: 'grupo' }, h('span', {}, `${label}: `, out), input);
  };
  const llave = (label: string, k: 'barras' | 'bordes') => { const b = h('button', { class: 'llave', role: 'switch', onclick: () => { o[k] = !o[k]; pinta(); change(); } }); const pinta = () => { b.textContent = `${label}: ${o[k] ? 'sí' : 'no'}`; b.classList.toggle('elegido', o[k]); b.setAttribute('aria-checked', String(o[k])); }; pinta(); return b; };
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return screen(h('h2', {}, 'Opciones'),
    h('div', { class: 'dos' },
      slider('Efectos', 0, 1, 0.1, o.efectos, (v) => { o.efectos = v; }, pct), slider('Música y ambiente', 0, 1, 0.1, o.musica, (v) => { o.musica = v; }, pct),
      slider('Velocidad del juego', 0.5, 2, 0.25, o.speed, (v) => { o.speed = v; }, (v) => `${String(v).replace('.', ',')}×`), slider('Tamaño de la interfaz', pc ? 0.8 : 1, 1.4, 0.1, o.escala, (v) => { o.escala = v; }, pct)),
    h('div', { class: 'fila' }, llave('Barras de vida siempre visibles', 'barras'), pc && llave('Mover la cámara con los bordes', 'bordes')),
    pc && h('p', { class: 'nota' }, 'Clic izquierdo elige, derecho ordena. Flechas o botón del medio: cámara. Rueda: acercar. Q a B: botones del panel. Ctrl + 1 a 9: armar grupo. Punto: trabajador inactivo. Coma: ejército. H: Sede. Espacio: último aviso. Escape: cancelar o pausa.'),
    button('Volver', back, 'principal'));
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

export const nombres = (s: State, mirando: boolean): [string, string] => (mirando || s.players[0].civ !== s.players[1].civ ? [0, 1].map((p) => CIVS[s.players[p].civ].nombre + (s.players[0].civ === s.players[1].civ ? (p ? ' (rojo)' : ' (azul)') : '')) as [string, string] : ['Vos', 'Rival']);

export function statsTable(s: State, n: [string, string]) {
  const [a, b] = s.players.map((p) => p.stats);
  const row = (label: string, x: number, y: number) => h('tr', {}, h('td', {}, label), h('td', {}, String(Math.round(x))), h('td', {}, String(Math.round(y))));
  return h('table', {},
    h('tr', {}, h('th', {}, ''), ...n.map((t, p) => h('th', { style: `color:${COLOR_CSS[p]}` }, t))),
    row('Recursos recolectados', a.gathered, b.gathered), row('Unidades entrenadas', a.trained, b.trained), row('Unidades derrotadas', a.killed, b.killed), row('Unidades perdidas', a.lost, b.lost),
    row('Edificios construidos', a.built, b.built), row('Edificios destruidos', a.razed, b.razed), row('Población', popUsed(s, 0), popUsed(s, 1)));
}

export function endScreen(s: State, mirando: boolean, again: () => void, back: () => void) {
  const won = s.winner === 0, n = nombres(s, mirando), g = n[s.winner ?? 0];
  const reason = s.endReason === 'rendicion' ? 'Te rendiste.' : s.endReason === 'tiempo' ? 'Se cumplieron los 40 minutos: ganó la Sede con más vida.' : mirando ? 'Destruyó la Sede rival.' : won ? 'Destruiste la Sede rival.' : 'Perdiste la Sede.';
  return h('div', { class: 'pantalla' }, h('div', { class: 'caja fin' },
    h('h1', {}, mirando ? `Victoria de ${g}` : won ? '¡Ganaste!' : 'Perdiste'),
    h('p', { class: 'sub' }, `${reason} Duración: ${reloj(s.tick)}.`),
    h('div', { class: 'dos' }, grafico(s, n), statsTable(s, n)),
    h('div', { class: 'fila pie' }, button('Menú', back), button(mirando ? 'Otra vez' : 'Otra partida', again, 'principal'))));
}

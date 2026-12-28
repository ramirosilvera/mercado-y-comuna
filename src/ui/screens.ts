/** Menús y pantallas fuera de la partida. */
import { SUCESOS } from '../sim/sucesos';
import { COLOR_CSS, GEMELO } from '../iso/escena';
import { bloqueDe, BUILDINGS, CIV_IDS, CIVS, HISTORIA, MAPAS, RESOURCES, RULES, SIZE, UNITS, useSize, type BloqueId, type BuildingType, type CivId, type Cost, type MapKind, type MapSize, type Res, type UnitType, type Upgrade } from '../sim/data';
import { RASGOS } from '../sim/rasgos';
import { popUsed } from '../sim/state';
import type { Player, Stance, State } from '../sim/types';
import { conIdeas, IDEAS, puntos, textoIdea } from '../sim/victoria';
import { LOGRO_IDS, titulo } from '../logros';
import { GOLPE_IDS, GOLPES } from '../sim/pensadores';
import { medallon } from './pensadores';
import { generateMap } from '../sim/map';
import { h, reloj } from './dom';
import { grafico } from './grafico';
import { caminos, tablaPuntos } from './tablero';
import { costo } from './hud';
import NOVEDADES from '../../data/novedades.json';
import { emblema, icono, retrato, type Icono } from './iconos';

import type { Calidad } from '../iso/gl';
/** Cuánto explica el juego mientras se juega. */
export type Explica = 'no' | 'breves' | 'completas';
export interface Options { sonido: boolean; efectos: number; musica: number; voces: number; rival: boolean; explicaciones: Explica; speed: number; escala: number; barras: boolean; /** con qué actitud nacen las tropas */ actitud: Stance; bordes: boolean; /** velocidad con que se corre el mapa */ camara: number; calidad: Calidad }
export type Nivel = NonNullable<Player['bot']>;
export interface Setup { mirar: boolean; civ: CivId; rival: CivId; nivelA: Nivel; level: Nivel; favorite: Res; favoriteB: Res; kind: MapKind; size: MapSize; semilla: string; reglas: NonNullable<State['reglas']>; sucesos: boolean }

export const RES_NAME: Record<Res, string> = { comida: 'Comida', materiales: 'Madera', metal: 'Metal', piedra: 'Piedra' };
export const NIVELES: [Nivel, string][] = [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']];

type Hijo = Node | string | null | false | undefined;
export const screen = (...children: Hijo[]) => h('div', { class: 'pantalla' }, h('div', { class: 'caja' }, ...children));
export const button = (text: string | Node, onclick: () => void, cls = '') => h('button', { class: cls, onclick }, text);

// ---------- facciones ----------
const BLOQUES = Object.keys(HISTORIA.bloques) as BloqueId[];
const ICONO_BLOQUE: Record<BloqueId, Icono> = { mercado: 'capital', comuna: 'comun' };
/** Cartelito que dice de qué lado está: capitalista o comunista. */
export const chapa = (b: BloqueId, plural = false) => h('span', { class: `chapa ${b}` }, icono(ICONO_BLOQUE[b]), HISTORIA.bloques[b][plural ? 'etiqueta' : 'uno']);
const dato = (clase: string, titulo: string, texto: string) => h('p', { class: `dato ${clase}` }, h('b', {}, titulo), ' ', texto);
const medidas = (c: CivId) => h('div', { class: 'medidas' }, ...Object.entries(CIVS[c].medidas).map(([k, n]) => h('div', { title: `${k}: ${n} de 5` }, h('span', {}, k), h('i', { style: `--n:${n}`, role: 'img', 'aria-label': `${n} de 5` }))));

/** Qué tiene que lograr la facción para ganar sin derribar la Sede. */
const gana = (c: CivId, detalle = false) => h('p', { class: 'dato gana' }, h('b', {}, 'Gana si:'), ` ${textoIdea(c)}`, detalle && ` Entonces se levanta su ${IDEAS[c].obra} y, si aguanta ${IDEAS.cuenta / 60} minutos, gana. Para frenarla: ${IDEAS[c].frena}`);
const laIdea = (c: CivId) => h('p', { class: 'idea' }, h('b', {}, `Idea de ${CIVS[c].autor}: `), CIVS[c].idea);

/** Lo mínimo para jugar con una facción: se ve al tocar el emblema durante la partida. */
export function fichaCorta(c: CivId) {
  const C = CIVS[c], b = HISTORIA.bloques[bloqueDe(c)];
  return h('div', {}, h('div', { class: 'titulo-f' }, emblema(c), h('div', {}, h('b', {}, C.nombre), chapa(bloqueDe(c)))), laIdea(c), gana(c),
    dato('truco', 'Tu truco:', C.truco), dato('debil', 'Cuidado:', C.debil), dato('', `${b.rasgo}:`, b.regla));
}

/** Presentación al empezar: quién es quién. Se va sola. */
/** El mapa en chico, girado como se ve al jugar. Con la semilla puesta, es el que va a tocar. */
const COLOR_SUELO = ['#7f9148', '#34688a', '#84807a', '#ce4e5c', '#2c4a28', '#f0b83e', '#d8d0ba'], hechas = new Map<string, HTMLCanvasElement>();
export function miniatura(kind: MapKind, seed = 7): HTMLCanvasElement {
  const k = `${kind}:${seed}`, previa = hechas.get(k); if (previa) return previa;
  const antes = SIZE; useSize(RULES.maps.chico.size); const m = generateMap(seed, kind), n = SIZE; useSize(antes);
  const c = h('canvas', { class: 'miniatura', width: String(n * 4), height: String(n * 2), 'aria-hidden': 'true' }), g = c.getContext('2d')!;
  g.setTransform(2, 1, -2, 1, n * 2, 0);
  m.tiles.forEach((t, i) => { g.fillStyle = COLOR_SUELO[t]; g.fillRect(i % n, (i / n) | 0, 1.06, 1.06); });
  m.starts.forEach((p, i) => { g.fillStyle = COLOR_CSS[i]; g.fillRect(p.x - 2, p.y - 2, 4, 4); });
  if (hechas.size > 60) hechas.clear();
  hechas.set(k, c); return c;
}
/** Qué tiene el terreno y a quién le conviene: siempre a la vista, nunca escondido. */
export const sobreMapa = (k: MapKind) => { const m = MAPAS[k]; return h('div', { class: 'sobre-mapa' }, h('p', {}, h('b', {}, `${m.nombre}. `), m.terreno), m.favorece
  ? h('p', { class: 'favorece', style: `--c:${CIVS[m.favorece].color}` }, emblema(m.favorece, 'mini-e'), h('span', {}, h('b', {}, `Le conviene un poco a ${CIVS[m.favorece].nombre}. `), `${m.porque} `, h('b', {}, 'Para frenarla: '), m.freno))
  : h('p', { class: 'favorece' }, 'No le conviene a ninguna facción en especial.'),
  m.sucesos && h('p', { class: 'favorece' }, h('span', {}, h('b', {}, 'Puede pasar: '), m.sucesos.map((q) => SUCESOS[q].nombre.toLowerCase()).join(', '), '. Se avisa 30 segundos antes y les toca igual a los dos.'))); };
const elegirMapa = (en: MapKind, seed: number | undefined, set: (k: MapKind) => void) => h('div', { class: 'grupo' }, h('span', {}, 'Mapa'),
  h('div', { class: 'mapas' }, ...(Object.keys(MAPAS) as MapKind[]).map((k) => { const m = MAPAS[k]; return h('button', { class: `mapa ${k === en ? 'elegida' : ''}`, 'aria-pressed': String(k === en), 'aria-label': m.nombre, onclick: () => set(k) }, copia(miniatura(k, seed)), h('span', {}, m.favorece && emblema(m.favorece, 'mini-e'), m.nombre)); })), sobreMapa(en));
/** Un lienzo no puede estar en dos lugares a la vez. */
const copia = (c: HTMLCanvasElement) => { const d = c.cloneNode() as HTMLCanvasElement; d.getContext('2d')!.drawImage(c, 0, 0); return d; };
export const miniaturaDe = (k: MapKind, seed?: number) => copia(miniatura(k, seed));
/** Lo que una facción aprovecha del terreno. */
const enElTerreno = (c: CivId) => { const t = (CIVS[c] as { suelo?: { texto: string } }).suelo; return t && dato('truco', 'En el terreno:', t.texto); };

export function presentacion(s: State, mirando: boolean) {
  const lado = (p: number) => { const c = s.players[p].civ, C = CIVS[c]; return h('div', { class: 'contra', style: `--c:${COLOR_CSS[p]}` }, emblema(c, 'gigante', COLOR_CSS[p]), h('div', {}, h('small', {}, mirando ? '' : p ? 'Rival' : 'Vos'), h('h3', {}, C.nombre), chapa(bloqueDe(c)), conIdeas(s) ? gana(c) : laIdea(c))); };
  return h('div', { class: 'presentacion' }, h('div', { class: 'duelo' }, lado(0), h('b', { class: 'vs' }, 'contra'), lado(1)), h('p', { class: 'dato' }, h('b', {}, 'Terreno: '), `${MAPAS[s.kind].nombre}.`, MAPAS[s.kind].favorece && ` Le conviene un poco a ${CIVS[MAPAS[s.kind].favorece!].nombre}.`), !mirando && dato('truco', 'Tu truco:', CIVS[s.players[0].civ].truco));
}

/** El nombre del juego, como se ve en la portada. */
/** La guarda griega, como dibujo de línea igual que los íconos: con imágenes o máscaras de fondo, el emulador de Android se caía. */
const GUARDA = (() => {
  const N = 26, tramo = (i: number) => `M${i * 24} 11h21V2h-15v6h9V5h-5M${i * 24 + 21} 11h3`, g = new Map<number, string>();
  for (let i = 0; i < N; i++) { const o = Math.min(1, (Math.min(i, N - 1 - i) + 1) / 5); g.set(o, (g.get(o) ?? '') + tramo(i)); }
  return `<svg viewBox="0 0 ${N * 24} 12" preserveAspectRatio="none">${[...g].map(([o, d]) => `<path d="${d}" fill="none" stroke="#e6bd5c" stroke-width="1.6" stroke-opacity="${o}"/>`).join('')}</svg>`;
})();
const guarda = (donde: 'arriba' | 'abajo') => { const e = h('i', { class: `guarda ${donde}`, 'aria-hidden': 'true' }); e.innerHTML = GUARDA; return e; };
export const TITULO = () => h('div', { class: 'friso' }, guarda('arriba'), guarda('abajo'),
  h('span', { class: 'dios mercado', 'aria-hidden': 'true' }, icono('talleres')),
  h('h1', { 'aria-label': 'Age of Ideology: Lucha de clases' }, 'Age of Ideology', h('small', {}, 'Lucha de clases')),
  h('span', { class: 'dios comuna', 'aria-hidden': 'true' }, icono('comuna')));
export function menu(o: { canContinue: boolean; marcador?: { mercado: number; comuna: number }; web: boolean; pc: boolean; version: string; hechos: number; capitulos: number; nueva: boolean; novedades(): void; guardadas: number; verGuardadas(): void; play(): void; observe(): void; resume(): void; tutorial(): void; campana(): void; civs(): void; options(): void; install(): void; quit(): void; sonido: Node; logros(): void; tieneLogros: number }) {
  return h('div', { class: 'pantalla portada' }, h('div', { class: 'caja' },
    TITULO(),
    h('p', { class: 'lema' }, 'La discusión de siempre. Ahora con lanceros.'),
    h('p', { class: 'sub' }, 'Cinco facciones capitalistas contra cinco comunistas.', h('span', { class: 'de-mas' }, ' Murió el rey y el Valle no tiene dueño.')),
    o.marcador && o.marcador.mercado + o.marcador.comuna > 0 && h('p', { class: 'marca-discusion' }, 'La discusión va: ', h('b', { class: 'mercado' }, `Mercado ${o.marcador.mercado}`), ' · ', h('b', { class: 'comuna' }, `Comuna ${o.marcador.comuna}`)),
    h('div', { class: 'columna' },
      o.canContinue && button('Continuar partida', o.resume, 'principal'),
      button('Jugar', o.play, o.canContinue ? '' : 'principal'),
      o.guardadas > 0 && button(`Partidas guardadas (${o.guardadas})`, o.verGuardadas),
      h('button', { class: 'con-avance', onclick: o.campana, 'aria-label': 'Campaña' }, h('span', {}, 'Campaña'), h('small', {}, o.nueva && h('b', {}, 'Nuevo'), `${o.hechos} de ${o.capitulos} capítulos`)),
      button('Observar', o.observe),
      button('Tutorial', o.tutorial),
      button('Historia y facciones', o.civs),
      h('button', { class: 'con-avance', onclick: o.logros, 'aria-label': 'Logros' }, h('span', {}, 'Logros'), h('small', {}, `${o.tieneLogros} de ${LOGRO_IDS.length}`)),
      button('Opciones', o.options),
      o.web && button('Instalar en este dispositivo', o.install),
      o.sonido,
      o.pc && button('Salir', o.quit))),
    h('button', { class: 'edicion', onclick: o.novedades, 'aria-label': `Versión ${o.version}. Ver novedades` }, `Versión ${o.version} · Novedades`));
}

/** Las partidas que quedaron a medias al empezar otra. */
export function guardadasScreen(l: { s: State; seguir(): void; borrar(): void }[], volver: () => void) {
  return screen(h('h2', {}, 'Partidas guardadas'), h('p', { class: 'nota' }, 'Al empezar otra partida, la anterior queda acá. Se guardan las tres últimas.'),
    h('div', { class: 'guardadas' }, ...l.map(({ s, seguir, borrar }) => h('div', { class: 'guardada' },
      h('button', { onclick: seguir }, emblema(s.players[0].civ), h('span', { class: 'quienes' }, h('b', {}, `${CIVS[s.players[0].civ].corto} contra ${CIVS[s.players[1].civ].corto}`), h('small', {}, `${s.campana ? 'Campaña · ' : s.revancha ? 'Revancha · ' : ''}${MAPAS[s.kind].nombre} · ${reloj(s.tick)} · era ${RULES.eras[s.players[0].era - 1].nombre}`)), emblema(s.players[1].civ)),
      button('Borrar', borrar, 'no')))),
    h('div', { class: 'fila pie' }, button('Volver', volver, 'principal')));
}

/** Lo que cambió: se muestra sola una vez después de actualizar, y siempre desde el menú. */
/** `ultima`: la tanda que ya vio. Así, al actualizar, se cuenta solo lo que cambió; desde el menú se ven todas. */
export const novedadesDesde = (ultima: string | null) => NOVEDADES.puntos.slice(0, (NOVEDADES.desde as Record<string, number>)[ultima ?? ''] ?? NOVEDADES.puntos.length);
export function novedadesScreen(version: string, volver: () => void, campana: () => void, puntos = NOVEDADES.puntos) {
  return screen(h('h2', {}, NOVEDADES.titulo), h('p', { class: 'nota' }, `Versión ${version}`),
    h('div', { class: 'novedades' }, ...puntos.map(([t, d]) => h('p', {}, h('b', {}, t), h('span', {}, d)))),
    h('div', { class: 'fila pie' }, button('Volver al menú', volver), button('Ver la campaña', campana, 'principal')));
}

export function setupScreen(initial: Setup, start: (s: Setup) => void, back: () => void, elegida?: (c: CivId) => void) {
  const s = { ...initial }, root = h('div', { class: 'pantalla' });
  const choices = <T extends string>(title: string, items: [T, string][], value: T, set: (v: T) => void) =>
    h('div', { class: 'grupo' }, h('span', {}, title), h('div', { class: 'juntos ancho' }, ...items.map(([v, label]) => h('button', { class: v === value ? 'elegido' : '', 'aria-pressed': String(v === value), onclick: () => { set(v); render(); } }, label))));
  const bando = (p: 0 | 1) => {
    const civ = p ? s.rival : s.civ, bot = p === 1 || s.mirar, C = CIVS[civ], color = p && s.civ === s.rival ? GEMELO.css : C.color;
    const tarjeta = (id: CivId) => h('button', { class: `tarjeta ${id === civ ? 'elegida' : ''}`, 'aria-pressed': String(id === civ), 'aria-label': CIVS[id].nombre, style: `--c:${CIVS[id].color}`, onclick: () => { if (p) s.rival = id; else { if (s.rival === id) s.rival = s.civ; s.civ = id; } elegida?.(id); render(); } }, emblema(id), h('span', {}, h('b', {}, CIVS[id].corto), h('small', {}, CIVS[id].estilo)));
    // En pantallas bajas la dificultad va al lado del título: con cuatro filas de tarjetas quedaba abajo de todo.
    const bajo = window.innerHeight <= 430, titulo = h('h3', {}, s.mirar ? (p ? 'Segundo bot' : 'Primer bot') : p ? 'Tu rival' : 'Vos');
    const dificultad = bot && choices('Dificultad', NIVELES, p ? s.level : s.nivelA, (v) => { if (p) s.level = v; else s.nivelA = v; });
    return h('div', { class: 'bando-caja', style: `--c:${color}` },
      bajo ? h('div', { class: 'cabeza-b' }, titulo, dificultad || (s.reglas === 'ideas' ? gana(civ) : h('p', {}, C.truco))) : titulo,
      h('div', { class: 'cuatro' }, ...BLOQUES.map((b) => h('div', { class: 'col-bloque' }, chapa(b, true), ...CIV_IDS.filter((c) => bloqueDe(c) === b).map(tarjeta)))),
      h('div', { class: 'resumen' }, laIdea(civ), h('p', { class: 'lema' }, `«${C.lema}»`), s.reglas === 'ideas' && gana(civ), dato('truco', 'Truco:', C.truco), dato('debil', 'Punto débil:', C.debil)),
      RASGOS[civ].especialidad && choices('Qué recurso rinde más', RESOURCES.map((r) => [r, RES_NAME[r]] as [Res, string]), p ? s.favoriteB : s.favorite, (v) => { if (p) s.favoriteB = v; else s.favorite = v; }),
      !bajo && dificultad);
  };
  const semilla = h('input', { type: 'text', inputmode: 'numeric', maxlength: 9, placeholder: 'al azar', 'aria-label': 'Semilla del mapa', value: s.semilla });
  semilla.addEventListener('input', () => { s.semilla = semilla.value = semilla.value.replace(/\D/g, ''); });
  const render = () => {
    const scroll = root.firstElementChild?.scrollTop ?? 0;
    // En pantallas bajas las pestañas van al pie, para que la dificultad se vea sin deslizar.
    const bajo = window.innerHeight <= 430;
    const modos = () => h('div', { class: 'juntos pestañas' }, button('Jugar', () => { s.mirar = false; render(); }, s.mirar ? '' : 'elegido'), button('Observar dos bots', () => { s.mirar = true; render(); }, s.mirar ? 'elegido' : ''));
    root.replaceChildren(h('div', { class: 'caja nueva' },
      !bajo && modos(),
      h('div', { class: 'dos' }, bando(0), bando(1)),
      elegirMapa(s.kind, s.semilla ? Number(s.semilla) : undefined, (k) => { s.kind = k; render(); }),
      h('div', { class: 'dos' }, choices('Tamaño', (['chico', 'grande'] as MapSize[]).map((k) => [k, RULES.maps[k].nombre] as [MapSize, string]), s.size, (v) => { s.size = v; }),
          h('div', { class: 'grupo' }, h('span', {}, 'Número de mapa'), semilla)),
      choices('Cómo se gana', [['ideas', 'Con las ideas o por conquista'], ['conquista', 'Solo por conquista']], s.reglas, (v) => { s.reglas = v; }),
      choices('Sucesos del Valle', [['si', 'Con sucesos'], ['no', 'Sin sucesos']], s.sucesos ? 'si' : 'no', (v) => { s.sucesos = v === 'si'; }),
      h('div', { class: 'fila pie' }, button('Volver', back), bajo && modos(), button(s.mirar ? 'Mirar la partida' : 'Empezar', () => start(s), 'principal'))));
    root.firstElementChild!.scrollTop = scroll;
  };
  render();
  return root;
}

// ---------- historia, facciones y árbol ----------
type Pestaña = CivId | 'historia';
const conDescuento = (c: Cost, k = 1): Cost => Object.fromEntries(Object.entries(c).map(([r, n]) => [r, Math.round(n * k)]));
export function civsScreen(back: () => void, inicial: Pestaña = 'historia', alVer?: (en: Pestaña) => void) {
  const root = h('div', { class: 'pantalla' });
  const pestañas = (en: Pestaña) => h('div', { class: 'juntos pestañas' }, h('button', { class: en === 'historia' ? 'elegido' : '', onclick: () => render('historia') }, 'La historia'),
    ...CIV_IDS.map((id) => h('button', { class: `p-civ ${id === en ? 'elegido' : ''}`, style: `--c:${CIVS[id].color}`, 'aria-label': CIVS[id].nombre, onclick: () => render(id) }, emblema(id, 'mini-e'), h('span', {}, CIVS[id].corto))));

  const historia = () => h('div', { class: 'caja arbol' }, pestañas('historia'),
    h('h2', {}, '¿De quién es el Valle?'), ...HISTORIA.prologo.map((t) => h('p', { class: 'relato' }, t)),
    h('div', { class: 'dos bloques' }, ...BLOQUES.map((b) => { const B = HISTORIA.bloques[b]; return h('div', { class: `bloque ${b}` }, h('h3', {}, B.nombre), chapa(b, true), h('p', {}, h('b', {}, B.idea), ' ', B.detalle), dato('truco', `${B.rasgo}.`, B.regla)); })),
    h('h2', {}, 'En qué se diferencian'),
    h('div', { class: 'cuadro' }, ...CIV_IDS.map((c) => h('button', { class: 'comparar', style: `--c:${CIVS[c].color}`, onclick: () => render(c) }, emblema(c), h('b', {}, CIVS[c].nombre), chapa(bloqueDe(c)), h('em', {}, `${CIVS[c].estilo} · ${CIVS[c].autor}`), medidas(c), h('small', {}, CIVS[c].truco)))),
    h('h2', {}, 'Cómo se gana'),
    h('p', { class: 'relato' }, 'Hay dos caminos. Uno es el de siempre: destruir la Sede rival. El otro es ganar con tu idea: el Mercado, acumulando; la Comuna, organizando. Al llegar al 100% se levanta una obra que todos ven, y si aguanta tres minutos en pie, ganaste.'),
    h('div', { class: 'dos' }, ...BLOQUES.map((b) => h('div', { class: `bloque ${b}` }, h('h3', {}, b === 'mercado' ? 'El Mercado acumula' : 'La Comuna organiza'), ...CIV_IDS.filter((c) => bloqueDe(c) === b).map((c) => h('p', { class: 'modo' }, emblema(c), h('span', {}, h('b', {}, `${CIVS[c].corto}. `), textoIdea(c))))))),
    h('h2', {}, 'A quién se lee en cada era'),
    h('p', { class: 'relato' }, 'Al pasar de era elegís uno de dos pensadores, y te deja un golpe de ideas: se usa una sola vez. Los dos bandos tienen los mismos seis golpes, para que nadie saque ventaja; cambia quién los inspira.'),
    h('div', { class: 'lectores' }, ...GOLPE_IDS.map((id) => h('div', { class: 'lector' }, h('b', {}, `${RULES.eras[GOLPES[id].era - 1].nombre}. ${GOLPES[id].efecto}`),
      ...BLOQUES.map((b) => { const P = GOLPES[id][b]; return h('div', {}, medallon(id, b), h('span', {}, h('strong', {}, P.quien), h('small', {}, P.idea), h('em', {}, `«${P.golpe}»`))); })))),
    h('p', { class: 'nota' }, HISTORIA.cierre),
    h('div', { class: 'pie' }, h('span', { class: 'detalle' }, 'Tocá una facción para conocerla.'), button('Volver', back, 'principal')));

  const faccion = (civ: CivId) => {
    const c = CIVS[civ], b = HISTORIA.bloques[bloqueDe(civ)], detalle = h('div', { class: 'detalle' }, h('p', {}, 'Tocá un dibujo para ver qué hace.'));
    const ver = (nombre: string, cost: Cost, desc: string) => { detalle.replaceChildren(h('b', {}, nombre), costo(cost), h('p', {}, desc)); };
    const pieza = (img: Node, nombre: string, cost: Cost, desc: string, propia = false) => h('button', { class: `pieza ${propia ? 'propia' : ''}`, onclick: () => ver(nombre, cost, desc) }, img, h('span', {}, nombre));
    const foto = (t: UnitType | BuildingType, era: number) => h('img', { src: retrato(t, civ, era), alt: '' });
    const eras = RULES.eras.map((e, i) => {
      const n = i + 1;
      return h('div', { class: 'era-col' }, h('h3', {}, `${n}. ${e.nombre}`), e.cost ? h('div', {}, costo(e.cost), h('small', { class: 'pide' }, 'y 2 edificios de la era anterior')) : h('span', { class: 'costo' }, 'Desde el principio'),
        h('div', { class: 'piezas' },
          ...(Object.entries(BUILDINGS) as [BuildingType, typeof BUILDINGS[BuildingType]][]).filter(([t, d]) => t !== 'obrafinal' && d.era === n && (!d.civ || d.civ === civ)).sort((x, y) => +!!y[1].civ - +!!x[1].civ).map(([t, d]) => pieza(foto(t, n), d.nombre, d.cost, d.civ ? `Solo de ${c.nombre}. ${d.desc}` : d.desc, !!d.civ)),
          ...(Object.entries(UNITS) as [UnitType, typeof UNITS[UnitType]][]).filter(([, d]) => d.era === n && (!d.civ || d.civ === civ) && (!BUILDINGS[d.at].civ || BUILDINGS[d.at].civ === civ)).sort((x, y) => +!!y[1].civ - +!!x[1].civ).map(([t, d]) => pieza(foto(t, n), (RULES.tropa.nombres as Partial<Record<UnitType, string[]>>)[t]?.[n - 1] ?? d.nombre, d.cost, `${d.civ || BUILDINGS[d.at].civ ? `Solo de ${c.nombre}. ` : ''}${d.desc} Vida ${d.hp}, ataque ${Math.round(d.dmg)}.`, !!d.civ || !!BUILDINGS[d.at].civ)),
          ...(n > 1 ? (Object.entries(RULES.tropa.nombres) as [UnitType, string[]][]).filter(([, l]) => l[n - 1] !== l[n - 2]).map(([t, l]) => pieza(foto(t, n), l[n - 1], {}, `Así queda tu ${l[0]} cuando pedís «${RULES.upgrades[`tropa${n}` as Upgrade].nombre}» en el Cuartel. Vida ${Math.round(UNITS[t].hp * RULES.tropa.hp[n - 1])}, ataque ${Math.round(UNITS[t].dmg * RULES.tropa.dmg[n - 1])}.`)) : []),
          ...(Object.entries(RULES.upgrades) as [Upgrade, typeof RULES.upgrades[Upgrade]][]).filter(([, d]) => Math.max(1, d.era - (d.at ? 0 : RASGOS[civ].adelanto ?? 0)) === n).map(([t, d]) => pieza(icono(t as Icono, 'ico grande'), d.nombre, conDescuento(d.cost, RASGOS[civ].mejora), `${d.desc} Se pide en el ${d.at ? 'Cuartel' : RASGOS[civ].adelanto ? 'Laboratorio' : 'Taller'}.`))));
    });
    return h('div', { class: 'caja arbol' }, pestañas(civ),
      h('div', { class: 'portada-f', style: `--c:${c.color}` }, emblema(civ, 'gigante'), h('div', {}, h('h2', {}, c.nombre), h('div', { class: 'chapas' }, chapa(bloqueDe(civ)), h('span', { class: 'chapa' }, c.estilo)), laIdea(civ), h('p', { class: 'lema' }, `«${c.lema}»`)), medidas(civ)),
      h('p', { class: 'relato' }, c.historia),
      h('div', { class: 'dos' },
        h('div', { class: 'ficha', style: `border-color:${c.color}` }, dato('truco', 'Tu truco:', c.truco), enElTerreno(civ), dato('debil', 'Punto débil:', c.debil), dato('', `${b.rasgo}:`, b.regla), gana(civ, true)),
        h('div', { class: 'ficha', style: `border-color:${c.color}` }, h('b', {}, 'Cómo se juega'), h('ol', {}, ...c.pasos.map((t) => h('li', {}, t))))),
      h('details', { class: 'nota' }, h('summary', {}, c.base), h('p', {}, c.ficha)),
      h('h3', { class: 'sub-t' }, 'Edificios, tropas y mejoras'),
      h('div', { class: 'eras' }, ...eras), h('div', { class: 'pie' }, detalle, button('Volver', back, 'principal')));
  };
  const render = (en: Pestaña) => alVer?.(en) ?? root.replaceChildren(en === 'historia' ? historia() : faccion(en));
  render(inicial);
  return root;
}

export function optionsScreen(o: Options, pc: boolean, change: () => void, back: () => void, controles: () => void) {
  const slider = (label: string, min: number, max: number, step: number, value: number, set: (v: number) => void, fmt: (v: number) => string) => {
    const out = h('b', {}, fmt(value)), input = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
    input.addEventListener('input', () => { set(Number(input.value)); out.textContent = fmt(Number(input.value)); change(); });
    return h('label', { class: 'grupo' }, h('span', {}, `${label}: `, out), input);
  };
  const llave = (label: string, k: 'barras' | 'bordes' | 'sonido' | 'rival') => { const b = h('button', { class: 'llave', role: 'switch', onclick: () => { o[k] = !o[k]; pinta(); change(); } }); const pinta = () => { b.textContent = `${label}: ${o[k] ? 'sí' : 'no'}`; b.classList.toggle('elegido', o[k]); b.setAttribute('aria-checked', String(o[k])); }; pinta(); return b; };
  const calidad = h('div', { class: 'grupo' });
  const pintaCalidad = () => calidad.replaceChildren(h('span', {}, 'Calidad de imagen'), h('div', { class: 'juntos ancho' }, ...([['automatica', 'Automática'], ['nitida', 'Nítida'], ['fluida', 'Fluida']] as [Calidad, string][]).map(([v, t]) =>
    h('button', { class: v === o.calidad ? 'elegido' : '', 'aria-pressed': String(v === o.calidad), onclick: () => { o.calidad = v; pintaCalidad(); change(); } }, t))));
  pintaCalidad();
  const explica = h('div', { class: 'grupo' });
  const pintaExplica = () => explica.replaceChildren(h('span', {}, 'Explicaciones en la partida'), h('div', { class: 'juntos ancho' }, ...([['no', 'Apagadas'], ['breves', 'Breves'], ['completas', 'Completas']] as [Explica, string][]).map(([v, t]) =>
    h('button', { class: v === o.explicaciones ? 'elegido' : '', 'aria-pressed': String(v === o.explicaciones), onclick: () => { o.explicaciones = v; pintaExplica(); change(); } }, t))));
  pintaExplica();
  const nacen = h('div', { class: 'grupo' });
  const pintaNacen = () => nacen.replaceChildren(h('span', {}, 'Las tropas nuevas nacen'), h('div', { class: 'juntos ancho' }, ...([['agresiva', 'Agresivas'], ['defensiva', 'En defensa'], ['quieta', 'Firmes'], ['paz', 'En paz']] as [Stance, string][]).map(([v, t]) =>
    h('button', { class: v === o.actitud ? 'elegido' : '', 'aria-pressed': String(v === o.actitud), onclick: () => { o.actitud = v; pintaNacen(); change(); } }, t))));
  pintaNacen();
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return screen(h('h2', {}, 'Opciones'),
    h('div', { class: 'dos' },
      slider('Efectos', 0, 1, 0.1, o.efectos, (v) => { o.efectos = v; }, pct), slider('Música', 0, 1, 0.1, o.musica, (v) => { o.musica = v; }, pct), slider('Voces', 0, 1, 0.1, o.voces, (v) => { o.voces = v; }, pct),
      slider('Velocidad del juego', 0.5, 2, 0.25, o.speed, (v) => { o.speed = v; }, (v) => `${String(v).replace('.', ',')}×`), slider('Tamaño de la interfaz', pc ? 0.8 : 1, 1.4, 0.1, o.escala, (v) => { o.escala = v; }, pct), pc && slider('Velocidad del mapa', 0.5, 2, 0.25, o.camara, (v) => { o.camara = v; }, (v) => `${String(v).replace('.', ',')}×`)),
    h('div', { class: 'fila' }, llave('Sonido', 'sonido'), llave('El rival comenta', 'rival'), llave('Barras de vida siempre visibles', 'barras'), pc && llave('Mover la cámara con los bordes', 'bordes')),
    h('div', { class: 'dos' }, calidad, explica),
    nacen,
    button('Controles', controles), button('Volver', back, 'principal'));
}

type Fila = [string, string];
const PARA_PC: [string, Fila[]][] = [
  ['Mouse', [['Clic izquierdo', 'Elegir. Arrastrando, elige a todos los del recuadro'], ['Doble clic, o Ctrl + clic', 'Todos los del mismo tipo en pantalla'], ['Clic derecho en el suelo', 'Ir, sin frenar a pelear. Sirve para retirarse'], ['Botón Atacar avanzando + clic', 'Ir peleando con lo que encuentren'], ['Botones de actitud', 'Agresiva, Defensa, Firmes o En paz'], ['… sobre un rival', 'Atacar'], ['… sobre un recurso', 'Talar, picar o juntar'], ['… sobre un edificio propio', 'Construir, reparar, trabajar, dejar la carga o refugiarse'], ['… sobre una unidad propia', 'Escoltarla; el Sanitario la cura si está herida'], ['… con un edificio elegido', 'Punto de reunión'], ['Puntero contra el borde, flechas o botón del medio', 'Mover el mapa'], ['Rueda', 'Acercar y alejar']]],
  ['Teclado', [['Q a B', 'Botones del panel'], ['1 a 9', 'Elegir un grupo; con Ctrl, armarlo'], ['H', 'Sede'], ['J, K, L, U', 'Siguiente Cuartel, Taller, Mercado, Fundición'], ['Punto', 'Trabajador inactivo'], ['Coma', 'Todo el ejército'], ['Espacio', 'Ir al último aviso'], ['Mayúsculas + clic derecho', 'Sumar la orden a la cadena'], ['Mayúsculas al ubicar', 'Varios edificios seguidos'], ['Mayúsculas + tropa', 'Entrenar cinco'], ['Suprimir, dos veces', 'Demoler o despedir'], ['P, Escape', 'Pausa; Escape también cancela'], ['M', 'Sonido']]],
];
const PARA_DEDO: [string, Fila[]][] = [
  ['Elegir', [['Tocar', 'Elegir una unidad o un edificio'], ['Dos toques', 'Todos los del mismo tipo en pantalla'], ['Apretar y arrastrar', 'Encerrar a varios en un recuadro']]],
  ['Mandar, con gente elegida', [['Tocar el suelo', 'Ir, sin frenar a pelear'], ['Atacar avanzando y tocar', 'Ir peleando'], ['Botones de actitud', 'Agresiva, Defensa, Firmes o En paz'], ['Tocar un rival', 'Atacar'], ['Tocar un recurso', 'Talar, picar o juntar'], ['Tocar un edificio propio', 'Construir, reparar, trabajar la granja libre o dejar la carga; con un rival cerca, refugiarse'], ['Tocarlo otra vez', 'Elegir el edificio'], ['Apretar sobre una unidad propia y soltar', 'Escoltarla']]],
  ['Mapa', [['Arrastrar', 'Mover el mapa'], ['Dos dedos', 'Acercar y alejar'], ['Tocar el minimapa', 'Ir a ese lugar']]],
];
export const controlesScreen = (pc: boolean, back: () => void) => screen(h('h2', {}, 'Controles'),
  ...(pc ? PARA_PC : PARA_DEDO).flatMap(([t, l]) => [h('h3', {}, t), h('dl', { class: 'controles' }, ...l.flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]))]),
  button('Volver', back, 'principal'));

export const nombres = (s: State, mirando: boolean): [string, string] => (mirando || s.players[0].civ !== s.players[1].civ ? [0, 1].map((p) => CIVS[s.players[p].civ].nombre + (s.players[0].civ === s.players[1].civ ? (p ? ' (blanco)' : '') : '')) as [string, string] : ['Vos', 'Rival']);

export function statsTable(s: State, n: [string, string]) {
  const [a, b] = s.players.map((p) => p.stats);
  const row = (label: string, x: number, y: number) => h('tr', {}, h('td', {}, label), h('td', {}, String(Math.round(x))), h('td', {}, String(Math.round(y))));
  return h('table', {},
    h('tr', {}, h('th', {}, ''), ...n.map((t, p) => h('th', { style: `color:${COLOR_CSS[p]}` }, t))),
    row('Recursos recolectados', a.gathered, b.gathered), row('Unidades entrenadas', a.trained, b.trained), row('Unidades derrotadas', a.killed, b.killed), row('Unidades perdidas', a.lost, b.lost),
    row('Edificios construidos', a.built, b.built), row('Edificios destruidos', a.razed, b.razed), row('Población', popUsed(s, 0), popUsed(s, 1)));
}

export function endScreen(s: State, mirando: boolean, again: () => void, back: () => void, informe: () => void) {
  const won = s.winner === 0, n = nombres(s, mirando), g = n[s.winner ?? 0];
  const reason = s.endReason === 'rendicion' ? 'Te rendiste.' : s.endReason === 'tiempo' ? conIdeas(s) ? 'Se cumplieron los 40 minutos: ganó quien estaba más cerca de su objetivo.' : 'Se cumplieron los 40 minutos: ganó la Sede con más vida.' : s.endReason === 'idea' ? `Victoria de las ideas: ${IDEAS[s.players[s.winner ?? 0].civ].nombre}. ${IDEAS[s.players[s.winner ?? 0].civ].art === 'el' ? 'El' : 'La'} ${IDEAS[s.players[s.winner ?? 0].civ].obra} quedó en pie.` : mirando ? 'Destruyó la Sede rival.' : won ? 'Destruiste la Sede rival.' : 'Perdiste la Sede.';
  const gano = s.players[s.winner ?? 0].civ;
  return h('div', { class: 'pantalla' }, h('div', { class: 'caja fin' },
    h('h1', {}, emblema(gano, '', COLOR_CSS[s.winner ?? 0]), mirando ? `Ganó: ${g}` : won ? '¡Ganaste!' : 'Perdiste'),
    h('p', { class: 'sub' }, `${reason} Duración: ${reloj(s.tick)}.${s.trampa ? ' Con palabras mágicas.' : ''}`),
    !mirando && h('p', { class: 'titulo-g' }, 'Te retirás como ', h('b', {}, titulo(bloqueDe(s.players[0].civ), puntos(s, 0).total))),
    h('div', {}, chapa(bloqueDe(gano))), h('p', { class: 'relato' }, CIVS[gano].victoria),
    tablaPuntos(s, n), caminos(s, mirando),
    h('div', { class: 'dos' }, grafico(s, n), statsTable(s, n)),
    h('div', { class: 'fila pie' }, button('Menú', back), button('Qué hizo cada uno', informe), button(mirando ? 'Otra vez' : 'Otra partida', again, 'principal'))));
}

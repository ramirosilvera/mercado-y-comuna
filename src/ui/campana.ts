/** Pantallas de la campaña: capítulos, tarjetas que explican, dilemas, cuaderno e informe final. */
import type { Pieza } from '../escenas';
import { avance, BANDOS, CAMPANA, capituloDe, capituloDeCampana, hayMesa, hayRevancha, mide, otroBando, PARADAS, quienDice, siguiente, type Dilema, type Efecto, type Mision, type Opcion, type Parada, type Progreso, type TarjetaId } from '../campana';
import { bloqueDe, CIV_IDS, CIVS, MAPAS, RULES, UNITS, type BloqueId, type CivId, type Res } from '../sim/data';
import type { State } from '../sim/types';
import { COLOR_CSS } from '../iso/escena';
import { h, reloj } from './dom';
import { emblema, icono } from './iconos';
import { button, chapa, miniaturaDe, nombres, screen } from './screens';

const num = (n: number) => Math.round(n).toLocaleString('es-AR');
/** Retrato dibujado del consejero: Elvira con rodete y delantal, Anselmo con gorra y bigote. */
export function cara(b: BloqueId, cls = '') {
  const T = 'stroke="#2a1c0c" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"';
  const piel = b === 'mercado' ? '#e0ab84' : '#c98f63', ropa = b === 'mercado' ? '#2f6fc4' : '#c23b2e';
  const de = b === 'mercado'
    ? `<circle cx="24" cy="7.500" r="5" fill="#8d8a88" ${T}/><path d="M12 24c-1-10 4-15 12-15s13 5 12 15z" fill="#a3a09d" ${T}/><path d="M14.500 23c0-6 4-9 9.500-9s9.500 3 9.500 9c0 7-4 12-9.500 12s-9.500-5-9.500-12z" fill="${piel}" ${T}/><circle cx="19.800" cy="23.500" r="3" fill="none" ${T}/><circle cx="28.200" cy="23.500" r="3" fill="none" ${T}/><path d="M22.800 23.500h2.400M20.500 30c2.300 1.600 4.700 1.600 7 0" fill="none" ${T}/><path d="M18 37l6 6 6-6v11H18z" fill="#f3e6c4" ${T}/>`
    : `<path d="M14 24c0-7 4-10 10-10s10 3 10 10c0 7-4 11.500-10 11.500S14 31 14 24z" fill="${piel}" ${T}/><path d="M11 17c1-7 6-10 13-10s12 3 13 9l-1 2H12z" fill="#5a4632" ${T}/><path d="M9 18.500c4-2.500 20-3 27-.500l-1 2.500H12z" fill="#443422" ${T}/><path d="M18 29.500c2-2.200 4.500-2.200 6-.700 1.500-1.500 4-1.500 6 .700-2 1.200-4.500 1.200-6 .300-1.500.900-4 .900-6-.300z" fill="#4d3a28" ${T}/><path d="M20 24v.800M28 24v.800" fill="none" ${T}/><path d="M20 38l4 4 4-4" fill="none" ${T}/>`;
  const el = h('span', { class: `cara ${b} ${cls}` });
  el.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 48c1-8 8-11 18-11s17 3 18 11z" fill="${ropa}" ${T}/>${de}</svg>`;
  return el;
}
const consejero = (b: BloqueId) => CAMPANA.consejeros[b];
const dice = (b: BloqueId, texto: string) => h('div', { class: `habla ${b}` }, cara(b), h('p', {}, h('b', {}, `${consejero(b).nombre}: `), texto));

// ---------- capítulos ----------
export interface EnCurso { bando: BloqueId; cap: Parada; tick: number; revancha?: boolean }
interface AccionesCampana { ver(b: BloqueId): void; seguir(): void; jugar(b: BloqueId, c: Parada): void; revancha(c: CivId): void; prologo(): void; mesa(): void; cuaderno(): void; back(): void }
/** Las dos campañas, una al lado de la otra; debajo, el recorrido de la elegida. */
export function campanaScreen(p: Progreso, b: BloqueId, enCurso: EnCurso | null, a: AccionesCampana) {
  const C = CAMPANA.campanas[b], paradas: Parada[] = [...C.capitulos.map((k) => k.civ), 'final'], hecho = (c: Parada) => (c === 'final' ? !!p.finales?.includes(b) : p.hechos.includes(c));
  const detalle = h('div', { class: 'cap-det' }), acciones = h('div', { class: 'juntos' });
  const ver = (c: Parada) => {
    const k = c === 'final' ? C.final : capituloDe(c), aca = enCurso?.bando === b && enCurso.cap === c;
    for (const q of lista.querySelectorAll('button')) q.classList.toggle('elegida', q.dataset.c === c);
    detalle.style.setProperty('--c', c === 'final' ? 'var(--oro)' : CIVS[c].color);
    detalle.replaceChildren(...(c === 'final' ? detalleFinal(p, b) : [h('div', { class: 'titulo-f' }, emblema(c), h('div', {}, h('small', {}, k.fecha), h('h3', {}, k.titulo))), h('p', { class: 'pregunta' }, CAMPANA.fichas[c].pregunta),
      h('p', { class: 'sub' }, `Jugás con ${CIVS[c].nombre} contra ${CIVS[k.rival].nombre}, en ${MAPAS[k.mapa ?? 'llanura'].nombre}. Idea de ${CIVS[c].autor}.`)]));
    // Al pie, para que se vea sin deslizar en un teléfono chico.
    acciones.replaceChildren(...[aca && button(`${enCurso.revancha ? 'Seguir la revancha' : 'Seguir'} (${reloj(enCurso.tick)})`, a.seguir, 'principal'), c !== 'final' && hecho(c) && hayRevancha(c) && !(aca && enCurso.revancha) && button(p.revanchas?.includes(c) ? 'Revancha ✓' : 'Revancha', () => a.revancha(c)), button(aca && !enCurso.revancha ? 'Empezar de nuevo' : hecho(c) ? 'Jugar otra vez' : 'Jugar', () => a.jugar(b, c), aca ? '' : 'principal')].filter((x): x is HTMLButtonElement => !!x));
  };
  const punto = (c: Parada, i: number) => {
    const k = c === 'final' ? C.final : capituloDe(c);
    return h('button', { class: `cap ${b} ${hecho(c) ? 'hecho' : ''} ${c === 'final' ? 'final' : ''}`, 'data-c': c, style: `--c:${c === 'final' ? 'var(--oro)' : CIVS[c].color}`, onclick: () => ver(c) },
      c === 'final' ? h('span', { class: 'mini-e' }, icono('atacar')) : emblema(c, 'mini-e'), h('span', {}, h('small', {}, c === 'final' ? 'Final' : `Capítulo ${i + 1}`), h('b', {}, k.titulo)), hecho(c) && h('i', { class: 'tilde', 'aria-label': 'Terminado' }, '✓'));
  };
  const lista = h('div', { class: 'capitulos' }, ...paradas.map(punto));
  ver(enCurso?.bando === b ? enCurso.cap : siguiente(p, b) ?? 'final');
  return h('div', { class: 'pantalla' }, h('div', { class: 'caja campana-c' },
    h('div', { class: 'bandos-c', role: 'tablist' }, ...BANDOS.map((q) => { const n = avance(p, q), o = consejero(q); return h('button', { class: `bando-c ${q} ${q === b ? 'elegido' : ''}`, role: 'tab', 'aria-selected': String(q === b), onclick: () => a.ver(q) },
      cara(q), h('span', {}, h('b', {}, CAMPANA.campanas[q].titulo), h('small', {}, `La cuenta ${o.nombre}, ${o.oficio} · ${n} de ${PARADAS}`), h('i', { class: 'barra-c', style: `--n:${n / PARADAS}` }))); })),
    h('p', { class: 'relato' }, C.presenta),
    h('div', { class: 'dos cuerpo-c' }, lista, detalle),
    h('div', { class: 'fila pie' }, button('Volver', a.back), button('Prólogo', a.prologo), button('Cuaderno', a.cuaderno), hayMesa(p) && button(CAMPANA.mesa.titulo, a.mesa, 'principal'), acciones)));
}
const vienen = (p: Progreso, b: BloqueId, con?: CivId) => CAMPANA.campanas[b].capitulos.map((k) => k.civ).filter((c) => c !== con && p.hechos.includes(c));
const aliados = (l: CivId[]) => h('p', { class: 'aliados' }, l.length ? 'Te mandan tropa: ' : 'Cada capítulo que termines manda tropa a esta batalla.', ...l.map((c) => h('span', {}, emblema(c, 'mini-e'), CIVS[c].corto)));
const detalleFinal = (p: Progreso, b: BloqueId) => { const k = CAMPANA.campanas[b].final; return [h('div', { class: 'titulo-f' }, h('div', {}, h('small', {}, k.fecha), h('h3', {}, k.titulo))), h('p', { class: 'sub' }, `Elegís con cuál de los cinco pueblos vas. Enfrente, ${CIVS[k.rival].nombre}, en ${MAPAS[k.mapa!].nombre}.`), aliados(vienen(p, b))]; };

/** La batalla final: con qué pueblo vas y quiénes vienen. */
export function finalScreen(p: Progreso, b: BloqueId, empezar: (c: CivId) => void, back: () => void, escena?: () => void) {
  const k = CAMPANA.campanas[b].final, van = h('div', {}); let con = [...vienen(p, b)].pop() ?? k.civ;
  const caja = h('div', { class: 'caja intro-c' }), elige = h('div', { class: 'juntos elige-c' }, ...CAMPANA.campanas[b].capitulos.map((q) => h('button', { 'data-c': q.civ, 'aria-label': CIVS[q.civ].nombre, onclick: () => pinta(q.civ) }, emblema(q.civ, 'mini-e'), h('span', {}, CIVS[q.civ].corto))));
  const pinta = (c: CivId) => { con = c; caja.style.setProperty('--c', CIVS[c].color); for (const q of elige.querySelectorAll('button')) { q.classList.toggle('elegido', q.dataset.c === c); q.setAttribute('aria-pressed', String(q.dataset.c === c)); } van.replaceChildren(aliados(vienen(p, b, c))); };
  caja.append(h('div', { class: 'titulo-f' }, h('div', {}, h('small', {}, `${CAMPANA.campanas[b].titulo} · Final`), h('h2', {}, k.titulo))), dice(b, k.intro), elige, van, h('ol', { class: 'misiones' }, ...k.mision.map((m) => h('li', {}, m.texto))), h('div', { class: 'fila pie' }, button('Volver', back), escena ? button('Ver la escena', escena) : null, button('Empezar', () => empezar(con), 'principal')));
  pinta(con); return h('div', { class: 'pantalla' }, caja);
}
/** La última escena, con las dos campañas terminadas. */
export const mesaScreen = (cuaderno: () => void, back: () => void) => h('div', { class: 'pantalla' }, h('div', { class: 'caja intro-c mesa-c' }, h('h2', {}, CAMPANA.mesa.titulo), h('p', { class: 'relato' }, CAMPANA.mesa.texto), ...CAMPANA.mesa.dichos.map(([b, t]) => dice(b, t)), h('p', { class: 'pregunta' }, CAMPANA.mesa.pregunta), h('div', { class: 'fila pie' }, button('Cuaderno', cuaderno), button('Volver', back, 'principal'))));

/** «La hora del Mercado, capítulo 2». */
export const rotulo = (c: Parada, b: BloqueId = bloqueDe(c as CivId)) => `${CAMPANA.campanas[b].titulo}, ${c === 'final' ? 'final' : `capítulo ${CAMPANA.campanas[b].capitulos.indexOf(capituloDe(c)) + 1}`}`;
/** Antes de empezar: la pregunta, quién la defiende y qué hay que hacer. */
export function introScreen(c: CivId, empezar: () => void, back: () => void, escena?: (() => void) | null) {
  const k = capituloDe(c);
  return h('div', { class: 'pantalla' }, h('div', { class: 'caja intro-c', style: `--c:${CIVS[c].color}` },
    h('div', { class: 'titulo-f' }, emblema(c, 'gigante'), h('div', {}, h('small', {}, `${rotulo(c)} · ${k.fecha}`), h('h2', {}, k.titulo), chapa(bloqueDe(c)))),
    h('p', { class: 'pregunta' }, CAMPANA.fichas[c].pregunta), dice(quienDice(c, 'intro'), k.intro),
    h('div', { class: 'con-terreno' }, h('ol', { class: 'misiones' }, ...k.mision.map((m) => h('li', {}, m.texto))),
      k.mapa && h('div', { class: 'terreno-c' }, miniaturaDe(k.mapa, k.seed), h('p', {}, h('b', {}, `${MAPAS[k.mapa].nombre}. `), MAPAS[k.mapa].terreno))),
    h('div', { class: 'fila pie' }, button('Volver', back), escena ? button('Ver la escena', escena) : null, button('Empezar', empezar, 'principal'))));
}
/** La revancha: el mismo terreno desde el otro bando. */
export function revanchaScreen(c: CivId, empezar: () => void, back: () => void) {
  const k = capituloDe(c), M = MAPAS[k.mapa!];
  return h('div', { class: 'pantalla' }, h('div', { class: 'caja intro-c', style: `--c:${CIVS[k.rival].color}` },
    h('div', { class: 'titulo-f' }, emblema(k.rival, 'gigante'), h('div', {}, h('small', {}, `Revancha: ${k.titulo}`), h('h2', {}, 'Ahora, del otro lado'), chapa(bloqueDe(k.rival)))),
    h('p', { class: 'pregunta' }, PREGUNTA_REVANCHA),
    h('div', { class: 'con-terreno' }, h('div', { class: 'relato' }, h('p', {}, `El mismo Valle, pero jugás con ${CIVS[k.rival].nombre}. ${CIVS[c].nombre} juega en el terreno que le conviene.`), h('p', {}, h('b', {}, 'Por qué le conviene: '), M.porque), h('p', {}, h('b', {}, 'Cómo frenarla: '), M.freno)),
      h('div', { class: 'terreno-c' }, miniaturaDe(k.mapa!, k.seed), h('p', {}, h('b', {}, `${M.nombre}. `), M.terreno))),
    h('div', { class: 'fila pie' }, button('Volver', back), button('Empezar', empezar, 'principal'))));
}
const PREGUNTA_REVANCHA = '¿Habría salido igual en otro terreno?';

// ---------- durante la partida ----------
export function misionTexto(s: State, m: Mision) {
  const va = Math.min(m.n, mide(s, m));
  return { va, frac: m.mide === 'frente' ? `${reloj(va * 10)}/${reloj(m.n * 10)}` : `${num(va)}/${num(m.n)}${m.mide === 'terreno' ? '%' : ''}` };
}
/** La tarjeta «¿Por qué pasa esto?». */
export function tarjeta(c: CivId, t: TarjetaId, mas: () => void, cerrar: () => void) {
  const b = quienDice(c, t);
  return h('div', { class: `tarjeta-c ${b}`, role: 'status' }, cara(b),
    h('div', {}, h('small', {}, t === 'concepto' ? CAMPANA.fichas[c].concepto : t === 'critica' ? `${consejero(b).nombre} no está de acuerdo` : t === 'precio' ? 'El precio de esta idea' : '¿Por qué pasa esto?'), h('p', {}, CAMPANA.tarjetas[c][t])),
    h('div', { class: 'acciones' }, h('button', { class: 'cerrar', 'aria-label': 'Cerrar la explicación', onclick: cerrar }, '✕'), h('button', { class: 'mas', onclick: mas }, 'Saber más')));
}
function efectos(e: Efecto) {
  const l: Node[] = (Object.entries(e.res ?? {}) as [Res, number][]).map(([r, n]) => h('span', { class: n < 0 ? 'resta' : 'suma' }, icono(r), `${n > 0 ? '+' : ''}${n}`));
  if (e.animo) l.push(h('span', { class: e.animo[0] < 0 ? 'resta' : 'suma' }, icono('poblacion'), `Tu gente junta ${Math.round(Math.abs(e.animo[0]) * 100)}% ${e.animo[0] < 0 ? 'menos' : 'más'} por ${reloj(e.animo[1] * 10)}`));
  if (e.gente) l.push(h('span', { class: 'suma' }, icono('poblacion'), `+${e.gente} de tu gente`));
  if (e.descansa) l.push(h('span', { class: 'suma' }, 'Todos descansados'));
  if (e.impulso) l.push(h('span', { class: 'suma' }, `Producís más rápido por ${reloj(e.impulso * 10)}`));
  if (e.llega) l.push(h('span', { class: 'suma' }, `+${e.llega[1]} ${UNITS[e.llega[0]].nombre}`));
  if (e.asalto) l.push(h('span', { class: 'resta' }, icono('atacar'), 'Viene un asalto'));
  return h('div', { class: 'efectos' }, ...l);
}
/** La partida se frena, se elige y se ve qué trajo cada cosa. */
export function dilemaScreen(c: CivId, d: Dilema, elegir: (i: number) => Opcion | null, seguir: () => void) {
  const caja = h('div', { class: 'caja dilema', style: `--c:${CIVS[c].color}` });
  caja.append(h('small', { class: 'sobre' }, 'Hay que decidir'), h('h2', {}, d.pregunta), h('p', { class: 'sub' }, 'Ninguna de las dos es gratis.'),
    h('div', { class: 'opciones-d' }, ...d.opciones.map((o, i) => button(o.texto, () => {
      const q = elegir(i); if (!q) return seguir();
      caja.replaceChildren(h('small', { class: 'sobre' }, 'Elegiste'), h('h2', {}, q.texto), h('p', { class: 'relato' }, q.dice), efectos(q.efecto), h('div', { class: 'fila pie' }, button('Seguir', seguir, 'principal')));
    }))));
  return h('div', { class: 'pantalla' }, caja);
}

// ---------- cuaderno ----------
/** Las escenas que no son de un capítulo. */
const DE_CAMPANA = (b: BloqueId): [Pieza, 'apertura' | 'cierre', string][] => [[`campana_${b}`, 'apertura', 'El comienzo'], [`final_${b}`, 'apertura', 'La víspera'], [`final_${b}`, 'cierre', 'El último día'], [`campana_${b}`, 'cierre', 'El epílogo']];
export function cuadernoScreen(p: Progreso, back: () => void, en: CivId = 'talleres', escena?: (c: Pieza, m: 'apertura' | 'cierre', civ: CivId) => void) {
  const root = h('div', { class: 'pantalla' });
  const ver = (c: CivId) => {
    const F = CAMPANA.fichas[c], vio = (t: TarjetaId) => p.hechos.includes(c) || p.vistas.includes(`${c}-${t}`), b = bloqueDe(c);
    const col = (titulo: string, texto: string, t: TarjetaId, quien?: BloqueId) => h('div', { class: `hoja ${quien ?? ''}` }, h('h3', {}, quien && cara(quien, 'chica'), titulo, vio(t) && h('i', { class: 'tilde', title: 'Lo viviste jugando' }, '✓ lo viviste')), h('p', {}, texto));
    root.replaceChildren(h('div', { class: 'caja cuaderno' },
      h('div', { class: 'juntos pestañas' }, ...CIV_IDS.map((id) => h('button', { class: `p-civ ${id === c ? 'elegido' : ''}`, style: `--c:${CIVS[id].color}`, 'aria-label': CIVS[id].nombre, onclick: () => ver(id) }, emblema(id, 'mini-e'), h('span', {}, CIVS[id].corto)))),
      h('div', { class: 'titulo-f' }, emblema(c), h('div', {}, h('h2', {}, F.concepto), h('small', {}, `${CIVS[c].nombre} · ${CIVS[c].autor}`)), chapa(b)),
      h('p', { class: 'pregunta' }, F.pregunta),
      h('div', { class: 'hojas' }, col('En el juego', F.juego, 'bono'), col('En la teoría', F.teoria, 'concepto', b), col('Qué le critican', F.critica, 'critica', b === 'mercado' ? 'comuna' : 'mercado')),
      h('p', { class: 'simplifica' }, h('b', {}, 'Lo que este juego simplifica. '), F.simplifica),
      h('div', { class: 'pensar' }, h('b', {}, 'Para pensar'), h('ul', {}, ...F.preguntas.map((q) => h('li', {}, q)))),
      h('p', { class: 'nota' }, h('b', {}, 'De dónde sale: '), F.obra),
      (() => { const l = DE_CAMPANA(b).filter(([q, m]) => escena && p.vistas.includes(`${q}-${m}`)); return l.length ? h('div', { class: 'juntos escenas-c' }, h('b', {}, `Escenas de «${CAMPANA.campanas[b].titulo}»`), ...l.map(([q, m, t]) => button(t, () => escena!(q, m, c)))) : null; })(),
      h('div', { class: 'fila pie' }, ...(['apertura', 'cierre'] as const).map((m) => (escena && p.vistas.includes(`${c}-${m}`) ? button(m === 'apertura' ? 'Ver la apertura' : 'Ver el cierre', () => escena(c, m, c)) : null)), button('Volver', back, 'principal'))));
  };
  ver(en);
  return root;
}

// ---------- informe ----------
/** Los números de un bando, dichos como lo que son en su teoría. */
function balance(s: State, p: number): { bien: string; costo: string } {
  const pl = s.players[p], st = pl.stats, c = pl.civ, mio = s.ents.filter((e) => e.owner === p), eds = mio.filter((e) => e.kind === 'building' && e.done).length;
  const bien: Record<CivId, string> = {
    talleres: `Se produjeron ${num(st.gathered)} recursos sin un plan para todos.`, liga: `Las caravanas hicieron ${num(st.viajes ?? 0)} viajes a la feria.`,
    propiedad: `Las cercas llegaron a cubrir ${num(pl.idea?.terreno ?? 0)}% del Valle.`, destruccion: `Hubo ${pl.upgrades.length} inventos y se llegó a la era ${RULES.eras[pl.era - 1].nombre}.`,
    comuna: `${mio.filter((e) => e.kind === 'unit').length} personas terminaron organizadas en la era ${RULES.eras[pl.era - 1].nombre}.`, vanguardia: `Los puestos se sostuvieron ${reloj((st.frente ?? 0))} cerca del rival.`,
    planificacion: `Se cumplieron ${num(st.metas ?? 0)} metas del plan.`, hegemonia: `Los Maestros convencieron a ${num(st.sumadas ?? 0)} rivales.`,
    demanda: `La rueda giró a pleno ${reloj(st.pleno ?? 0)} y se ${st.creditos === 1 ? 'pidió un crédito' : `pidieron ${num(st.creditos ?? 0)} créditos`}.`, huelga: `Pararon ${num(st.huelguistas ?? 0)} trabajadores en ${num(pl.huelga?.n ?? 0)} ${pl.huelga?.n === 1 ? 'huelga' : 'huelgas'}.`,
  };
  return { bien: bien[c], costo: `Costó ${num(st.lost)} ${st.lost === 1 ? 'vida' : 'vidas'}. Quedaron ${eds} edificios en pie.` };
}
/** Al terminar: qué hizo cada bando, qué dirían los dos consejeros y tres preguntas sin puntaje. */
export function informeScreen(s: State, o: { titulo: string; seguir: [string, () => void]; back: [string, () => void]; cuaderno: () => void; mirando?: boolean }) {
  const cap = s.campana, c = s.players[0].civ, F = CAMPANA.fichas[c], K = cap && capituloDeCampana(cap), n = nombres(s, !!o.mirando);
  const lado = (p: number) => { const q = s.players[p].civ, b = balance(s, p); return h('div', { class: 'lado-i', style: `--c:${COLOR_CSS[p]}` }, h('div', { class: 'titulo-f' }, emblema(q, 'mini-e', COLOR_CSS[p]), h('b', {}, o.mirando ? n[p] : p ? `Rival: ${CIVS[q].corto}` : `Vos: ${CIVS[q].corto}`)), h('p', {}, b.bien), h('p', {}, b.costo)); };
  const decidiste = cap && K ? cap.eligio.map((i, k) => h('li', {}, h('b', {}, K.dilemas[k].opciones[i].texto), ` (la otra era «${K.dilemas[k].opciones[1 - i].texto}»)`)) : [];
  const r = s.revancha, donde = MAPAS[s.kind];
  return h('div', { class: 'pantalla' }, h('div', { class: 'caja informe' }, h('h2', {}, o.titulo), h('p', { class: 'pregunta' }, r ? PREGUNTA_REVANCHA : F.pregunta),
    r ? h('p', { class: 'relato' }, `Jugaste en ${donde.nombre}, donde a ${CIVS[r].nombre} le conviene el terreno: ${donde.porque} ${s.winner === 0 ? 'Le ganaste igual.' : 'Esta vez ganó.'} ¿Cuánto fue por la idea y cuánto por el lugar donde le tocó? Los dos bandos lo pensaron: Smith decía que dividir el trabajo depende del tamaño del mercado, y Marx, que la gente hace su historia, pero no de la nada.`) : null,
    K ? dice(quienDice(c, 'cierre'), K.cierre) : null,
    h('div', { class: 'dos' }, lado(0), lado(1)),
    h('div', { class: 'dos' }, dice(quienDice(c, 'idea'), CAMPANA.tarjetas[c].idea), dice(quienDice(c, 'critica'), CAMPANA.tarjetas[c].critica)),
    decidiste.length ? h('div', { class: 'pensar' }, h('b', {}, 'Lo que decidiste'), h('ul', {}, ...decidiste)) : null,
    h('div', { class: 'pensar' }, h('b', {}, 'Para pensar o discutir con alguien'), h('ul', {}, ...F.preguntas.map((q) => h('li', {}, q)))),
    h('div', { class: 'fila pie' }, button(o.back[0], o.back[1]), button('Cuaderno', o.cuaderno), button(o.seguir[0], o.seguir[1], 'principal'))));
}
export const perdisteScreen = (titulo: string, o: { facil: () => void; otra: () => void; back: () => void }) => screen(h('h2', {}, 'Cayó tu Sede'), h('p', {}, `«${titulo}» quedó sin terminar. Lo que ya viste sigue anotado en el cuaderno.`), h('p', { class: 'nota' }, 'Más fácil: empezás con más recursos y tres Lanceros, y el rival va más lento.'), h('div', { class: 'fila pie' }, button('Capítulos', o.back), button('Más fácil', o.facil), button('Intentar de nuevo', o.otra, 'principal')));

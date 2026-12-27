/** Pantallas de la campaña: capítulos, tarjetas que explican, dilemas, cuaderno e informe final. */
import { CAMPANA, capituloDe, hayRevancha, mide, quienDice, siguiente, type Dilema, type Efecto, type Mision, type Opcion, type Progreso, type TarjetaId } from '../campana';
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
export function campanaScreen(p: Progreso, enCurso: { cap: CivId; tick: number; revancha?: boolean } | null, a: { seguir(): void; jugar(c: CivId): void; revancha(c: CivId): void; prologo(): void; epilogo(): void; cuaderno(): void; back(): void }) {
  const toca = siguiente(p), todos = p.hechos.length === CAMPANA.capitulos.length;
  const detalle = h('div', { class: 'cap-det' }), acciones = h('div', { class: 'juntos' });
  const ver = (c: CivId) => {
    const k = capituloDe(c), F = CAMPANA.fichas[c];
    for (const b of lista.querySelectorAll('button')) b.classList.toggle('elegida', b.dataset.c === c);
    detalle.style.setProperty('--c', CIVS[c].color);
    detalle.replaceChildren(h('div', { class: 'titulo-f' }, emblema(c), h('div', {}, h('h3', {}, k.titulo), chapa(bloqueDe(c)))), h('p', { class: 'pregunta' }, F.pregunta),
      h('p', { class: 'sub' }, `Jugás con ${CIVS[c].nombre} contra ${CIVS[k.rival].nombre}${k.mapa ? `, en ${MAPAS[k.mapa].nombre}` : ''}. Idea de ${CIVS[c].autor}.`));
    // Al pie, para que se vea sin deslizar en un teléfono chico.
    acciones.replaceChildren(...[enCurso?.cap === c && button(`${enCurso.revancha ? 'Seguir la revancha' : 'Seguir'} (${reloj(enCurso.tick)})`, a.seguir, 'principal'), p.hechos.includes(c) && hayRevancha(c) && !(enCurso?.cap === c && enCurso.revancha) && button(p.revanchas?.includes(c) ? 'Revancha ✓' : 'Revancha', () => a.revancha(c)), button(enCurso?.cap === c && !enCurso.revancha ? 'Empezar de nuevo' : p.hechos.includes(c) ? 'Jugar otra vez' : 'Jugar', () => a.jugar(c), enCurso?.cap === c ? '' : 'principal')].filter((x): x is HTMLButtonElement => !!x));
  };
  const lista = h('div', { class: 'capitulos' }, ...CAMPANA.capitulos.map((k, i) => h('button', { class: `cap ${bloqueDe(k.civ)} ${p.hechos.includes(k.civ) ? 'hecho' : ''}`, 'data-c': k.civ, style: `--c:${CIVS[k.civ].color}`, onclick: () => ver(k.civ) },
    emblema(k.civ, 'mini-e'), h('span', {}, h('small', {}, `Capítulo ${i + 1}`), h('b', {}, k.titulo)), p.hechos.includes(k.civ) && h('i', { class: 'tilde', 'aria-label': 'Terminado' }, '✓'))));
  ver(enCurso?.cap ?? toca ?? CAMPANA.capitulos[0].civ);
  return h('div', { class: 'pantalla' }, h('div', { class: 'caja campana-c' },
    h('div', { class: 'cab-c' }, h('h2', {}, CAMPANA.titulo), h('b', { class: 'cuantos' }, `${p.hechos.length} de ${CAMPANA.capitulos.length}`)),
    p.hechos.length ? null : h('p', { class: 'relato' }, CAMPANA.presenta),
    h('div', { class: 'dos cuerpo-c' }, lista, detalle),
    todos && h('div', { class: 'epilogo' }, h('b', {}, `Epílogo: ${CAMPANA.epilogo.titulo}. `), CAMPANA.epilogo.texto, ' ', button('Jugar el epílogo', a.epilogo, 'principal')),
    h('div', { class: 'fila pie' }, button('Volver', a.back), button('Prólogo', a.prologo), button('Cuaderno', a.cuaderno), acciones)));
}

/** Antes de empezar: la pregunta, quién la defiende y qué hay que hacer. */
export function introScreen(c: CivId, empezar: () => void, back: () => void) {
  const k = capituloDe(c), i = CAMPANA.capitulos.indexOf(k) + 1;
  return h('div', { class: 'pantalla' }, h('div', { class: 'caja intro-c', style: `--c:${CIVS[c].color}` },
    h('div', { class: 'titulo-f' }, emblema(c, 'gigante'), h('div', {}, h('small', {}, `Capítulo ${i}`), h('h2', {}, k.titulo), chapa(bloqueDe(c)))),
    h('p', { class: 'pregunta' }, CAMPANA.fichas[c].pregunta), dice(quienDice(c, 'intro'), k.intro),
    h('div', { class: 'con-terreno' }, h('ol', { class: 'misiones' }, ...k.mision.map((m) => h('li', {}, m.texto))),
      k.mapa && h('div', { class: 'terreno-c' }, miniaturaDe(k.mapa, k.seed), h('p', {}, h('b', {}, `${MAPAS[k.mapa].nombre}. `), MAPAS[k.mapa].terreno))),
    h('div', { class: 'fila pie' }, button('Volver', back), button('Empezar', empezar, 'principal'))));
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
export function cuadernoScreen(p: Progreso, back: () => void, en: CivId = 'talleres') {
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
      h('div', { class: 'fila pie' }, button('Volver', back, 'principal'))));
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
  const cap = s.campana, c = s.players[0].civ, F = CAMPANA.fichas[c], K = cap && capituloDe(cap.cap), n = nombres(s, !!o.mirando);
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
export const perdisteScreen = (c: CivId, otra: () => void, back: () => void) => screen(h('h2', {}, 'Cayó tu Sede'), h('p', {}, `${capituloDe(c).titulo} quedó sin terminar. Lo que ya viste sigue anotado en el cuaderno.`), h('div', { class: 'fila pie' }, button('Capítulos', back), button('Intentar de nuevo', otra, 'principal')));

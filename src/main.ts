import { ambientar, callaConsejo, decir, estadoAudio, hablar, lema, medirSonidos, medirTema, play, resumeAudio, setVolumen, suspendAudio, TIENEN_SONIDO, unlockAudio } from './audio/audio';
import { cargarArte } from './iso/arte';
import { Partida, type Papel } from './partida';
import { command } from './sim/commands';
import { bloqueDe, type BloqueId, type CivId } from './sim/data';
import { createGame, deserialize, serialize } from './sim/state';
import { step } from './sim/step';
import type { State } from './sim/types';
import { createTutorial } from './tutorial';
import { avance, BANDOS, CAMPANA, capituloDe, capituloDeCampana, crearCapitulo, crearFinal, crearRevancha, elegir, hayMesa, otroBando, PARADAS, progresoVacio, siguiente, type Parada, type Progreso } from './campana';
import { elenco, Funcion, guionDe, vozDe, type Momento as MomentoEscena, type Pieza } from './escenas';
import { cine } from './ui/cine';
import { campanaScreen, cuadernoScreen, dilemaScreen, finalScreen, informeScreen, introScreen, mesaScreen, misionTexto, perdisteScreen, revanchaScreen, rotulo } from './ui/campana';
import { h, reloj } from './ui/dom';
import { grafico } from './ui/grafico';
import { icono, prepararPunteros, usarArte } from './ui/iconos';
import { caminos, tablaPuntos } from './ui/tablero';
import { charlaScreen } from './ui/charla';
import { logrosScreen, tarjetaLogro } from './ui/logros';
import { pensadorScreen } from './ui/pensadores';
import { porElegir } from './sim/pensadores';
import { alGanar, enPartida, type Hazañas, type LogroId } from './logros';
import NOVEDADES from '../data/novedades.json';
import { button, civsScreen, TITULO, endScreen, guardadasScreen, menu, nombres, novedadesDesde, novedadesScreen, optionsScreen, controlesScreen, presentacion, screen, setupScreen, statsTable, type Options, type Setup } from './ui/screens';

declare global {
  interface Window {
    Android?: { pantallaEncendida(on: boolean): void };
    webkit?: { messageHandlers?: { pantalla?: { postMessage(on: boolean): void } } };
    /** Aplicación de PC. */
    escritorio?: { salir(): void; pantallaCompleta(): void };
    juegoAtras?: () => boolean;
    juegoFondo?: () => void;
    juego?: unknown;
  }
}

const SAVE = 'myc.partida', PREFS = 'myc.opciones', ARMADO = 'myc.armado', MARCADOR = 'myc.marcador', CAMP = 'myc.campana', CAPITULO = 'myc.campana.partida';
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* sin espacio o en modo privado */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* idem */ } },
  leer(k: string): object { try { return JSON.parse(store.get(k) ?? '{}') as object; } catch { return {}; } },
};
const pc = !!window.escritorio || window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const options: Options = { sonido: true, efectos: 0.7, musica: 0.4, voces: 0.9, rival: true, explicaciones: 'breves', speed: 1, escala: 1, barras: false, actitud: 'agresiva', calidad: 'automatica', bordes: pc, camara: 1, ...store.leer(PREFS) };
// Antes los bordes venían apagados en el navegador: a quien ya tenía opciones guardadas se le encienden una vez.
if (!('camara' in store.leer(PREFS))) options.bordes = pc;
if (pc) prepararPunteros().catch(() => { /* queda el del sistema */ });
const setup: Setup = { mirar: false, civ: 'talleres', rival: 'comuna', nivelA: 'normal', level: 'facil', favorite: 'comida', favoriteB: 'comida', kind: 'llanura', size: 'chico', semilla: '', reglas: 'ideas', sucesos: true, ...store.leer(ARMADO) };

const ui = document.getElementById('ui')!;
let partida: Partida | null = null;
let overlay: HTMLElement | null = null;
let back: (() => void) | null = null;

function aplicar() {
  partida?.actitud();
  setVolumen(options.efectos, options.musica, options.voces, !options.sonido);
  document.documentElement.style.fontSize = `${16 * options.escala}px`;
}
aplicar();

let cartel: HTMLElement | null = null;
function show(el: HTMLElement | null, goBack: (() => void) | null = null) {
  overlay?.remove(); cartel?.remove(); cartel = null;
  overlay = el; back = goBack;
  if (partida) partida.tapada = !!el;
  if (el) ui.append(el);
}

/** Prende y apaga todo el sonido; el botón cambia de dibujo. */
function botonSonido() {
  const b = h('button', { class: 'sonido', onclick: () => { options.sonido = !options.sonido; guardarOpciones(); pinta(); } });
  const pinta = () => { b.replaceChildren(icono(options.sonido ? 'sonido' : 'mudo'), options.sonido ? 'Sonido' : 'Sin sonido'); b.setAttribute('aria-pressed', String(options.sonido)); b.setAttribute('aria-label', options.sonido ? 'Apagar el sonido' : 'Prender el sonido'); };
  pinta(); return b;
}

let lock: { release(): Promise<void> } | null = null;
function awake(on: boolean) {
  window.Android?.pantallaEncendida(on);
  window.webkit?.messageHandlers?.pantalla?.postMessage(on);
  const nav = navigator as Navigator & { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } };
  if (on) nav.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
  else { lock?.release().catch(() => {}); lock = null; }
}

function savedGame(): State | null {
  const text = store.get(SAVE);
  if (!text) return null;
  try { return deserialize(text); } catch { store.del(SAVE); return null; }
}
/** Al empezar otra partida, la que estaba a medias no se pierde: pasa a la lista de guardadas. */
const OTRAS = 'myc.partidas', TOPE_OTRAS = 3;
const otras = (): string[] => { try { const l = JSON.parse(store.get(OTRAS) ?? '[]') as unknown; return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : []; } catch { return []; } };
function ponerOtras(l: string[]) { if (l.length) store.set(OTRAS, JSON.stringify(l)); else store.del(OTRAS); }
function apartar(clave = SAVE) {
  const s = clave === SAVE ? savedGame() : capituloGuardado(), t = store.get(clave);
  // Una partida recién empezada no vale la pena guardarla.
  if (s && t && s.tick > 600) ponerOtras([t, ...otras()].slice(0, TOPE_OTRAS));
  store.del(clave);
}
function showGuardadas() {
  const l = otras().flatMap((t) => { try { return [{ t, s: deserialize(t) }]; } catch { return []; } });
  if (!l.length) return showMenu();
  const sin = (t: string) => ponerOtras(otras().filter((x) => x !== t));
  play('pantalla');
  show(guardadasScreen(l.map(({ t, s }) => ({ s, seguir: () => { sin(t); apartar(claveDe(s)); begin(deserialize(t)); save(); },
    borrar: () => show(screen(h('h2', {}, '¿Borrar esta partida?'), h('div', { class: 'fila' }, button('No', showGuardadas, 'principal'), button('Sí, borrarla', () => { sin(t); showGuardadas(); }, 'no'))), showGuardadas) })), showMenu), showMenu);
}
/** Logros de este aparato. */
const LOGRO = 'myc.logros';
function hazañas(): Hazañas { const l = store.leer(LOGRO) as Partial<Hazañas>; return { tiene: Array.isArray(l.tiene) ? l.tiene : [], civs: Array.isArray(l.civs) ? l.civs : [] }; }
function premiar(l: LogroId[], H = hazañas()) {
  const nuevos = l.filter((x) => !H.tiene.includes(x)); H.tiene.push(...nuevos); store.set(LOGRO, JSON.stringify(H)); if (!nuevos.length) return;
  play('logro'); document.querySelector('.logro-nuevo')?.remove(); const t = tarjetaLogro(nuevos); document.body.append(t); setTimeout(() => t.remove(), 5200);
}
setInterval(() => { const s = enJuego(); if (s && s.winner === null && partida!.papel === 'juega') { const l = enPartida(s); if (l.length && l.some((x) => !hazañas().tiene.includes(x))) premiar(l); } }, 1000);
const verLogros = () => { play('pantalla'); show(logrosScreen(hazañas().tiene, showMenu), showMenu); };
const enJuego = () => (partida?.state && partida.papel !== 'demo' ? partida.state : null);
function save() { if (partida?.papel === 'juega' && partida.state && partida.state.winner === null) store.set(claveDe(partida.state), serialize(partida.state)); }
/** El capítulo en curso se guarda aparte: no pisa la partida libre. */
const claveDe = (s: State) => (s.campana || s.revancha ? CAPITULO : SAVE);

function begin(s: State, papel: Papel = 'juega') {
  partida!.abrir(s, papel); show(null); awake(true);
  ambientar({ tema: s.players[0].civ, era: s.players[0].era, momento: partida!.momento() }); play('inicio');
  if (papel === 'tutorial' || s.tick > 20) return;
  lema(s.players[0].civ, 0.25);
  if (s.campana) return; // la presentación ya la hizo el consejero
  if (papel === 'juega') decir(`lema-${s.players[0].civ}`, 'aviso', 2.2);
  // Quién contra quién, y el truco propio. Se va sola o al tocar.
  const c = cartel = presentacion(s, papel === 'mira'), fuera = () => { c.classList.add('sale'); setTimeout(() => c.remove(), 400); };
  ui.append(c); setTimeout(fuera, 7000); window.addEventListener('pointerdown', () => setTimeout(fuera, 150), { once: true });
}

/** Detrás del menú se ve una partida de verdad entre dos bots. */
function demo() {
  if (!partida) return;
  // Se adelanta antes de abrirla: así los dibujos de la placa se cargan una sola vez.
  const s = createGame(4711 + ((Math.random() * 5) | 0), [{ civ: 'comuna', bot: 'normal' }, { civ: 'talleres', bot: 'normal' }], { sucesos: true, ovejas: true, sellos: true });
  for (let i = 0; i < 900; i++) step(s);
  partida.abrir(s, 'demo');
}

declare const __VERSION_JUEGO__: string;
const VERSION = __VERSION_JUEGO__, NOVEDAD = 'myc.novedades', VISTA_CAMP = 'myc.campana.vista';
const verNovedades = () => { play('pantalla'); show(novedadesScreen(VERSION, showMenu, showCampana), showMenu); };
/** Una sola vez por tanda de novedades, y solo a quien ya jugaba: el que recién llega no tiene con qué comparar. */
function tocaNovedades() {
  const conocido = [SAVE, PREFS, ARMADO, MARCADOR, CAMP].some((k) => store.get(k) !== null), ultima = store.get(NOVEDAD);
  store.set(NOVEDAD, NOVEDADES.id);
  return conocido && ultima !== NOVEDADES.id ? novedadesDesde(ultima) : null;
}
function showMenu() {
  if (partida?.pausada || partida && partida.papel !== 'demo' || partida && !partida.state) demo();
  awake(false);
  ambientar({ tema: 'menu', era: 3 });
  // En la web, sin instalar: ofrece la página que instala según el dispositivo.
  const web = location.protocol.startsWith('http') && !!document.querySelector('link[rel=manifest]') && !(navigator as { standalone?: boolean }).standalone && !matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  show(menu({
    version: VERSION, hechos: BANDOS.reduce((n, b) => n + avance(progreso(), b), 0), capitulos: PARADAS * 2, nueva: !store.get(VISTA_CAMP) && !progreso().hechos.length, novedades: verNovedades,
    canContinue: !!savedGame(), guardadas: otras().length, verGuardadas: showGuardadas, marcador: marcador(), web, pc: !!window.escritorio,
    play: () => armar(false), observe: () => armar(true),
    resume: () => { const s = savedGame(); if (s) begin(s); else showMenu(); },
    tutorial: () => begin(createTutorial(), 'tutorial'), campana: showCampana,
    logros: verLogros, tieneLogros: hazañas().tiene.length,
    civs: () => { play('pantalla'); show(civsScreen(showMenu, 'historia', musicaDeFicha), showMenu); },
    options: () => play('pantalla') ?? verOpciones(showMenu),
    install: () => { location.href = 'instalar.html'; },
    quit: () => window.escritorio!.salir(), sonido: botonSonido(),
  }));
  // Lo lee la prueba que abre la app recién compilada.
  console.log(`MENU ${VERSION} ${[...document.querySelectorAll('.portada .columna button')].map((b) => b.getAttribute('aria-label') ?? b.textContent).join('|')}`);
}

/** Partidas ganadas por cada sistema contra el otro, en este aparato. */
function marcador(): { mercado: number; comuna: number } { return { mercado: 0, comuna: 0, ...store.leer(MARCADOR) }; }
function anotarGanador(s: State) {
  const bando = s.players.map((p) => bloqueDe(p.civ)), g = s.winner;
  if (g === null || bando[0] === bando[1]) return; // entre facciones del mismo sistema no se discute nada
  const m = marcador(); m[bando[g]]++; store.set(MARCADOR, JSON.stringify(m));
}

/** En la historia y en las fichas suena el tema de lo que se está leyendo. */
const musicaDeFicha = (en: string) => ambientar({ tema: en, era: en === 'historia' ? 2 : 3, momento: en === 'historia' ? 'calma' : 'prospera' });
function armar(mirar: boolean) {
  ambientar({ tema: 'armar', era: 2 }); play('pantalla');
  // Al elegir una facción se escucha su melodía.
  show(setupScreen({ ...setup, mirar }, empezar, showMenu, (c) => lema(c)), showMenu);
}
function empezar(s: Setup) {
  Object.assign(setup, s); store.set(ARMADO, JSON.stringify(setup));
  const seed = s.semilla ? Number(s.semilla) : (Math.random() * 1e9) | 0;
  const g = createGame(seed, [{ civ: s.civ, bot: s.mirar ? s.nivelA : null, favorite: s.favorite }, { civ: s.rival, bot: s.level, favorite: s.favoriteB }], { kind: s.kind, size: s.size, reglas: s.reglas, sucesos: s.sucesos, pensadores: true, ovejas: true, sellos: true });
  if (!s.mirar) apartar();
  begin(g, s.mirar ? 'mira' : 'juega');
  if (!s.mirar) save();
}

function verOpciones(volver: () => void) {
  const yo = () => verOpciones(volver);
  show(optionsScreen(options, pc, guardarOpciones, volver, () => show(controlesScreen(pc, yo), yo)), volver);
}
function guardarOpciones() { aplicar(); store.set(PREFS, JSON.stringify(options)); play('toque'); }
function resume() { partida!.pausada = false; show(null); awake(true); const s = enJuego(); if (s) ambientar({ tema: s.players[0].civ, era: s.players[0].era, momento: partida!.momento() }); }

/** En el navegador hace falta para que el puntero no se escape de la ventana al ir contra el borde. */
function pantallaCompleta() {
  if (window.escritorio) return window.escritorio.pantallaCompleta();
  if (document.fullscreenElement) return void document.exitFullscreen();
  // Donde se puede, Escape sigue siendo del juego; para salir se lo deja apretado.
  document.documentElement.requestFullscreen().then(() => (navigator as { keyboard?: { lock?(k: string[]): Promise<void> } }).keyboard?.lock?.(['Escape'])).catch(() => {});
}
function showPause() {
  const s = enJuego(), p = partida!;
  if (!s || s.winner !== null) return;
  p.pausada = true; save(); awake(false);
  ambientar({ tema: s.players[0].civ, era: s.players[0].era, momento: 'calma', suave: 0.35 }); play('pantalla');
  const juega = p.papel === 'juega';
  show(screen(
    h('h2', {}, 'Pausa'),
    h('div', { class: 'columna' },
      button('Seguir', resume, 'principal'),
      juega ? button('Decir algo', showCharla) : null,
      p.mensajes.length ? button('Mensajes', () => { play('pantalla'); showMensajes(); }) : null,
      s.campana ? button('Misión', () => { p.pausada = false; showMision(); }) : button('Cuaderno', () => { play('pantalla'); show(cuadernoScreen(progreso(), showPause, s.players[0].civ), showPause); }),
      button('Árbol de mejoras', () => { play('pantalla'); show(civsScreen(showPause, s.players[0].civ), showPause); }),
      button('Opciones', () => verOpciones(showPause)),
      botonSonido(),
      window.escritorio || (pc && document.fullscreenEnabled) ? button('Pantalla completa', pantallaCompleta) : null,
      juega ? button('Rendirme', () => show(screen(h('h2', {}, '¿Te rendís?'), h('div', { class: 'fila' }, button('No', showPause, 'principal'), button('Sí, me rindo', () => { play('cancelar'); command(s, 0, { t: 'surrender' }); finish(s); }, 'no'))), showPause)) : null,
      button(p.papel === 'tutorial' ? 'Salir del tutorial' : juega ? 'Guardar y salir' : 'Salir', () => { save(); showMenu(); })),
    h('p', { class: 'nota' }, `Mapa número ${s.seed}`)), resume);
}

/** Decirle algo al rival. Frena la partida mientras se escribe. */
function showCharla() {
  const s = enJuego(), p = partida!; if (!s || s.winner !== null || p.papel !== 'juega') return;
  p.pausada = true; play('pantalla');
  show(charlaScreen((t) => { resume(); const q = p.charlar(t); if (q) premiar([q === 'risa' ? 'risa' : 'parada']); }, resume), resume);
}
/** A quién se lee en esta era. Se puede dejar para después. */
function showPensador() {
  const s = enJuego(), p = partida!; if (!s || s.winner !== null || p.papel !== 'juega') return;
  const era = porElegir(s, 0); if (!era) return; p.pausada = true; play('pantalla');
  show(pensadorScreen(s, era, (id) => { command(s, 0, { t: 'pensador', id }); resume(); play('asamblea'); save(); p.hud.update(); }, resume), resume);
}

/** Todo lo que el juego fue avisando, lo último arriba. */
function showMensajes() {
  const p = partida!;
  show(screen(h('h2', {}, 'Mensajes'), h('div', { class: 'mensajes' }, ...[...p.mensajes].reverse().map((m) => {
    const c = [h('i', {}), h('small', {}, reloj(m.tick)), h('span', {}, m.texto)];
    return m.donde ? h('button', { class: `msj ${m.tipo}`, onclick: () => { p.enfocar(m.donde!.x, m.donde!.y); resume(); } }, ...c, icono('ojo')) : h('div', { class: `msj ${m.tipo}` }, ...c);
  })), h('div', { class: 'fila pie' }, button('Volver', showPause, 'principal'))), showPause);
}

function showStats() {
  const s = enJuego(); if (!s) return;
  const p = partida!, antes = p.pausada, mira = p.papel === 'mira', n = mira ? nombres(s, true) : ['Vos', 'Rival'] as [string, string], volver = () => { p.pausada = antes; show(null); };
  p.pausada = true; play('pantalla');
  show(h('div', { class: 'pantalla' }, h('div', { class: 'caja fin' }, h('h2', {}, 'Quién va ganando'), tablaPuntos(s, n), caminos(s, mira), h('div', { class: 'dos' }, grafico(s, n), statsTable(s, n)), h('div', { class: 'fila pie' }, button('Volver', volver, 'principal')))), volver);
}

function finish(s: State) {
  const p = partida!;
  if (p.papel === 'demo') return demo();
  const mira = p.papel === 'mira';
  if (p.papel === 'juega') store.del(claveDe(s));
  if (p.papel === 'juega') { const H = hazañas(); premiar(alGanar(s, H), H); }
  if (s.campana) return s.winner === 0 ? capituloHecho(s) : capituloPerdido(s);
  if (p.papel === 'juega' || mira) anotarGanador(s);
  // El tema del que ganó cierra la partida en marcha; si perdiste, el tuyo se despide despacio.
  const gano = mira || s.winner === 0; ambientar({ tema: s.players[gano ? s.winner ?? 0 : 0].civ, era: 2, cierre: gano ? 'victoria' : 'derrota' });
  if (!estadoAudio().orquesta) play(gano ? 'victoria' : 'derrota');
  if (!mira) decir(gano ? 'gana' : 'pierde', 'aviso', 1.2);
  p.pausada = true; awake(false);
  if (s.revancha) { const R = progreso(); R.revanchas = [...new Set([...(R.revanchas ?? []), s.revancha])]; store.set(CAMP, JSON.stringify(R)); }
  const cierre = () => show(endScreen(s, mira, () => armar(mira), s.revancha ? showCampana : showMenu, informe), showMenu);
  const informe = () => { play('pantalla'); show(informeScreen(s, { titulo: 'Qué hizo cada uno', mirando: mira, seguir: [mira ? 'Otra vez' : 'Otra partida', () => armar(mira)], back: ['Volver', cierre], cuaderno: () => show(cuadernoScreen(progreso(), informe, s.players[0].civ), informe) }), cierre); };
  cierre();
}

// ---------- campaña ----------
function progreso(): Progreso { return { ...progresoVacio(), ...store.leer(CAMP) }; }
function capituloGuardado(): State | null { const t = store.get(CAPITULO); if (!t) return null; try { const s = deserialize(t); return s.campana || s.revancha ? s : null; } catch { store.del(CAPITULO); return null; } }
function anotarVista(c: string, t: string) { const p = progreso(), k = `${c}-${t}`; if (!p.vistas.includes(k)) { p.vistas.push(k); store.set(CAMP, JSON.stringify(p)); } }
let bandoVisto: BloqueId | null = null;
/** Sin haber elegido: la del capítulo a medias, si no la que ya empezaste. */
const showCampana = () => abrirCampana();
function abrirCampana(cual?: BloqueId) {
  if (partida?.pausada || partida && partida.papel !== 'demo' || partida && !partida.state) demo();
  play('pantalla'); ambientar({ tema: 'historia', era: 2, momento: 'calma' }); store.set(VISTA_CAMP, 'si');
  const g = capituloGuardado(), P = progreso(), de = g && (g.campana ? g.campana.final ?? bloqueDe(g.campana.cap) : bloqueDe(g.revancha!));
  const b = bandoVisto = cual ?? bandoVisto ?? de ?? BANDOS.find((q) => { const n = avance(P, q); return n > 0 && n < PARADAS; }) ?? 'mercado';
  show(campanaScreen(P, b, g && { bando: de!, cap: g.campana?.final ? 'final' : g.campana?.cap ?? g.revancha!, tick: g.tick, revancha: !!g.revancha }, {
    ver: (q) => abrirCampana(q),
    seguir: () => { const s = capituloGuardado(); if (s) begin(s); else showCampana(); },
    jugar: (q, c) => { play('pantalla'); ambientar({ tema: c === 'final' ? CAMPANA.campanas[q].final.civ : c, era: 2, momento: c === 'final' ? 'acecho' : 'prospera' }); presentar(q, c); },
    revancha: (c) => { play('pantalla'); ambientar({ tema: capituloDe(c).rival, era: 2, momento: 'calma' }); show(revanchaScreen(c, () => { apartar(CAPITULO); begin(crearRevancha(c)); save(); }, showCampana), showCampana); },
    prologo: () => begin(createTutorial(), 'tutorial'), mesa: showMesa,
    cuaderno: () => { play('pantalla'); verCuaderno(CAMPANA.campanas[b].capitulos[0].civ); }, back: showMenu,
  }), showMenu);
}
/** Una escena de la campaña y, al terminar o saltarla, lo que sigue. */
function verEscena(c: Pieza, m: MomentoEscena, despues: () => void) {
  const g = guionDe(c, m); if (!g) return despues();
  callaConsejo(); anotarVista(c, m); awake(true);
  const f = new Funcion(c, m, g), p = partida!;
  const fin = () => { p.actuando = null; p.pausada = true; callaConsejo(); awake(false); show(null); despues(); }, voz = () => { callaConsejo(); void hablar(vozDe(c, m, f.toma), 'consejo', 0.3); };
  const k = cine(f, () => p.siguienteToma(), fin);
  p.actuar({ f, toma: () => { k.toma(); voz(); }, cuadro: k.cuadro, fin }); show(k.el, fin);
  ambientar({ tema: c.startsWith('campana_') ? 'historia' : elenco(c, g)[0], era: 2, momento: g.musica, suave: 0.7 }); voz();
}
const yaVioEscena = (c: Pieza, m: MomentoEscena) => progreso().vistas.includes(`${c}-${m}`);
const piezaDe = (b: BloqueId, c: Parada): Pieza => (c === 'final' ? `final_${b}` : c);
/** El cuaderno desde la campaña: acá no hay partida en curso, así que también se vuelven a ver las escenas. */
function verCuaderno(c: CivId) { show(cuadernoScreen(progreso(), showCampana, c, (q, m, civ) => verEscena(q, m, () => verCuaderno(civ))), showCampana); }
/** Desde el mapa de capítulos: la primera vez va el prólogo de la campaña, después la apertura y recién ahí la misión. */
function presentar(b: BloqueId, c: Parada) {
  const q = piezaDe(b, c), abre = () => (yaVioEscena(q, 'apertura') ? misionDe(b, c) : verEscena(q, 'apertura', () => misionDe(b, c, true)));
  if (yaVioEscena(`campana_${b}`, 'apertura')) abre(); else verEscena(`campana_${b}`, 'apertura', abre);
}
function misionDe(b: BloqueId, c: Parada, contada = false) {
  const back = () => { callaConsejo(); abrirCampana(b); }, otraVez = () => verEscena(piezaDe(b, c), 'apertura', () => misionDe(b, c, true)); bandoVisto = b;
  show(c === 'final' ? finalScreen(progreso(), b, (con) => { callaConsejo(); apartar(CAPITULO); begin(crearFinal(b, con, progreso().hechos)); save(); }, back, otraVez) : introScreen(c, () => { callaConsejo(); apartar(CAPITULO); begin(crearCapitulo(c)); save(); }, back, otraVez), back);
  if (!contada) decir(c === 'final' ? `c-final_${b}-intro` : `c-${c}-intro`, 'consejo', 0.5);
}
/** La última escena: hablan por turno, y se corta al salir. */
function showMesa() {
  const P = progreso(), fuera = () => { turnos.forEach(clearTimeout); callaConsejo(); showCampana(); }; let turnos: number[] = [];
  play('pantalla'); ambientar({ tema: 'historia', era: 4, momento: 'prospera' });
  if (!P.epilogo) { P.epilogo = true; store.set(CAMP, JSON.stringify(P)); }
  let en = 0.8; turnos = CAMPANA.mesa.dichos.map(([, t], i) => { const espera = en; en += t.length / 14 + 1.2; return window.setTimeout(() => decir(`c-mesa-${i + 1}`, 'consejo'), espera * 1000); });
  show(mesaScreen(() => { turnos.forEach(clearTimeout); callaConsejo(); show(cuadernoScreen(progreso(), showMesa), showMesa); }, fuera), fuera);
}
/** Frena la partida para leer y, al volver, sigue. */
function leer(c?: Parameters<typeof cuadernoScreen>[2]) { const p = partida!, antes = p.pausada; p.pausada = true; play('pantalla'); const volver = () => { p.pausada = antes; show(null); }; show(cuadernoScreen(progreso(), volver, c), volver); }
function showMision() {
  const p = partida!, s = enJuego(); if (!s?.campana) return;
  const antes = p.pausada, c = s.campana, k = capituloDeCampana(c), volver = () => { p.pausada = antes; show(null); }; p.pausada = true; play('pantalla');
  show(screen(h('small', { class: 'sobre' }, rotulo(c.final ? 'final' : c.cap, c.final)), h('h2', {}, k.titulo), h('p', { class: 'pregunta' }, CAMPANA.fichas[c.cap].pregunta),
    h('ol', { class: 'misiones' }, ...k.mision.map((m, i) => h('li', { class: i < c.paso ? 'hecha' : i === c.paso ? 'ahora' : '' }, m.texto, i === c.paso && h('b', {}, ` ${misionTexto(s, m).frac}`)))),
    h('div', { class: 'fila pie' }, button('Cuaderno', () => { show(cuadernoScreen(progreso(), () => { p.pausada = antes; showMision(); }, c.cap), volver); }), button('Seguir', volver, 'principal'))), volver);
}
function decidir(d: Parameters<typeof dilemaScreen>[1]) {
  const p = partida!, s = enJuego()!; p.pausada = true; play('asamblea');
  const seguir = () => { p.pausada = false; show(null); save(); };
  // Sin salida por atrás: hay que elegir (se puede pausar después).
  show(dilemaScreen(s.players[0].civ, d, (i) => { play('listo'); return elegir(s, i); }, seguir), () => {});
}
function capituloHecho(s: State) {
  const p = partida!, k = s.campana!, c = k.cap, b = k.final ?? bloqueDe(c), P = progreso(); p.pausada = true; awake(false); store.del(CAPITULO);
  if (k.final) P.finales = [...new Set([...(P.finales ?? []), k.final])]; else if (!P.hechos.includes(c)) P.hechos.push(c);
  store.set(CAMP, JSON.stringify(P)); bandoVisto = b; if ((P.finales ?? []).length >= 2) premiar(['campanas']);
  ambientar({ tema: c, era: 2, cierre: 'victoria' }); if (!estadoAudio().orquesta) play('victoria');
  const otro = siguiente(P, b), del = otroBando(b), fuera = () => { callaConsejo(); abrirCampana(b); };
  // Al terminar una campaña el juego invita a la otra; con las dos, a la mesa.
  const luego: [string, () => void] = otro ? [otro === 'final' ? 'La batalla final' : 'Capítulo siguiente', () => { callaConsejo(); demo(); presentar(b, otro); }] : hayMesa(P) ? [CAMPANA.mesa.titulo, () => { callaConsejo(); demo(); showMesa(); }] : [CAMPANA.campanas[del].titulo, () => { callaConsejo(); abrirCampana(del); }];
  // Terminada la campaña, primero va su epílogo.
  const sigue: [string, () => void] = !otro && !yaVioEscena(`campana_${b}`, 'cierre') ? ['El epílogo', () => { demo(); verEscena(`campana_${b}`, 'cierre', luego[1]); }] : luego;
  const informe = () => show(informeScreen(s, { titulo: k.final ? `Campaña terminada: ${CAMPANA.campanas[b].titulo}` : `Capítulo terminado: ${capituloDe(c).titulo}`, back: ['Capítulos', fuera], seguir: sigue,
    cuaderno: () => { callaConsejo(); show(cuadernoScreen(progreso(), informe, c), informe); } }), fuera);
  verEscena(k.final ? `final_${k.final}` : c, 'cierre', () => { ambientar({ tema: c, era: 2, momento: 'prospera' }); informe(); });
}
function capituloPerdido(s: State) {
  const k = s.campana!, c = k.cap; partida!.pausada = true; awake(false); ambientar({ tema: c, era: 2, cierre: 'derrota' }); if (!estadoAudio().orquesta) play('derrota'); decir('pierde', 'aviso', 1.2);
  const otra = (facil: boolean) => () => { begin(k.final ? crearFinal(k.final, c, progreso().hechos, facil) : crearCapitulo(c, facil)); save(); };
  show(perdisteScreen(capituloDeCampana(k).titulo, { facil: otra(true), otra: otra(false), back: () => showCampana() }), () => showCampana());
}

window.juegoAtras = () => {
  if (enJuego() && !overlay) { if (!partida!.atras()) showPause(); return true; }
  if (back) { back(); return true; }
  return false;
};
window.juegoFondo = () => { if (enJuego() && !overlay) showPause(); else save(); suspendAudio(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) window.juegoFondo!(); else resumeAudio(); });
window.addEventListener('pagehide', () => save());
// Cada medio minuto, por si el teléfono cierra el juego sin avisar.
setInterval(() => { if (enJuego() && !overlay) save(); }, 30000);
// Todo botón de los menús suena; los de la partida tienen cada uno lo suyo.
document.addEventListener('click', (e) => { const b = (e.target as Element).closest?.('.pantalla button'); if (b) play(/^(Volver|Menú|No|Seguir)$/.test(b.textContent ?? '') ? 'volver' : 'toque'); }, true);
// El iPhone avisa que giró antes de acomodar la página: se mide cuando el lienzo cambia de verdad, o el dedo y el dibujo quedan corridos.
const medir = () => partida?.escena.iso.remedir();
window.addEventListener('resize', medir); window.addEventListener('orientationchange', () => { for (const t of [60, 300, 900]) setTimeout(medir, t); });
new ResizeObserver(medir).observe(document.getElementById('mundo')!);
// Con el dedo, apoyar no cuenta como gesto para el audio: recién al levantar. Por eso se escuchan todos.
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(e, unlockAudio, { capture: true, passive: true });
window.addEventListener('keydown', (e) => { unlockAudio(); if (e.key === 'Escape') { window.juegoAtras!(); e.preventDefault(); } if (e.key.toLowerCase() === 'm' && (e.target as Element).tagName !== 'INPUT' && !e.repeat && !e.ctrlKey && !e.metaKey) { options.sonido = !options.sonido; guardarOpciones(); partida?.toast(options.sonido ? 'Sonido prendido' : 'Sin sonido'); } if (e.key === 'F11' && window.escritorio) { window.escritorio.pantallaCompleta(); e.preventDefault(); } });
// iOS: nada de zoom de página ni rebote.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => { if ((e.target as Element).tagName !== 'INPUT') e.preventDefault(); });
document.addEventListener('touchmove', (e) => { if (!(e.target as Element).closest('.caja, input')) e.preventDefault(); }, { passive: false });
setInterval(save, 10000);

// Actualizaciones de la versión web.
function actualizaciones() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  let reloading = false;
  const offer = (w: ServiceWorker) => {
    if (document.querySelector('.version')) return;
    document.body.append(h('div', { class: 'version' }, 'Hay una versión nueva. ', button('Actualizar', () => { save(); reloading = true; w.postMessage('actualizar'); })));
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) location.reload(); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    // Agregada al inicio, la app queda abierta días: también busca al volver.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing!;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
  }).catch(() => {});
}
// Dentro de un marco aislado el navegador lo prohíbe con un error: el juego sigue igual.
try { actualizaciones(); } catch { /* sin modo sin conexión */ }

// Para las pruebas automáticas en el navegador.
window.juego = { get state() { return partida?.state; }, get partida() { return partida; }, begin, createGame, createTutorial, crearCapitulo, verEscena, elegir, command, step, sonidos: { medir: medirSonidos, tema: medirTema, estado: estadoAudio, tienen: TIENEN_SONIDO } };

/** Reabre el juego solo, hasta dos veces seguidas. Devuelve falso si ya no conviene insistir. */
function reabrir() {
  try {
    const n = Number(sessionStorage.getItem('myc.intentos') ?? 0); if (n >= 2) return false;
    sessionStorage.setItem('myc.intentos', String(n + 1));
  } catch { return false; }
  setTimeout(() => location.reload(), 1200); return true;
}
function noAbre(motivo: string) {
  if (reabrir()) return;
  show(screen(h('h2', {}, 'No se pudo abrir el juego'), h('p', {}, 'El aparato no le está dando la placa de video. Cerrá otras aplicaciones y probá de nuevo.'), h('p', { class: 'nota' }, `Si sigue igual, actualizá el sistema o el navegador. Detalle: ${motivo}`),
    button('Reintentar', () => { try { sessionStorage.removeItem('myc.intentos'); } catch { /* sin guardado */ } location.reload(); }, 'principal')));
}
async function arrancar() {
  show(h('div', { class: 'pantalla portada' }, h('div', { class: 'caja' }, TITULO(), h('p', { class: 'sub cargando' }, 'Cargando los dibujos…'))));
  try {
    const arte = await cargarArte();
    usarArte(arte);
    partida = new Partida(document.getElementById('mundo') as HTMLCanvasElement, arte, ui, options, { pensador: showPensador, charla: showCharla, pausa: showPause, fin: finish, estadisticas: showStats, terminarTutorial: showMenu, dilema: decidir, capitulo: capituloHecho, cuaderno: (c) => leer(c), mision: showMision, vista: anotarVista, yaVio: (c, t) => progreso().vistas.includes(`${c}-${t}`) });
  } catch (e) {
    return noAbre((e as Error).message);
  }
  const { iso } = partida.escena; iso.sinPlaca = () => noAbre('el sistema sacó la placa de video y no la devolvió');
  setTimeout(() => { if (!iso.perdido) try { sessionStorage.removeItem('myc.intentos'); } catch { /* sin guardado */ } }, 30000);
  if (location.hash === '#observar') return begin(createGame(21, [{ civ: 'comuna', bot: 'dificil' }, { civ: 'vanguardia', bot: 'dificil' }], { sucesos: true, pensadores: true, ovejas: true, sellos: true }), 'mira');
  const hayNovedades = tocaNovedades();
  demo(); showMenu(); if (hayNovedades) show(novedadesScreen(VERSION, showMenu, showCampana, hayNovedades), showMenu);
}
void arrancar();

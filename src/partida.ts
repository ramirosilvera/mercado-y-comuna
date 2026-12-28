/** Una partida en pantalla: cámara, selección, órdenes, ritmo del juego y modo espectador. */
import { balido, callaConsejo, callados, conVoz, decir, hayVoz, nuevosTurnos, ambientar, edificioSuena, eventoSonoro, lema, musicaDeBatalla, paisaje, play, toque, voz } from './audio/audio';
import { Comentarios, FRASES, type Motivo } from './audio/turnos';
import type { Momento } from './audio/orquesta';
import { bindInput, type Caja } from './input/input';
import type { Arte } from './iso/arte';
import { Escena, type Vista } from './iso/escena';
import type { RGB } from './iso/gl';
import { bureaucracy, RASGOS } from './sim/rasgos';
import { canGarrison, command, convencible, resOfTile, wallLine, type Command, type Formation } from './sim/commands';
import { bloqueDe, BUILDINGS, CIVS, DT, entrena, isTroop, RESOURCES, RULES, SIZE, UNITS, type BuildingType, type Cost, type Res, type UnitType, type Upgrade, aCaballo, escalon, ESCALONES, type CivId } from './sim/data';
import { idx, inMap, WATER, WOOD } from './sim/map';
import { canPlace, centerOf, entityVisible, isTired, labrador, popCap, popUsed, sizeOf, vidaMax } from './sim/state';
import { events, step } from './sim/step';
import type { Building, Entity, GolpeId, State, Suceso, SucesoId, Unit } from './sim/types';
import { SUCESOS, type FaseValle } from './sim/sucesos';
import { CODIGOS, codigoDe } from './sim/codigos';
import { OVEJA } from './sim/ovejas';
import { SELLO } from './sim/sellos';
import { GOLPES, pensador, porElegir } from './sim/pensadores';
import { dicho } from './ui/charla';
import { porRecuadro } from './seleccion';
import { IDEAS, puntos } from './sim/victoria';
import { emblema, icono, puntero, RES_ICONO, retrato, usarFacciones, type Icono } from './ui/iconos';
import { STEPS } from './tutorial';
import type { Funcion } from './escenas';
import { capituloDeCampana, dilemaDe, llegaAliado, pasoCampana, queTarjeta, type Dilema, type TarjetaId } from './campana';
import { misionTexto, tarjeta } from './ui/campana';
import { h } from './ui/dom';
import { abre, Hud, type Mode, type Tono } from './ui/hud';
import { button, type Options } from './ui/screens';
import { BAJA, SUBE } from './iso/camara';

/** Teclas que llevan a un edificio. Las del panel son otras: ver TECLAS en ui/hud. */
const SALTOS: Record<string, BuildingType> = { j: 'cuartel', k: 'taller', l: 'mercado', u: 'fundicion' };
export const VELOCIDADES = [0.5, 1, 2, 4, 8];
const BLANCO: RGB = [255, 255, 255], VERDE: RGB = [130, 225, 110], ROJO: RGB = [255, 96, 74], ORO: RGB = [255, 211, 90];
const ZOOM = [28, 170];
const BASE = () => Math.max(40, Math.min(66, window.innerHeight / 9.8));
/** Ancho de casilla con el que arranca una partida: que entre el pueblo y su alrededor. Si alguien eligió otro, vale ese. */
const inicial = () => {
  let k = 1; try { k = Number(localStorage.getItem('myc.zoom')) || 1; } catch { /* sin guardado */ }
  return Math.max(ZOOM[0], Math.min(ZOOM[1], BASE() * k));
};
const recordar = (tw: number) => { try { localStorage.setItem('myc.zoom', (tw / BASE()).toFixed(3)); } catch { /* sin guardado */ } };
/** Alto aproximado de los edificios, para poder tocarlos también por el techo. */
const ALTOS: Partial<Record<BuildingType, number>> = { sede: 2.2, torre: 2.3, granja: 0, vivienda: 1.3, puesto: 1.4, muralla: 0.8, puerta: 1.2 };

export interface Avisos { /** Elegir pensador, o decirle algo al rival. */ pensador(): void; charla(): void; pausa(): void; fin(s: State): void; estadisticas(): void; terminarTutorial(): void;
  /** Campaña: hay que decidir, se cumplió todo, o quiere leer más (el cuaderno o la misión). */
  dilema(d: Dilema): void; capitulo(s: State): void; cuaderno(c: CivId): void; mision(): void; vista(c: CivId, t: TarjetaId): void; yaVio(c: CivId, t: TarjetaId): boolean }
export type Papel = 'juega' | 'mira' | 'tutorial' | 'demo';

/** Como lo dice el pregonero: «la era de los Gremios», «de la Industria». */
const NOMBRE_RES: Record<Res, string> = { comida: 'comida', materiales: 'madera', metal: 'metal', piedra: 'piedra' };
const articulo = (era: number) => ['de la Aldea', 'de los Gremios', 'de la Industria', 'de las Máquinas'][era - 1];

export class Partida {
  state: State | null = null;
  papel: Papel = 'demo';
  vista: Vista;
  escena: Escena;
  hud: Hud;
  pausada = false;
  /** Tapada por un menú: no recibe toques. */
  tapada = false;
  private mode: Mode = { t: 'normal' };
  private prev = new Map<number, { x: number; y: number }>();
  private acc = 0; private last = 0; private hudAt = 0; private miniAt = 0;
  private velocidad = 1; private sigue = true; private foco = { x: 0, y: 0, hasta: 0 };
  private calor: { x: number; y: number; t: number; p: number }[] = [];
  private tut: { i: number; panned: number; dichos: number } | null = null;
  private avisado = this.sinAvisar();
  /** Los mensajes de la partida, para releerlos en la pausa. */
  mensajes: { tick: number; texto: string; tipo: Tono; donde?: { x: number; y: number } }[] = [];
  private visto = { units: new Set<number>(), era: 1, alertas: {} as Record<string, number> };
  private teclas = new Set<string>(); private mouse = { x: -1, y: -1, en: false };
  private toastT = 0; private toastBox = h('div', { class: 'brindis oculto', role: 'status' }); private tutBox = h('div', { class: 'tutorial oculto' });
  private ritmo = { n: 0, desde: 0, cpu: 0 }; medicion = { fps: 0, cpu: 0 };
  /** Tapa el mapa mientras suben a la placa de video los dibujos de esta partida. */
  private telon = h('div', { class: 'telon oculto', role: 'status' }, 'Preparando el Valle…');
  private turno = 0; private arrastre = { x: 0, y: 0 }; private muro: { x0: number; y0: number; x1: number; y1: number } | null = null;

  constructor(lienzo: HTMLCanvasElement, arte: Arte, private ui: HTMLElement, public op: Options, private avisos: Avisos) {
    this.lienzo = lienzo; this.escena = new Escena(lienzo, arte, op.calidad);
    this.vista = this.nuevaVista();
    const yo = this;
    this.hud = new Hud({
      state: () => this.state!, lado: () => (this.papel === 'mira' || this.papel === 'demo' ? -1 : 0), selection: () => this.vista.selection, mode: () => this.mode,
      setMode: (m) => this.modo(m), order: (c) => this.ordenar(c), startPlacing: (t) => this.ubicar(t), pensador: () => avisos.pensador(), confirmPlacing: () => this.confirmar(false), tramos: () => this.vista.ghost?.cells?.filter((c) => c.ok).length ?? 0,
      idleWorker: () => this.inactivo(), army: () => this.elegirDonde((u) => isTroop(u.type), true), base: () => this.base(), pause: () => avisos.pausa(),
      select: (ids) => this.elegir(ids), focus: (x, y) => this.enfocar(x, y), toast: (t) => this.toast(t), negar: (m, c) => this.negar(m, c),
      cadena: false, formacion: 'cuadro' as Formation, grupos: new Map(), grupo: (n, a) => this.grupo(n, a), ultimoAviso: () => this.irAlAviso(), mirando: () => this.mirando, mirar: (x, y) => { this.sigue = false; this.enfocar(x, y); },
      espectador: {
        velocidad: () => yo.velocidad, cambiar: (d) => { yo.velocidad = VELOCIDADES[Math.max(0, Math.min(VELOCIDADES.length - 1, VELOCIDADES.indexOf(yo.velocidad) + d))]; },
        pausado: () => yo.pausada, pausar: () => { yo.pausada = !yo.pausada; }, vista: () => yo.vista.lado, ver: (l) => { yo.vista.lado = l; yo.vista.selection.clear(); },
        sigue: () => yo.sigue, seguir: () => { yo.sigue = !yo.sigue; }, estadisticas: () => avisos.estadisticas(),
      },
    });
    this.entradas(lienzo);
    requestAnimationFrame((t) => this.cuadro(t));
  }
  private get host() { return (this.hud as unknown as { host: { cadena: boolean; formacion: Formation; grupos: Map<number, number[]> } }).host; }
  private get mirando() { return this.papel === 'mira' || this.papel === 'demo'; }

  private nuevaVista(): Vista { return { x: 10, y: 10, tw: inicial(), selection: new Set(), ghost: null, box: null, marker: null, lado: 0 }; }

  abrir(s: State, papel: Papel) {
    this.cerrar();
    this.state = s; this.papel = papel; this.vista = this.nuevaVista(); this.mode = { t: 'normal' }; this.pausada = false; this.tapada = papel === 'demo';
    this.acc = 0; this.hudAt = 0; this.prev.clear(); this.calor = []; this.demolidos.clear(); this.host.cadena = false; this.host.grupos.clear(); this.host.formacion = 'cuadro'; this.velocidad = papel === 'demo' ? 1 : this.op.speed >= 1 ? 1 : 0.5; this.sigue = true; this.foco.hasta = 0; this.muro = null;
    this.vista.lado = this.mirando ? -1 : 0;
    this.escena.abrir(s); usarFacciones((p) => s.players[p].civ);
    const sede = s.ents.find((e) => e.owner === 0 && e.type === 'sede');
    if (sede) { const c = centerOf(sede); this.enfocar(c.x, c.y); }
    if (papel === 'demo') { this.vista.tw = Math.max(76, Math.min(130, window.innerHeight / 5)); this.vista.lado = -1; }
    this.visto = { units: new Set(s.ents.map((e) => e.id)), era: s.players[0].era, alertas: {} };
    // Al retomar una partida no se repiten los avisos ya pasados.
    this.avisado = { ...this.sinAvisar(), visto: s.tick > 20, eraRival: s.players[1].era, tiempo: s.tick >= 35 * 60 / DT };
    this.mensajes = []; const habla = papel === 'demo' || this.mirando ? null : s.players[1].civ, comenta = habla && papel === 'juega' && !s.campana ? habla : null;
    nuevosTurnos(habla && s.players[0].civ, this.op.rival ? comenta : null); this.rival = comenta ? new Comentarios(comenta) : null; this.hud.root.style.setProperty('--rival', CIVS[s.players[1].civ].color);
    this.toastBox.classList.add('oculto'); this.tutBox.classList.add('oculto');
    if (papel !== 'demo') { this.hud.reiniciar(); this.ui.append(this.telon, this.quePasa, this.hud.root, this.toastBox, this.tutBox); this.hud.pila.append(this.barraEra, this.cajaValle); this.telon.classList.toggle('oculto', this.escena.lista); this.hud.update(); }
    this.tut = papel === 'tutorial' ? { i: 0, panned: 0, dichos: 0 } : null;
    this.actitud();
    if (this.tut) this.mostrarPaso();
    this.explica = { dichas: new Set(), desde: 0, sale: 0, espera: 0 }; this.cajaMision.classList.toggle('oculto', !s.campana); this.quitarTarjeta(); if (papel !== 'demo') this.hud.pila.append(this.cajaMision, this.cajaTarjeta); if (s.campana) this.pintarMision(s);
  }
  /** Una escena de la campaña: el mismo mundo, con la cámara y la gente llevadas por el guion. */
  actuando: { f: Funcion; toma(): void; cuadro(): void; fin(): void } | null = null;
  actuar(a: NonNullable<Partida['actuando']>) { a.f.prepara(step); this.abrir(a.f.s, 'demo'); this.sigue = false; this.actuando = a; this.filmar(); }
  /** Pasa a la toma que sigue: lo que faltaba de esta ocurre de golpe, así el pueblo queda como tiene que estar. */
  siguienteToma() { const a = this.actuando; if (!a) return; const n = a.f.toma; for (let i = 0; i < 300 && this.actuando && a.f.toma === n; i++) if (!this.pasoDeEscena()) step(a.f.s); this.prev.clear(); this.acc = 0; }
  /** Devuelve si la escena terminó. */
  private pasoDeEscena(): boolean { const a = this.actuando; if (!a) return false; const q = a.f.paso(); if (q === 'toma') a.toma(); if (q !== 'fin') return false; this.actuando = null; this.pausada = true; a.fin(); return true; }
  private filmar() { const a = this.actuando!, c = a.f.camara(Math.min(1, this.acc / DT)); this.enfocar(c.x, c.y); this.vista.tw = c.zoom * Math.min(window.innerHeight / 5.2, window.innerWidth / 10); a.cuadro(); }
  /** Con qué actitud nacen las tropas, según Opciones. El tutorial y las escenas ponen las suyas. */
  actitud() { const s = this.state; if (s && this.papel === 'juega' && (s.players[0].actitud ?? 'agresiva') !== this.op.actitud) command(s, 0, { t: 'nacen', stance: this.op.actitud }); }
  cerrar() { this.actuando = null; this.state = null; this.tut = null; this.hud.root.remove(); this.toastBox.remove(); this.tutBox.remove(); this.telon.remove(); this.quePasa.remove(); this.cartel?.remove(); this.otroCartel?.remove(); this.barraEra.classList.add('oculto'); this.cajaValle.classList.add('oculto'); }
  private sinAvisar() { return { lleno: false, peligro: -999, visto: false, eraRival: 1, tiempo: false, minuto: false, quietos: 0, ocio: -999, cansados: false, burocracia: false, oveja: false, sello: false, pensador: 0 }; }

  toast(t: string) { this.toastBox.textContent = t; this.toastBox.classList.remove('oculto'); clearTimeout(this.toastT); this.toastT = window.setTimeout(() => this.toastBox.classList.add('oculto'), 2600); }

  /** Un aviso: queda en el registro y, si hay frase, lo dice el pregonero. Con lugar, tocarlo lleva la cámara. */
  avisar(grupo: string | null, texto: string, tipo: Tono = 'info', donde?: { x: number; y: number }, en = 0) {
    if (grupo) decir(grupo, 'aviso', en);
    this.hud.anotar(texto, tipo, donde); this.mensajes.push({ tick: this.state!.tick, texto, tipo, donde }); if (this.mensajes.length > 60) this.mensajes.shift();
  }
  /** El rival comenta la partida: poco y solo si nadie más habla. En el tutorial y en la campaña ya hablan otros. */
  private rival: Comentarios | null = null;
  private picar(m: Motivo) { this.rival?.pasa(m, this.state!.tick * DT); }
  private comentarios(s: State) {
    if (!this.rival || !this.op.rival) return;
    // Cada minuto, desde el quinto, el que va cómodo arriba lo hace notar.
    if (s.tick % (60 / DT) === 0 && s.tick >= 300 / DT && puntos(s, 1).total > puntos(s, 0).total * 1.2) this.picar('gana');
    const k = this.rival.toca(s.tick * DT, callados()); if (!k) return;
    decir(k, 'consejo'); this.avisar(null, `${CIVS[s.players[1].civ].corto}: «${FRASES[k][1]}»`, 'rival');
  }
  /** La unidad dice algo, con su subtítulo. Devuelve si habló. */
  private habla(grupo: string, nivel: 'unidad' | 'fondo' = 'unidad') { const t = decir(grupo, nivel); if (t) this.hud.decir(t); return !!t && hayVoz(); }
  /** Algo que no se puede: el motivo y, si faltan recursos, cuál. */
  private negar(motivo: string, cost?: Cost) {
    play('error'); const pl = this.state!.players[0], r = cost && motivo === 'No alcanzan los recursos' ? RESOURCES.find((x) => pl.res[x] < (cost[x] ?? 0)) : undefined;
    if (r) { decir(`falta-${r}`); return this.toast(`Falta ${NOMBRE_RES[r]}: tenés ${Math.floor(pl.res[r])} de ${cost![r]}`); }
    if (motivo.startsWith('Falta población')) decir('lleno');
    this.toast(motivo);
  }

  // ---------- cámara ----------
  enfocar(x: number, y: number) { this.vista.x = Math.max(1, Math.min(SIZE - 1, x)); this.vista.y = Math.max(1, Math.min(SIZE - 1, y)); }
  private correr(dx: number, dy: number) {
    const a = (-dx / this.vista.tw) * 2, b = -dy / this.vista.tw / BAJA;
    this.enfocar(this.vista.x + (a + b) / 2, this.vista.y + (b - a) / 2);
    if (this.tut) this.tut.panned += Math.abs(dx) + Math.abs(dy);
    if (this.mirando) this.sigue = false;
  }
  private quietoT = 0;
  /** Mientras se mueve el mapa los controles se vuelven casi transparentes, para ver más. */
  private apartar() {
    this.hud.root.classList.add('moviendo'); clearTimeout(this.quietoT);
    this.quietoT = window.setTimeout(() => { this.hud.root.classList.remove('moviendo'); }, 450);
  }
  private zoomT = 0;
  private acercar(f: number, x: number, y: number) {
    const a = this.escena.aMundo(this.vista, x, y);
    this.vista.tw = Math.max(ZOOM[0], Math.min(ZOOM[1], this.vista.tw * f));
    const b = this.escena.aMundo(this.vista, x, y); this.enfocar(this.vista.x + a.x - b.x, this.vista.y + a.y - b.y);
    if (this.papel !== 'demo') { clearTimeout(this.zoomT); const tw = this.vista.tw; this.zoomT = window.setTimeout(() => recordar(tw), 600); }
  }
  private enPantalla(x: number, y: number) { const p = this.escena.aPantalla(this.vista, x, y); return p.x > 0 && p.y > 0 && p.x < this.escena.w && p.y < this.escena.h; }
  /** De a un edificio de ese tipo por vez, dando la vuelta. */
  private saltar(tipo: BuildingType) {
    const l = this.state!.ents.filter((e): e is Building => e.kind === 'building' && e.owner === 0 && e.type === tipo && e.done);
    if (!l.length) return this.toast(`Todavía no tenés ${BUILDINGS[tipo].nombre}`);
    const e = l[(l.findIndex((q) => this.vista.selection.has(q.id)) + 1) % l.length], c = centerOf(e); this.enfocar(c.x, c.y); this.elegir([e.id]);
  }
  private base() { const e = this.state!.ents.find((x) => x.owner === 0 && x.type === 'sede'); if (e) { const c = centerOf(e); this.enfocar(c.x, c.y); this.elegir([e.id]); } }
  private irAlAviso() { const a = this.state?.players[0].alert; if (a) this.enfocar(a.x, a.y); }

  // ---------- selección ----------
  elegir(ids: number[]) { if (ids.length !== this.vista.selection.size || ids.some((i) => !this.vista.selection.has(i))) this.host.cadena = false; this.vista.selection = new Set(ids); this.modo({ t: 'normal' }); }
  modo(m: Mode) { this.mode = m; this.vista.apunta = null; if (m.t !== 'place') { this.vista.ghost = null; this.muro = null; } }
  private elegirDonde(pred: (u: Unit) => boolean, mover = false) {
    const l = this.state!.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === 0 && pred(e));
    if (!l.length) return this.toast('No tenés unidades de ese tipo');
    this.elegir(l.map((u) => u.id)); this.presentarse();
    if (mover && !l.some((u) => this.enPantalla(u.x, u.y))) this.enfocar(l[0].x, l[0].y);
  }
  private inactivo() {
    const l = this.state!.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === 0 && e.type === 'trabajador' && e.order.t === 'idle');
    if (!l.length) return this.toast('Nadie está inactivo');
    const u = l[this.turno++ % l.length]; this.elegir([u.id]); this.enfocar(u.x, u.y); this.presentarse();
  }
  private ultimoGrupo = { n: 0, t: 0 };
  grupo(n: number, asignar: boolean) {
    const g = this.host.grupos, s = this.state!;
    if (asignar) {
      const ids = s.ents.filter((e) => e.kind === 'unit' && e.owner === 0 && this.vista.selection.has(e.id)).map((e) => e.id);
      if (!ids.length) return;
      g.set(n, ids); play('orden'); return this.toast(`Grupo ${n}: ${ids.length} unidades`);
    }
    const l = s.ents.filter((e): e is Unit => e.kind === 'unit' && !!g.get(n)?.includes(e.id));
    if (!l.length) return;
    this.elegir(l.map((u) => u.id)); this.presentarse();
    const ya = performance.now(); // dos veces seguidas: va hasta el grupo
    if (this.ultimoGrupo.n === n && ya - this.ultimoGrupo.t < 500) this.enfocar(l.reduce((a, u) => a + u.x, 0) / l.length, l.reduce((a, u) => a + u.y, 0) / l.length);
    this.ultimoGrupo = { n, t: ya };
  }

  /** Con Mayúsculas la orden se encadena a la anterior. */
  private conMayus = false;
  /** Lo que derribó el propio jugador no se anuncia como pérdida. */
  private demolidos = new Set<number>();
  ordenar(c: Command) {
    if (this.mirando || !this.state) return false;
    if (this.conMayus || this.host.cadena) c.luego = true;
    if (c.t === 'demoler') for (const i of c.ids) this.demolidos.add(i);
    const ok = command(this.state, 0, c);
    if (ok) this.sonidoDe(c); else play('error');
    return ok;
  }
  /** Cada acción suena a lo que es. */
  private sonidoDe(c: Command) {
    if (this.enBondi && 'ids' in c) return eventoSonoro(c.t === 'attack' ? 'bocina' : 'motor', 0.9, 0);
    const quien = 'ids' in c && c.ids ? this.vocero(c.ids) : '';
    switch (c.t) {
      case 'gather': { const r = resOfTile(this.state!.tiles[idx(c.x, c.y)]) ?? 'comida', p = this.habla(`trabajador-${NOMBRE_RES[r]}`); conVoz(() => play(`juntar-${r}`), p); return; }
      case 'attack': { const p = this.habla(this.grito(quien, c.ids) ? 'tropa-ataca' : `${quien}-ataca`); conVoz(() => play(UNITS[quien as UnitType]?.convence ? 'orden' : 'ataque'), p); return; }
      case 'heal': { const p = this.habla('sanitario-cura'); voz('sanitario', true, p); return; }
      case 'train': play('fila'); return;
      case 'upgrade': play('investiga'); return;
      case 'age': play('subirEra'); return;
      case 'cancel': play('cancelar'); return;
      case 'bell': play('rebato'); return;
      case 'garrison': case 'leave': play('porton'); return;
      case 'rally': play('bandera'); return;
      case 'stance': play('actitud'); return;
      case 'market': play('comercio'); return;
      case 'rotate': play('silbato'); return;
      case 'priority': play('asamblea'); return;
      case 'plan': play('meta'); return;
      case 'credito': case 'huelga': return; // suenan con el suceso, igual que los del rival
      case 'work': { const b = this.state!.ents.find((e) => e.id === c.target); this.habla(b?.kind === 'building' && b.done ? (b.hp < BUILDINGS[b.type].hp ? 'trabajador-repara' : 'trabajador-granja') : 'trabajador-obra'); play('obra'); return; }
      case 'stop': case 'entrega': play('orden'); return;
      case 'demoler': play('cancelar'); return;
    }
    if (quien) voz(quien, true, this.habla(`${quien}-va`)); else play('orden');
  }
  /** Cuando ataca un grupo grande, dos de cada tres veces grita la facción entera. */
  private grito(quien: string, ids: number[]) { return ids.length >= 6 && quien !== 'trabajador' && !UNITS[quien as UnitType]?.maquina && !UNITS[quien as UnitType]?.convence && Math.random() < 0.67; }
  /** De un grupo contesta el tipo que más hay. */
  private vocero(ids: number[]) {
    const n: Record<string, number> = {}; let m = '';
    for (const e of this.state!.ents) if (e.kind === 'unit' && ids.includes(e.id)) { n[e.type] = (n[e.type] ?? 0) + 1; if (n[e.type] > (n[m] ?? 0)) m = e.type; }
    return m;
  }
  /** Suena lo que se acaba de elegir. */
  private get enBondi() { const l = this.state!.ents.filter((e) => this.vista.selection.has(e.id)); return l.length === 1 && l[0].kind === 'unit' && !!l[0].bondi; }
  private presentarse() {
    if (this.enBondi) return eventoSonoro('bocina', 0.8, 0);
    const v = this.vocero([...this.vista.selection]); if (v) return voz(v, false, !this.mirando && this.habla(`${v}-elige`));
    const b = this.state!.ents.find((e) => this.vista.selection.has(e.id)); if (b?.kind !== 'building') return play('toque');
    // En obra se oye el martillo; dañado, cruje.
    if (!b.done) return eventoSonoro('obra', 1, 0);
    edificioSuena(b.type); if (b.hp < BUILDINGS[b.type].hp * 0.5) eventoSonoro('golpeEdificio', 0.7, 0);
  }
  private marcar(x: number, y: number, color: RGB) { this.vista.marker = { x, y, color, t: performance.now() }; }

  /** Lo que se tocó, decidido al apoyar el dedo: si la unidad camina, sigue siendo la que se quiso tocar. */
  private tocado: { x: number; y: number; en: Entity | null; casilla: number; casa?: ReturnType<Partida['enCasa']> } | null = null;
  private ultima = { id: -1, t: 0 };
  /** El edificio dibujado bajo un punto, el de más adelante. */
  private casaEn(sx: number, sy: number): Building | null {
    const s = this.state!, v = this.vista, pl = v.lado < 0 ? null : s.players[v.lado]; let k = -1, casa: Building | null = null;
    for (const e of s.ents) if (e.kind === 'building' && e.x + e.y > k && (!pl || e.owner === v.lado || entityVisible(pl, e))) {
      const n = sizeOf(e), alto = ALTOS[e.type] ?? 1.5;
      for (let z = 0; z <= alto; z += 0.25) { const w = this.escena.aMundo(v, sx, sy + z * SUBE * v.tw); if (w.x >= e.x && w.x <= e.x + n && w.y >= e.y && w.y <= e.y + n) { casa = e; k = e.x + e.y; break; } }
    }
    return casa;
  }
  /** La casilla con recurso que se ve bajo un punto. Cuenta el dibujo entero: la copa del árbol también es el árbol. */
  private recursoEn(sx: number, sy: number): { i: number; d: number } | null {
    const s = this.state!, pl = s.players[0], vale = (i: number) => !!pl.explored[i] && !!resOfTile(s.tiles[i]);
    const c = this.escena.naturaEn(this.vista, sx, sy, this.mouse.en ? 2 : 9, vale); if (c?.d === 0) return c;
    const w = this.escena.aMundo(this.vista, sx, sy), x = Math.floor(w.x), y = Math.floor(w.y);
    return inMap(x, y) && vale(idx(x, y)) ? { i: idx(x, y), d: 0 } : c;
  }
  private casillaEn(x: number, y: number) { const t = this.tocado; return t && t.x === x && t.y === y ? t.casilla : this.recursoEn(x, y)?.i ?? -1; }
  /**
   * Lo que hay bajo un punto de la pantalla. Un dedo tapa varias cosas a la vez, así que decide según lo que se
   * tenga elegido: con tropas, el rival; sin nada, lo propio; y lo que ya está elegido casi no se interpone.
   */
  bajo(sx: number, sy: number): Entity | null {
    const t = this.tocado; if (t && t.x === sx && t.y === sy) return t.en && this.state!.ents.includes(t.en) ? t.en : null;
    const s = this.state!, v = this.vista, pl = v.lado < 0 ? null : s.players[v.lado], dedo = !this.mouse.en, ya = performance.now();
    const mias = this.mirando ? [] : s.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === 0 && v.selection.has(e.id)), cura = mias.length > 0 && mias.every((u) => UNITS[u.type].heal);
    let mejor: Unit | null = null, md = 99, mp = 99;
    for (const e of s.ents) if (e.kind === 'unit' && (!pl || e.owner === v.lado || entityVisible(pl, e))) {
      const d = this.escena.distancia(v, e, sx, sy), rival = !this.mirando && e.owner !== 0, elegida = mias.length > 0 && v.selection.has(e.id) && !(this.ultima.id === e.id && ya - this.ultima.t < 600);
      if (d > (!dedo ? 9 : elegida ? 5 : rival && mias.length ? 24 : 20)) continue;
      const favor = !dedo || this.mirando ? 0 : cura ? (!rival && e.hp < vidaMax(s, e) ? 9 : 0) : rival === mias.length > 0 ? 9 : 0, p = d - favor;
      if (p < mp) { mp = p; md = d; mejor = e; }
    }
    const casa = this.casaEn(sx, sy);
    if (!mejor) return casa;
    const propia = !this.mirando && mejor.owner === 0;
    // Sobre un edificio o un yacimiento, con gente elegida, la orden es para el lugar: los que están alrededor no estorban.
    if (casa) return md <= (propia && mias.length ? 2 : 7) ? mejor : casa;
    if (dedo && propia && (md > 2 || mejor.order.t === 'gather') && !(this.ultima.id === mejor.id && ya - this.ultima.t < 600) && mias.some((u) => u.type === 'trabajador') && this.recursoEn(sx, sy)?.d === 0) return null;
    return mejor;
  }

  // ---------- construir ----------
  private moverFantasma(x: number, y: number) {
    const g = this.vista.ghost; if (!g || !this.state) return;
    const n = BUILDINGS[g.type].size; g.x = Math.round(x - n / 2); g.y = Math.round(y - n / 2); g.ok = canPlace(this.state, 0, g.type, g.x, g.y);
  }
  private ubicar(type: BuildingType) {
    this.modo({ t: 'place', type }); this.obras = 0; play('toque'); const s = this.state!, v = this.vista;
    v.ghost = { type, x: 0, y: 0, ok: false, cells: type === 'muralla' ? [] : undefined };
    if (type === 'muralla') return;
    if (this.mouse.en) { const w = this.escena.aMundo(v, this.mouse.x, this.mouse.y); return this.moverFantasma(w.x, w.y); }
    // Con el dedo arranca en el primer lugar libre cerca del centro, donde no lo tapen ni el cartel ni los botones.
    const a_la_vista = (x: number, y: number) => { const p = this.escena.aPantalla(v, x, y), w = this.escena.w, h = this.escena.h; return p.x > w * 0.15 && p.x < w * 0.8 && p.y > h * 0.34 && p.y < h * 0.62; };
    const n = BUILDINGS[type].size, c = this.escena.aMundo(v, this.escena.w * 0.5, this.escena.h * 0.42), cx = Math.round(c.x - n / 2), cy = Math.round(c.y - n / 2);
    // Ni detrás de otro edificio (no se podría tocar) ni delante (lo taparía).
    const edificios = s.ents.filter((e) => e.kind === 'building');
    const despejado = (x: number, y: number) => edificios.every((b) => {
      const m = sizeOf(b), fondo = b.x + m / 2 + b.y + m / 2 - x - y, lado = Math.abs(b.x + m / 2 - (b.y + m / 2) - (x - y));
      return lado >= (n + m) * 0.75 || Math.abs(fondo) >= Math.max(n, m) * 2 + 2;
    });
    for (const vale of [(x: number, y: number) => a_la_vista(x, y) && despejado(x, y), a_la_vista, despejado, () => true]) for (let r = 0; r < 9; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, y = cy + dy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && vale(x + n / 2, y + n / 2) && canPlace(s, 0, type, x, y)) { Object.assign(v.ghost, { x, y, ok: true }); return; }
    }
    this.moverFantasma(c.x, c.y);
  }
  private trabajadores() { return this.state!.ents.filter((e) => e.owner === 0 && e.type === 'trabajador' && this.vista.selection.has(e.id)).map((e) => e.id); }
  /** Obras ubicadas de corrido con Mayúsculas: se hacen en ese orden. */
  private obras = 0;
  private confirmar(otra: boolean) {
    const g = this.vista.ghost, s = this.state; if (!g || !s) return;
    if (!g.ok) { play('error'); return this.toast('Ahí no entra'); }
    if (!command(s, 0, { t: 'build', ids: this.trabajadores(), type: g.type, x: g.x, y: g.y, ...((this.host.cadena || this.obras > 0) && { luego: true }) })) { play('error'); return this.toast('No se pudo construir'); }
    play('obra'); this.habla('trabajador-obra'); this.obras++; if (!otra) this.modo({ t: 'normal' }); else g.ok = false;
  }

  // ---------- toques y clics ----------
  private porPintar: (() => void)[] = []; private pintados = '';
  /** Los retratos que la partida va a pedir, de a uno por cuadro: cuando se toca algo, ya están. */
  private prepararRetratos() {
    if (this.papel !== 'juega') return;
    const pl = this.state!.players[0], esc = escalon(pl.upgrades), clave = `${pl.civ}.${pl.era}.${esc}`;
    if (this.pintados !== clave) {
      this.pintados = clave;
      this.porPintar = [...(Object.entries(UNITS) as [UnitType, typeof UNITS[UnitType]][]).filter(([, d]) => d.era <= pl.era + 1 && (!d.civ || d.civ === pl.civ)).map(([k, d]) => () => { retrato(k, 0, d.linea ? esc : 1); }),
        ...(Object.entries(BUILDINGS) as [BuildingType, typeof BUILDINGS[BuildingType]][]).filter(([, d]) => d.era <= pl.era + 1 && (!d.civ || d.civ === pl.civ)).map(([k]) => () => { retrato(k, 0, pl.era); })];
    }
    this.porPintar.shift()?.();
  }
  /** Tocar el techo de un edificio propio es reunirse en ese edificio, no en lo que hay detrás. */
  private reunirEn(x: number, y: number) { const e = this.casaEn(x, y), i = this.casillaEn(x, y); return e?.owner === 0 ? centerOf(e) : i >= 0 ? { x: (i % SIZE) + 0.5, y: ((i / SIZE) | 0) + 0.5 } : this.escena.aMundo(this.vista, x, y); }
  /** Los modos que esperan un punto del mapa. Devuelve si el toque ya se usó. */
  private punto(x: number, y: number): boolean {
    const w = this.escena.aMundo(this.vista, x, y), m = this.mode, ids = [...this.vista.selection], f = this.host.formacion;
    if (m.t === 'rally') this.ordenar({ t: 'rally', building: m.building, ...this.reunirEn(x, y) });
    else if (m.t === 'patrol') this.ordenar({ t: 'patrol', ids, x: w.x, y: w.y });
    else if (m.t === 'amove') this.ordenar({ t: 'amove', ids, x: w.x, y: w.y, f });
    else if (m.t === 'golpe') { if (!this.ordenar({ t: 'golpe', id: m.id, x: w.x, y: w.y })) { play('error'); this.toast('Ahí no se puede'); } }
    else if (m.t === 'garrison') { const b = this.casaEn(x, y); if (!b || !this.ordenar({ t: 'garrison', ids, target: b.id })) this.toast('Ahí no se pueden refugiar'); }
    else if (m.t === 'escolta') { if (!this.escoltar(x, y)) this.toast('Tocá a otra unidad tuya'); this.modo({ t: 'normal' }); return true; }
    else return false;
    this.marcar(w.x, w.y, m.t === 'garrison' ? VERDE : BLANCO); this.modo({ t: 'normal' });
    return true;
  }
  /**
   * Lo que le pide a un edificio propio la gente elegida; nada, si lo que corresponde es elegirlo.
   * Con el dedo no hay clic derecho: por eso solo se refugian si hay un rival cerca, y si ya están en eso el toque elige el edificio.
   */
  private enCasa(b: Building, mias: Unit[], derecho: boolean): 'construir' | 'granja' | 'entrega' | 'refugio' | null {
    const d = BUILDINGS[b.type], obreros = mias.filter((u) => u.type === 'trabajador'), cadena = this.conMayus || this.host.cadena, nuevo = (l: Unit[], t: string) => derecho || cadena || l.some((u) => !(u.order.t === t && 'target' in u.order && u.order.target === b.id));
    const caben = mias.filter(canGarrison), entran = b.done && caben.length > 0 && b.inside.length < (d.hold ?? 0) && nuevo(caben, 'garrison');
    // Con el dedo y un rival encima, primero la gente a salvo; un segundo toque repara y el siguiente elige.
    const reparando = obreros.length > 0 && !nuevo(obreros, 'build');
    if (!derecho && entran && !reparando && this.hayPeligro(b)) return 'refugio';
    if (obreros.length && (!b.done || b.hp < d.hp) && !reparando) return 'construir';
    if (obreros.length && d.farm && b.done && (derecho || !labrador(this.state!.ents, b))) return 'granja';
    // Con algo cargado, primero lo deja; ya sin carga, se refugia.
    if (d.drop && b.done && obreros.some((u) => u.carry > 0 && u.carryRes && !(u.returning && !cadena))) return 'entrega';
    return derecho && entran ? 'refugio' : null;
  }
  /** Un rival armado a la vista, cerca del edificio. */
  private hayPeligro(b: Building) {
    const s = this.state!, c = centerOf(b);
    return s.ents.some((e) => e.kind === 'unit' && e.owner !== 0 && isTroop(e.type) && Math.hypot(e.x - c.x, e.y - c.y) < 10 && entityVisible(s.players[0], e));
  }
  /** A quién acompañaría lo elegido si se señala este punto. */
  private aQuien(x: number, y: number): Unit | null {
    const en = this.bajo(x, y); if (this.mirando || en?.kind !== 'unit' || en.owner !== 0) return null;
    return this.state!.ents.some((e) => e.kind === 'unit' && e.owner === 0 && e.type !== 'caravana' && e.id !== en.id && this.vista.selection.has(e.id)) ? en : null;
  }
  private escoltar(x: number, y: number): boolean {
    const t = this.aQuien(x, y); if (!t || !this.ordenar({ t: 'escolta', ids: [...this.vista.selection], target: t.id })) return false;
    this.marcar(t.x, t.y, VERDE); return true;
  }
  /** Qué le haría a un rival lo elegido: no todos pelean. */
  private contra(mias: Unit[], en: Entity): { i: Icono; t: string } | null {
    if (mias.some((u) => { const d = UNITS[u.type]; return !d.convence && !d.heal && u.type !== 'caravana' && !(d.solo && en.kind === 'unit'); })) return { i: 'atacar', t: 'Atacar' };
    return convencible(en) && mias.some((u) => UNITS[u.type].convence) ? { i: 'hablar', t: 'Convencer' } : null;
  }
  /** Orden según lo que hay en el lugar. Devuelve si hizo algo. */
  private ordenEn(x: number, y: number, derecho: boolean): boolean {
    const s = this.state!, w = this.escena.aMundo(this.vista, x, y), en = this.bajo(x, y), f = this.host.formacion;
    const mias = s.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === 0 && this.vista.selection.has(e.id)), ids = mias.map((u) => u.id), obreros = mias.filter((u) => u.type === 'trabajador').map((u) => u.id);
    const casilla = obreros.length ? this.casillaEn(x, y) : -1, tx = Math.floor(w.x), ty = Math.floor(w.y);
    if (en?.owner === 0) {
      if (en.kind === 'unit') {
        const med = mias.filter((u) => UNITS[u.type].heal).map((u) => u.id);
        if (med.length && med.length === mias.length && en.hp < vidaMax(this.state!, en)) { this.ordenar({ t: 'heal', ids: med, target: en.id }); this.marcar(en.x, en.y, VERDE); return true; }
        return derecho && this.escoltar(x, y);
      }
      // Con el dedo vale lo que decía el cartelito al apoyar, aunque en el medio haya cambiado algo.
      const T = this.tocado, q = !derecho && T && T.x === x && T.y === y && T.casa !== undefined ? T.casa : this.enCasa(en, mias, derecho); if (!q) return false;
      const ok = this.ordenar(q === 'entrega' ? { t: 'entrega', ids: obreros } : q === 'refugio' ? { t: 'garrison', ids, target: en.id } : { t: 'work', ids: obreros, target: en.id });
      if (ok) this.marcar(w.x, w.y, q === 'entrega' ? ORO : VERDE); return ok;
    }
    if (en && ids.length && !this.contra(mias, en)) return false;
    if (en && ids.length) { this.ordenar({ t: 'attack', ids, target: en.id }); this.marcar(w.x, w.y, ROJO); return true; }
    if (!ids.length) return false;
    if (casilla >= 0) {
      const cx = casilla % SIZE, cy = (casilla / SIZE) | 0;
      this.ordenar({ t: 'gather', ids: obreros, x: cx, y: cy }); this.marcar(cx + 0.5, cy + 0.5, ORO);
      if (obreros.length === ids.length) return true;
    }
    if (!inMap(tx, ty)) return casilla >= 0;
    const resto = ids.filter((i) => !obreros.includes(i));
    // Tocar el suelo es «andá», sin frenar a pelear: así también sirve para retirarse.
    if (this.ordenar({ t: 'move', ids: resto.length ? resto : ids, x: w.x, y: w.y, f })) this.marcar(w.x, w.y, BLANCO);
    return true;
  }
  /** El puntero muestra qué va a pasar con el clic derecho, o con el izquierdo si se está eligiendo un lugar. */
  private lienzo: HTMLCanvasElement; private puntoT = 0; private punteroDe = '';
  private apuntar(x: number, y: number) {
    const ya = performance.now(); if (ya - this.puntoT < 60) return; this.puntoT = ya;
    const M: Partial<Record<Mode['t'], Icono>> = { rally: 'reunion', patrol: 'patrulla', amove: 'atacar', garrison: 'guarnecer', escolta: 'defensiva', golpe: 'golpe', place: 'construir' };
    const n = (this.listo && M[this.mode.t]) || (this.queHaria(x, y, true)?.i ?? ''); if (n === this.punteroDe) return;
    this.punteroDe = n; this.lienzo.style.cursor = puntero(n);
  }
  private queHaria(x: number, y: number, derecho: boolean): { i: Icono; t: string } | null {
    if (!this.listo || this.mirando || (this.mode.t !== 'normal' && this.mode.t !== 'buildMenu') || !this.vista.selection.size) return null;
    const s = this.state!, suyos = s.ents.filter((e) => e.owner === 0 && this.vista.selection.has(e.id)), mias = suyos.filter((e): e is Unit => e.kind === 'unit');
    if (!mias.length) return derecho && suyos.some((e) => e.kind === 'building' && e.done && entrena(e.type)) ? { i: 'reunion', t: 'Reunión' } : null;
    const en = this.bajo(x, y), obrero = mias.some((u) => u.type === 'trabajador');
    if (en && en.owner !== 0) return this.contra(mias, en);
    if (en?.kind === 'unit') return mias.every((u) => UNITS[u.type].heal) && en.hp < vidaMax(s, en) ? { i: 'curar', t: 'Curar' } : derecho && this.aQuien(x, y) ? { i: 'defensiva', t: 'Escoltar' } : null;
    if (en?.kind === 'building') {
      const q = this.enCasa(en, mias, derecho); if (!derecho && this.tocado) this.tocado.casa = q;
      switch (q) {
        case 'construir': return { i: 'construir', t: en.done ? 'Reparar' : 'Construir' };
        case 'granja': return { i: 'comida', t: 'Trabajar' };
        case 'entrega': return { i: 'carros', t: 'Dejar la carga' };
        case 'refugio': return { i: 'guarnecer', t: 'Refugiarse' };
        default: return null;
      }
    }
    const i = obrero ? this.casillaEn(x, y) : -1; if (i < 0) return null;
    const r = resOfTile(s.tiles[i]); return r ? { i: r === 'materiales' ? 'hacha' : r === 'comida' ? 'canasta' : 'pico', t: r === 'materiales' ? 'Talar' : r === 'comida' ? 'Juntar' : 'Picar' } : null;
  }
  private elegirEn(x: number, y: number, doble: boolean, mas: boolean) {
    const en = this.bajo(x, y), propio = en && (this.mirando || en.owner === 0); this.ultima = { id: en?.id ?? -1, t: performance.now() };
    if (en && propio && en.kind === 'unit' && doble && !this.mirando) return this.elegirDonde((u) => u.type === en.type && this.enPantalla(u.x, u.y));
    if (en && mas && propio && en.kind === 'unit') { const n = new Set(this.vista.selection); if (!n.delete(en.id)) n.add(en.id); this.elegir([...n]); }
    else if (en) this.elegir([en.id]); else if (!mas) this.elegir([]);
    if (en) this.presentarse();
  }
  /** Con el dedo no hay puntero: un cartelito arriba dice qué va a pasar si se suelta. */
  private quePasa = h('div', { class: 'que-pasa', 'aria-hidden': 'true' });
  private anunciar(x: number, y: number, q = this.queHaria(x, y, false)) {
    const E = this.quePasa; if (!q) return E.classList.remove('se-ve');
    E.replaceChildren(icono(q.i), q.t); E.style.left = `${Math.max(60, Math.min(innerWidth - 60, x))}px`; E.style.top = `${y < 110 ? y + 64 : y - 64}px`; E.classList.add('se-ve');
  }
  private get listo() { return !!this.state && !this.tapada; }

  private entradas(lienzo: HTMLCanvasElement) {
    const v = () => this.vista;
    bindInput(lienzo, {
      apoya: (x, y) => {
        this.mouse.en = false; this.tocado = null; v().toca = null;
        if (!this.listo || this.mode.t === 'place') return;
        const en = this.bajo(x, y), casilla = this.recursoEn(x, y)?.i ?? -1; this.tocado = { x, y, en, casilla };
        const obrero = !this.mirando && this.state!.ents.some((e) => e.type === 'trabajador' && e.owner === 0 && v().selection.has(e.id));
        v().toca = en ? { id: en.id } : casilla >= 0 && obrero ? { casilla } : null; this.anunciar(x, y);
      },
      suelta: () => { this.tocado = null; v().toca = null; this.quePasa.classList.remove('se-ve'); },
      tap: (x, y, doble) => {
        this.mouse.en = false;
        if (!this.listo) return;
        if (this.mode.t === 'place') { const w = this.escena.aMundo(v(), x, y); return this.moverFantasma(w.x, w.y); }
        if (this.punto(x, y)) return;
        if (this.mode.t !== 'normal') this.modo({ t: 'normal' });
        if (this.mirando || !this.ordenEn(x, y, false)) this.elegirEn(x, y, doble, false);
      },
      mantiene: (x, y) => { if (this.listo && this.mode.t === 'normal' && this.aQuien(x, y)) this.anunciar(x, y, { i: 'defensiva', t: 'Escoltar' }); },
      largo: (x, y) => this.listo && this.mode.t === 'normal' && this.escoltar(x, y),
      click: (x, y, doble, mas, todos) => {
        if (!this.listo) return;
        if (this.mode.t === 'place') { const w = this.escena.aMundo(v(), x, y); this.moverFantasma(w.x, w.y); return this.confirmar(mas); }
        if (this.punto(x, y)) return;
        // A quien viene de otro juego: con el mouse, el izquierdo mira y el derecho manda.
        const en = this.pista ? null : this.bajo(x, y);
        if (en && en.owner !== 0 && !this.mirando && this.state!.ents.some((e) => e.kind === 'unit' && e.owner === 0 && isTroop(e.type) && v().selection.has(e.id))) { this.pista = true; this.toast('Para atacar, clic derecho sobre el rival'); }
        this.elegirEn(x, y, doble || todos, mas);
      },
      orden: (x, y, mas) => {
        if (!this.listo || this.mirando) return;
        if (this.mode.t !== 'normal' && this.mode.t !== 'buildMenu') return this.modo({ t: 'normal' });
        const b = this.state!.ents.find((e): e is Building => e.kind === 'building' && e.owner === 0 && v().selection.has(e.id));
        if (b) { const w = this.reunirEn(x, y); if (entrena(b.type) && this.ordenar({ t: 'rally', building: b.id, x: w.x, y: w.y })) this.marcar(w.x, w.y, BLANCO); return; }
        this.conMayus = mas; this.ordenEn(x, y, true); this.conMayus = false;
      },
      sobre: (x, y) => { this.mouse = { x, y, en: true }; if (this.listo && this.mode.t === 'golpe') this.vista.apunta = { ...this.escena.aMundo(v(), x, y), r: GOLPES[this.mode.id].radio! }; if (this.listo && this.mode.t === 'place' && !v().ghost?.cells) { const w = this.escena.aMundo(v(), x, y); this.moverFantasma(w.x, w.y); } this.apuntar(x, y); },
      pan: (dx, dy) => {
        if (!this.listo) return;
        const g = v().ghost;
        if (this.mode.t === 'place' && g && !g.cells) {
          // El dedo arrastra el edificio; con dos dedos se mueve la cámara… y el edificio va con ella.
          const n = BUILDINGS[g.type].size, A = this.arrastre, a = (dx / v().tw) * 2, b = dy / v().tw / BAJA;
          A.x += (a + b) / 2; A.y += (b - a) / 2; const mx = Math.trunc(A.x), my = Math.trunc(A.y);
          if (mx || my) {
            A.x -= mx; A.y -= my; this.moverFantasma(g.x + mx + n / 2, g.y + my + n / 2);
            const p = this.escena.aPantalla(v(), g.x + n / 2, g.y + n / 2), W = this.escena.w, H = this.escena.h;
            if (p.x < W * 0.15 || p.x > W * 0.85 || p.y < H * 0.18 || p.y > H * 0.68) this.enfocar(v().x + mx, v().y + my);
          }
          return;
        }
        this.apartar(); this.correr(dx, dy);
      },
      zoom: (f, x, y) => { if (this.listo) this.acercar(f, x, y); },
      trazo: (x, y, fase) => {
        const g = v().ghost; if (!this.listo || this.mode.t !== 'place' || !g?.cells) return false;
        const w = this.escena.aMundo(v(), x, y), cx = Math.max(0, Math.min(SIZE - 1, Math.floor(w.x))), cy = Math.max(0, Math.min(SIZE - 1, Math.floor(w.y)));
        if (fase === 'corta') { this.muro = null; g.cells = []; return true; }
        if (fase === 'empieza') this.muro = { x0: cx, y0: cy, x1: cx, y1: cy }; else if (this.muro) { this.muro.x1 = cx; this.muro.y1 = cy; }
        if (!this.muro) return true;
        const { x0, y0, x1, y1 } = this.muro, s = this.state!; let queda = Math.floor(s.players[0].res.piedra / BUILDINGS.muralla.cost.piedra!);
        g.cells = wallLine(x0, y0, x1, y1).map((c) => ({ ...c, ok: canPlace(s, 0, 'muralla', c.x, c.y) && queda-- > 0 }));
        if (fase === 'termina') { if (command(s, 0, { t: 'wall', ids: this.trabajadores(), ...this.muro })) play('obra'); else { play('error'); this.toast('Ahí no se puede levantar la muralla'); } this.muro = null; g.cells = []; }
        this.hud.update();
        return true;
      },
      box: (b, fin, mas) => {
        if (!this.listo || this.mode.t === 'place' || this.mirando) { v().box = null; return; }
        v().box = fin ? null : b; if (!fin || !b) return;
        const dentro = this.state!.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === 0 && this.enCaja(e, b));
        const l = porRecuadro(dentro).map((u) => u.id);
        this.elegir(mas ? [...new Set([...v().selection, ...l])] : l); if (dentro.length) this.presentarse();
      },
    });
    const mini = (e: PointerEvent) => {
      e.preventDefault(); if (!e.buttons && e.type === 'pointermove') return;
      const r = this.hud.minimap.getBoundingClientRect(), p = this.escena.desdeMinimapa((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      if (e.button === 2 && !this.mirando) { const ids = [...v().selection]; if (ids.length) this.ordenar({ t: 'move', ids, x: Math.max(0.5, Math.min(SIZE - 0.5, p.x)), y: Math.max(0.5, Math.min(SIZE - 0.5, p.y)), f: this.host.formacion }); return; }
      this.enfocar(p.x, p.y); this.sigue = false;
    };
    this.hud.minimap.addEventListener('pointerdown', mini); this.hud.minimap.addEventListener('pointermove', mini); this.hud.minimap.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.tecla(e)); window.addEventListener('keyup', (e) => this.teclas.delete(e.key));
    window.addEventListener('blur', () => { this.teclas.clear(); this.mouse.en = false; }); document.addEventListener('pointerleave', () => { this.mouse.en = false; });
    window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.en = true; this.sobrePanel = e.target !== lienzo; this.arrastra = (e.buttons & 4) > 0; } });
  }
  /** Alcanza con que el recuadro agarre parte del cuerpo. */
  private enCaja(e: Unit, b: Caja) { const d = this.escena.dondeSeVe(e), p = this.escena.aPantalla(this.vista, d.x, d.y), m = this.vista.tw * 0.12; return p.x + m >= b.x0 && p.x - m <= b.x1 && p.y >= b.y0 && p.y - this.vista.tw * 0.5 <= b.y1; }

  private tecla(e: KeyboardEvent) {
    if (!this.listo || (e.target as Element)?.tagName === 'INPUT') return;
    const k = e.key;
    if (k.startsWith('Arrow')) { this.teclas.add(k); return e.preventDefault(); }
    if (k === '+' || k === '=') return this.acercar(1.15, this.escena.w / 2, this.escena.h / 2);
    if (k === '-') return this.acercar(1 / 1.15, this.escena.w / 2, this.escena.h / 2);
    if (e.repeat) return;
    if (this.mirando) { const E = VELOCIDADES[+k - 1]; if (E) this.velocidad = E; else if (k === ' ') this.pausada = !this.pausada; else if (k.toLowerCase() === 'f') this.sigue = !this.sigue; else return; e.preventDefault(); return this.hud.update(); }
    if (/^[1-9]$/.test(k)) { this.grupo(+k, e.ctrlKey || e.metaKey); return e.preventDefault(); }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'Enter') { if (this.papel === 'juega') this.avisos.charla(); else return; }
    else if (k === '.') this.inactivo(); else if (k === ',') this.elegirDonde((u) => isTroop(u.type), true); else if (k.toLowerCase() === 'h') this.base(); else if (k === ' ') this.irAlAviso();
    else if (SALTOS[k.toLowerCase()]) this.saltar(SALTOS[k.toLowerCase()]);
    else if (k === 'Delete' || k === 'Backspace') { if (!this.hud.demoler()) return; }
    else if (k.toLowerCase() === 'p' || k === 'Pause') return this.avisos.pausa();
    else if (!this.hud.tecla(k, e.shiftKey)) return;
    e.preventDefault(); this.hud.update();
  }
  /** Escape o botón atrás: devuelve si canceló algo. */
  atras() { if (this.mode.t !== 'normal') { this.modo({ t: 'normal' }); this.hud.update(); return true; } return false; }

  // ---------- ritmo ----------
  private cuadro(ahora: number) {
    requestAnimationFrame((t) => this.cuadro(t));
    const dt = Math.min(0.25, (ahora - this.last) / 1000 || 0); this.last = ahora;
    const s = this.state; if (!s || document.hidden) return;
    const t0 = performance.now(), v = this.vista; this.escena.iso.alDia();
    this.prepararRetratos();
    if (!this.pausada && this.escena.lista) {
      this.acc += dt * (this.mirando ? this.velocidad : this.op.speed);
      const tope = performance.now() + 28;
      while (this.acc >= DT) {
        this.prev.clear(); for (const e of s.ents) if (e.kind === 'unit') this.prev.set(e.id, { x: e.x, y: e.y });
        if (this.actuando && this.pasoDeEscena()) return;
        step(s); this.acc -= DT;
        this.escena.sucesos(s, v, events); this.sonar(s);
        if (this.papel !== 'demo') this.novedades(s);
        if (s.winner !== null) return this.avisos.fin(s);
        if (performance.now() > tope) { this.acc = Math.min(this.acc, DT); break; }
      }
    }
    if (this.escena.lista) this.telon.classList.add('oculto');
    if (this.actuando) this.filmar(); else if (this.listo) this.moverCamara(dt);
    // Con el mouse quieto también cambia: se eligió otra cosa, el rival caminó o se corrió el mapa.
    if (this.mouse.en && !this.sobrePanel && t0 - this.puntoT > 120) this.apuntar(this.mouse.x, this.mouse.y);
    if (this.mirando && this.sigue) this.seguirAccion(s, dt, ahora);
    for (const id of v.selection) if (!s.ents.some((e) => e.id === id)) v.selection.delete(id);
    this.escena.iso.ponerCalidad(this.op.calidad); this.escena.barras = this.op.barras; this.escena.sinBarras = this.papel === 'demo'; this.escena.sinAros = !!this.actuando;
    this.escena.dibujar(s, v, this.prev, Math.min(1, this.acc / DT), dt, ahora);
    if (this.papel !== 'demo') {
      if (ahora - this.hudAt > 200) { this.hudAt = ahora; this.hud.update(); this.avance(s); this.pintarValle(s); this.tutorial(s); if (this.papel === 'juega' && !this.pausada && s.winner === null) this.pedagogia(s, ahora); }
      if (ahora - this.miniAt > 330) { this.miniAt = ahora; this.escena.minimapa(this.hud.minimap, s, v, ahora, this.calor); }
    }
    const R = this.ritmo; R.cpu += performance.now() - t0; R.n++;
    if (ahora - R.desde > 1000) {
      if (R.desde) { this.medicion = { fps: (R.n * 1000) / (ahora - R.desde), cpu: R.cpu / R.n }; this.escena.iso.aliviar(this.medicion.fps); if (location.hash === '#observar') console.log(`RITMO ${this.medicion.fps.toFixed(1)} cuadros por segundo, ${this.medicion.cpu.toFixed(2)} ms de procesador, ${s.ents.length} cosas`); }
      this.ritmo = { n: 0, desde: ahora, cpu: 0 };
    }
  }
  private sobrePanel = false; private arrastra = false; private pista = false;
  private moverCamara(dt: number) {
    const k = this.teclas, m = this.mouse, W = this.escena.w, H = this.escena.h, b = this.op.bordes && m.en && !this.arrastra && !this.vista.box && document.hasFocus();
    // Arranca despacio y va a fondo contra el borde. Sobre un botón la franja es finita, para no correr el mapa sin querer.
    const F = this.sobrePanel ? 4 : 18, borde = (d: number) => (!b || d >= F ? 0 : d <= 3 ? 1 : 0.25 + 0.75 * (1 - (d - 3) / (F - 3))), tecla = (t: string) => +k.has(t);
    const dx = Math.max(tecla('ArrowLeft'), borde(m.x)) - Math.max(tecla('ArrowRight'), borde(W - 1 - m.x)), dy = Math.max(tecla('ArrowUp'), borde(m.y)) - Math.max(tecla('ArrowDown'), borde(H - 1 - m.y));
    if (dx || dy) this.correr(dx * dt * 1000 * this.op.camara, dy * dt * 800 * this.op.camara);
  }

  // ---------- espectador: seguir la acción ----------
  private seguirAccion(s: State, dt: number, ahora: number) {
    const T = s.tick;
    if (ahora > this.foco.hasta) {
      let mejor: { x: number; y: number } | null = null, top = 3;
      for (const c of this.calor) { let n = 0, x = 0, y = 0; for (const q of this.calor) if (Math.hypot(q.x - c.x, q.y - c.y) < 6) { n += q.p; x += q.x * q.p; y += q.y * q.p; } if (n > top) { top = n; mejor = { x: x / n, y: y / n }; } }
      if (!mejor) {
        // Sin pelea: el ejército que avanza, una obra o la gente trabajando, una vez de cada bando.
        const p = this.turno++ % 2, prop = s.ents.filter((e) => e.owner === p), va = prop.filter((e): e is Unit => e.kind === 'unit' && isTroop(e.type) && e.order.t === 'amove');
        const obra = prop.find((e) => e.kind === 'building' && !e.done), gente = prop.filter((e) => e.type === 'trabajador'), g = va.length > 3 ? va[va.length >> 1] : obra ?? gente[(this.turno * 7) % Math.max(1, gente.length)] ?? prop[0];
        if (g) mejor = centerOf(g);
      }
      if (mejor) { const cerca = top > 3; if (!cerca || Math.hypot(mejor.x - this.foco.x, mejor.y - this.foco.y) > 2.5) Object.assign(this.foco, mejor); this.foco.hasta = ahora + (cerca ? 2500 : 9000) / Math.max(1, this.velocidad * 0.7); }
    }
    const lejos = Math.hypot(this.foco.x - this.vista.x, this.foco.y - this.vista.y), f = 1 - Math.exp(-dt * (lejos > 26 ? 3 : 1.3));
    this.vista.x += (this.foco.x - this.vista.x) * f; this.vista.y += (this.foco.y - this.vista.y) * f;
  }

  private sonar(s: State) {
    const v = this.vista, pl = v.lado < 0 ? null : s.players[v.lado]; let pelea = 0;
    for (const e of events) {
      if (e.t === 'rasgo') { if (e.p === v.lado) { this.hud.flotar(e.res, e.n); if (!this.mirando) play('moneda'); } continue; }
      if (e.t === 'plan') { if (e.p === v.lado && !this.mirando) { this.avisar(e.ok ? 'meta-si' : 'meta-no', e.ok ? '¡Meta cumplida! Llegó el premio.' : 'No llegaste a la meta: rendís 10% menos por un minuto.', e.ok ? 'bien' : 'peligro', undefined, 0.6); play(e.ok ? 'era' : 'error'); } continue; }
      if (e.t === 'explorado') continue;
      if (e.t === 'idea') { this.avisoIdea(s, e.p, e.que); continue; }
      if (e.t === 'oveja') { this.oveja(s, e); continue; }
      if (e.t === 'sello') { this.sello(e); continue; }
      if (e.t === 'golpeIdea') { this.golpeIdea(s, e); continue; }
      if (e.t === 'valle') { this.valle(e.que, e.fase, e.lugar); continue; }
      if (e.t === 'suceso') { this.suceso(s, e.p, e.que); continue; }
      if (e.t === 'mejora' && e.id === 'era' && this.mirando && this.papel !== 'demo') this.avisarEra(s, e.p);
      if (e.t === 'mejora') { if (e.p === v.lado && !this.mirando && e.id !== 'era') { play('mejora'); this.avisar(`mejora-${e.id}`, ESCALONES.includes(e.id as Upgrade) ? `Tu tropa cambió de equipo: ${Object.values(RULES.tropa.nombres).map((l) => l[ESCALONES.indexOf(e.id as Upgrade) + 1]).filter((x, i, l) => l.indexOf(x) === i).join(', ')}` : `Mejora lista: ${RULES.upgrades[e.id as Upgrade].nombre}`, 'bien', undefined, 0.5); } continue; }
      if (e.t === 'suma' && !this.mirando) {
        // Cambió de bando: se avisa aunque pase fuera de la pantalla.
        if (e.p === v.lado) { this.visto.units.add(e.id); this.avisar('suma', '¡Se sumó a tu bando!', 'bien', e); if (!this.enPantalla(e.x, e.y)) play('suma'); }
        else { this.vista.selection.delete(e.id); this.avisar('resta', 'Un Maestro rival convenció a una de tus unidades', 'peligro', e); play('pierde'); continue; }
      }
      const q = e.t === 'cae' ? centerOf(e.e) : e.t === 'tiro' ? { x: e.x0, y: e.y0 } : e;
      if (e.t === 'golpe' || e.t === 'tiro' || e.t === 'cae') { this.calor.push({ x: q.x, y: q.y, t: s.tick, p: e.t === 'cae' ? 4 : 1 }); pelea++; }
      if (this.papel === 'demo' || (pl && !pl.visible[idx(Math.min(SIZE - 1, q.x | 0), Math.min(SIZE - 1, q.y | 0))])) continue;
      const p = this.escena.aPantalla(v, q.x, q.y), dx = (p.x / this.escena.w) * 2 - 1, dy = (p.y / this.escena.h) * 2 - 1, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (d < 1.5) eventoSonoro(e.t === 'cae' ? (e.e.kind === 'unit' ? 'caida' : 'derrumbe') : e.t === 'tiro' ? e.tipo : e.t === 'golpe' && e.edificio ? 'golpeEdificio' : e.t === 'golpe' && e.carga ? 'carga' : e.t, Math.min(1, 1.5 - d) * Math.min(1, v.tw / 45), dx);
    }
    if (this.calor.length) this.calor = this.calor.filter((c) => s.tick - c.t < 35);
    if (this.papel !== 'demo' && s.tick % 4 === 0) this.marcha(s, pl);
    if (pelea && this.papel !== 'demo' && this.calor.length > 12) musicaDeBatalla();
    // Al mirar dos bots, la música crece con la era más adelantada.
    if (this.papel !== 'demo' && s.tick % 20 === 0 && s.winner === null) ambientar({ tema: s.players[0].civ, era: this.papel === 'mira' ? Math.max(s.players[0].era, s.players[1].era) : s.players[0].era, momento: this.momento() });
  }

  /** Cómo viene la partida, para la música. Solo usa lo que el jugador puede saber: el tablero y lo que ve. */
  momento(): Momento {
    const s = this.state!, yo = s.players[0];
    if (s.players.some((p) => p.idea?.falta != null) || s.tick >= (RULES.limitMin - 3) * 60 / DT) return 'final';
    if (this.papel !== 'mira') {
      const casa = s.ents.filter((e) => e.owner === 0 && e.kind === 'building');
      if (s.ents.some((e) => e.kind === 'unit' && e.owner === 1 && isTroop(e.type) && entityVisible(yo, e) && casa.some((b) => Math.abs(b.x - e.x) + Math.abs(b.y - e.y) < 18))) return 'acecho';
      if (s.tick > 300 / DT) { const a = puntos(s, 0).total, b = puntos(s, 1).total; if (a > b * 1.3) return 'ganando'; if (a < b * 0.75) return 'perdiendo'; }
    }
    return Math.max(yo.era, this.papel === 'mira' ? s.players[1].era : 0) >= 2 ? 'prospera' : 'calma';
  }

  /** Alguien está por ganar por su idea, o se la frenaron. */
  /** Una huelga o un crédito. La huelga del rival siempre se avisa: frena a los dos lados. */
  private suceso(s: State, p: number, que: Suceso) {
    if (this.papel === 'demo') return;
    const mio = !this.mirando && p === this.vista.lado, H = CIVS.huelga, sede = s.ents.find((e) => e.owner === p && e.type === 'sindicato');
    if (que === 'huelga') {
      play('huelga');
      this.avisar(this.mirando ? null : mio ? 'huelga-mia' : 'huelga-rival', this.mirando ? `${CIVS[s.players[p].civ].corto} llamó a la huelga` : mio ? `¡Huelga! Por ${H.dura} segundos nadie junta y tu gente pega más` : `¡El rival llamó a la huelga! Por ${H.dura} segundos juntás ${Math.round(H.frenaJunta * 100)}% menos`, mio ? 'bien' : 'peligro', this.mirando || mio ? sede && centerOf(sede) : undefined, 0.8);
    } else if (mio) { play(que === 'credito' ? 'credito' : 'listo'); this.avisar(que, que === 'credito' ? `Llegó el crédito. Hay que devolver ${Math.ceil(s.players[p].deuda ?? 0)}` : 'Deuda saldada: podés volver a pedir en un minuto', 'bien', undefined, 0.5); }
  }
  private avisoIdea(s: State, p: number, que: 'cerca' | 'obra' | 'frenada') {
    const I = IDEAS[s.players[p].civ], C = CIVS[s.players[p].civ].corto, mio = !this.mirando && p === this.vista.lado;
    if (this.papel === 'demo' || this.papel === 'tutorial') return;
    if (que === 'cerca') { this.avisar(this.mirando ? null : mio ? 'cerca' : 'cerca-rival', this.mirando ? `${C} está cerca de ganar por su idea` : mio ? `¡Ya casi! Te falta poco para «${I.nombre}»` : `El rival está cerca de ganar: «${I.nombre}». ${I.frena}`, mio ? 'bien' : 'peligro', undefined, 0.6); play(mio || this.mirando ? 'mejora' : 'avistado'); }
    if (que === 'obra') { const o = s.ents.find((e) => e.owner === p && e.type === 'obrafinal'); this.avisado.minuto = false; this.avisar(this.mirando ? null : mio ? 'obra-mia' : 'obra-rival', this.mirando ? `${C} levantó ${I.art} ${I.obra}` : mio ? `Levantaste ${I.art} ${I.obra}: defendela` : `El rival levantó ${I.art} ${I.obra}: derribala`, mio ? 'bien' : 'peligro', o && centerOf(o), 1); play(mio || this.mirando ? 'era' : 'peligro'); lema(s.players[p].civ, 1.2); }
    if (que === 'frenada') { this.avisar(this.mirando ? null : mio ? 'frenada-mia' : 'frenada-rival', this.mirando ? `Derribaron la obra de ${C}` : mio ? `Derribaron tu ${I.obra}. Podés volver a intentarlo en ${IDEAS.espera / 60} minutos` : '¡Le derribaste la obra! Frenaste al rival', mio ? 'peligro' : 'bien', undefined, 0.5); play(mio ? 'pierde' : 'listo'); }
  }

  /** Pasos, cascos y ruedas de lo que se mueve en pantalla, y el agua si hay cerca. */
  private marcha(s: State, pl: State['players'][number] | null) {
    const v = this.vista, n = { paso: 0, galope: 0, rueda: 0 }, x = { paso: 0, galope: 0, rueda: 0 };
    for (const e of s.ents) {
      if (e.kind !== 'unit' || !e.path?.length || (pl && !entityVisible(pl, e))) continue;
      const p = this.escena.aPantalla(v, e.x, e.y); if (p.x < 0 || p.y < 0 || p.x > this.escena.w || p.y > this.escena.h) continue;
      const k = aCaballo(e.type) ? 'galope' : UNITS[e.type].maquina ? 'rueda' : 'paso'; n[k]++; x[k] += (p.x / this.escena.w) * 2 - 1;
    }
    for (const k of ['paso', 'galope', 'rueda'] as const) if (n[k] > (k === 'paso' ? 2 : 0)) eventoSonoro(k, Math.min(0.75, 0.2 + n[k] * 0.05) * Math.min(1, v.tw / 45), x[k] / n[k]);
    if (s.tick % 12) return;
    let agua = 0, monte = 0; for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) { const a = Math.floor(v.x + dx), b = Math.floor(v.y + dy); if (!inMap(a, b)) continue; const t = s.tiles[idx(a, b)]; if (t === WATER) agua++; else if (t === WOOD) monte++; }
    let granja = 0, fuego = 0, gente = 0;
    for (const e of s.ents) {
      if (Math.abs(e.x - v.x) + Math.abs(e.y - v.y) > 14 || (pl && !entityVisible(pl, e))) continue;
      if (e.type === 'trabajador') gente++; else if (e.type === 'granja') granja++; else if (e.kind === 'building' && e.done && e.hp < BUILDINGS[e.type].hp * 0.5) fuego++;
    }
    paisaje({ agua: agua / 14, monte: Math.min(1, monte / 12), granja: Math.min(1, granja / 3), fuego: Math.min(1, fuego / 2), gente: Math.min(1, gente / 10) });
  }

  /** Lo que el juego avisa solo: falta de casas, peligro, el rival a la vista, el tiempo que se acaba. */
  private momentos(s: State) {
    const M = this.avisado, pl = s.players[0];
    if (popUsed(s, 0) >= popCap(s, 0) && popCap(s, 0) < s.popMax) { if (!M.lleno) { play('lleno'); this.avisar('lleno', 'Población llena: levantá una Vivienda', 'info', undefined, 0.4); } M.lleno = true; } else M.lleno = false;
    const sede = s.ents.find((e) => e.owner === 0 && e.type === 'sede');
    if (sede && sede.hp < BUILDINGS.sede.hp * 0.35 && s.tick - M.peligro > 300) { M.peligro = s.tick; play('peligro'); this.avisar('ataque-sede', '¡La Sede está por caer!', 'peligro', centerOf(sede), 0.5); }
    if (!M.visto && s.tick % 5 === 0) { const r = s.ents.find((e) => e.kind === 'unit' && e.owner === 1 && isTroop(e.type) && entityVisible(pl, e)); if (r) { M.visto = true; play('avistado'); this.avisar('avistado', 'Se ven tropas rivales', 'info', { x: r.x, y: r.y }, 0.4); this.picar('saluda'); } }
    // Gente parada un buen rato: se avisa de tanto en tanto.
    if (s.tick % 10 === 0) {
      const l = s.ents.filter((e) => e.kind === 'unit' && e.owner === 0 && e.type === 'trabajador' && e.order.t === 'idle'); M.quietos = l.length ? M.quietos + 1 : 0;
      if (M.quietos >= 20 && s.tick - M.ocio > 900 && this.papel !== 'tutorial') { M.ocio = s.tick; this.avisar('inactivo', l.length > 1 ? `Hay ${l.length} trabajadores sin tarea` : 'Hay un trabajador sin tarea', 'info', { x: l[0].x, y: l[0].y }); }
      if (!M.cansados && RASGOS[pl.civ].cansancio && s.ents.filter((e) => e.kind === 'unit' && e.owner === 0 && isTired(s, e)).length > 2) { M.cansados = true; this.avisar('cansados', 'Hay gente cansada: tocá Rotar'); }
      if (!M.burocracia && bureaucracy(s, 0) > 0) { M.burocracia = true; this.avisar('burocracia', 'Demasiados puestos: la burocracia frena todo', 'peligro'); }
      const o = s.players.findIndex((p) => p.idea?.falta != null);
      if (o >= 0 && !M.minuto && s.players[o].idea!.falta! <= 600) { M.minuto = true; decir(o ? 'minuto-rival' : 'minuto-mio'); }
    }
    if (s.players[1].era > M.eraRival) { M.eraRival = s.players[1].era; toque(s.players[1].civ, 'rival'); if (s.players[1].era > pl.era) this.picar('era'); this.avisar(`era-rival-${M.eraRival}`, `El rival llegó a la era ${RULES.eras[M.eraRival - 1].nombre}`, 'info', undefined, 0.7); this.avisarEra(s, 1); }
    if (!M.tiempo && s.tick >= 35 * 60 / DT) { M.tiempo = true; play('quedaPoco'); this.avisar('tiempo', 'Quedan 5 minutos', 'info', undefined, 0.5); }
  }

  private novedades(s: State) {
    if (this.mirando) return;
    this.momentos(s); this.comentarios(s);
    for (const e of s.ents) if (e.owner === 0 && e.kind === 'unit' && !this.visto.units.has(e.id)) { this.visto.units.add(e.id); play('unidad'); if (s.tick > 20) this.habla(`${e.type}-nace`, 'fondo'); }
    for (const e of events) {
      if (e.t === 'lista' && e.owner === 0) { play('listo'); const b = s.ents.find((x) => x.kind === 'building' && x.owner === 0 && Math.abs(centerOf(x).x - e.x) + Math.abs(centerOf(x).y - e.y) < 1); if (b && b.type !== 'muralla' && b.type !== 'puerta') this.avisar(null, `Obra lista: ${BUILDINGS[(b as Building).type].nombre}`, 'bien', e); }
      if (e.t === 'cae' && e.e.kind === 'building' && e.e.owner === 1 && e.e.type !== 'muralla' && e.e.type !== 'puerta') this.picar('pierde');
      if (e.t === 'explorado' && e.p === 0) this.avisar(null, 'El Explorador terminó de recorrer el Valle y vuelve', 'info');
      if (e.t === 'cae' && e.e.kind === 'building' && e.e.owner === 0 && !this.demolidos.has(e.e.id) && e.e.type !== 'muralla' && e.e.type !== 'sede') this.avisar('perdido', `Perdiste: ${BUILDINGS[e.e.type].nombre}`, 'peligro', centerOf(e.e));
    }
    const pl = s.players[0];
    if (pl.era !== this.visto.era) { this.visto.era = pl.era; toque(pl.civ, 'era'); this.avisar(`era-${pl.era}`, `Empezó la era ${articulo(pl.era)}`, 'bien', undefined, 0.5); lema(pl.civ, 2.8); ambientar({ tema: pl.civ, era: pl.era, momento: this.momento() }); this.ceremonia(s); }
    // El pensador espera: se avisa cuando ya pasó la fiesta de la era.
    const falta = s.tick % 10 === 0 ? porElegir(s, 0) : 0;
    if (!this.avisado.sello && !this.mirando && this.papel !== 'demo' && s.sellos) { const q = s.sellos.find((q) => s.players[this.vista.lado].visible[idx(q.x | 0, q.y | 0)]); if (q) { this.avisado.sello = true; if (s.tick > 20) this.avisar('', 'Un sello del rey: dejá tropa al lado y te da metal mientras sea tuyo', 'bien', q, 0.3); } }
    if (falta && this.avisado.pensador !== falta && this.papel === 'juega') { this.avisado.pensador = falta; window.setTimeout(() => { if (this.state === s && porElegir(s, 0) === falta) this.avisar('pensador', 'Elegí un pensador: te deja un golpe de ideas', 'bien'); }, 6500); }
    if (pl.alert && s.tick - pl.alert.tick < 5) {
      const a = pl.alert, lejos = !this.enPantalla(a.x, a.y);
      // Qué están atacando: cada cosa tiene su aviso. Si la tropa ya pelea a la vista, no hace falta decirlo.
      let q: Entity | null = null, d = 2.5; for (const e of s.ents) if (e.owner === 0) { const c = centerOf(e), k = Math.hypot(c.x - a.x, c.y - a.y); if (k < d) { d = k; q = e; } }
      const [g, t] = !q ? ['ataque-aldea', '¡Te atacan!'] : q.type === 'sede' ? ['ataque-sede', '¡Atacan tu Sede!'] : q.type === 'caravana' ? ['ataque-caravana', '¡Asaltan una caravana!'] : q.kind === 'building' ? ['ataque-edificio', `Atacan: ${BUILDINGS[q.type].nombre}`] : q.type === 'trabajador' ? ['ataque-aldea', '¡Atacan a tus trabajadores!'] : ['ataque-ejercito', '¡Atacan a tu tropa!'];
      // Cada cosa lleva su cuenta: que peleen las tropas no tapa que ataquen la Sede.
      if (s.tick - (this.visto.alertas[g] ?? -999) < 150) return; this.visto.alertas[g] = s.tick;
      if (lejos) toque(pl.civ, 'alarma');
      if (g !== 'ataque-ejercito' && g !== 'ataque-caravana') this.picar('ataca');
      if (g !== 'ataque-ejercito' || lejos) this.avisar(g, t, 'peligro', { x: a.x, y: a.y }, lejos ? 0.7 : 0.1);
    }
  }

  /** Una oveja encontrada, robada o ya en la Sede. */
  private oveja(s: State, e: { que: 'suma' | 'llega' | 'roba'; p: number; x: number; y: number }) {
    if (this.papel === 'demo') return;
    const mia = !this.mirando && e.p === this.vista.lado, pl = this.mirando ? null : s.players[this.vista.lado], ve = !pl || !!pl.visible[idx(e.x | 0, e.y | 0)];
    if (ve || mia) { const p = this.escena.aPantalla(this.vista, e.x, e.y); balido(Math.max(-1, Math.min(1, (p.x / this.escena.w) * 2 - 1)), mia ? 1 : 0.5); }
    if (e.que === 'llega') { if (mia) { this.hud.flotar('comida', OVEJA.comida); play('moneda'); } return; }
    if (mia && !this.avisado.oveja) { this.avisado.oveja = true; this.avisar('ovejas', '¡Una oveja! Va sola hasta tu Sede y suma comida. Que no te la roben.', 'bien', e, 0.3); }
    else if (e.que === 'roba' && !mia && !this.mirando) this.avisar('oveja-robada', 'El rival se llevó una de tus ovejas', 'peligro', e, 0.2);
  }
  /** Un sello del rey cambió de mano. */
  private sello(e: { que: 'toma' | 'pierde'; p: number; x: number; y: number }) {
    if (this.papel === 'demo') return; const s = this.state!, mio = !this.mirando && e.p === this.vista.lado;
    if (this.mirando) { if (e.que === 'toma') { this.avisar('', `${CIVS[s.players[e.p].civ].corto} tomó un sello del rey`, 'bien', e, 0.2); play('mejora'); } return; }
    if (e.que === 'pierde') { if (mio) { this.avisar('sello-perdido', 'Nos sacaron un sello del rey', 'peligro', e, 0.3); toque(s.players[e.p].civ, 'alarma'); } return; }
    if (mio) { play('mejora'); this.avisar('sello-mio', `El sello del rey es nuestro: da ${Math.round(SELLO.metal * 60)} de metal por minuto`, 'bien', e, 0.3); }
    else if (!s.sellos!.some((q) => q.x === e.x && q.y === e.y && s.players[this.vista.lado].explored[idx(e.x | 0, e.y | 0)] === 0)) this.avisar('sello-rival', 'El rival tomó un sello del rey', 'info', e, 0.3);
  }
  /** Un golpe de ideas: se grita, se ve y, si fue del rival, se avisa siempre. */
  private golpeIdea(s: State, e: { p: number; id: GolpeId; x: number; y: number }) {
    const P = pensador(s, e.p, e.id), mio = !this.mirando && e.p === this.vista.lado, D = GOLPES[e.id], pl = this.mirando ? null : s.players[this.vista.lado];
    if (this.papel === 'demo') return;
    const ve = !pl || mio || !!pl.explored[idx(Math.min(SIZE - 1, e.x | 0), Math.min(SIZE - 1, e.y | 0))];
    if (ve) this.escena.rayo(e.x, e.y, e.p, D.radio ?? 2.5);
    play('golpeIdea'); decir(`golpe-${e.id}-${bloqueDe(s.players[e.p].civ)}`, 'aviso', 0.55);
    // De lo que el rival mira o refuerza se sabe que lo usó, no dónde.
    this.avisar(null, mio ? `«${P.golpe}»: ${D.efecto}` : this.mirando ? `${CIVS[s.players[e.p].civ].corto} usó «${P.golpe}», de ${P.quien}` : `El rival usó «${P.golpe}», de ${P.quien}. ${D.efecto.replace(/^Tus /, 'Sus ').replace(/ tus /g, ' sus ').replace(/ tu /g, ' su ').replace(/Los edificios rivales/, 'Tus edificios').replace(/no tengas/, 'no tenga')}`, mio ? 'bien' : 'peligro', mio || (ve && D.lugar && e.id !== 'vista') || this.mirando ? e : undefined);
  }
  /** Lo que se dice por la charla: un número es una provocación, unas palabras pueden ser mágicas. */
  charlar(texto: string): 'risa' | 'bondi' | null {
    const s = this.state!; if (!s || this.mirando) return null;
    const n = /^\d{1,2}$/.test(texto) ? +texto : 0, cual = n ? null : codigoDe(texto), b = bloqueDe(s.players[1].civ);
    if (cual) {
      if (!command(s, 0, { t: 'codigo', id: cual })) { play('error'); this.toast('Acá no funcionan las palabras mágicas'); return null; }
      play('magia'); this.avisar(null, CODIGOS[cual].hace, 'bien'); this.hud.update();
      if (cual === 'bondi') { const u = [...s.ents].reverse().find((e) => e.kind === 'unit' && e.bondi); if (u) { this.enfocar(u.x, u.y); this.elegir([u.id]); } eventoSonoro('bocina', 1, 0); return 'bondi'; }
      return null;
    }
    const t = dicho(n); if (n && !t) { this.toast('Ese número no dice nada'); return null; }
    this.avisar(null, `Vos: «${t || texto}»`, 'info'); if (!t) return null;
    decir(`dicho-${n}`, 'consejo');
    clearTimeout(this.replicaT); this.replicaT = window.setTimeout(() => {
      if (this.state !== s || s.winner !== null) return;
      const k = `replica-${b}-${n}`; decir(k, 'consejo'); this.avisar(null, `${CIVS[s.players[1].civ].corto}: «${FRASES[k][1]}»`, 'rival');
    }, 2300);
    return n === 11 ? 'risa' : null;
  }
  private replicaT = 0;

  /** Lo que pasa en el Valle: se anuncia, empieza y termina. Le toca igual a los dos. */
  private valle(que: SucesoId, fase: FaseValle, lugar?: { x: number; y: number }) {
    if (this.papel === 'demo' || fase === 'termina') return;
    const S = SUCESOS[que], aviso = fase === 'aviso'; play(aviso ? 'avistado' : que === 'incendio' || que === 'crecida' ? 'pierde' : 'listo');
    this.avisar(aviso ? `valle-${que}-aviso` : `valle-${que}`, aviso ? S.aviso : `${S.empieza} ${S.que}`, 'info', lugar, 0.4);
  }
  /** Qué suceso viene o está pasando, con su cuenta. */
  private cajaValle = h('div', { class: 'suceso oculto', role: 'status' }, h('b', {}), h('span', {}));
  private pintarValle(s: State) {
    const a = this.papel === 'demo' ? undefined : s.valle?.ahora; this.cajaValle.classList.toggle('oculto', !a); if (!a) return;
    const [b, t] = [...this.cajaValle.children], S = SUCESOS[a.que], quedan = Math.max(0, Math.ceil(((a.empezo ? a.hasta : a.desde) - s.tick) * DT)), k = a.empezo ? `${S.nombre} · ${quedan} s` : `${S.nombre} en ${quedan} s`;
    if (b.textContent === k) return; b.textContent = k; t.textContent = S.que; this.cajaValle.classList.toggle('ya', a.empezo);
  }

  /** Mientras avanzás de era, cuánto falta. */
  private barraEra = h('div', { class: 'avanzando oculto', role: 'status' }, h('span', {}), h('i', {}, h('b', {})));
  private avance(s: State) {
    const j = this.mirando ? undefined : s.ents.flatMap((e) => (e.kind === 'building' && e.owner === 0 ? e.queue : [])).find((q) => q.t === 'age');
    this.barraEra.classList.toggle('oculto', !j); if (!j) return;
    const hecho = Math.round((1 - j.left / j.total) * 100);
    this.barraEra.firstElementChild!.textContent = `Avanzando a la era ${RULES.eras[s.players[0].era].nombre} · ${hecho}%`;
    (this.barraEra.querySelector('b') as HTMLElement).style.width = `${hecho}%`;
  }

  /** Cartel chico cuando otro pasa de era: el rival o, mirando, cualquiera de los dos. */
  private otroCartel: HTMLElement | null = null;
  private avisarEra(s: State, p: number) {
    const pl = s.players[p], nombre = RULES.eras[pl.era - 1].nombre;
    this.otroCartel?.remove();
    const box = this.otroCartel = h('div', { class: 'ceremonia ajena', role: 'status', style: `--c:${CIVS[pl.civ].color}` }, emblema(pl.civ),
      h('small', {}, this.mirando ? CIVS[pl.civ].corto : 'El rival'), h('b', {}, `Llegó a la era ${nombre}`));
    this.ui.append(box); setTimeout(() => { box.classList.add('se-va'); setTimeout(() => box.remove(), 700); }, 4500);
  }

  /** Al pasar de era: cartel con lo que se abre y fiesta sobre la Sede. No frena la partida ni tapa los toques. */
  private cartel: HTMLElement | null = null;
  private ceremonia(s: State) {
    const pl = s.players[0], sede = s.ents.find((e) => e.owner === 0 && e.type === 'sede');
    if (sede) { const c = centerOf(sede); this.escena.festejar(c.x, c.y, 0); }
    this.cartel?.remove();
    const box = this.cartel = h('div', { class: 'ceremonia', role: 'status', style: `--c:${CIVS[pl.civ].color}` }, emblema(pl.civ, 'grande'), h('small', {}, `Era ${pl.era} de ${RULES.eras.length}`), h('b', {}, RULES.eras[pl.era - 1].nombre), h('q', {}, `¡Comienza la era ${articulo(pl.era)}!`),
      h('div', { class: 'abre' }, ...abre(pl.era, pl.civ).map((x) => h('span', {}, x.img ? h('img', { src: x.img, alt: '' }) : icono(x.ico!), x.nombre))));
    this.ui.append(box); setTimeout(() => { box.classList.add('se-va'); setTimeout(() => box.remove(), 700); }, 6500);
  }

  // ---------- campaña y explicaciones ----------
  private explica = { dichas: new Set<TarjetaId>(), desde: 0, sale: 0, espera: 0 };
  private cajaMision = h('button', { class: 'mision oculto', onclick: () => this.avisos.mision() }); private cajaTarjeta = h('div', { class: 'oculto' });
  private pintarMision(s: State) {
    const c = s.campana!, M = capituloDeCampana(c).mision, m = M[Math.min(c.paso, M.length - 1)], { va, frac } = misionTexto(s, m), k = `${c.paso}|${va}`;
    if (this.cajaMision.dataset.k === k) return; this.cajaMision.dataset.k = k;
    this.cajaMision.replaceChildren(h('b', {}, `${Math.min(c.paso + 1, M.length)}/${M.length}`), h('span', {}, m.texto), h('i', {}, frac));
  }
  /** Avanza la misión, frena para los dilemas y, cada tanto, explica lo que se está viendo. */
  private pedagogia(s: State, ahora: number) {
    const c = s.players[0].civ, E = this.explica;
    if (s.campana) {
      const q = pasoCampana(s); this.pintarMision(s);
      if (q === 'objetivo') { play('listo'); this.cajaMision.classList.remove('nueva'); void this.cajaMision.offsetWidth; this.cajaMision.classList.add('nueva'); this.hud.anotar('Objetivo cumplido', 'bien'); }
      const a = llegaAliado(s); if (a) { const S = s.starts[0]; toque(a.civ, 'era'); this.avisar(null, `Llegan aliados: ${CIVS[a.civ].nombre} manda tropa (${a.n} × ${UNITS[a.tipo].nombre})`, 'bien', { x: S.x, y: S.y }); }
      // El dilema no corta una pelea, pero tampoco se pierde: si no hay calma, entra igual a los 20 segundos o al cerrar el capítulo.
      const d = dilemaDe(s), fin = s.campana.paso >= capituloDeCampana(s.campana).mision.length;
      if (d) { E.espera ||= ahora; if (fin || this.calor.length <= 4 || ahora - E.espera > 20000) { E.espera = 0; return this.avisos.dilema(d); } }
      else if (fin) return this.avisos.capitulo(s);
    }
    if (E.sale) { if (ahora > E.sale) this.quitarTarjeta(); return; }
    const t = queTarjeta(s, this.op.explicaciones, E.dichas, (ahora - E.desde) / 1000, this.calor.length > 4, (x) => this.avisos.yaVio(c, x)); if (!t) return;
    E.dichas.add(t); E.desde = ahora; E.sale = ahora + 16000; this.avisos.vista(c, t);
    this.cajaTarjeta.replaceChildren(tarjeta(c, t, () => { this.quitarTarjeta(); this.avisos.cuaderno(c); }, () => { play('toque'); this.quitarTarjeta(); })); this.cajaTarjeta.className = 'lugar-t'; this.hud.pila.classList.add('con-tarjeta'); this.hud.pila.parentElement?.classList.add('explicando');
    decir(`c-${c}-${t}`, 'consejo');
  }
  private quitarTarjeta() { if (this.explica.sale) callaConsejo(); this.explica.sale = 0; this.cajaTarjeta.className = 'oculto'; this.cajaTarjeta.replaceChildren(); this.hud.pila.classList.remove('con-tarjeta'); this.hud.pila.parentElement?.classList.remove('explicando'); }

  // ---------- tutorial ----------
  private mostrarPaso() {
    const t = this.tut!, P = STEPS[t.i], mirar = P.enter?.(this.state!); if (mirar) this.enfocar(mirar.x, mirar.y); t.panned = 0; this.tutBox.classList.remove('oculto');
    const fin = t.i === STEPS.length - 1, tactil = !this.mouse.en;
    this.tutBox.replaceChildren(h('b', {}, `${t.i + 1}/${STEPS.length}`), h('span', {}, tactil ? P.text : P.pc ?? P.text), button(fin ? 'Terminar' : 'Saltar', () => { if (fin) return this.avisos.terminarTutorial(); t.i++; this.mostrarPaso(); }));
  }
  private tutorial(s: State) { const t = this.tut; if (t && STEPS[t.i].done(s, { panned: t.panned, selection: this.vista.selection, grupos: this.host.grupos })) { t.i++; play('listo'); this.mostrarPaso(); } }
  get pasoTutorial() { return this.tut?.i ?? -1; }
}

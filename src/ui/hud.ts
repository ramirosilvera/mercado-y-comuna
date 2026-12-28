/** Interfaz de la partida: barra de recursos, órdenes, ficha de lo elegido, minimapa y mandos del espectador. */
import { COLOR_CSS } from '../iso/escena';
import { productionSpeed, taskCounts } from '../sim/civ';
import { demolible, marketGain, requisitoEra, unitCost, upgradeCost, whyNot, whyNotBuild, type Command, type Formation } from '../sim/commands';
import { BUILDINGS, CIVS, DT, entrena, escalon, ESCALONES, isTroop, METAS, RESOURCES, RULES, seInvestiga, nombreDe, UNITS, ventajas, type BuildingType, type CivId, type Cost, type MetaId, type Res, type UnitType, type Upgrade } from '../sim/data';
import { aprendido, avancePlan, bureaucracy, cicloPlan, creditoDe, enHuelga, metaDe, plenoEmpleo, porQueNoCredito, porQueNoHuelga, premioCon, RASGOS, rueda } from '../sim/rasgos';
import { propiaActiva } from '../sim/propias';
import { isTired, popCap, popUsed, vidaMax } from '../sim/state';
import { GOLPES, pensador, porElegir } from '../sim/pensadores';
import type { Building, Entity, GolpeId, Job, Stance, State, Unit } from '../sim/types';
import { h, poner, reloj } from './dom';
import { emblema, icono, RES_ICONO, retrato, type Icono } from './iconos';
import { fichaCorta, RES_NAME } from './screens';
import { filasTablero, obraDe } from './tablero';
import { IDEAS } from '../sim/victoria';

export type Mode =
  | { t: 'normal' | 'buildMenu' | 'priority' | 'plan' | 'propia' | 'patrol' | 'amove' | 'garrison' | 'escolta' }
  | { t: 'place'; type: BuildingType }
  | { t: 'golpes' }
  | { t: 'golpe'; id: GolpeId }
  | { t: 'rally'; building: number };

export interface HudHost {
  state(): State;
  /** Bando propio, o -1 si está mirando. */
  lado(): number;
  selection(): Set<number>;
  mode(): Mode;
  setMode(m: Mode): void;
  order(c: Command): boolean;
  startPlacing(type: BuildingType): void;
  confirmPlacing(): void;
  /** Abre la elección de pensador. */
  pensador(): void;
  /** Cuánto falta decidir de lo que se está ubicando: tramos de muralla trazados. */
  tramos(): number;
  idleWorker(): void;
  army(): void;
  base(): void;
  pause(): void;
  select(ids: number[]): void;
  focus(x: number, y: number): void;
  toast(text: string): void;
  /** No se pudo: por qué y, si es por plata, qué falta. */
  negar(motivo: string, cost?: Cost): void;
  /** Con esto prendido, cada orden se suma a la anterior. */
  cadena: boolean;
  formacion: Formation;
  grupos: Map<number, number[]>;
  grupo(n: number, asignar: boolean): void;
  ultimoAviso(): void;
  mirando(): boolean;
  mirar(x: number, y: number): void;
  espectador: {
    velocidad(): number; cambiar(paso: number): void; pausado(): boolean; pausar(): void;
    vista(): number; ver(lado: number): void; sigue(): boolean; seguir(): void; estadisticas(): void;
  };
}

interface Btn { mas?: () => HTMLElement | string;
  label: string; run: () => void;
  icono?: Icono; img?: string;
  cost?: Cost; off?: string; cls?: string; desc?: string; n?: string;
  /** Los que no cierran el menú ni se cuentan para la página. */
  fijo?: boolean;
  /** `cost` es lo que se gana, no lo que se paga. */
  premio?: boolean;
  peligro?: boolean;
}

const CONSTRUIR: BuildingType[] = ['vivienda', 'granja', 'deposito', 'cuartel', 'manufactura', 'lonja', 'comunal', 'consejo', 'registro', 'oficina', 'laboratorio', 'ateneo', 'tesoro', 'sindicato', 'puesto', 'torre', 'taller', 'mercado', 'hospital', 'fundicion', 'muralla', 'puerta'];
const TECLAS = 'QWERTASDFGZXCVB';
/** Nombre, rótulo corto y qué hacen. */
const ACTITUD: Record<Stance, [string, string, string]> = {
  agresiva: ['Agresiva', 'Agresiva', 'Persiguen a lo que ven.'],
  defensiva: ['Defensiva', 'Defensa', 'Pelean cerca y vuelven a su lugar.'],
  quieta: ['Mantener posición', 'Firmes', 'No se mueven: solo pegan a lo que alcanzan.'],
  paz: ['No atacar', 'En paz', 'No pelean salvo que se lo mandes.'],
};
const FORMACION: Record<Formation, [string, string, Formation]> = {
  cuadro: ['Cuadro', 'Avanzan juntos y compactos.', 'linea'],
  linea: ['Línea', 'Frente ancho, buena para tiradores.', 'suelta'],
  suelta: ['Suelta', 'Separados: la artillería les pega menos.', 'cuadro'],
};
const META_ICONO: Record<MetaId, Icono> = { cosecha: 'comida', obra: 'construir', tropa: 'ejercito' };
const META_QUE: Record<MetaId, (n: number) => string> = { cosecha: (n) => `Juntá ${n} recursos en total`, obra: (n) => `Terminá ${n} edificios (sin contar murallas)`, tropa: (n) => `Entrená ${n} unidades, trabajadores incluidos` };
/** La fila, juntando los iguales seguidos. `i`: el último de esa tanda, que es el que se saca. */
const tandas = (l: Job[]) => l.reduce<{ q: Job; n: number; i: number }[]>((a, q, i) => { const u = a[a.length - 1]; if (u && u.q.id === q.id) { u.n++; u.i = i; } else a.push({ q, n: 1, i }); return a; }, []);
const jobName = (id: string) => UNITS[id as UnitType]?.nombre ?? RULES.upgrades[id as Upgrade]?.nombre ?? 'Era nueva';
export const costo = (c: Cost, tengo?: Record<Res, number>) =>
  h('span', { class: 'costo' }, ...RESOURCES.filter((r) => c[r]).map((r) => h('span', { class: tengo && tengo[r] < c[r]! ? 'falta' : '' }, icono(RES_ICONO[r]), c[r])));

/** Con íconos: a quién le gana y con quién pierde. */
const contraQuien = (t: UnitType, eq: number) => {
  const v = ventajas(t), fila = (cls: string, l: UnitType[], titulo: string) => l.length > 0 && h('span', { class: cls, title: `${titulo}: ${l.map((k) => UNITS[k].nombre).join(', ')}` }, cls === 'gana' ? '▲' : '▼', ...l.map((k) => h('img', { src: retrato(k, eq), alt: UNITS[k].nombre })));
  return v.gana.length || v.pierde.length ? h('div', { class: 'contra-quien' }, fila('gana', v.gana, 'Fuerte contra'), fila('pierde', v.pierde, 'Débil contra')) : '';
};

/** Lo que se abre al llegar a una era: edificios, tropas y mejoras. */
export const abre = (era: number, civ: CivId): { nombre: string; img?: string; ico?: Icono }[] => [
  ...(Object.entries(BUILDINGS) as [BuildingType, typeof BUILDINGS[BuildingType]][]).filter(([k, d]) => d.era === era && k !== 'obrafinal' && (!d.civ || d.civ === civ)).map(([k, d]) => ({ nombre: d.nombre, img: retrato(k, civ, era) })),
  ...(Object.entries(UNITS) as [UnitType, typeof UNITS[UnitType]][]).filter(([, d]) => d.era === era && (!d.civ || d.civ === civ) && (!BUILDINGS[d.at].civ || BUILDINGS[d.at].civ === civ)).map(([k, d]) => ({ nombre: d.nombre, img: retrato(k, civ, era) })),
  ...(Object.entries(RULES.upgrades) as [Upgrade, typeof RULES.upgrades[Upgrade]][]).filter(([, d]) => d.era === era).map(([k, d]) => ({ nombre: d.nombre, ico: k as Icono })),
];

export type Tono = 'peligro' | 'bien' | 'info' | 'rival';

/**
 * Los botones responden al dedo sin esperar el «clic» del navegador: el iPhone lo descarta si el dedo se movió
 * unos puntos o si el botón se redibujó en el medio. Vale soltar un poco afuera, como en cualquier app.
 */
function botonesAlDedo(raiz: HTMLElement) {
  const MARGEN = 16; let b: HTMLElement | null = null, id = -1, hecho = { t: -1e9, x: 0, y: 0 };
  const largar = () => { b?.classList.remove('hundido'); b = null; id = -1; };
  raiz.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; largar(); b = (e.target as Element).closest<HTMLElement>('button'); id = e.pointerId; b?.classList.add('hundido'); });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerId !== id) return; const el = b; largar(); if (!el?.isConnected) return;
    const r = el.getBoundingClientRect(); if (e.clientX < r.left - MARGEN || e.clientX > r.right + MARGEN || e.clientY < r.top - MARGEN || e.clientY > r.bottom + MARGEN) return;
    hecho = { t: performance.now(), x: e.clientX, y: e.clientY }; el.click();
  });
  window.addEventListener('pointercancel', (e) => { if (e.pointerId === id) largar(); });
  // El clic del navegador llega después, y puede caer en lo que apareció abajo del dedo: ya se atendió.
  window.addEventListener('click', (e) => { if (e.isTrusted && performance.now() - hecho.t < 450 && Math.hypot(e.clientX - hecho.x, e.clientY - hecho.y) < 30) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}

export class Hud {
  root: HTMLElement;
  minimap = h('canvas', { class: 'mini', width: 400, height: 200, 'aria-label': 'Minimapa' });
  private barra = h('div', { class: 'barra' });
  private grilla = h('div', { class: 'grilla' });
  private guia = h('div', { class: 'guia oculto' });
  private ficha = h('div', { class: 'ficha-sel oculto' });
  private izquierda: HTMLElement;
  private rapidos = h('div', { class: 'rapidos' });
  private grupos = h('div', { class: 'grupos' });
  private mandos = h('div', { class: 'mandos' });
  private actitudes = h('div', { class: 'actitudes', role: 'group', 'aria-label': 'Actitud' });
  /** Lo que fue pasando: los últimos mensajes, y lo que dice la unidad elegida. */
  private registro = h('div', { class: 'registro', role: 'log', 'aria-live': 'polite' });
  private dicho = h('div', { class: 'dicho oculto' }); private dichoT = 0;
  /** Arriba a la izquierda, una cosa debajo de la otra: meta del Plan, misión, barra de era, tarjeta. */
  pila = h('div', { class: 'pila' });
  private aviso = h('button', { class: 'aviso-ataque oculto' }, icono('campana'), '¡Te atacan!');
  /** Quién va ganando; al tocarlo, el detalle. */
  private tablero = h('button', { class: 'tablero', 'aria-label': 'Tablero de puntajes', onclick: () => this.host.espectador.estadisticas() });
  /** Una obra final en pie: cuánto falta y dónde está. */
  private cuenta = h('button', { class: 'cuenta oculto', onclick: () => { const o = obraDe(this.host.state()); if (o) this.host.mirar(o.x, o.y); } });
  private ayuda = h('div', { class: 'ayuda oculto' });
  private pagina = 0; private contexto = ''; private apretado = false; private vende: Res = 'materiales';
  private visibles: Btn[] = [];
  /** Mayúsculas al hacer clic: entrena de a cinco. */
  private mayus = false;
  /** Lo que no tiene vuelta atrás pide un segundo toque. */
  private segura = { que: '', hasta: 0 };
  /** Lo propio de la facción que hay que tener a la vista: la meta del Plan, la rueda y la deuda, o la huelga. */
  private meta = h('button', { class: 'meta oculto', onclick: () => this.host.setMode({ t: RASGOS[this.host.state().players[this.host.lado()].civ].metas ? 'plan' : 'propia' }) });
  private mia = h('div', { class: 'mia oculto' });
  /** Fijo, fuera de la barra que se rearma: si no, el toque se pierde. */
  private emblema = h('button', { class: 'mi-emblema', onclick: () => { this.mia.replaceChildren(fichaCorta(this.host.state().players[this.host.lado()].civ)); this.mia.classList.toggle('oculto'); } });

  constructor(private host: HudHost) {
    this.aviso.addEventListener('click', () => host.ultimoAviso());
    this.izquierda = h('div', { class: 'abajo-izq' }, this.registro, this.dicho, this.mandos, this.grupos, this.guia, h('div', { class: 'panel' }, this.grilla, this.ficha));
    this.root = h('div', { class: 'hud' }, h('div', { class: 'arriba' }, this.emblema, this.barra, this.mia, h('button', { class: 'pausa', 'aria-label': 'Pausa', onclick: () => host.pause() }, icono('menu'))), this.tablero, this.cuenta, this.pila, this.aviso, this.izquierda,
      h('div', { class: 'abajo-der' }, this.rapidos, h('div', { class: 'caja-mini' }, h('button', { class: 'agranda', 'aria-label': 'Agrandar el minimapa', onclick: () => this.root.classList.toggle('mapa-grande') }, icono('lupa')), h('div', { class: 'marco-mini' }, this.minimap))), this.ayuda);
    this.pila.append(this.meta);
    // Mientras se aprieta un botón no se rearma nada: si no, el toque se pierde.
    this.root.addEventListener('pointerdown', () => { this.apretado = true; });
    const soltar = () => { setTimeout(() => { this.apretado = false; }, 200); };
    botonesAlDedo(this.root);
    window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
    // Con el dedo la ayuda dura lo que dura el toque, aunque el botón ya no esté o el sistema lo cancele.
    const cerrarAyuda = (e: PointerEvent) => { if (e.pointerType !== 'mouse') this.ayuda.classList.add('oculto'); };
    window.addEventListener('pointerup', cerrarAyuda); window.addEventListener('pointercancel', cerrarAyuda); window.addEventListener('pointerdown', cerrarAyuda, true);
  }

  /** Muestra cuánto acaba de dar la regla del bloque, al lado del recurso. */
  flotar(r: Res, n: number) {
    const en = this.barra.querySelector(`[data-r=${r}]`); if (!en) return;
    const c = en.getBoundingClientRect(), e = h('span', { class: 'flota', style: `left:${c.left + 14}px;top:${c.bottom + 2}px` }, `+${n}`);
    this.root.append(e); setTimeout(() => e.remove(), 1600);
  }

  /** Suma un mensaje al registro. Con lugar, tocarlo lleva la cámara. Se va solo. */
  anotar(texto: string, tipo: Tono, donde?: { x: number; y: number }) {
    const el = h(donde ? 'button' : 'div', { class: `msj ${tipo}`, onclick: () => { if (donde) this.host.mirar(donde.x, donde.y); } }, h('i', {}), texto, donde ? icono('ojo') : '');
    // En el teléfono solo el último se toca: un peligro no pierde ese lugar por un «Obra lista».
    const urge = tipo === 'peligro' ? null : this.registro.querySelector('button.msj.peligro:not(.se-va)');
    this.registro.insertBefore(el, urge); while (this.registro.childElementCount > 4) this.registro.firstElementChild!.remove();
    setTimeout(() => { el.classList.add('se-va'); setTimeout(() => el.remove(), 500); }, tipo === 'peligro' ? 11000 : 8000);
  }
  /** Subtítulo de lo que contesta la unidad. */
  decir(texto: string) { this.dicho.textContent = `«${texto}»`; this.dicho.classList.remove('oculto'); clearTimeout(this.dichoT); this.dichoT = window.setTimeout(() => this.dicho.classList.add('oculto'), 2200); }

  /** Atajo de teclado: devuelve si había un botón para esa tecla. */
  tecla(k: string, mayus = false) {
    const i = TECLAS.indexOf(k.toUpperCase()), b = i >= 0 ? this.visibles[i] : undefined;
    if (!b) return false;
    this.mayus = mayus; this.usar(b); this.mayus = false;
    return true;
  }
  /** Suprimir: demoler o despedir lo elegido, con el mismo segundo toque. */
  demoler() { const b = this.todos.find((x) => x.peligro); if (b) this.usar(b); return !!b; }
  private todos: Btn[] = [];
  private usar(b: Btn) { this.ayuda.classList.add('oculto'); if (b.off) this.host.negar(b.off, b.cost); else b.run(); this.apretado = false; this.update(); }
  reiniciar() { this.registro.replaceChildren(); this.dicho.classList.add('oculto'); this.meta.classList.add('oculto'); this.mia.classList.add('oculto'); this.emblema.classList.add('oculto'); this.pagina = 0; this.contexto = ''; this.apretado = false; for (const e of [this.barra, this.grilla, this.ficha, this.mandos, this.grupos, this.actitudes, this.rapidos, this.meta]) delete e.dataset.k; }

  /** Se llama varias veces por segundo; solo toca lo que cambió. */
  update() {
    if (this.apretado) return;
    const s = this.host.state(), lado = this.host.lado();
    this.root.classList.toggle('mirando', lado < 0);
    if (lado < 0) this.espectador(s); else this.jugador(s, lado);
    const T = filasTablero(s, lado < 0 || this.host.mirando()), o = obraDe(s);
    poner(this.tablero, T.clave, T.hacer);
    this.cuenta.classList.toggle('oculto', !o);
    if (o) {
      const I = IDEAS[s.players[o.p].civ], mira = lado < 0 || this.host.mirando();
      this.cuenta.classList.toggle('mia-c', !mira && o.p === lado);
      poner(this.cuenta, `${o.p}|${reloj(o.falta)}`, () => [icono('reloj'), h('b', {}, reloj(o.falta)), h('span', {}, mira ? `${CIVS[s.players[o.p].civ].corto}: ${I.obra}` : o.p === lado ? `Cuidá tu obra: ${I.obra}` : `¡Derribá ${I.art} ${I.obra}!`), h('u', {}, 'Ir a verla')]);
    }
    this.fichaDe(s, s.ents.filter((e) => this.host.selection().has(e.id)));
  }

  private jugador(s: State, p: number) {
    poner(this.emblema, s.players[p].civ + COLOR_CSS[p], () => [emblema(s.players[p].civ, '', COLOR_CSS[p])]);
    this.emblema.setAttribute('aria-label', `Mi facción: ${CIVS[s.players[p].civ].nombre}`); this.emblema.classList.remove('oculto');
    const pl = s.players[p], cuenta = taskCounts(s)[p], usado = popUsed(s, p), tope = popCap(s, p), bur = bureaucracy(s, p);
    poner(this.barra, [RESOURCES.map((r) => `${Math.floor(pl.res[r])},${cuenta[r]}`), usado, tope, pl.era, Math.floor(s.tick / 10), bur, s.tick < pl.impulso, enHuelga(s, 1 - p)].join('|'), () => [
      ...RESOURCES.map((r) => h('span', { class: 'rec', 'data-r': r, title: `${RES_NAME[r]}: ${cuenta[r]} trabajando` }, icono(RES_ICONO[r]), h('b', {}, Math.floor(pl.res[r])), h('small', {}, cuenta[r]))),
      h('span', { class: `rec ${usado >= tope ? 'falta' : ''}`, title: 'Población' }, icono('poblacion'), h('b', {}, `${usado}/${tope}`)),
      h('span', { class: 'rec era', title: 'Era' }, icono('era'), h('b', {}, RULES.eras[pl.era - 1].nombre)),
      h('span', { class: 'rec', title: 'Tiempo' }, icono('reloj'), h('b', {}, reloj(s.tick))),
      s.tick < pl.impulso && h('span', { class: 'rec impulso', title: 'Impulso: entrenás más rápido' }, icono('destruccion'), h('b', {}, `+${Math.round(CIVS.destruccion.impulso * 100)}% ${reloj(pl.impulso - s.tick)}`)),
      enHuelga(s, 1 - p) && h('span', { class: 'rec falta', title: 'El rival está en huelga: tu gente junta menos y tus edificios entrenan más lento' }, icono('huelga'), h('b', {}, `Juntás −${Math.round(CIVS.huelga.frenaJunta * 100)}% ${reloj(s.players[1 - p].huelga!.hasta - s.tick)}`)),
      bur > 0 && h('span', { class: 'rec falta' }, `Burocracia −${Math.round(bur * 100)}%`),
    ]);
    const quietos = s.ents.filter((e) => e.kind === 'unit' && e.owner === p && e.type === 'trabajador' && e.order.t === 'idle').length;
    const refugio = s.ents.some((e) => e.kind === 'building' && e.owner === p && e.inside.some((u) => u.type === 'trabajador'));
    const cansados = RASGOS[pl.civ].cansancio ? s.ents.filter((e) => e.kind === 'unit' && e.owner === p && isTired(s, e)).length : 0;
    const falta = porElegir(s, p), golpes = (pl.golpes ?? []).filter((g) => g.usado === undefined).length;
    const R = RASGOS[pl.civ], puede = R.credito ? !porQueNoCredito(s, p) : R.huelga ? !porQueNoHuelga(s, p) : false;
    poner(this.rapidos, `${quietos}|${refugio}|${cansados}|${pl.civ}|${!pl.plan}|${puede}|${falta}|${golpes}`, () => {
      const b = (i: Icono, t: string, run: () => void, n = 0, cls = '') => h('button', { class: `rapido ${cls}`, title: t, 'aria-label': t, onclick: run }, icono(i), n > 0 && h('em', {}, n));
      return [
        cansados > 0 && b('rotar', 'Rotar a los cansados', () => { this.host.order({ t: 'rotate' }); }, cansados, 'llama'),
        RASGOS[pl.civ].prioridades && b('prioridad', 'Prioridades de la asamblea', () => this.host.setMode({ t: 'priority' })),
        RASGOS[pl.civ].metas && b('planificacion', pl.plan ? 'Ver el Plan' : 'Elegir una meta', () => this.host.setMode({ t: 'plan' }), 0, pl.plan ? '' : 'llama'),
        (R.credito || R.huelga) && b(pl.civ, R.credito ? 'Pedir crédito' : 'Llamar a la huelga', () => this.host.setMode({ t: 'propia' }), 0, puede ? 'llama' : ''),
        falta > 0 ? b('libro', 'Elegir pensador', () => this.host.pensador(), 0, 'llama') : golpes > 0 && b('golpe', 'Golpes de ideas', () => this.host.setMode({ t: this.host.mode().t === 'golpes' ? 'normal' : 'golpes' }), golpes),
        b('ocioso', 'Trabajador inactivo', () => this.host.idleWorker(), quietos, quietos ? 'llama' : ''),
        b('ejercito', 'Todo el ejército', () => this.host.army()),
        b('base', 'Ir a la Sede', () => this.host.base()),
        b('campana', refugio ? 'Que vuelvan al trabajo' : 'Refugiar a los trabajadores', () => { if (this.host.order({ t: 'bell' })) this.host.toast(refugio ? 'Vuelven al trabajo' : 'Los trabajadores se refugian'); }, 0, refugio ? 'llama' : ''),
      ];
    });
    this.metaDe(s, p);
    const tropa = s.ents.some((e) => e.kind === 'unit' && e.owner === p && this.host.selection().has(e.id) && isTroop(e.type));
    const g = [1, 2, 3, 4].filter((n) => tropa || this.host.grupos.get(n)?.length);
    poner(this.grupos, g.map((n) => `${n}:${this.host.grupos.get(n)?.length ?? 0}`).join() + tropa, () => g.map((n) => {
      const cant = this.host.grupos.get(n)?.length ?? 0;
      const b = h('button', { class: `grupo-n ${cant ? '' : 'vacio'}`, 'aria-label': `Grupo ${n}` }, n, cant > 0 && h('em', {}, cant));
      this.mantener(b, () => this.host.grupo(n, true), () => (cant ? this.host.grupo(n, false) : this.host.grupo(n, true)));
      return b;
    }));
    this.aviso.classList.toggle('oculto', !(pl.alert && s.tick - pl.alert.tick < 150));
    this.actitudDe(s, p);
    this.mandos.replaceChildren(); delete this.mandos.dataset.k;
    this.ordenes(s, p);
  }

  private metaDe(s: State, p: number) {
    const pl = s.players[p], q = pl.plan, falta = (hasta: number) => reloj(Math.max(0, hasta - s.tick));
    const R = RASGOS[pl.civ];
    this.meta.classList.toggle('oculto', !R.metas && !R.credito && !R.huelga);
    const riel = (f: number) => h('div', { class: 'vida obra' }, h('i', { style: `width:${Math.round(f * 100)}%` }));
    if (R.credito) {
      const g = Math.round(rueda(s, p) * 20) * 5, deuda = Math.ceil(pl.deuda ?? 0), no = porQueNoCredito(s, p), lleno = plenoEmpleo(s, p);
      this.meta.classList.toggle('llama', !no);
      return poner(this.meta, [g, deuda, no, lleno].join('|'), () => [
        h('span', {}, icono('demanda'), `La rueda: ${g}%${lleno ? ' · pleno empleo' : ''}`), riel(g / 100),
        h('small', { class: deuda ? 'falta' : '' }, deuda ? `Debés ${deuda}: se paga con lo que juntás` : no ?? 'Hay crédito: tocá para pedirlo')]);
    }
    if (R.huelga) {
      const q = pl.huelga!, si = enHuelga(s, p), no = porQueNoHuelga(s, p), sabe = Math.round(aprendido(pl) * 100);
      this.meta.classList.toggle('llama', !no);
      return poner(this.meta, [si ? Math.ceil((q.hasta - s.tick) / 5) : no, sabe].join('|'), () => [
        h('span', {}, icono('huelga'), si ? `¡En huelga! ${falta(q.hasta)}` : no ? s.tick < q.lista ? `Otra huelga en ${falta(q.lista)}` : no : 'Huelga: tocá para convocar'),
        si && riel((q.hasta - s.tick) * DT / CIVS.huelga.dura), sabe > 0 && h('small', {}, `Aprendieron: juntan +${sabe}%`)]);
    }
    if (!R.metas) return;
    const va = q ? Math.min(q.objetivo, Math.floor(avancePlan(pl))) : 0, mal = s.tick < pl.castigo;
    poner(this.meta, [q?.meta, q?.cumplida, va, q ? falta(q.hasta) : '', mal && falta(pl.castigo)].join('|'), () => [
      h('span', {}, icono(q ? META_ICONO[q.meta] : 'planificacion'), !q ? 'Elegí una meta' : q.cumplida ? `¡Cumplida! La próxima en ${falta(q.hasta)}` : `${CIVS.planificacion.metas[q.meta].nombre} ${va}/${q.objetivo} · ${falta(q.hasta)}`),
      q && !q.cumplida && h('div', { class: 'vida obra' }, h('i', { style: `width:${Math.round((va / q.objetivo) * 100)}%` })),
      mal && h('small', { class: 'falta' }, `No llegaste: rendís menos ${falta(pl.castigo)}`)]);
    this.meta.classList.toggle('llama', !q);
  }

  /** Toque corto o mantenido sobre un botón. */
  private mantener(b: HTMLElement, largo: () => void, corto: () => void) {
    let t = 0, hecho = false;
    b.addEventListener('pointerdown', () => { hecho = false; t = window.setTimeout(() => { hecho = true; largo(); }, 550); });
    const fin = () => clearTimeout(t);
    b.addEventListener('pointerup', fin); b.addEventListener('pointerleave', fin); b.addEventListener('pointercancel', fin);
    b.addEventListener('click', () => { if (!hecho) corto(); });
  }

  /** Las cuatro actitudes, a la vista; marcada la que tienen todas las tropas elegidas. */
  private actitudDe(s: State, p: number) {
    const l = s.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === p && this.host.selection().has(e.id) && isTroop(e.type)), ids = l.map((u) => u.id);
    const de = new Set(l.map((u) => u.stance));
    this.actitudes.classList.toggle('oculto', !l.length);
    this.ficha.classList.toggle('con-actitud', l.length > 0);
    poner(this.actitudes, `${ids.join()}|${[...de].join()}`, () => (Object.keys(ACTITUD) as Stance[]).map((a) => {
      const [nombre, rotulo, que] = ACTITUD[a], va = de.size === 1 && de.has(a);
      return h('button', { class: va ? 'elegido' : '', 'aria-label': nombre, 'aria-pressed': String(va), title: que, onclick: () => { if (this.host.order({ t: 'stance', ids, stance: a })) this.host.toast(`${nombre}: ${que}`); } }, icono(a), h('span', {}, rotulo));
    }));
  }

  // ---------- grilla de órdenes ----------
  private ordenes(s: State, p: number) {
    const { titulo, botones, contexto } = this.panel(s, p);
    if (contexto !== this.contexto) { this.contexto = contexto; this.pagina = 0; }
    // En un teléfono, al trabajador le alcanza una fila: lo menos usado queda en la segunda página.
    const bajo = window.innerHeight < 480, lugar = bajo && contexto.startsWith('normal') && contexto.endsWith('|trabajador') ? 5 : bajo ? 10 : 15;
    let lista = botones;
    if (botones.length > lugar) {
      const fijos = botones.filter((b) => b.fijo), sueltos = botones.filter((b) => !b.fijo), k = lugar - fijos.length - 1, n = Math.ceil(sueltos.length / k);
      this.pagina %= n;
      lista = [...sueltos.slice(this.pagina * k, (this.pagina + 1) * k), { label: `Más ${this.pagina + 1}/${n}`, icono: 'mas', run: () => { this.pagina = (this.pagina + 1) % n; } }, ...fijos];
    }
    this.visibles = lista; this.todos = botones;
    this.guia.classList.toggle('oculto', !titulo); if (this.guia.textContent !== titulo) this.guia.textContent = titulo;
    const pl = s.players[p];
    const clave = lista.map((b) => `${b.label}|${b.off ?? ''}|${b.cls ?? ''}|${b.n ?? ''}|${b.cost && !b.premio ? RESOURCES.map((r) => +(pl.res[r] < (b.cost![r] ?? 0))).join('') : ''}`).join('~') + (retrato('sede', p) ? 1 : 0);
    this.grilla.classList.toggle('oculto', !lista.length);
    this.grilla.style.setProperty('--n', String(Math.min(5, lista.length)));
    poner(this.grilla, clave, () => { this.ayuda.classList.add('oculto'); return lista.map((b, i) => {
      const el = h('button', { class: `orden ${b.cls ?? ''} ${b.off ? 'apagado' : ''}`, 'aria-label': b.label, 'aria-disabled': b.off ? 'true' : undefined },
        b.img ? h('img', { src: b.img, alt: '', draggable: 'false' }) : b.icono ? icono(b.icono) : '',
        h('span', { class: 'rotulo' }, b.label), b.cost && Object.keys(b.cost).length ? costo(b.cost, b.premio ? undefined : pl.res) : '',
        b.n ? h('em', {}, b.n) : '', h('kbd', {}, TECLAS[i]));
      const mostrar = () => {
        this.ayuda.replaceChildren(h('b', {}, b.label), b.cost ? costo(b.cost, b.premio ? undefined : pl.res) : '', b.desc ? h('p', {}, b.desc) : '', b.mas?.() ?? '', b.off ? h('p', { class: 'falta' }, b.off) : '');
        this.ayuda.classList.remove('oculto');
        const r = el.getBoundingClientRect(); this.ayuda.style.left = `${Math.max(8, Math.min(innerWidth - this.ayuda.offsetWidth - 8, r.left))}px`; this.ayuda.style.bottom = `${innerHeight - r.top + 8}px`;
      };
      const ocultar = () => this.ayuda.classList.add('oculto');
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') mostrar(); });
      el.addEventListener('pointerleave', ocultar); el.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') ocultar(); });
      el.addEventListener('click', (e) => { this.mayus = e.shiftKey; }, true);
      this.mantener(el, mostrar, () => { this.usar(b); this.mayus = false; });
      return el;
    }); });
  }

  private panel(s: State, p: number): { titulo: string; botones: Btn[]; contexto: string } {
    const host = this.host, pl = s.players[p], mode = host.mode(), botones: Btn[] = [];
    const mios = s.ents.filter((e) => e.owner === p && host.selection().has(e.id));
    const units = mios.filter((e): e is Unit => e.kind === 'unit'), b = mios.find((e): e is Building => e.kind === 'building');
    const ids = units.map((u) => u.id), add = (label: string, run: () => void, extra: Partial<Btn> = {}) => botones.push({ label, run, ...extra });
    const normal = () => host.setMode({ t: 'normal' }), dar = (c: Command) => { if (!host.order(c)) host.toast('No se pudo'); };
    const dosVeces = (label: string, que: string, ico: Icono, cuales: number[], desc: string) => {
      const lista = this.segura.que === que && performance.now() < this.segura.hasta;
      add(lista ? '¿Seguro?' : label, () => { if (!lista) { this.segura = { que, hasta: performance.now() + 3000 }; return; } this.segura.que = ''; dar({ t: 'demoler', ids: cuales }); }, { icono: ico, cls: lista ? 'no llama' : 'no', peligro: true, desc: `${desc} Pide un segundo toque.` });
    };
    const r = (titulo: string) => ({ titulo, botones, contexto: `${mode.t}|${b?.id ?? ''}|${[...new Set(units.map((u) => u.type))].join()}` });

    if (mode.t === 'place') {
      const muro = mode.type === 'muralla', n = host.tramos();
      if (!muro) add('Construir', () => host.confirmPlacing(), { icono: 'aceptar', cls: 'si' });
      add(muro ? 'Listo' : 'Cancelar', normal, { icono: muro ? 'aceptar' : 'cancelar', cls: muro ? 'si' : 'no' });
      return r(muro ? (n ? `${n} tramos: ${n * BUILDINGS.muralla.cost.piedra!} de piedra` : 'Arrastrá sobre el mapa para trazar la muralla.') : `${BUILDINGS[mode.type].nombre}: arrastralo a su lugar y confirmá.`);
    }
    const pide = { rally: 'Elegí el punto de reunión.', patrol: 'Elegí hasta dónde patrullar.', amove: 'Elegí hasta dónde avanzar atacando.', garrison: 'Elegí la Sede o una Torre para refugiarse.', escolta: 'Elegí a quién acompañar.' } as Record<string, string>;
    if (pide[mode.t]) { add('Cancelar', normal, { icono: 'cancelar', cls: 'no' }); return r(pide[mode.t]); }
    if (mode.t === 'priority') {
      const w = pl.priorities;
      add(w ? 'Reparto solo' : 'A mano', () => host.order({ t: 'priority', weights: w ? null : { comida: 45, materiales: 35, metal: 12, piedra: 8 } }), { icono: w ? 'aceptar' : 'frenar', cls: w ? 'si' : '', desc: 'Con el reparto solo, los trabajadores se distribuyen según estas prioridades.' });
      if (w) {
        const total = RESOURCES.reduce((a, x) => a + w[x], 0) || 1;
        for (const x of RESOURCES) add(`Más ${RES_NAME[x].toLowerCase()}`, () => host.order({ t: 'priority', weights: { ...w, [x]: w[x] + 15 } }), { icono: RES_ICONO[x], n: `${Math.round((w[x] / total) * 100)}%` });
        for (const x of RESOURCES) add(`Menos ${RES_NAME[x].toLowerCase()}`, () => host.order({ t: 'priority', weights: { ...w, [x]: Math.max(0, w[x] - 15) } }), { icono: RES_ICONO[x], cls: 'menos' });
      }
      add('Volver', normal, { icono: 'volver', fijo: true });
      return r('Prioridades de la asamblea');
    }
    if (mode.t === 'golpe') { const P = pensador(s, p, mode.id); add('Cancelar', normal, { icono: 'cancelar', cls: 'no' }); return r(`${P.golpe}: tocá en qué lugar del mapa.`); }
    if (mode.t === 'golpes') {
      for (const g of pl.golpes ?? []) if (g.usado === undefined) {
        const D = GOLPES[g.id], P = pensador(s, p, g.id);
        add(P.golpe, () => { if (D.lugar) return host.setMode({ t: 'golpe', id: g.id }); dar({ t: 'golpe', id: g.id }); normal(); }, { icono: 'golpe', cls: 'dorado', desc: `${P.quien}. ${D.efecto} Se usa una sola vez.` });
      }
      add('Volver', normal, { icono: 'volver', fijo: true });
      return r('Golpes de ideas: cada uno se usa una sola vez.');
    }
    if (mode.t === 'plan') {
      const q = pl.plan, C = CIVS.planificacion;
      if (!q) for (const m of METAS) {
        const { objetivo, premio } = metaDe(s, p, m), res = C.metas[m].premio as Res;
        add(`${C.metas[m].nombre} ${objetivo}`, () => { if (host.order({ t: 'plan', meta: m })) { host.toast(`Meta: ${META_QUE[m](objetivo).toLowerCase()} en ${reloj(cicloPlan(s, p) / DT)}`); normal(); } }, { icono: META_ICONO[m], cls: 'dorado', cost: { [res]: premioCon(s, p, premio) }, premio: true, desc: `${META_QUE[m](objetivo)} en ${reloj(cicloPlan(s, p) / DT)}. Premio: ${premioCon(s, p, premio)} de ${RES_NAME[res].toLowerCase()}.` });
      }
      add('Volver', normal, { icono: 'volver', fijo: true });
      return r(!q ? 'Elegí una meta para 4 minutos. Abajo, el premio.' : q.cumplida ? 'Meta cumplida. Cuando se termine el tiempo elegís otra.' : `${META_QUE[q.meta](q.objetivo)}. Vas ${Math.floor(avancePlan(pl))}.`);
    }
    if (mode.t === 'propia') {
      const C = CIVS.demanda.credito, H = CIVS.huelga;
      if (RASGOS[pl.civ].credito) {
        const c = creditoDe(s, p);
        add('Pedir crédito', () => { dar({ t: 'credito' }); normal(); }, { icono: 'demanda', cls: 'dorado', cost: c.trae, premio: true, off: porQueNoCredito(s, p) ?? undefined, desc: `Recibís todo ya y devolvés ${c.devuelve} con lo que junte tu gente: ${Math.round(C.cuota * 100)}% de cada carga se va en la deuda.` });
        add('Volver', normal, { icono: 'volver', fijo: true });
        return r(`Llega ya y se devuelve de a poco: ${c.devuelve} en total. La rueda va ${Math.round(rueda(s, p) * 100)}%: sube cuando gastás.`);
      }
      add('¡Huelga!', () => { dar({ t: 'huelga' }); normal(); }, { icono: 'huelga', cls: 'dorado', off: porQueNoHuelga(s, p) ?? undefined, desc: `Por ${H.dura} segundos tu gente no junta. El rival junta ${Math.round(H.frenaJunta * 100)}% menos y entrena ${Math.round(H.frenaTaller * 100)}% más lento, y los tuyos pegan ${Math.round(H.golpe * 100)}% más.` });
      add('Volver', normal, { icono: 'volver', fijo: true });
      return r(`Tu gente deja de juntar ${H.dura} segundos; el rival se frena y los tuyos pegan más.`);
    }
    if (mode.t === 'buildMenu' && units.some((u) => u.type === 'trabajador')) {
      for (const type of CONSTRUIR) {
        const d = BUILDINGS[type];
        if (d.civ && d.civ !== pl.civ) continue;
        add(d.nombre, () => host.startPlacing(type), { img: retrato(type, p, pl.era), cost: d.cost, off: whyNotBuild(s, p, type) ?? undefined, desc: d.desc });
      }
      add('Volver', normal, { icono: 'volver', fijo: true });
      return r('');
    }

    if (b) {
      const act = (label: string, t: 'unit' | 'age' | 'upgrade', id: string, cost: Cost, c: Command, extra: Partial<Btn>) => add(label, () => dar(c), { cost, off: whyNot(s, p, b, t, id) ?? undefined, ...extra });
      if (b.done) {
        for (const [id, u] of Object.entries(UNITS) as [UnitType, typeof UNITS[UnitType]][]) if (u.at === b.type && (!u.civ || u.civ === pl.civ)) {
          const n = b.queue.filter((j) => j.id === id).length;
          act(nombreDe(id, pl.upgrades), 'unit', id, unitCost(s, p, id), { t: 'train', building: b.id, unit: id }, { run: () => { const c = { t: 'train' as const, building: b.id, unit: id }; dar(c); if (this.mayus) for (let i = 0; i < 4 && !whyNot(s, p, b, 'unit', id); i++) host.order(c); }, img: retrato(id, p, escalon(pl.upgrades)), cls: u.civ ? 'dorado' : '', desc: `${u.civ ? `Solo de ${CIVS[u.civ].corto}. ` : ''}${u.desc}`, mas: () => contraQuien(id, p), n: n ? String(n) : '' });
        }
        const sig = RULES.eras[pl.era];
        if (b.type === 'sede' && sig) act(`Era ${sig.nombre}`, 'age', 'era', sig.cost!, { t: 'age' }, { icono: 'era', cls: 'dorado', desc: `Abre: ${abre(pl.era + 1, pl.civ).map((x) => x.nombre).join(', ')}.${requisitoEra(s, p).faltan ? '' : ' Los edificios que pide ya están.'}` });
        for (const [id, u] of Object.entries(RULES.upgrades) as [Upgrade, typeof RULES.upgrades[Upgrade]][]) if (seInvestiga(id, b.type) && !pl.upgrades.includes(id) && (!ESCALONES.includes(id) || ESCALONES.indexOf(id) === escalon(pl.upgrades) - 1)) act(u.nombre, 'upgrade', id, upgradeCost(s, p, id), { t: 'upgrade', id }, { icono: id, desc: u.desc });
        if (b.type === 'tesoro' || b.type === 'sindicato') add(b.type === 'tesoro' ? 'Pedir crédito' : 'Huelga', () => host.setMode({ t: 'propia' }), { icono: pl.civ, cls: 'dorado', off: (b.type === 'tesoro' ? porQueNoCredito(s, p) : porQueNoHuelga(s, p)) ?? undefined, desc: b.type === 'tesoro' ? 'Recursos ahora, que se devuelven con lo que juntás.' : 'Paran todos: el rival se frena y tu gente pega más.' });
        if (b.type === 'mercado') {
          const { lot } = RULES.market;
          for (const x of RESOURCES) add(RES_NAME[x], () => { this.vende = x; }, { icono: RES_ICONO[x], cls: x === this.vende ? 'elegido' : '', n: '−', desc: `Vender ${RES_NAME[x].toLowerCase()} de a ${lot}.` });
          for (const x of RESOURCES) if (x !== this.vende) add(RES_NAME[x], () => dar({ t: 'market', sell: this.vende, buy: x }), { icono: RES_ICONO[x], cls: 'si', n: `+${marketGain(s, p, this.vende, x)}`, off: pl.res[this.vende] < lot ? `Necesitás ${lot} de ${RES_NAME[this.vende].toLowerCase()}` : undefined });
        }
        if (entrena(b.type)) add('Reunión', () => host.setMode({ t: 'rally', building: b.id }), { icono: 'reunion', desc: 'Punto al que van las unidades nuevas.' });
        if (b.inside.length) add('Que salgan', () => dar({ t: 'leave', building: b.id }), { icono: 'salir', n: String(b.inside.length) });
      }
      if (b.queue.length) add('Cancelar', () => dar({ t: 'cancel', building: b.id }), { icono: 'cancelar', cls: 'no', desc: 'Saca lo último de la fila y devuelve lo que costó.' });
      else if (!b.done) add('Cancelar obra', () => dar({ t: 'cancel', building: b.id }), { icono: 'cancelar', cls: 'no', desc: 'Devuelve la parte que falta construir.' });
      if (b.done && demolible(b)) dosVeces('Demoler', `d${b.id}`, 'demoler', [b.id], 'Lo derribás vos. Solo se devuelve lo encargado que no salió.');
      return r(b.type === 'mercado' && b.done ? `Vendés 100 de ${RES_NAME[this.vende].toLowerCase()} y comprás:` : '');
    }
    if (units.length) {
      const tropas = units.filter((u) => isTroop(u.type)), obreros = units.some((u) => u.type === 'trabajador');
      if (obreros) add('Construir', () => host.setMode({ t: 'buildMenu' }), { icono: 'construir', cls: 'dorado' });
      if (tropas.length) {
        add('Patrullar', () => host.setMode({ t: 'patrol' }), { icono: 'patrulla', desc: 'Van y vienen entre dos puntos, atacando lo que ven.' });
        const [fn, fd, fsig] = FORMACION[host.formacion];
        add(fn, () => { host.formacion = fsig; }, { icono: host.formacion, desc: `Formación. ${fd} Tocá para cambiar.` });
      }
      // Tocar el suelo es ir; esto es para avanzar peleando.
      if (tropas.length) add('Atacar avanzando', () => host.setMode({ t: 'amove' }), { icono: 'atacar', desc: 'Van hasta ahí peleando con lo que encuentren. Tocar el suelo, en cambio, solo las mueve.' });
      add('Frenar', () => dar({ t: 'stop', ids }), { icono: 'frenar' });
      add('Refugiar', () => host.setMode({ t: 'garrison' }), { icono: 'guarnecer', desc: 'Entran a la Sede o a una Torre. Adentro se curan y la Torre tira más.' });
      add('Soltar', () => host.select([]), { icono: 'cancelar' });
      if (units.some((u) => u.type === 'explorador')) add('Explorar', () => dar({ t: 'explora', ids }), { icono: 'explorar', cls: units.some((u) => u.order.t === 'explora') ? 'elegido' : 'dorado', desc: 'Recorre solo lo que falta ver y esquiva las torres.' });
      if (units.some((u) => u.type === 'trabajador')) add('Entregar', () => { if (!host.order({ t: 'entrega', ids })) host.toast('No llevan nada'); }, { icono: 'carros', desc: 'Dejan lo que cargan en el depósito más cercano y siguen juntando. Si cambian de recurso sin entregar, lo pierden.' });
      add('En cadena', () => { host.cadena = !host.cadena; }, { icono: 'cadena', cls: host.cadena ? 'elegido' : '', desc: 'Prendido, cada toque suma una orden detrás de la otra: ir acá, después atacar allá. En PC, Mayúsculas.' });
      add('Escoltar', () => host.setMode({ t: 'escolta' }), { icono: 'defensiva', desc: 'Acompañan a otra unidad tuya. Las tropas la defienden y vuelven a su lado. También: clic derecho o dedo apretado sobre ella.' });
      dosVeces('Despedir', `u${ids.join()}`, 'despedir', ids, 'Se van del Valle y liberan población. No devuelve recursos.');
    }
    return r('');
  }

  // ---------- ficha de lo elegido ----------
  private fichaDe(s: State, sel: Entity[]) {
    this.ficha.classList.toggle('oculto', !sel.length);
    this.ficha.classList.toggle('de-grupo', sel.length > 1);
    this.ficha.classList.toggle('un-tipo', sel.length > 1 && sel.every((u) => u.type === sel[0].type));
    if (!sel.length) return;
    const e = sel[0], era = s.players[e.owner].era;
    const barra = (f: number, cls = '') => h('div', { class: `vida ${cls}` }, h('i', { style: `width:${Math.round(f * 100)}%` }));
    if (sel.length > 1) {
      const n = new Map<UnitType, Unit[]>();
      for (const u of sel) if (u.kind === 'unit') n.set(u.type, [...(n.get(u.type) ?? []), u]);
      const hp = sel.reduce((a, u) => a + u.hp, 0), max = sel.reduce((a, u) => a + (u.kind === 'unit' ? vidaMax(s, u) : 0), 0);
      poner(this.ficha, `g|${[...n].map(([t, l]) => t + l.length).join()}|${Math.round((hp / max) * 40)}`, () => [
        h('div', { class: 'varios' }, ...[...n].map(([t, l]) => h('button', { class: 'tipo', title: nombreDe(t, s.players[e.owner].upgrades), 'aria-label': `Solo ${nombreDe(t, s.players[e.owner].upgrades)}`, onclick: () => this.host.select(l.map((u) => u.id)) }, h('img', { src: retrato(t, e.owner, escalon(s.players[e.owner].upgrades)), alt: '' }), h('em', {}, l.length)))),
        barra(hp / max), h('small', {}, `${sel.length} unidades`), this.actitudes]);
      return;
    }
    if (e.kind === 'unit') {
      const suyas = s.players[e.owner].upgrades, d = UNITS[e.type], n = d.linea ? escalon(suyas) : 1, max = Math.round(vidaMax(s, e)), arm = [0, 1].map((i) => (d.armadura?.[i] ?? 0) + RULES.tropa.armadura[n - 1][i]), activa = !!d.civ && propiaActiva(s, e), cansa = isTired(s, e), duda = Math.round(Math.min(1, e.duda ?? 0) * 20) * 5, dudando = duda > 0 && s.tick - (e.dudaEn ?? 0) < 20, lleva = e.carry >= 1 && e.carryRes ? `Lleva ${Math.floor(e.carry)} de ${RES_NAME[e.carryRes].toLowerCase()}` : '';
      poner(this.ficha, `u|${e.id}|${Math.ceil(e.hp)}|${n}|${activa}|${cansa}|${lleva}|${e.vieja}|${dudando && duda}|${e.cd > 1.5 && d.convence ? Math.ceil(e.cd) : ''}`, () => [
        h('div', { class: 'cabeza' }, h('img', { class: 'retrato', src: retrato(e.bondi ? 'bondi' : e.type, e.owner, n), alt: '' }), h('div', {}, h('b', {}, e.bondi ? 'Colectivo' : nombreDe(e.type, suyas)), barra(e.hp / max), h('small', {}, `${Math.ceil(e.hp)}/${max}`))),
        h('div', { class: 'datos' }, d.dmg > 0 && h('span', {}, icono('atacar'), Math.round(d.dmg * RULES.tropa.dmg[n - 1])), d.range > 2 && h('span', {}, icono('punteria'), d.range), d.heal ? h('span', {}, `Cura ${d.heal}`) : '', arm.some((x) => x > 0) && h('span', { title: 'Armadura contra golpes / contra flechas' }, icono('defensiva'), arm.join('/')), activa && h('span', { class: 'activa' }, '★ Ventaja activa'), e.vieja && h('span', { class: 'falta' }, 'Vieja: aguanta menos')),
        contraQuien(e.type, e.owner),
        this.actitudes,
        h('small', { class: cansa || dudando ? 'falta' : 'desc' }, dudando ? `La están convenciendo: ${duda}%` : cansa ? 'Cansado: tocá Rotar' : d.convence && e.cd > 1.5 ? `Descansa ${Math.ceil(e.cd)} s antes de volver a hablar` : lleva || (e.bondi ? 'Nadie sabe de qué línea es. Va al doble y no frena en las paradas.' : d.desc))]);
      return;
    }
    const d = BUILDINGS[e.type], j = e.queue[0], ritmo = j ? productionSpeed(s, e) : 1, falta = j ? Math.ceil(j.left / Math.max(0.05, ritmo)) : 0;
    poner(this.ficha, `b|${e.id}|${Math.ceil(e.hp)}|${e.done || Math.floor(e.progress * 50)}|${e.queue.map((q) => q.id).join()}|${falta}|${e.inside.map((u) => u.id + ':' + Math.round((u.hp / vidaMax(s, u)) * 10)).join()}|${era}`, () => [
      h('div', { class: 'cabeza' }, h('img', { class: 'retrato', src: retrato(e.type, e.owner, era), alt: '' }), h('div', {}, h('b', {}, d.nombre), barra(e.hp / d.hp), h('small', {}, `${Math.ceil(e.hp)}/${d.hp}`))),
      !e.done ? h('div', {}, barra(e.progress, 'obra'), h('small', {}, `En obra: ${Math.floor(e.progress * 100)}%`))
        : j ? h('div', {}, h('div', { class: 'cola' }, ...tandas(e.queue).map(({ q, n, i }) => h('button', { class: 'en-cola', title: `Sacar de la fila: ${jobName(q.id)}`, 'aria-label': `Sacar de la fila: ${jobName(q.id)}`, disabled: e.owner !== this.host.lado(), onclick: () => { this.host.order({ t: 'cancel', building: e.id, i }); this.apretado = false; this.update(); } }, UNITS[q.id as UnitType] ? h('img', { src: retrato(q.id as UnitType, e.owner, escalon(s.players[e.owner].upgrades)), alt: '' }) : icono(q.t === 'age' ? 'era' : (q.id as Upgrade), 'ico cola-i'), n > 1 && h('em', {}, n)))),
          barra(1 - j.left / j.total, 'obra'), h('small', { class: ritmo < 0.999 ? 'falta' : '' }, `${jobName(j.id)}: ${falta} s${ritmo < 0.999 ? ' (frenado)' : ''}`))
          : e.inside.length && e.owner === this.host.lado() ? h('div', {}, h('small', {}, `${e.inside.length}/${d.hold} adentro. Tocá para que salga uno.`), h('div', { class: 'cola' }, ...[...new Set(e.inside.map((u) => u.type))].map((t) => { const l = e.inside.filter((u) => u.type === t).sort((a, b) => b.hp - a.hp), n = nombreDe(t, s.players[e.owner].upgrades); return h('button', { class: 'en-cola', title: `Que salga: ${n}`, 'aria-label': `Que salga: ${n}`, onclick: () => { this.host.order({ t: 'leave', building: e.id, unit: l[0].id }); this.apretado = false; this.update(); } }, h('img', { src: retrato(t, e.owner, UNITS[t].linea ? escalon(s.players[e.owner].upgrades) : 1), alt: '' }), h('em', {}, l.length), h('i', { style: `width:${Math.round((l.reduce((a, u) => a + u.hp / vidaMax(s, u), 0) / l.length) * 100)}%` })); })))
          : h('small', { class: 'desc' }, d.hold ? `${e.inside.length}/${d.hold} adentro. ${d.desc}` : d.desc)]);
  }

  // ---------- espectador ----------
  private espectador(s: State) {
    const E = this.host.espectador;
    this.grilla.classList.add('oculto'); this.guia.classList.add('oculto'); this.aviso.classList.add('oculto');
    this.visibles = []; this.actitudes.classList.add('oculto'); this.grupos.replaceChildren(); this.rapidos.replaceChildren(); delete this.grupos.dataset.k; delete this.rapidos.dataset.k;
    const filas = [0, 1].map((p) => {
      const pl = s.players[p], ej = s.ents.reduce((n, e) => n + (e.kind === 'unit' && e.owner === p && isTroop(e.type) ? 1 : 0), 0), tr = s.ents.reduce((n, e) => n + (e.kind === 'unit' && e.owner === p && e.type === 'trabajador' ? 1 : 0), 0);
      return { pl, p, ej, tr, pop: `${popUsed(s, p)}/${popCap(s, p)}` };
    });
    poner(this.barra, filas.map((f) => [f.ej, f.tr, f.pop, f.pl.era, ...RESOURCES.map((r) => Math.floor(f.pl.res[r] / 5))].join()).join('|') + Math.floor(s.tick / 10), () => [
      h('div', { class: 'marcador' }, ...filas.map(({ pl, p, ej, tr, pop }) => h('div', { class: 'bando', style: `--c:${COLOR_CSS[p]}` },
        h('b', { class: 'nombre' }, emblema(pl.civ, 'mini-e', COLOR_CSS[p]), CIVS[pl.civ].corto), ...RESOURCES.map((r) => h('span', { class: 'rec' }, icono(RES_ICONO[r]), Math.floor(pl.res[r]))),
        h('span', { class: 'rec', title: 'Población' }, icono('poblacion'), pop), h('span', { class: 'rec', title: 'Trabajadores' }, icono('oficio'), tr), h('span', { class: 'rec', title: 'Ejército' }, icono('ejercito'), ej), h('span', { class: 'rec', title: 'Era' }, icono('era'), pl.era)))),
      h('span', { class: 'rec' }, icono('reloj'), h('b', {}, reloj(s.tick))),]);
    poner(this.mandos, [E.velocidad(), E.pausado(), E.vista(), E.sigue(), s.players.map((p) => p.civ)].join('|'), () => {
      const b = (t: string, run: () => void, cls = '', ...c: (Node | string)[]) => h('button', { class: cls, 'aria-label': t, title: t, onclick: () => { run(); this.apretado = false; this.update(); } }, ...c);
      return [
        h('div', { class: 'juntos' }, b(E.pausado() ? 'Seguir' : 'Pausar', E.pausar, '', icono(E.pausado() ? 'seguir' : 'pausa')), b('Más lento', () => E.cambiar(-1), '', '−'), h('output', {}, `${String(E.velocidad()).replace('.', ',')}×`), b('Más rápido', () => E.cambiar(1), '', '+')),
        h('div', { class: 'juntos' }, icono('ojo'), ...[-1, 0, 1].map((l) => b(l < 0 ? 'Ver todo' : `Ver como ${CIVS[s.players[l].civ].nombre}`, () => E.ver(l), E.vista() === l ? 'elegido' : '', l < 0 ? 'Todo' : h('i', { class: 'punto', style: `background:${COLOR_CSS[l]}` })))),
        b('Seguir la acción', E.seguir, E.sigue() ? 'elegido' : '', icono('camara'), 'Seguir la acción'), b('Estadísticas', E.estadisticas, '', icono('grafico'))];
    });
  }
}

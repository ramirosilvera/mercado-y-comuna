/** Barra de recursos, botones rápidos, panel de acciones y minimapa. */
import { unitCost, whyNot, whyNotBuild, type Command } from '../sim/commands';
import { bureaucracy, productionSpeed, taskCounts } from '../sim/civ';
import { BUILDINGS, CIVS, DT, RESOURCES, RULES, UNITS, type BuildingType, type Cost, type Res, type UnitType, type Upgrade } from '../sim/data';
import { isTired, popCap, popUsed } from '../sim/state';
import type { Building, State, Unit } from '../sim/types';
import { h } from './dom';
import { RES_NAME } from './screens';

export type Mode = { t: 'normal' } | { t: 'buildMenu' } | { t: 'place' } | { t: 'rally'; building: number } | { t: 'priority' };

export interface HudHost {
  state(): State;
  selection(): Set<number>;
  mode(): Mode;
  setMode(m: Mode): void;
  order(c: Command): boolean;
  startPlacing(type: BuildingType): void;
  confirmPlacing(): void;
  idleWorker(): void;
  army(): void;
  base(): void;
  pause(): void;
  deselect(): void;
  focus(x: number, y: number): void;
  toast(text: string): void;
}

const COST_ICON: Record<Res, string> = { comida: '🍎', materiales: '🪵', metal: '⚙️' };
const costText = (c: Cost) => RESOURCES.filter((r) => c[r]).map((r) => `${COST_ICON[r]}${c[r]}`).join(' ');
const BUILD_ORDER: BuildingType[] = ['vivienda', 'deposito', 'granja', 'cuartel', 'torre', 'taller', 'manufactura', 'lonja', 'comunal', 'consejo', 'puesto'];

export class Hud {
  root: HTMLElement;
  minimap = h('canvas', { class: 'mini', width: 256, height: 256 });
  private res = h('div', { class: 'recursos' });
  private info = h('div', { class: 'info' });
  private actions = h('div', { class: 'acciones' });
  private alert = h('button', { class: 'alerta oculto' }, '⚠ ¡Te atacan!');
  private idle: HTMLButtonElement;
  private signature = '';

  constructor(private host: HudHost) {
    this.idle = h('button', { class: 'rapido', 'aria-label': 'Trabajador inactivo', onclick: () => host.idleWorker() }, '💤');
    this.alert.addEventListener('click', () => {
      const a = host.state().players[0].alert;
      if (a) host.focus(a.x, a.y);
    });
    this.root = h('div', { class: 'hud' },
      h('div', { class: 'arriba' }, this.res, h('button', { class: 'pausa', 'aria-label': 'Pausa', onclick: () => host.pause() }, '⏸')),
      this.alert,
      h('div', { class: 'izquierda' },
        h('div', { class: 'rapidos' }, this.idle,
          h('button', { class: 'rapido', 'aria-label': 'Todo el ejército', onclick: () => host.army() }, '⚔️'),
          h('button', { class: 'rapido', 'aria-label': 'Ir a la base', onclick: () => host.base() }, '🏠')),
        this.minimap),
      h('div', { class: 'derecha' }, this.info, this.actions));
  }

  /** Se llama varias veces por segundo; solo rearma los botones si algo cambió. */
  update() {
    const s = this.host.state();
    const pl = s.players[0];
    const secs = Math.floor(s.tick * DT);
    const bur = bureaucracy(s, 0);
    this.res.replaceChildren(
      ...RESOURCES.map((r) => h('span', { title: RES_NAME[r] }, `${COST_ICON[r]} ${Math.floor(pl.res[r])}`)),
      h('span', {}, `👥 ${popUsed(s, 0)}/${popCap(s, 0)}`),
      h('span', {}, RULES.eras[pl.era - 1].nombre),
      h('span', {}, `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`),
      bur > 0 ? h('span', { class: 'mal' }, `📋 -${Math.round(bur * 100)}%`) : '');
    const idle = s.ents.filter((e) => e.kind === 'unit' && e.owner === 0 && e.type === 'trabajador' && e.order.t === 'idle').length;
    this.idle.textContent = idle ? `💤 ${idle}` : '💤';
    this.idle.classList.toggle('aviso', idle > 0);
    this.alert.classList.toggle('oculto', !(pl.alert && s.tick - pl.alert.tick < 50));

    const { info, buttons } = this.panel(s);
    if (this.info.textContent !== info) this.info.textContent = info;
    this.info.classList.toggle('oculto', !info);
    const signature = buttons.map((b) => `${b.label}|${b.sub}|${b.off ?? ''}|${b.cls ?? ''}`).join('~');
    if (signature === this.signature) return;
    this.signature = signature;
    this.actions.replaceChildren(...buttons.map((b) => {
      const el = h('button', { class: `accion ${b.cls ?? ''} ${b.off ? 'apagado' : ''}` },
        h('b', {}, b.label), b.sub ? h('small', {}, b.sub) : '');
      el.addEventListener('click', () => { if (b.off) this.host.toast(b.off); else b.run(); this.signature = ''; this.update(); });
      return el;
    }));
  }

  private panel(s: State): { info: string; buttons: Btn[] } {
    const host = this.host;
    const pl = s.players[0];
    const mode = host.mode();
    const sel = s.ents.filter((e) => host.selection().has(e.id));
    const units = sel.filter((e): e is Unit => e.kind === 'unit');
    const building = sel.find((e): e is Building => e.kind === 'building');
    const buttons: Btn[] = [];
    const add = (label: string, run: () => void, extra: Partial<Btn> = {}) => buttons.push({ label, sub: '', run, ...extra });
    const back = () => host.setMode({ t: 'normal' });

    if (mode.t === 'place') {
      add('✓ Construir', () => host.confirmPlacing(), { cls: 'si' });
      add('✗ Cancelar', back, { cls: 'no' });
      return { info: 'Arrastrá el edificio a su lugar.', buttons };
    }
    if (mode.t === 'rally') {
      add('✗ Cancelar', back, { cls: 'no' });
      return { info: 'Tocá el punto de reunión.', buttons };
    }
    if (mode.t === 'priority') {
      const w = pl.priorities;
      add(w ? 'Automático ✓' : 'Manual', () => host.order({ t: 'priority', weights: w ? null : { comida: 45, materiales: 40, metal: 15 } }), { cls: w ? 'si' : '' });
      if (w) {
        for (const r of RESOURCES) {
          add(`${COST_ICON[r]} +`, () => host.order({ t: 'priority', weights: { ...w, [r]: w[r] + 15 } }), { sub: `${Math.round(w[r])}` });
          add(`${COST_ICON[r]} −`, () => host.order({ t: 'priority', weights: { ...w, [r]: Math.max(0, w[r] - 15) } }));
        }
      }
      add('Listo', back);
      return { info: 'Prioridades de la Comuna: los trabajadores se reparten solos.', buttons };
    }
    if (mode.t === 'buildMenu' && units.some((u) => u.type === 'trabajador')) {
      for (const type of BUILD_ORDER) {
        const def = BUILDINGS[type];
        if (def.civ && def.civ !== pl.civ) continue;
        add(def.nombre, () => host.startPlacing(type), { sub: costText(def.cost), off: whyNotBuild(s, 0, type) ? `${whyNotBuild(s, 0, type)}. ${def.desc}` : undefined });
      }
      add('Volver', back);
      return { info: '', buttons };
    }

    let info = '';
    if (building) {
      const def = BUILDINGS[building.type];
      info = `${def.nombre} · ${Math.ceil(building.hp)}/${def.hp}`;
      if (!building.done) info += ` · en obra ${Math.floor(building.progress * 100)}%`;
      if (building.queue.length) {
        const speed = productionSpeed(s, building);
        info += ` · cola: ${building.queue.map((j) => jobName(j.id)).join(', ')} (${Math.ceil(building.queue[0].left / speed)} s)`;
        if (speed < 0.999) info += ' · frenado';
      }
      if (building.done) {
        const act = (label: string, t: 'unit' | 'age' | 'upgrade', id: string, cost: Cost, c: Command) => {
          const why = whyNot(s, 0, building, t, id);
          add(label, () => { if (!host.order(c)) host.toast('No se pudo'); }, { sub: costText(cost), off: why ?? undefined });
        };
        for (const [id, u] of Object.entries(UNITS) as [UnitType, typeof UNITS[UnitType]][]) {
          if (u.at === building.type) act(u.nombre, 'unit', id, unitCost(s, 0, id), { t: 'train', building: building.id, unit: id });
        }
        if (building.type === 'sede') {
          const next = RULES.eras[pl.era];
          if (next) act(`Era ${next.nombre}`, 'age', 'era', next.cost!, { t: 'age' });
        }
        if (building.type === 'taller') {
          for (const [id, u] of Object.entries(RULES.upgrades) as [Upgrade, typeof RULES.upgrades[Upgrade]][]) {
            if (!pl.upgrades.includes(id)) act(u.nombre, 'upgrade', id, u.cost, { t: 'upgrade', id });
          }
        }
        if (['sede', 'cuartel', 'taller'].includes(building.type)) add('🚩 Reunión', () => host.setMode({ t: 'rally', building: building.id }));
      }
      if (building.queue.length) add('Cancelar último', () => host.order({ t: 'cancel', building: building.id }), { cls: 'no' });
      else if (!building.done) add('Cancelar obra', () => host.order({ t: 'cancel', building: building.id }), { cls: 'no' });
      add('Cerrar', () => host.deselect());
    } else if (units.length) {
      if (units.length === 1) {
        const u = units[0];
        const def = UNITS[u.type];
        info = `${def.nombre} · ${Math.ceil(u.hp)}/${def.hp} · ${isTired(s, u) ? 'cansado: rotá' : def.desc}`;
      } else {
        const n: Record<string, number> = {};
        for (const u of units) n[u.type] = (n[u.type] ?? 0) + 1;
        info = Object.entries(n).map(([t, k]) => `${k} ${UNITS[t as UnitType].nombre}`).join(' · ');
      }
      if (units.some((u) => u.type === 'trabajador')) add('🔨 Construir', () => host.setMode({ t: 'buildMenu' }), { cls: 'principal' });
      add('✋ Frenar', () => host.order({ t: 'stop', ids: units.map((u) => u.id) }));
      add('Soltar', () => host.deselect());
    }

    if (pl.civ === 'talleres') {
      const tired = s.ents.filter((e) => e.kind === 'unit' && e.owner === 0 && isTired(s, e)).length;
      if (tired) add(`🔄 Rotar (${tired})`, () => host.order({ t: 'rotate' }), { cls: 'aviso' });
      if (building?.type === 'sede') {
        const c = taskCounts(s)[0];
        info += ` · por tarea: ${RESOURCES.map((r) => `${COST_ICON[r]}${c[r]}${c[r] >= CIVS.talleres.groupMin ? '★' : ''}`).join(' ')}`;
      }
    }
    if (pl.civ === 'comuna') add('📊 Prioridades', () => host.setMode({ t: 'priority' }));
    return { info, buttons };
  }
}

interface Btn { label: string; sub: string; run: () => void; off?: string; cls?: string }
const jobName = (id: string) => UNITS[id as UnitType]?.nombre ?? RULES.upgrades[id as Upgrade]?.nombre ?? 'Era nueva';

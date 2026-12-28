/**
 * Bot: máquina de estados más puntajes simples. Juega con las mismas órdenes que
 * una persona y solo mira lo que su niebla le muestra.
 */
import levels from '../../data/bot.json';
import { command, marketGain, requisitoEra, unitCost, upgradeCost, whyNot, whyNotBuild } from './commands';
import { assignTo, nearestResource, workRes } from './civ';
import { bloqueDe, BUILDINGS, CIV_IDS, CIVS, contra, DT, ESCALONES, escalon, isApoyo, MAPAS, RESOURCES, RULES, SIZE, seInvestiga, UNITS, type BuildingType, type Res, type UnitType, type Upgrade } from './data';
import { FREE, idx, inMap } from './map';
import { golpesDelBot } from './pensadores';
import { rasgosDe } from './rasgos';
import { cuidaSello } from './sellos';
import { canAfford, canPlace, centerOf, distTo, entityVisible, popCap, popUsed, sizeOf, vidaMax } from './state';
import { avanceIdea, conIdeas, obraFinal } from './victoria';
import type { Building, Entity, State, Unit } from './types';

export interface Memory {
  mode: 'apertura' | 'expansion' | 'defensa' | 'ataque' | 'retirada';
  enemy: Record<string, { type: UnitType; tick: number }>;
  attackers: number[];
  raiders: number[];
  launched: number;
  waves: number;
  scout: number;
  scoutAt: number;
  turn: number;
  bell: number;
  wall: boolean;
  /** Los que salieron a tomar o cuidar un sello del rey. */
  sello?: number[];
}

const MILITARY: UnitType[] = ['milicia', 'lancero', 'tirador', 'jinete', 'sanitario', 'maestro', 'ariete', 'artilleria', ...CIV_IDS.map((c) => CIVS[c].tropa as UnitType)];
const LINEA: UnitType[] = ['milicia', 'lancero', 'tirador', 'jinete'];

export function botStep(s: State, p: number) {
  const pl = s.players[p];
  if (!pl.bot || s.winner !== null) return;
  const cfg = levels[pl.bot];
  if ((s.tick + p * 5) % Math.round(cfg.every / DT) !== 0) return;
  new Bot(s, p).decide();
}

export class Bot {
  pl; cfg; m: Memory; enemyP: number;
  own: Entity[]; workers: Unit[]; army: Unit[]; blds: Building[];
  /** Obras finales en pie: la propia hay que cuidarla; la rival, derribarla. */
  obra: Building | undefined; blanco: Building | undefined;
  sede: Building | undefined; home: { x: number; y: number };

  constructor(readonly s: State, readonly p: number) {
    this.pl = s.players[p];
    this.cfg = levels[this.pl.bot!];
    this.enemyP = 1 - p;
    this.m = (s.bots[p] ??= {
      mode: 'apertura', enemy: {}, attackers: [], raiders: [], launched: 0, waves: 0, scout: 0, scoutAt: 0, turn: 0, bell: 0, wall: false,
    }) as Memory;
    this.own = s.ents.filter((e) => e.owner === p);
    this.workers = this.own.filter((e): e is Unit => e.kind === 'unit' && e.type === 'trabajador');
    this.army = this.own.filter((e): e is Unit => e.kind === 'unit' && MILITARY.includes(e.type));
    this.blds = this.own.filter((e): e is Building => e.kind === 'building');
    this.sede = this.blds.find((b) => b.type === 'sede');
    this.home = s.starts[p];
    if (conIdeas(s)) { this.obra = obraFinal(s, p); this.blanco = obraFinal(s, this.enemyP); }
  }

  decide() {
    if (!this.sede) return;
    this.m.turn++;
    this.remember();
    this.train();
    this.construct();
    this.economy();
    this.scout();
    rasgosDe(this.s, this.p).bot.jugada?.(this);
    this.fight();
    golpesDelBot(this);
  }

  private remember() {
    for (const e of this.s.ents) {
      if (e.owner === this.p || e.kind !== 'unit' || !MILITARY.includes(e.type) || !entityVisible(this.pl, e)) continue;
      this.m.enemy[e.id] = { type: e.type, tick: this.s.tick };
    }
    for (const [id, v] of Object.entries(this.m.enemy)) if ((this.s.tick - v.tick) * DT > 150) delete this.m.enemy[id];
  }

  count = (t: BuildingType) => this.blds.filter((b) => b.type === t).length;
  private queued = (t: UnitType) => this.blds.reduce((n, b) => n + b.queue.filter((j) => j.id === t).length, 0);
  private total = (t: UnitType) => this.own.filter((e) => e.type === t).length + this.queued(t);

  /** Recursos que conviene guardar para la próxima era. */
  private saving(): Partial<Record<Res, number>> {
    const next = RULES.eras[this.pl.era];
    if (!next?.cost || this.pl.era >= this.cfg.maxEra || this.blds.some((b) => b.queue.some((j) => j.t === 'age'))) return {};
    const enough = this.workers.length >= this.cfg.era2Workers + (this.pl.era - 1) * 3;
    return enough && !this.requisito().faltan && (this.pl.era === 1 || this.army.length >= this.cfg.wave) ? next.cost : {};
  }

  private req?: ReturnType<typeof requisitoEra>;
  private requisito() { return (this.req ??= requisitoEra(this.s, this.p)); }

  affordKeeping(cost: Partial<Record<Res, number>>, keep = this.saving()) {
    return RESOURCES.every((r) => !cost[r] || this.pl.res[r] - cost[r]! >= (keep[r] ?? 0));
  }

  private train() {
    const { s, p } = this;
    const sede = this.sede!;
    const save = this.saving();
    if (Object.keys(save).length && canAfford(this.pl, save)) command(s, p, { t: 'age' });
    if (this.total('trabajador') < this.cfg.workers && sede.queue.length === 0
      && this.affordKeeping(UNITS.trabajador.cost, this.workers.length >= this.cfg.era2Workers ? save : {})) {
      command(s, p, { t: 'train', building: sede.id, unit: 'trabajador' });
    }
    for (const b of this.blds) {
      if (!b.done || b.queue.length > 0) continue;
      if (b.type === 'lonja') {
        if (this.total('caravana') < 3 && this.workers.length >= 9 && this.affordKeeping(UNITS.caravana.cost)) {
          command(s, p, { t: 'train', building: b.id, unit: 'caravana' });
        }
        continue;
      }
      if (b.type === 'ateneo') {
        // Los Maestros van con escolta: pocos al principio, más cuando hay ejército.
        if (this.total('maestro') < Math.min(this.cfg.counters > 0 ? 5 : 2, 1 + Math.floor(this.army.length / 5)) && this.army.length >= 2 && this.affordKeeping(unitCost(s, p, 'maestro'), this.m.mode === 'defensa' ? {} : save)) command(s, p, { t: 'train', building: b.id, unit: 'maestro' });
        continue;
      }
      if (b.type !== 'cuartel' && b.type !== 'taller') continue;
      const unit = this.pickUnit(b);
      // Bajo ataque se gasta todo en defenderse.
      if (unit && this.affordKeeping(unitCost(s, p, unit), this.m.mode === 'defensa' ? {} : save)) {
        command(s, p, { t: 'train', building: b.id, unit });
      }
    }
    // La tropa primero: un escalón más vale por varias unidades.
    const sube = ESCALONES[escalon(this.pl.upgrades) - 1];
    if (sube && this.army.length >= (this.cfg.upgrades ? 4 : 7)) {
      const t = this.blds.find((b) => seInvestiga(sube, b.type) && b.done && b.queue.length < 2);
      if (t && !whyNot(s, p, t, 'upgrade', sube) && this.affordKeeping(upgradeCost(s, p, sube), this.army.length >= this.cfg.wave ? {} : save)) command(s, p, { t: 'upgrade', id: sube });
    }
    if (this.cfg.upgrades && this.army.length >= (rasgosDe(s, p).adelanto ? 3 : 6)) {
      for (const id of ['armas', 'herramientas', 'punteria', 'carros', 'blindaje', 'herraduras', 'mamposteria'] as Upgrade[]) {
        const t = this.blds.find((b) => seInvestiga(id, b.type) && b.done && !b.queue.length);
        if (t && !whyNot(s, p, t, 'upgrade', id) && this.affordKeeping(upgradeCost(s, p, id))) command(s, p, { t: 'upgrade', id });
      }
    }
  }

  private pickUnit(b: Building): UnitType | null {
    if (b.type === 'taller') {
      if (this.total('ariete') < (this.pl.era === 2 ? 2 : 1) && this.army.length >= 6) return 'ariete';
      return this.pl.era >= UNITS.artilleria.era && this.total('artilleria') < Math.max(2, this.army.length * 0.2) ? 'artilleria' : null;
    }
    const options = [...LINEA, CIVS[this.pl.civ].tropa as UnitType].filter((t) => UNITS[t].era <= this.pl.era);
    if (this.pl.era >= 2 && this.cfg.counters > 0 && this.total('sanitario') < Math.floor(this.army.length / 9)) return 'sanitario';
    const enemy = Object.values(this.m.enemy);
    const mine = this.army.length + 1;
    let best: UnitType | null = null, bestScore = -Infinity;
    for (const t of options) {
      let counter = 0;
      if (enemy.length) {
        for (const e of enemy) {
          if (contra(t, e.type) > 1) counter += 1;
          if (contra(e.type, t) > 1) counter -= 1;
        }
        counter /= enemy.length;
      }
      // Sin información se busca variedad; con información, la contraunidad.
      const share = this.total(t) / mine;
      const affordable = canAfford(this.pl, unitCost(this.s, this.p, t)) ? 0.6 : 0;
      const score = counter * this.cfg.counters - share + affordable + (UNITS[t].civ ? 0.15 : 0);
      if (score > bestScore) { bestScore = score; best = t; }
    }
    return best;
  }

  // ---------- construcción ----------

  private construct() {
    if (this.blds.some((b) => !b.done && b.type !== 'puesto' && b.type !== 'muralla' && b.type !== 'puerta')) return this.finishPending();
    const room = popCap(this.s, this.p) - popUsed(this.s, this.p);
    const w = this.workers.length;
    const want: BuildingType[] = [], r = rasgosDe(this.s, this.p).bot;
    const suma = (t?: BuildingType | null) => { if (t) want.push(t); };
    if (room <= 4 && popCap(this.s, this.p) < this.s.popMax) {
      want.push(r.casa && !this.count(r.casa) ? r.casa : 'vivienda');
    }
    if (w >= 8 && this.count('cuartel') < 1) want.push('cuartel');
    suma(r.edificio?.(this));
    if (this.pl.era >= 2 && this.count('taller') < 1) want.push('taller');
    // Lo que falta para poder pasar de era.
    if (this.pl.era < this.cfg.maxEra && w >= this.cfg.era2Workers - 2 + (this.pl.era - 1) * 3 && this.requisito().faltan) {
      const orden: BuildingType[] = ['deposito', 'granja', 'taller', 'torre', 'mercado', 'fundicion', 'hospital'];
      suma([...this.requisito().opciones].sort((a, b) => orden.indexOf(a) - orden.indexOf(b)).find((t) => !whyNotBuild(this.s, this.p, t)));
    }
    if (this.cfg.market && this.pl.era >= 2 && w >= 16 && this.count('taller') && !this.count('mercado')) want.push('mercado');
    if (this.pl.era >= 2 && this.count('torre') < this.cfg.towers + (this.cfg.towers && r.torres || 0)) want.push('torre');
    suma(r.luego?.(this));
    if (w >= 14 && this.count('cuartel') < this.cfg.barracks && this.pl.res.materiales > 250) want.push('cuartel');

    for (const type of want) {
      if (whyNotBuild(this.s, this.p, type)) {
        // Si es lo más urgente y no alcanza, se espera antes de gastar en otra cosa.
        if (type === 'cuartel' && !this.count('cuartel')) return;
        continue;
      }
      const near = type === 'torre' ? this.towardsEnemy(5) : this.home;
      if (this.place(type, near, type === 'torre' ? 1 : 3)) return;
    }
    if (this.cfg.walls && this.pl.era >= 2 && !this.m.wall && this.count('torre') >= 1 && this.pl.res.piedra >= 80) { this.m.wall = true; this.wall(); return; }
    this.farmsAndDepots();
  }

  /** Un tramo de muralla con puerta del lado que mira al rival: demora los ataques sin encerrarse. */
  private wall() {
    const e = this.s.starts[this.enemyP], sx = Math.sign(e.x - this.home.x), sy = Math.sign(e.y - this.home.y);
    const c = { x: this.home.x + sx * 9, y: this.home.y + sy * 9 };
    const ws = [this.builder(c)].filter((w): w is Unit => !!w).map((w) => w.id);
    if (!ws.length) return;
    command(this.s, this.p, { t: 'build', ids: ws, type: 'puerta', x: c.x, y: c.y });
    for (const k of [1, -1]) command(this.s, this.p, { t: 'wall', ids: ws, x0: c.x + k, y0: c.y - sx * sy * k, x1: c.x + k * 4, y1: c.y - sx * sy * k * 4 });
  }

  private finishPending() {
    for (const b of this.blds) {
      if (b.done || this.workers.some((w) => w.order.t === 'build' && w.order.target === b.id)) continue;
      const w = this.builder(centerOf(b));
      if (w) command(this.s, this.p, { t: 'work', ids: [w.id], target: b.id });
    }
  }

  private farmsAndDepots() {
    const berries = nearestResource(this.s, this.p, this.home.x, this.home.y, 'comida', 14);
    const foodWorkers = Math.ceil(this.workers.length * this.weights().comida);
    const farms = this.count('granja');
    if ((berries < 0 || this.workers.length > 11) && farms < Math.min(10, foodWorkers - (berries < 0 ? 0 : 4)) && !whyNotBuild(this.s, this.p, 'granja')) {
      this.place('granja', this.home, 3);
      return;
    }
    if (whyNotBuild(this.s, this.p, 'deposito') || this.count('deposito') >= (MAPAS[this.s.kind].depositos ?? 5)) return;
    for (const res of RESOURCES) {
      const gatherers = this.workers.filter((w) => w.order.t === 'gather' && w.order.res === res);
      if (gatherers.length < 3) continue;
      // Con yacimientos chicos la gente anda repartida: mira dónde está cada uno y no solo el primero.
      const M = MAPAS[this.s.kind], hasta = M.acopio ?? rasgosDe(this.s, this.p).bot.acopio ?? 7;
      for (const g of M.acopio ? gatherers : gatherers.slice(0, 1)) {
        const { tile } = g.order as { tile: number }, x = tile % SIZE, y = (tile / SIZE) | 0;
        if (!this.blds.some((b) => BUILDINGS[b.type].drop && distTo(x + 0.5, y + 0.5, b) < hasta)) { this.place('deposito', { x, y }, 1); return; }
      }
    }
  }

  private towardsEnemy(d: number) {
    const e = this.s.starts[this.enemyP];
    const a = Math.atan2(e.y - this.home.y, e.x - this.home.x) + ((this.count('torre') % 2) - 0.5) * 0.9;
    return { x: Math.round(this.home.x + Math.cos(a) * d), y: Math.round(this.home.y + Math.sin(a) * d) };
  }

  /** Busca lugar en anillos, dejando un pasillo libre alrededor para no encerrarse. */
  place(type: BuildingType, near: { x: number; y: number }, minR: number): boolean {
    const n = BUILDINGS[type].size;
    for (let r = minR; r < 16; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const k = this.p === 0 ? 1 : -1;
        const x = near.x + dx * k - (n >> 1), y = near.y + dy * k - (n >> 1);
        if (!canPlace(this.s, this.p, type, x, y) || !this.hasMargin(x, y, n)) continue;
        // A la Comuna le rinde construir en grupo.
        const w = this.builders({ x, y }, n >= 3 && this.workers.length > (bloqueDe(this.pl.civ) === 'comuna' ? 7 : 12) ? 2 : 1);
        if (!w.length) return false;
        return command(this.s, this.p, { t: 'build', ids: w.map((u) => u.id), type, x, y });
      }
    }
    return false;
  }

  private hasMargin(x: number, y: number, n: number) {
    for (let ty = y - 1; ty <= y + n; ty++) for (let tx = x - 1; tx <= x + n; tx++) {
      if (!inMap(tx, ty) || this.s.tiles[idx(tx, ty)] !== FREE) return false;
    }
    return !this.blds.some((b) => x - 1 < b.x + sizeOf(b) && x + n + 1 > b.x && y - 1 < b.y + sizeOf(b) && y + n + 1 > b.y);
  }

  private builder(at: { x: number; y: number }): Unit | undefined { return this.builders(at, 1)[0]; }
  private builders(at: { x: number; y: number }, n: number): Unit[] {
    const rank = (w: Unit) => Math.hypot(w.x - at.x, w.y - at.y) + (w.order.t === 'idle' ? 0 : 6);
    return this.workers.filter((w) => w.order.t !== 'build' && w.id !== this.m.scout).sort((a, b) => rank(a) - rank(b)).slice(0, n);
  }

  // ---------- economía ----------

  private weights(): Record<Res, number> {
    const w = this.pl.era === 1
      ? { comida: 0.5, materiales: 0.45, metal: 0.05, piedra: 0 }
      : this.pl.era <= 3 ? { comida: 0.43, materiales: 0.27, metal: 0.24, piedra: 0.06 } : { comida: 0.37, materiales: 0.26, metal: 0.34, piedra: 0.03 };
    if (this.pl.res.piedra > 150) w.piedra = 0;
    // Se corrige según lo que sobra o falta en el depósito.
    for (const r of RESOURCES) {
      if (this.pl.res[r] > 500) w[r] *= 0.4;
      else if (this.pl.res[r] < 80 && w[r] > 0.1) w[r] *= 1.3;
    }
    const sum = RESOURCES.reduce((n, r) => n + w[r], 0);
    for (const r of RESOURCES) w[r] /= sum;
    return w;
  }

  private economy() {
    const weights = this.weights();
    if (rasgosDe(this.s, this.p).prioridades) {
      command(this.s, this.p, { t: 'priority', weights: { comida: weights.comida * 100, materiales: weights.materiales * 100, metal: weights.metal * 100, piedra: weights.piedra * 100 } });
    }
    const gatherers = this.workers.filter((w) => w.id !== this.m.scout && (w.order.t === 'idle' || workRes(w)));
    const have = { comida: 0, materiales: 0, metal: 0, piedra: 0 };
    for (const w of gatherers) { const r = workRes(w); if (r) have[r]++; }
    const lacking = () => [...RESOURCES].sort((a, b) => (weights[b] * gatherers.length - have[b]) - (weights[a] * gatherers.length - have[a]));
    const far = gatherers.filter((u) => u.order.t === 'idle' && Math.hypot(u.x - this.home.x, u.y - this.home.y) > 24);
    if (far.length) command(this.s, this.p, { t: 'move', ids: far.map((u) => u.id), x: this.home.x, y: this.home.y + 3 });
    for (const w of gatherers.filter((u) => u.order.t === 'idle' && !far.includes(u))) {
      for (const r of lacking()) if (assignTo(this.s, w, r)) { have[r]++; break; }
    }
    if (!rasgosDe(this.s, this.p).prioridades && this.m.turn % 5 === 0) {
      const [need] = lacking();
      const over = RESOURCES.find((r) => have[r] - weights[r] * gatherers.length >= 2);
      if (over && over !== need) {
        const w = gatherers.find((u) => workRes(u) === over);
        if (w) assignTo(this.s, w, need);
      }
    }
    // Mercado: cambia lo que sobra por lo que falta.
    if (this.count('mercado') && this.m.turn % 3 === 0) {
      const [low, , , high] = [...RESOURCES].sort((a, b) => this.pl.res[a] - this.pl.res[b]);
      const buy = low === 'piedra' ? [...RESOURCES].filter((r) => r !== 'piedra').sort((a, b) => this.pl.res[a] - this.pl.res[b])[0] : low;
      if (this.pl.res[high] > 450 && this.pl.res[buy] < 120 && marketGain(this.s, this.p, high, buy) >= 40) command(this.s, this.p, { t: 'market', sell: high, buy });
    }
    // Reparar lo dañado cuando no hay peligro.
    const hurt = this.blds.find((b) => b.done && b.hp < BUILDINGS[b.type].hp * 0.7);
    if (hurt && this.m.mode !== 'defensa' && !this.workers.some((w) => w.order.t === 'build')) {
      const w = this.builder(centerOf(hurt));
      if (w) command(this.s, this.p, { t: 'work', ids: [w.id], target: hurt.id });
    }
  }

  private scout() {
    let u = this.own.find((w): w is Unit => w.kind === 'unit' && w.type === 'explorador');
    if (!u) {
      if (this.workers.length < 7 || this.s.tick * DT > 600) return;
      u = this.workers.find((w) => w.id === this.m.scout);
      if (!u) {
        if (this.m.scoutAt > 0) return; // un solo trabajador explorador por partida
        u = this.builder(this.home);
        if (!u) return;
        this.m.scout = u.id;
      }
    } else if (this.m.scoutAt >= 7) { this.m.scoutAt = 0; }
    const e = this.s.starts[this.enemyP];
    const h = this.home, q = (a: number, b: number) => ({ x: h.x + (e.x - h.x) * a, y: h.y + (e.y - h.y) * b });
    const route = [
      ...(u.type === 'explorador' ? [q(0.3, 0), q(0.25, 0.3), q(0, 0.3), q(0.2, 0.7)] : []),
      { x: SIZE / 2, y: SIZE / 2 },
      { x: e.x - Math.sign(e.x - this.home.x) * 9, y: e.y },
      { x: e.x, y: e.y - Math.sign(e.y - this.home.y) * 9 },
    ];
    if (u.order.t !== 'idle' && (this.m.scoutAt > 0 || u.type === 'explorador')) return;
    const next = route[this.m.scoutAt];
    if (!next) { this.m.scout = 0; return; }
    this.m.scoutAt++;
    command(this.s, this.p, { t: 'move', ids: [u.id], x: next.x, y: next.y });
  }

  // ---------- combate ----------

  private strength(list: Unit[]) {
    return list.reduce((n, u) => n + (u.hp / vidaMax(this.s, u)) * UNITS[u.type].pop * RULES.tropa.hp[UNITS[u.type].linea ? escalon(this.s.players[u.owner].upgrades) - 1 : 0], 0);
  }

  private visibleEnemies() {
    return this.s.ents.filter((e) => e.owner === this.enemyP && entityVisible(this.pl, e));
  }

  private fight() {
    const { s, p, m } = this;
    const seen = this.visibleEnemies();
    const threats = seen.filter((e): e is Unit => e.kind === 'unit' && e.type !== 'caravana'
      && (e.type !== 'trabajador' || this.blds.some((b) => distTo(e.x, e.y, b) < 3))
      && this.blds.some((b) => b.type !== 'puesto' && distTo(e.x, e.y, b) < 9));
    const alive = new Set(this.army.map((u) => u.id));
    m.attackers = m.attackers.filter((id) => alive.has(id));
    m.raiders = m.raiders.filter((id) => alive.has(id));

    // Ataque que la tropa no puede frenar: suena la campana y todos a cubierto hasta que pase.
    const weak = this.strength(threats.filter((t) => t.type !== 'trabajador')) > this.strength(this.army) * 1.4 + 2;
    if (this.cfg.counters > 0 && !m.bell && weak && this.sede && threats.some((t) => distTo(t.x, t.y, this.sede!) < 7)) {
      if (command(s, p, { t: 'bell' })) m.bell = s.tick;
    } else if (m.bell && (!threats.length || !weak || (s.tick - m.bell) * DT > 45)) {
      if (this.blds.some((b) => b.inside.length)) command(s, p, { t: 'bell' });
      m.bell = 0;
    }

    if (threats.length) {
      m.mode = 'defensa'; m.sello = [];
      const t = threats[0];
      // Con una amenaza grande en casa, vuelven también los atacantes.
      const big = threats.length > this.army.length - m.attackers.length - m.raiders.length;
      const defenders = this.army.filter((u) => big || (!m.attackers.includes(u.id) && !m.raiders.includes(u.id)));
      const idle = defenders.filter((u) => u.order.t !== 'attack' && u.order.t !== 'convence').map((u) => u.id);
      if (idle.length) command(s, p, { t: 'amove', ids: idle, x: t.x, y: t.y });
      if (!this.army.length && threats.length <= 2) {
        command(s, p, { t: 'attack', ids: this.workers.slice(0, 4).map((u) => u.id), target: t.id });
      }
      if (!big) this.advance(seen);
      else { m.attackers = []; m.raiders = []; }
      return;
    }
    if (m.mode === 'defensa') m.mode = 'expansion';

    if (m.mode === 'ataque') {
      const attackers = this.army.filter((u) => m.attackers.includes(u.id));
      if (this.strength(attackers) < m.launched * 0.3 && !(this.blanco && attackers.length)) {
        m.mode = 'retirada';
        if (attackers.length) command(s, p, { t: 'move', ids: attackers.map((u) => u.id), x: this.home.x, y: this.home.y + 3 });
        m.attackers = []; m.raiders = [];
        return;
      }
      this.reinforce();
      this.advance(seen);
      return;
    }
    if (m.mode === 'retirada') m.mode = 'expansion';

    this.sellos();
    // Juntar la tropa del lado que mira al rival.
    const rally = this.towardsEnemy(7);
    const loose = this.army.filter((u) => u.order.t === 'idle' && !m.sello?.includes(u.id) && Math.hypot(u.x - rally.x, u.y - rally.y) > 5);
    if (loose.length) command(s, p, { t: 'amove', ids: loose.map((u) => u.id), x: rally.x, y: rally.y });

    const pop = this.army.reduce((n, u) => n + UNITS[u.type].pop, 0);
    const wave = Math.min(26, this.cfg.wave + m.waves * this.cfg.waveGrow);
    const full = popUsed(s, p) >= popCap(s, p) - 2 && popCap(s, p) >= this.s.popMax;
    const late = s.tick * DT > 25 * 60;
    // Con la obra propia en pie se cuida; con la del rival, se va con lo que haya.
    if (this.obra && !this.blanco && !full) return;
    // En la campaña el rival va de a poco: hay que poder aprender la idea mientras se juega.
    const ritmo = p === 1 ? s.campana?.ritmo : undefined;
    if (ritmo && s.tick * DT < (ritmo.primera + m.waves * ritmo.cada) * 60) return;
    if (s.tick * DT >= this.cfg.firstAttackMin * 60 && ((this.blanco && pop >= 5) || pop >= wave || (full && pop > 0) || (late && pop >= 6))) {
      m.mode = 'ataque';
      m.waves++;
      let group = ritmo ? this.army.slice(0, ritmo.tope) : [...this.army];
      if (this.cfg.fronts > 1 && pop >= 14) {
        const riders = group.filter((u) => u.type === 'jinete' || u.type === 'milicia').slice(0, Math.floor(group.length * 0.3));
        m.raiders = riders.map((u) => u.id);
        group = group.filter((u) => !m.raiders.includes(u.id));
      }
      m.attackers = group.map((u) => u.id);
      m.launched = this.strength(group);
      this.advance(seen);
    }
  }

  /** Una patrulla chica va por el sello más cercano que no sea propio; cuando no falta ninguno a mano, vuelve. */
  private sellos() {
    const { s, p, m } = this; if (!s.sellos?.length) return;
    const faltan = s.sellos.filter((q) => q.de !== p).sort((a, b) => Math.hypot(a.x - this.home.x, a.y - this.home.y) - Math.hypot(b.x - this.home.x, b.y - this.home.y));
    const q = faltan[0], van = this.army.filter((u) => m.sello?.includes(u.id));
    if (!q || (this.pl.bot === 'facil' && faltan.length < s.sellos.length)) { m.sello = []; return; }
    if (van.length < 2) { const mas = this.army.filter((u) => u.order.t === 'idle' && cuidaSello(u) && UNITS[u.type].linea && !van.includes(u)).slice(0, 3 - van.length); if (this.army.length < this.cfg.sello || van.length + mas.length < 2) { m.sello = van.map((u) => u.id); return; } van.push(...mas); }
    m.sello = van.map((u) => u.id);
    const quietos = van.filter((u) => u.order.t === 'idle' && Math.hypot(u.x - q.x, u.y - q.y) > 1.8);
    if (quietos.length) command(s, p, { t: 'amove', ids: quietos.map((u) => u.id), x: q.x, y: q.y });
  }

  /** Los refuerzos se suman cuando son varios, para no llegar de a uno. */
  private reinforce() {
    if (this.p === 1 && this.s.campana?.ritmo) return; // cada oleada de la campaña es la que salió
    const fresh = this.army.filter((u) => !this.m.attackers.includes(u.id) && !this.m.raiders.includes(u.id));
    if (fresh.length >= 6) {
      this.m.attackers.push(...fresh.map((u) => u.id));
      this.m.launched += this.strength(fresh) * 0.7;
    }
  }

  private advance(seen: Entity[]) {
    const { s, p, m } = this;
    const e = s.starts[this.enemyP];
    const known = Object.values(this.pl.seen);
    const sede = this.blanco ?? known.find((b) => b.type === 'sede');
    const dest = sede ? { x: sede.x + 1.5, y: sede.y + 1.5 } : { x: e.x + 0.5, y: e.y + 0.5 };
    const enemySede = seen.find((x) => x.kind === 'building' && (this.blanco ? x.id === this.blanco.id : x.type === 'sede'));
    const attackers = this.army.filter((u) => m.attackers.includes(u.id));
    const moving: number[] = [];
    for (const u of attackers) {
      if (u.order.t === 'convence') continue;
      // El que cura o convence sigue al grupo en vez de cargar contra la Sede.
      if (UNITS[u.type].convence && u.order.t === 'idle') { const g = attackers.find((q) => !isApoyo(q.type)); if (g && Math.hypot(g.x - u.x, g.y - u.y) > 3) command(s, p, { t: 'amove', ids: [u.id], x: g.x, y: g.y }); continue; }
      if (enemySede && distTo(u.x, u.y, enemySede) < 9) {
        // En la base rival: primero quien pelea cerca, después la Sede.
        const foe = seen.find((x) => x.kind === 'unit' && x.type !== 'trabajador' && x.type !== 'caravana' && distTo(u.x, u.y, x) < 4);
        const target = u.type === 'artilleria' || !foe ? enemySede : foe;
        if (u.order.t !== 'attack' || u.order.target !== target.id) command(s, p, { t: 'attack', ids: [u.id], target: target.id });
      } else if (u.order.t === 'idle') moving.push(u.id);
    }
    if (moving.length) {
      const arrived = attackers.some((u) => moving.includes(u.id) && Math.hypot(u.x - dest.x, u.y - dest.y) < 6);
      const other = known[0];
      const to = arrived && !sede && other ? { x: other.x + 0.5, y: other.y + 0.5 } : dest;
      command(s, p, { t: 'amove', ids: moving, x: to.x, y: to.y, ...(moving.length > 3 && { f: 'cuadro' as const }) });
    }
    const raiders = this.army.filter((u) => m.raiders.includes(u.id) && u.order.t === 'idle');
    if (raiders.length) {
      // Segundo frente: entra por el costado donde suelen estar los trabajadores.
      const to = { x: e.x + Math.sign(this.home.x - e.x) * 1, y: e.y + Math.sign(this.home.y - e.y) * 8 };
      const there = raiders.some((u) => Math.hypot(u.x - to.x, u.y - to.y) < 4);
      command(s, p, { t: 'amove', ids: raiders.map((u) => u.id), x: there ? dest.x : to.x, y: there ? dest.y : to.y });
    }
  }
}

import { BUILDINGS, CIVS, SIZE, UNITS } from '../sim/data';
import { entityVisible, sizeOf } from '../sim/state';
import type { Entity, State } from '../sim/types';
import { drawBuilding, drawFeria, drawTile, drawUnit, TEAM } from './art';

export interface View {
  x: number; y: number; zoom: number; // centro en casillas y píxeles por casilla
  selection: Set<number>;
  ghost: { type: keyof typeof BUILDINGS; x: number; y: number; ok: boolean } | null;
  box: { x0: number; y0: number; x1: number; y1: number } | null;
  marker: { x: number; y: number; t: number; color: string } | null;
}

const TS = 24;

export class Renderer {
  private g: CanvasRenderingContext2D;
  private terrain = document.createElement('canvas');
  private drawn: number[] = [];
  private fog = document.createElement('canvas');
  private fogTick = -1;
  private mini = document.createElement('canvas');
  w = 0; h = 0; private dpr = 1;

  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d')!;
    this.terrain.width = this.terrain.height = SIZE * TS;
    this.fog.width = this.fog.height = SIZE;
    this.mini.width = this.mini.height = SIZE;
    this.resize();
  }

  resize() {
    // Más de 2 de densidad cuesta rendimiento y casi no se nota.
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  reset() { this.drawn = []; this.fogTick = -1; }

  toWorld(v: View, sx: number, sy: number) {
    return { x: v.x + (sx - this.w / 2) / v.zoom, y: v.y + (sy - this.h / 2) / v.zoom };
  }
  toScreen(v: View, x: number, y: number) {
    return { x: (x - v.x) * v.zoom + this.w / 2, y: (y - v.y) * v.zoom + this.h / 2 };
  }

  private updateTerrain(s: State) {
    const g = this.terrain.getContext('2d')!;
    for (let i = 0; i < s.tiles.length; i++) {
      if (this.drawn[i] === s.tiles[i]) continue;
      this.drawn[i] = s.tiles[i];
      drawTile(g, s.tiles[i], i, (i % SIZE) * TS, Math.floor(i / SIZE) * TS, TS);
    }
  }

  private updateFog(s: State) {
    if (this.fogTick >= 0 && Math.floor(s.tick / 5) === this.fogTick) return;
    this.fogTick = Math.floor(s.tick / 5);
    const g = this.fog.getContext('2d')!;
    const img = g.createImageData(SIZE, SIZE);
    const pl = s.players[0];
    for (let i = 0; i < SIZE * SIZE; i++) img.data[i * 4 + 3] = pl.visible[i] ? 0 : pl.explored[i] ? 115 : 255;
    g.putImageData(img, 0, 0);
  }

  draw(s: State, v: View, prev: Map<number, { x: number; y: number }>, alpha: number, now: number) {
    const g = this.g;
    this.updateTerrain(s);
    this.updateFog(s);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = '#14130f';
    g.fillRect(0, 0, this.w, this.h);
    g.save();
    g.translate(this.w / 2, this.h / 2);
    g.scale(v.zoom, v.zoom);
    g.translate(-v.x, -v.y);
    g.imageSmoothingEnabled = true;
    g.drawImage(this.terrain, 0, 0, SIZE, SIZE);

    const x0 = v.x - this.w / 2 / v.zoom - 4, x1 = v.x + this.w / 2 / v.zoom + 4;
    const y0 = v.y - this.h / 2 / v.zoom - 4, y1 = v.y + this.h / 2 / v.zoom + 4;
    const inView = (x: number, y: number) => x > x0 && x < x1 && y > y0 && y < y1;
    const pl = s.players[0];

    for (const f of s.ferias) {
      if (!pl.explored[f.y * SIZE + f.x]) continue;
      g.save(); g.translate(f.x + 0.5, f.y + 0.5); drawFeria(g); g.restore();
    }

    // Radio de influencia de los puestos.
    for (const e of s.ents) {
      if (e.kind !== 'building' || e.type !== 'puesto' || !e.done || (e.owner !== 0 && !entityVisible(pl, e))) continue;
      g.beginPath();
      g.arc(e.x + 0.5, e.y + 0.5, CIVS.vanguardia.radius, 0, 7);
      g.fillStyle = e.owner === 0 ? 'rgba(61,139,212,.10)' : 'rgba(216,80,60,.12)';
      g.fill();
    }

    // Edificios rivales recordados bajo la niebla.
    const live = new Set<string>();
    for (const e of s.ents) if (e.kind === 'building' && e.owner !== 0 && entityVisible(pl, e)) live.add(String(e.id));
    for (const [id, m] of Object.entries(pl.seen)) {
      if (live.has(id)) continue;
      g.save(); g.translate(m.x, m.y); g.globalAlpha = 0.75; drawBuilding(g, m.type, m.owner, BUILDINGS[m.type].size); g.restore();
    }

    const hp = (x: number, y: number, w: number, frac: number) => {
      g.fillStyle = '#1d1b16'; g.fillRect(x - 0.04, y - 0.04, w + 0.08, 0.2);
      g.fillStyle = frac > 0.6 ? '#7fd06a' : frac > 0.3 ? '#e8c14a' : '#e5604a'; g.fillRect(x, y, w * Math.max(0, frac), 0.12);
    };
    const units: Entity[] = [];
    for (const e of s.ents) {
      if (e.owner !== 0 && !entityVisible(pl, e)) continue;
      if (e.kind === 'unit') { units.push(e); continue; }
      const n = sizeOf(e);
      if (!inView(e.x, e.y)) continue;
      const sel = v.selection.has(e.id);
      if (sel) { g.strokeStyle = '#fff'; g.lineWidth = 0.1; g.strokeRect(e.x - 0.05, e.y - 0.05, n + 0.1, n + 0.1); }
      g.save(); g.translate(e.x, e.y);
      if (!e.done) g.globalAlpha = 0.35 + 0.45 * e.progress;
      drawBuilding(g, e.type, e.owner, n);
      g.restore();
      const max = BUILDINGS[e.type].hp;
      if (!e.done) { g.fillStyle = '#fff'; g.fillRect(e.x + 0.1, e.y + n - 0.14, (n - 0.2) * e.progress, 0.12); }
      if (sel || (e.done && e.hp < max)) hp(e.x + 0.15, e.y - 0.2, n - 0.3, e.hp / max);
      if (e.queue.length && e.owner === 0) {
        const j = e.queue[0];
        g.fillStyle = '#1d1b16'; g.fillRect(e.x + 0.1, e.y + n, n - 0.2, 0.16);
        g.fillStyle = '#9fd3ff'; g.fillRect(e.x + 0.1, e.y + n, (n - 0.2) * (1 - j.left / j.total), 0.16);
      }
      if (sel && e.rally) {
        g.strokeStyle = '#fff'; g.lineWidth = 0.07; g.setLineDash([0.3, 0.2]);
        g.beginPath(); g.moveTo(e.x + n / 2, e.y + n / 2); g.lineTo(e.rally.x, e.rally.y); g.stroke(); g.setLineDash([]);
      }
    }
    for (const e of units) {
      if (e.kind !== 'unit') continue;
      const p = prev.get(e.id);
      const x = p ? p.x + (e.x - p.x) * alpha : e.x, y = p ? p.y + (e.y - p.y) * alpha : e.y;
      if (!inView(x, y)) continue;
      const sel = v.selection.has(e.id);
      g.save(); g.translate(x, y);
      if (sel) { g.beginPath(); g.arc(0, 0, 0.56, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 0.09; g.stroke(); }
      g.save(); g.scale(0.9, 0.9); drawUnit(g, e.type, e.owner); g.restore();
      // Golpe o disparo recién hecho.
      const def = UNITS[e.type];
      if (e.order.t === 'attack' && e.cd > def.cd - 0.15) {
        const id = e.order.target;
        const t = s.ents.find((o) => o.id === id);
        if (t) {
          const tx = (t.kind === 'unit' ? t.x : t.x + sizeOf(t) / 2) - x, ty = (t.kind === 'unit' ? t.y : t.y + sizeOf(t) / 2) - y;
          g.strokeStyle = def.range > 2 ? '#ffe9a0' : '#fff'; g.lineWidth = 0.07;
          const k = def.range > 2 ? 1 : 0.55;
          g.beginPath(); g.moveTo(tx * 0.2, ty * 0.2); g.lineTo(tx * k, ty * k); g.stroke();
        }
      }
      if (e.carry >= 1 && e.type === 'trabajador') {
        g.fillStyle = e.carryRes === 'comida' ? '#e9667c' : e.carryRes === 'metal' ? '#cfe0ee' : '#b07c45';
        g.fillRect(0.2, -0.45, 0.22, 0.22);
      }
      if (s.players[e.owner].civ === 'talleres' && e.taskTime >= CIVS.talleres.tiredAfter) {
        g.fillStyle = '#ffd35a'; g.font = 'bold .5px system-ui'; g.fillText('z', -0.5, -0.3);
      }
      if (sel || e.hp < def.hp) hp(-0.4, -0.66, 0.8, e.hp / def.hp);
      g.restore();
    }

    g.drawImage(this.fog, 0, 0, SIZE, SIZE);

    if (v.ghost) {
      const n = BUILDINGS[v.ghost.type].size;
      g.save(); g.translate(v.ghost.x, v.ghost.y); g.globalAlpha = 0.7;
      drawBuilding(g, v.ghost.type, 0, n);
      g.fillStyle = v.ghost.ok ? 'rgba(120,230,120,.35)' : 'rgba(230,70,60,.55)'; g.fillRect(0, 0, n, n);
      g.restore();
      if (v.ghost.type === 'puesto') {
        g.beginPath(); g.arc(v.ghost.x + 0.5, v.ghost.y + 0.5, CIVS.vanguardia.radius, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 0.08; g.stroke();
      }
    }
    if (v.marker && now - v.marker.t < 600) {
      const k = (now - v.marker.t) / 600;
      g.strokeStyle = v.marker.color; g.lineWidth = 0.14 * (1 - k) + 0.04;
      g.beginPath(); g.arc(v.marker.x, v.marker.y, 0.3 + k * 0.6, 0, 7); g.stroke();
    }
    g.restore();
    if (v.box) {
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.fillStyle = 'rgba(255,255,255,.15)';
      const b = v.box;
      g.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
      g.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    }
  }

  drawMinimap(target: HTMLCanvasElement, s: State, v: View, now: number) {
    const m = this.mini.getContext('2d')!;
    const pl = s.players[0];
    const colors = ['#6f8a4a', '#3f6f8c', '#8b867a', '#d9677a', '#2f5a34', '#cfe0ee'];
    m.fillStyle = '#14130f'; m.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < s.tiles.length; i++) {
      if (!pl.explored[i]) continue;
      m.fillStyle = colors[s.tiles[i]];
      m.fillRect(i % SIZE, (i / SIZE) | 0, 1, 1);
    }
    m.drawImage(this.fog, 0, 0);
    for (const b of Object.values(pl.seen)) {
      m.fillStyle = TEAM[b.owner]; const n = BUILDINGS[b.type].size; m.fillRect(b.x, b.y, n + 1, n + 1);
    }
    for (const e of s.ents) {
      if (e.owner !== 0 && !entityVisible(pl, e)) continue;
      m.fillStyle = e.owner === 0 ? '#8ec8ff' : TEAM[1];
      if (e.kind === 'unit') m.fillRect(e.x - 0.8, e.y - 0.8, 1.8, 1.8);
      else m.fillRect(e.x, e.y, sizeOf(e) + 1, sizeOf(e) + 1);
    }
    const g = target.getContext('2d')!;
    const k = target.width / SIZE;
    g.imageSmoothingEnabled = false;
    g.drawImage(this.mini, 0, 0, target.width, target.height);
    g.strokeStyle = '#fff'; g.lineWidth = 2;
    g.strokeRect((v.x - this.w / 2 / v.zoom) * k, (v.y - this.h / 2 / v.zoom) * k, (this.w / v.zoom) * k, (this.h / v.zoom) * k);
    if (pl.alert && (s.tick - pl.alert.tick) < 40 && Math.floor(now / 250) % 2) {
      g.strokeStyle = '#ffd35a'; g.lineWidth = 3;
      g.beginPath(); g.arc(pl.alert.x * k, pl.alert.y * k, 9, 0, 7); g.stroke();
    }
  }
}

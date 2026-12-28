/**
 * El Valle vivo: animales, pájaros, nubes, hojas, árboles que caen, derrumbes y el clima de los sucesos.
 * Es solo adorno: no toca la partida ni su azar, y en calidad «Fluida» queda lo mínimo.
 */
import { BUILDINGS, SIZE, type MapKind } from '../sim/data';
import { pasa } from '../sim/sucesos';
import type { State } from '../sim/types';
import { RAZON, SUBE } from './camara';
import type { Cuadro } from './arte';
import type { Camara, Iso, RGB } from './gl';

export type Bicho = 'oveja' | 'vaca' | 'gallina' | 'perro';
export interface Animal { q: Bicho; x: number; y: number; cx: number; cy: number; tx: number; ty: number; dir: number; fase: number; espera: number; anda: boolean; susto: number }
interface Bandada { x: number; y: number; tx: number; ty: number; t: number; dura: number; vuela: boolean; quieta: number; n: number; s: number }
interface Hoja { x: number; y: number; z: number; t: number; d: number; c: RGB; s: number }

/** Qué anda suelto en cada mapa: [animal, manadas, cuántos por manada, cerca de las bases]. */
const FAUNA: Record<MapKind, [Bicho, number, number, boolean][]> = {
  llanura: [['oveja', 2, 4, false], ['gallina', 2, 3, true], ['perro', 1, 1, true]], rios: [['vaca', 2, 3, false], ['gallina', 2, 3, true]], bosque: [['oveja', 1, 3, false], ['perro', 2, 1, true]],
  cuenca: [['vaca', 2, 3, false], ['oveja', 2, 3, false]], mosaico: [['gallina', 4, 3, true], ['oveja', 1, 4, false]], camino: [['perro', 2, 1, true], ['gallina', 2, 3, true], ['vaca', 1, 3, false]],
  llano: [['oveja', 4, 5, false], ['vaca', 1, 3, false]], quintas: [['gallina', 4, 4, true], ['perro', 2, 1, true], ['vaca', 2, 2, false]], pasos: [['oveja', 3, 3, false]], veta: [['oveja', 1, 3, false], ['perro', 1, 1, true]],
  plaza: [['gallina', 3, 4, true], ['perro', 2, 1, true]], seca: [['vaca', 1, 2, false]], cordon: [['perro', 3, 1, true], ['gallina', 2, 3, true]],
};
const VEL: Record<Bicho, number> = { oveja: 0.35, vaca: 0.3, gallina: 0.55, perro: 0.95 };
const PELUDO: Record<Bicho, number> = { oveja: 0.9, vaca: 1, gallina: 0.9, perro: 0.9 };
const CHISPA: RGB = [255, 214, 96], FUEGO: RGB = [255, 132, 34], HUMO: RGB = [74, 68, 62], NEGRO: RGB = [10, 12, 8], AGUA: RGB = [214, 232, 240], NIEBLA: RGB = [206, 210, 206];
const HOJAS: RGB[] = [[150, 164, 70], [176, 140, 58], [120, 148, 62]];
const { random, sin, cos, hypot, min, max, PI, floor } = Math;

export class Ambiente {
  animales: Animal[] = [];
  private bandadas: Bandada[] = []; private hojas: Hoja[] = [];
  private talados: { x: number; y: number; q: number; esc: number; t: number; lado: number }[] = [];
  private cayendo: { q: number; x: number; y: number; n: number; eq: RGB; t: number }[] = [];
  private pez = { x: 0, y: 0, t: 9, espera: 3 };
  private arboles: number[] = []; private agua: number[] = [];
  private lluvia = 0; private bruma = 0; private libre = new Uint8Array(0); private revisa = 0;

  abrir(s: State) {
    this.animales = []; this.bandadas = []; this.hojas = []; this.talados = []; this.cayendo = []; this.lluvia = this.bruma = 0; this.revisa = 0;
    this.mirar(s);
    const suelto = (x: number, y: number) => x > 1 && y > 1 && x < SIZE - 1 && y < SIZE - 1 && !!this.libre[(y | 0) * SIZE + (x | 0)];
    // Si hay ovejas de verdad para juntar, las de adorno sobran: confundirían.
    for (const [q0, manadas, cuantos, cerca] of FAUNA[s.kind] ?? []) { const q = q0 === 'oveja' && s.ovejas ? 'vaca' : q0; for (let m = 0; m < manadas; m++) {
      let x = 0, y = 0;
      for (let v = 0; v < 40; v++) {
        const b = s.starts[m % 2], a = random() * 6.28, d = cerca ? 4.5 + random() * 4 : 0;
        x = cerca ? b.x + cos(a) * d : 3 + random() * (SIZE - 6); y = cerca ? b.y + sin(a) * d : 3 + random() * (SIZE - 6);
        if (suelto(x, y) && (cerca || s.starts.every((p) => hypot(p.x - x, p.y - y) > 8))) break;
      }
      for (let i = 0; i < cuantos; i++) { const px = x + (random() - 0.5) * 2.4, py = y + (random() - 0.5) * 2.4; if (suelto(px, py)) this.animales.push({ q, x: px, y: py, cx: x, cy: y, tx: px, ty: py, dir: floor(random() * 4), fase: random(), espera: random() * 6, anda: false, susto: 0 }); }
    } }
    for (let i = 0; i < 4; i++) { const p = this.rama(); this.bandadas.push({ x: p.x, y: p.y, tx: p.x, ty: p.y, t: 0, dura: 1, vuela: false, quieta: 6 + random() * 40, n: 4 + floor(random() * 4), s: random() * 99 }); }
  }
  /** Por dónde se puede andar. Se rehace una vez por segundo. */
  private mirar(s: State) {
    if (this.libre.length !== SIZE * SIZE) this.libre = new Uint8Array(SIZE * SIZE);
    this.arboles = []; this.agua = [];
    for (let i = 0; i < s.tiles.length; i++) { this.libre[i] = s.tiles[i] ? 0 : 1; if (s.tiles[i] === 4) this.arboles.push(i); else if (s.tiles[i] === 1) this.agua.push(i); }
    for (const e of s.ents) if (e.kind === 'building') { const n = BUILDINGS[e.type].size; for (let y = e.y; y < e.y + n; y++) for (let x = e.x; x < e.x + n; x++) this.libre[y * SIZE + x] = 0; }
  }
  /** Un árbol donde posarse; si no hay, el campo. */
  private rama() { const l = this.arboles, i = l.length ? l[floor(random() * l.length)] : floor(random() * SIZE * SIZE); return { x: (i % SIZE) + 0.5, y: floor(i / SIZE) + 0.5 }; }

  /** Un ruido en ese lugar: los pájaros levantan vuelo y los animales se corren. */
  espantar(x: number, y: number, r = 3) {
    for (const b of this.bandadas) if (!b.vuela && hypot(b.x - x, b.y - y) < r) this.volar(b);
    for (const a of this.animales) { const d = hypot(a.x - x, a.y - y); if (d < r) { a.susto = 1.6; a.anda = true; a.tx = a.x + ((a.x - x) / (d || 1)) * 2.5; a.ty = a.y + ((a.y - y) / (d || 1)) * 2.5; } }
  }
  private volar(b: Bandada) { const p = this.rama(); b.vuela = true; b.t = 0; b.tx = p.x; b.ty = p.y; b.dura = max(5, hypot(b.tx - b.x, b.ty - b.y) / 2.2); }
  talar(x: number, y: number, q: number, esc: number) { if (this.talados.length < 24) this.talados.push({ x, y, q, esc, t: 0, lado: random() < 0.5 ? -1 : 1 }); this.espantar(x, y, 4); }
  derrumbar(q: number, x: number, y: number, n: number, eq: RGB) { this.cayendo.push({ q, x, y, n, eq, t: 0 }); this.espantar(x, y, 8); }

  paso(s: State, dt: number, v: Camara, w: number, h: number, minimo: boolean) {
    if ((this.revisa -= dt) <= 0) {
      this.revisa = 1; this.mirar(s);
      for (const e of s.ents) if (e.kind === 'unit') for (const b of this.bandadas) if (!b.vuela && hypot(b.x - e.x, b.y - e.y) < 1.9) this.volar(b);
    }
    for (const t of this.talados) t.t += dt; this.talados = this.talados.filter((t) => t.t < 1.5);
    for (const c of this.cayendo) c.t += dt; this.cayendo = this.cayendo.filter((c) => c.t < 1.1);
    const llueve = pasa(s, 'crecida') || (s.valle?.ahora?.que === 'crecida' || s.valle?.ahora?.que === 'cosecha');
    this.lluvia += ((llueve ? 1 : 0) - this.lluvia) * min(1, dt * 0.7); this.bruma += ((pasa(s, 'niebla') ? 1 : 0) - this.bruma) * min(1, dt * 0.6);
    if (minimo) return;
    for (const a of this.animales) {
      if (a.susto > 0) a.susto -= dt;
      if (!a.anda) { if ((a.espera -= dt) > 0) continue; a.anda = true; a.tx = a.cx + (random() - 0.5) * 5; a.ty = a.cy + (random() - 0.5) * 5; }
      const dx = a.tx - a.x, dy = a.ty - a.y, d = hypot(dx, dy), vel = VEL[a.q] * (a.susto > 0 ? 3.2 : 1) * dt, nx = a.x + (dx / (d || 1)) * vel, ny = a.y + (dy / (d || 1)) * vel;
      if (d < 0.1 || nx < 1 || ny < 1 || nx >= SIZE - 1 || ny >= SIZE - 1 || !this.libre[(ny | 0) * SIZE + (nx | 0)]) {
        a.anda = false; a.espera = 2 + random() * 7;
        // Si le construyeron encima, se muda.
        if (!this.libre[(a.y | 0) * SIZE + (a.x | 0)]) { a.x += (random() - 0.5) * 3; a.y += (random() - 0.5) * 3; a.x = max(1, min(SIZE - 2, a.x)); a.y = max(1, min(SIZE - 2, a.y)); a.espera = 0; }
        continue;
      }
      a.x = nx; a.y = ny; a.fase = (a.fase + vel * 2.6) % 1; a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3;
    }
    for (const e of s.ents) if (e.kind === 'unit' && (s.tick + e.id) % 9 === 0) for (const a of this.animales) if (a.susto <= 0 && hypot(a.x - e.x, a.y - e.y) < 0.9) this.espantar(e.x, e.y, 1.1);
    for (const b of this.bandadas) {
      if (!b.vuela) { if ((b.quieta -= dt) <= 0) this.volar(b); continue; }
      b.t += dt; if (b.t >= b.dura) { b.vuela = false; b.x = b.tx; b.y = b.ty; b.quieta = 14 + random() * 45; }
    }
    // Hojas al viento, solo sobre lo que se está viendo y donde hay árboles cerca.
    if (this.hojas.length < 14 && this.arboles.length && random() < dt * 5) { const p = this.rama(), r = w / v.tw; if (hypot(p.x - v.x, p.y - v.y) < r + 4) this.hojas.push({ ...p, z: 0.9 + random() * 0.7, t: 0, d: 3 + random() * 2, c: HOJAS[floor(random() * 3)], s: random() * 9 }); }
    for (const o of this.hojas) { o.t += dt; o.x += dt * 0.55; o.y -= dt * 0.3; o.z = max(0.02, o.z - dt * 0.32); } this.hojas = this.hojas.filter((o) => o.t < o.d);
    const P = this.pez; P.t += dt; if (P.t > 1.2 && (P.espera -= dt) <= 0) { P.espera = 2 + random() * 5; if (this.agua.length) { const i = this.agua[floor(random() * this.agua.length)]; P.x = (i % SIZE) + 0.5; P.y = floor(i / SIZE) + 0.5; P.t = 0; } }
    void h;
  }

  /** Sombras de nubes y ondas en el agua: van sobre el piso, debajo de todo. */
  piso(I: Iso, v: Camara, reloj: number, ve: (x: number, y: number) => boolean) {
    const L = SIZE + 40;
    for (let i = 0; i < 4; i++) {
      const x = ((reloj * 0.42 + i * 29 + sin(i * 4) * 9) % L) - 20, y = ((i * 37 + reloj * 0.16) % L) - 20, p = I.aPantalla(v, x, y), r = v.tw * (13 + i * 2);
      I.marca('suave', p.x, p.y, r, r * 0.55, NEGRO, 0.2); I.marca('suave', p.x + r * 0.28, p.y + r * 0.08, r * 0.7, r * 0.4, NEGRO, 0.16);
    }
    const P = this.pez;
    if (P.t < 1.2 && ve(P.x, P.y)) {
      const p = I.aPantalla(v, P.x, P.y), f = P.t / 1.2, k = min(1, f * 2.2), sx = p.x + (k - 0.5) * v.tw * 0.32, sy = p.y - sin(k * PI) * v.tw * 0.24;
      if (k < 1) I.linea(sx - v.tw * 0.05, sy + cos(k * PI) * v.tw * 0.04, sx + v.tw * 0.05, sy - cos(k * PI) * v.tw * 0.04, max(1.5, v.tw * 0.035), [176, 190, 198]);
      I.marca('aro', p.x + v.tw * 0.16, p.y, v.tw * (0.1 + f * 0.5), v.tw * (0.1 + f * 0.5) * RAZON, AGUA, (1 - f) * 0.7);
    }
  }

  animal(I: Iso, Q: Cuadro[], F: Record<string, number>, a: Animal, x: number, y: number, k: number) {
    const q = Q[F[`${a.q}_${a.dir}_${a.anda ? (a.fase < 0.5 ? 1 : 2) : 0}`]]; if (q) I.sprite(q, x, y, k * PELUDO[a.q], [255, 255, 255]);
  }

  /** Lo que cae: árboles recién talados y edificios que se vienen abajo. */
  caidas(I: Iso, Q: Cuadro[], v: Camara, k: number, ve: (x: number, y: number) => boolean) {
    for (const t of this.talados) if (ve(t.x, t.y)) { const p = I.aPantalla(v, t.x, t.y), f = min(1, t.t / 0.85); I.girado(Q[t.q], p.x, p.y, k * t.esc, t.lado * f * f * 1.45, [255, 255, 255], min(1, (1.5 - t.t) * 2)); }
    for (const c of this.cayendo) if (ve(c.x, c.y)) { const p = I.aPantalla(v, c.x, c.y), f = c.t / 1.1; I.sprite(Q[c.q], p.x + sin(c.t * 60) * v.tw * 0.03, p.y + f * f * v.tw * 0.12, k, c.eq, min(1, (1 - f) * 2.5), 0, max(0.06, 1 - f * f)); }
  }

  /** Pájaros, hojas, fuego y clima: por encima de todo lo que está en el piso. */
  cielo(I: Iso, s: State, v: Camara, reloj: number, ve: (x: number, y: number) => boolean, minimo: boolean) {
    const tw = v.tw, a = s.valle?.ahora;
    if (a?.que === 'incendio' && a.empezo) for (let i = max(0, a.van - 8); i < min(a.tiles.length, a.van + 6); i++) {
      const c = a.tiles[i], x = (c % SIZE) + 0.5, y = floor(c / SIZE) + 0.5; if (!ve(x, y)) continue;
      const p = I.aPantalla(v, x, y), viva = i >= a.van - 3;
      for (let j = 0; j < 3; j++) { const t = (reloj * 0.35 + j / 3 + i * 0.13) % 1, r = tw * (0.35 + t * 0.9); I.marca('suave', p.x + t * tw * 0.6, p.y - (0.5 + t * 2.2) * tw * SUBE, r, r, HUMO, sin(t * PI) * 0.45); }
      if (viva) for (let j = 0; j < 6; j++) { const t = (reloj * 1.4 + j / 6 + i * 0.21) % 1, r = tw * 0.55 * (1 - t * 0.7); I.marca('suave', p.x + sin(reloj * 6 + j * 2 + i) * tw * 0.12, p.y - (0.1 + t * 1.3) * tw * SUBE, r, r * 1.35, t < 0.35 ? CHISPA : FUEGO, (1 - t) * 0.8, 0.85); }
    }
    if (!minimo) {
      for (const o of this.hojas) if (ve(o.x, o.y)) { const p = I.aPantalla(v, o.x, o.y), y = p.y - o.z * SUBE * tw, g = sin(reloj * 5 + o.s) * tw * 0.04; I.linea(p.x - tw * 0.03, y - g, p.x + tw * 0.03, y + g, max(1.4, tw * 0.03), o.c, min(1, (o.d - o.t) * 1.5)); }
      for (const b of this.bandadas) {
        const f = b.vuela ? b.t / b.dura : 0, e = f * f * (3 - 2 * f), cx = b.x + (b.tx - b.x) * e, cy = b.y + (b.ty - b.y) * e;
        if (!ve(cx, cy)) continue;
        for (let i = 0; i < b.n; i++) {
          const ang = b.s + i * 2.4, r = 0.35 + (i % 3) * 0.32, x = cx + cos(ang + (b.vuela ? b.t * 0.5 : 0)) * r, y = cy + sin(ang + (b.vuela ? b.t * 0.5 : 0)) * r, p = I.aPantalla(v, x, y);
          const alto = b.vuela ? min(1, b.t * 0.55, (b.dura - b.t) * 0.6) * (2.1 + (i % 2) * 0.25) : 0, yy = p.y - (alto + 0.05) * SUBE * tw, g = max(1.3, tw * 0.026), al = tw * 0.075;
          if (!b.vuela) { I.marca('punto', p.x, p.y - tw * 0.03, tw * 0.07, tw * 0.05, [58, 52, 46]); I.marca('punto', p.x + tw * 0.03, p.y - tw * 0.055, tw * 0.035, tw * 0.035, [58, 52, 46]); continue; }
          I.marca('suave', p.x, p.y, tw * 0.16, tw * 0.08, NEGRO, 0.35);
          const u = sin(reloj * 17 + i * 1.9) * al * 0.8;
          I.linea(p.x - al, yy - u, p.x, yy, g, [246, 243, 234]); I.linea(p.x, yy, p.x + al, yy - u, g, [214, 210, 200]); I.linea(p.x - al * 0.2, yy, p.x + al * 0.35, yy + 1, g * 1.3, [92, 86, 80]);
        }
      }
    }
    if (this.bruma > 0.02) {
      I.marca('lleno', I.w / 2, I.h / 2, I.w, I.h, NIEBLA, this.bruma * 0.17);
      for (let i = 0; i < 6; i++) { const W = I.w * 1.6, x = ((reloj * 14 * (1 + (i % 3) * 0.5) + i * W / 6) % W) - W * 0.2; I.marca('suave', x, I.h * ((i * 0.37) % 1), I.w * 0.85, I.h * 0.6, NIEBLA, this.bruma * 0.3); }
    }
    if (this.lluvia > 0.03) for (let i = 0, n = floor(I.w / 14 * this.lluvia * (minimo ? 0.4 : 1)); i < n; i++) {
      const z = (i * 0.6180339) % 1, y = ((reloj * (620 + z * 300) + i * 97) % (I.h + 60)) - 30, x = ((i * 0.754877) % 1) * (I.w + 80) - y * 0.12; I.linea(x, y, x - 2.4, y + 15 + z * 7, 1.1, AGUA, 0.34);
    }
  }
}

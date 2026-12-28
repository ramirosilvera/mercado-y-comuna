/**
 * Pensadores: en cada era se elige uno de dos, y deja un golpe que se usa una sola vez.
 * Los dos bandos tienen los mismos seis efectos con otro nombre: es sabor, no ventaja.
 */
import datos from '../../data/pensadores.json';
import { bloqueDe, BUILDINGS, DT } from './data';
import { inMap } from './map';
import { addUnit, centerOf, distTo, vidaMax } from './state';
import type { Building, GolpeId, State, Unit } from './types';
import type { Bot } from './bot';
import { command } from './commands';

interface Lado { quien: string; golpe: string; idea: string; grito: string }
interface Def { era: number; lugar: boolean; radio?: number; dura?: number; k?: number; n?: number; efecto: string; mercado: Lado; comuna: Lado }
export const GOLPES = datos as unknown as Record<GolpeId, Def>;
export const GOLPE_IDS = ['vista', 'faena', 'obra', 'corte', 'refuerzo', 'animo'] as GolpeId[];
export const pensador = (s: State, p: number, id: GolpeId) => GOLPES[id][bloqueDe(s.players[p].civ)];

/** La era para la que todavía no eligió pensador, o 0. */
export function porElegir(s: State, p: number): number {
  const pl = s.players[p]; if (!pl.golpes) return 0;
  for (let e = 2; e <= pl.era; e++) if (!pl.golpes.some((g) => GOLPES[g.id].era === e)) return e;
  return 0;
}
export const opciones = (era: number) => GOLPE_IDS.filter((id) => GOLPES[id].era === era);
export function elegirPensador(s: State, p: number, id: GolpeId): boolean {
  if (!GOLPES[id] || GOLPES[id].era !== porElegir(s, p)) return false;
  s.players[p].golpes!.push({ id }); return true;
}

export const zona = (s: State, que: GolpeId, p: number, x: number, y: number) => !!s.zonas?.some((z) => z.que === que && z.p === p && s.tick < z.hasta && Math.hypot(z.x - x, z.y - y) <= z.r);
/** ¿Está parado por un golpe del rival? */
export const parado = (s: State, b: Building) => { if (!s.zonas?.length) return false; const c = centerOf(b); return s.zonas.some((z) => z.que === 'corte' && z.p !== b.owner && s.tick < z.hasta && distTo(z.x, z.y, b) <= z.r && !!c); };

export function golpear(s: State, p: number, id: GolpeId, x?: number, y?: number): boolean {
  const pl = s.players[p], g = pl.golpes?.find((q) => q.id === id && q.usado === undefined), D = GOLPES[id];
  if (!g || (D.lugar && !(x !== undefined && y !== undefined && inMap(Math.floor(x), Math.floor(y))))) return false;
  g.usado = s.tick;
  const sede = s.ents.find((e): e is Building => e.owner === p && e.type === 'sede');
  if (D.lugar) (s.zonas ??= []).push({ que: id, p, x: x!, y: y!, r: D.radio!, hasta: s.tick + D.dura! / DT });
  if (id === 'faena') pl.faena = s.tick + D.dura! / DT;
  if (id === 'obra') for (const e of s.ents) if (e.kind === 'building' && e.owner === p && e.hp > 0) {
    const max = BUILDINGS[e.type].hp;
    if (e.done) e.hp = Math.min(max, e.hp + max * D.k!);
    else if (e.progress > 0) { const antes = e.progress; e.progress = Math.min(0.99, antes + D.k!); e.hp = Math.min(max, e.hp + max * 0.9 * (e.progress - antes)); }
  }
  if (id === 'refuerzo' && sede) for (let i = 0; i < D.n!; i++) { const u: Unit = addUnit(s, p, 'milicia', sede.x + 0.6 + i * 0.7, sede.y + 3.5); u.hp = vidaMax(s, u); }
  const c = D.lugar ? { x: x!, y: y! } : sede ? centerOf(sede) : s.starts[p];
  (s.golpeados ??= []).push({ p, id, ...c });
  return true;
}
/** Las zonas vencidas se olvidan. */
export function pasoGolpes(s: State) { if (s.zonas?.length && s.tick % 10 === 0) { s.zonas = s.zonas.filter((z) => s.tick < z.hasta); if (!s.zonas.length) delete s.zonas; } }

/** El bot elige según le toque y guarda cada golpe para cuando sirve. */
export function golpesDelBot(b: Bot) {
  const { s, p, pl } = b, falta = porElegir(s, p);
  if (!pl.golpes) return;
  if (falta) { const o = opciones(falta); command(s, p, { t: 'pensador', id: o[(s.seed + p + falta) % 2 ? 0 : 1] }); return; }
  if (pl.bot === 'facil' && b.m.turn % 8) return;
  const rival = s.ents.filter((e) => e.owner !== p && e.hp > 0 && (e.kind === 'unit' ? !!pl.visible[Math.floor(e.y) * s.size + Math.floor(e.x)] : !!pl.seen[e.id]));
  for (const g of pl.golpes) {
    if (g.usado !== undefined) continue;
    const e = s.starts[b.enemyP];
    if (g.id === 'faena' && b.workers.length >= 10) command(s, p, { t: 'golpe', id: g.id });
    else if (g.id === 'vista' && b.army.length >= 5) command(s, p, { t: 'golpe', id: g.id, x: e.x, y: e.y });
    else if (g.id === 'obra' && b.blds.filter((q) => q.done && q.hp < BUILDINGS[q.type].hp * 0.6).length >= 2) command(s, p, { t: 'golpe', id: g.id });
    else if (g.id === 'refuerzo' && (b.m.mode === 'defensa' || b.m.mode === 'ataque')) command(s, p, { t: 'golpe', id: g.id });
    else if (g.id === 'corte' || g.id === 'animo') {
      // Donde ya hay pelea: el corte, sobre edificios que producen; el ánimo, donde está la mayoría de la tropa.
      const t = g.id === 'corte' ? rival.find((q) => q.kind === 'building' && (q.type === 'cuartel' || q.type === 'sede' || q.type === 'taller') && b.army.filter((u) => distTo(u.x, u.y, q) < 9).length >= 3)
        : b.army.find((u) => u.order.t === 'attack' && b.army.filter((v) => Math.hypot(v.x - u.x, v.y - u.y) < 6).length >= 5 && rival.some((q) => q.kind === 'unit' && Math.hypot(q.x - u.x, q.y - u.y) < 7));
      if (t) { const c = centerOf(t); command(s, p, { t: 'golpe', id: g.id, x: c.x, y: c.y }); }
    }
  }
}

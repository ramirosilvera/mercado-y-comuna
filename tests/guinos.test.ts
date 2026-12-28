/** Pensadores, ovejas sueltas y palabras mágicas. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CIVS, UNITS } from '../src/sim/data';
import { CODIGOS, codigoDe } from '../src/sim/codigos';
import { command } from '../src/sim/commands';
import { FREE } from '../src/sim/map';
import { GOLPE_IDS, GOLPES, opciones, parado, porElegir } from '../src/sim/pensadores';
import { OVEJA } from '../src/sim/ovejas';
import { addBuilding, addUnit, createGame, deserialize, serialize } from '../src/sim/state';
import { step } from '../src/sim/step';
import type { Building, State } from '../src/sim/types';

const nuevo = (bot: 'normal' | null = null) => { const s = createGame(5, [{ civ: 'talleres', bot: null }, { civ: 'comuna', bot }], { pensadores: true, ovejas: true }); for (const p of s.players) p.explored.fill(1); return s; };
const pasos = (s: State, n: number) => { for (let i = 0; i < n; i++) step(s); };

test('cada era ofrece dos pensadores por bando, con el mismo efecto para los dos', () => {
  for (const era of [2, 3, 4]) assert.equal(opciones(era).length, 2);
  const quienes = GOLPE_IDS.flatMap((g) => [GOLPES[g].mercado, GOLPES[g].comuna]);
  assert.equal(new Set(quienes.map((q) => q.quien)).size, 12); for (const q of quienes) assert.ok(q.golpe && q.idea.length < 130 && q.grito);
});

test('se elige uno por era, y su golpe se usa una sola vez', () => {
  const s = nuevo(), pl = s.players[0]; assert.equal(porElegir(s, 0), 0); assert.equal(command(s, 0, { t: 'pensador', id: 'faena' }), false);
  pl.era = 2; assert.equal(porElegir(s, 0), 2); assert.equal(command(s, 0, { t: 'pensador', id: 'corte' }), false);
  assert.ok(command(s, 0, { t: 'pensador', id: 'faena' })); assert.equal(command(s, 0, { t: 'pensador', id: 'vista' }), false);
  assert.equal(command(s, 0, { t: 'golpe', id: 'vista', x: 9, y: 9 }), false); assert.ok(command(s, 0, { t: 'golpe', id: 'faena' })); assert.equal(command(s, 0, { t: 'golpe', id: 'faena' }), false);
});

test('los seis golpes hacen lo que dicen', () => {
  const s = nuevo(), pl = s.players[0]; pl.era = 4; pl.golpes = GOLPE_IDS.map((id) => ({ id }));
  const e = s.starts[1], sede1 = s.ents.find((q): q is Building => q.type === 'sede' && q.owner === 1)!, casa = addBuilding(s, 0, 'vivienda', s.starts[0].x + 5, s.starts[0].y + 5, true); casa.hp = 10;
  assert.equal(command(s, 0, { t: 'golpe', id: 'vista' }), false, 'pide un lugar'); command(s, 0, { t: 'golpe', id: 'vista', x: e.x, y: e.y }); pasos(s, 5);
  assert.equal(pl.visible[e.y * s.size + e.x], 1); command(s, 0, { t: 'golpe', id: 'obra' }); assert.ok(casa.hp > 100);
  s.players[1].res.comida = 500; command(s, 1, { t: 'train', building: sede1.id, unit: 'trabajador' }); command(s, 0, { t: 'golpe', id: 'corte', x: e.x, y: e.y }); const falta = sede1.queue[0].left; pasos(s, 50);
  assert.ok(parado(s, sede1)); assert.equal(sede1.queue[0].left, falta); pasos(s, 160); assert.ok(!parado(s, sede1)); 
  command(s, 0, { t: 'golpe', id: 'refuerzo' }); assert.equal(s.ents.filter((q) => q.type === 'milicia' && q.owner === 0).length, 5);
  const pega = (con: boolean) => { const t = nuevo(); t.tiles.fill(FREE); t.players[0].golpes = [{ id: 'animo' }]; const a = addUnit(t, 0, 'milicia', 30.5, 30.5), r = addUnit(t, 1, 'ariete', 31.3, 30.5); if (con) command(t, 0, { t: 'golpe', id: 'animo', x: 30, y: 30 }); command(t, 0, { t: 'attack', ids: [a.id], target: r.id }); pasos(t, 60); return UNITS.ariete.hp - r.hp; };
  assert.ok(pega(true) > pega(false) * 1.15);
});

test('las ovejas nacen en espejo, siguen a quien las encuentra y llegan como comida', () => {
  const s = nuevo(), l = s.ovejas!; assert.ok(l.length >= 4 && l.length % 2 === 0);
  for (let i = 0; i < l.length; i += 2) assert.ok(Math.abs(l[i].x + l[i + 1].x - s.size) < 1e-9 && Math.abs(l[i].y + l[i + 1].y - s.size) < 1e-9);
  const o = l[0], antes = s.players[0].res.comida; addUnit(s, 0, 'explorador', o.x, o.y); pasos(s, 10); assert.equal(o.de, 0);
  for (let i = 0; i < 700 && l.includes(o) && s.ovejas!.includes(o); i++) step(s);
  assert.equal(s.players[0].stats.ovejas, 1); assert.ok(s.players[0].res.comida >= antes + OVEJA.comida - 1);
});

test('una oveja sola se roba; cuidada, no', () => {
  const s = nuevo(); s.tiles.fill(FREE); const o = s.ovejas![0]; o.x = 30.5; o.y = 30.5; s.ovejas = [o]; o.de = 0; const g = addUnit(s, 0, 'milicia', 30.5, 31.5); g.stance = 'quieta'; const r = addUnit(s, 1, 'explorador', 29.5, 30.5); r.pause = 99; g.pause = 99;
  pasos(s, 10); assert.equal(o.de, 0); s.ents = s.ents.filter((e) => e !== g); o.x = 30.5; o.y = 30.5; pasos(s, 6); assert.equal(o.de, 1);
});

test('palabras mágicas: se reconocen sin acentos, solo contra bots, y dejan marca', () => {
  assert.equal(codigoDe('  ¿Dónde para el BONDI?  '), 'bondi'); assert.equal(codigoDe('Leña al fuego!'), 'lena'); assert.equal(codigoDe('hola'), null);
  const s = nuevo('normal'), antes = s.players[0].res.comida; assert.equal(command(nuevo(), 0, { t: 'codigo', id: 'asado' }), false); assert.equal(command(s, 1, { t: 'codigo', id: 'asado' }), false);
  for (const id of Object.keys(CODIGOS) as (keyof typeof CODIGOS)[]) assert.ok(command(s, 0, { t: 'codigo', id }));
  assert.ok(s.trampa && s.players[0].res.comida === antes + 1000 && s.ents.some((e) => e.kind === 'unit' && e.bondi)); pasos(s, 6); assert.ok(s.players[0].visible.every((v) => v === 1));
});

test('los bots eligen pensadores y usan sus golpes; guardar y cargar no cambia nada', () => {
  const s = createGame(12, [{ civ: 'propiedad', bot: 'dificil' }, { civ: 'huelga', bot: 'dificil' }], { pensadores: true, ovejas: true, sucesos: true }); for (const p of s.players) p.res = { comida: 4000, materiales: 4000, metal: 4000, piedra: 1000 };
  pasos(s, 5000); const g = s.players.flatMap((p) => p.golpes!); assert.ok(g.length >= 2, `${g.length} elegidos`); assert.ok(g.some((q) => q.usado !== undefined)); assert.ok(s.players.some((p) => p.stats.ovejas));
  if (s.winner === null) { const c = deserialize(serialize(s)); pasos(s, 50); pasos(c, 50); assert.equal(serialize(c), serialize(s)); } void CIVS;
});

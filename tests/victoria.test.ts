import { test } from 'node:test';
import assert from 'node:assert/strict';
import { command, whyNotBuild } from '../src/sim/commands';
import { CIV_IDS, DT, RULES } from '../src/sim/data';
import { addBuilding, addUnit, createGame, deserialize, serialize } from '../src/sim/state';
import { events, step } from '../src/sim/step';
import { avanceIdea, IDEAS, llevaHecho, obraFinal, puntos, textoIdea } from '../src/sim/victoria';
import { buildings, game, run, units } from './util';

const cumplir = () => { const s = game('talleres', 'comuna'); s.players[0].stats.gathered = IDEAS.talleres.meta; run(s, 1); return s; };

test('ideas: al llegar al objetivo se levanta la obra, el rival la ve y al terminar la cuenta gana', () => {
  const s = cumplir(), o = obraFinal(s, 0);
  assert.ok(o?.done && s.winner === null);
  assert.ok(s.players[1].seen[o.id], 'el rival sabe dónde está');
  run(s, IDEAS.cuenta - 3); assert.equal(s.winner, null);
  run(s, 4); assert.equal(s.winner, 0); assert.equal(s.endReason, 'idea');
});

test('ideas: derribar la obra frena la cuenta y recién se repite después de la espera', () => {
  const s = cumplir(); run(s, 60);
  obraFinal(s, 0)!.hp = 0;
  let aviso = false; for (let i = 0; i < 10; i++) { step(s); aviso ||= events.some((e) => e.t === 'idea' && e.que === 'frenada'); }
  assert.ok(aviso); assert.equal(s.players[0].idea!.falta, null);
  assert.ok(!Object.values(s.players[1].seen).some((q) => q.type === 'obrafinal'));
  run(s, IDEAS.espera - 5); assert.ok(!obraFinal(s, 0));
  run(s, 6); assert.ok(obraFinal(s, 0));
  assert.ok(s.players[0].idea!.falta! > (IDEAS.cuenta - 3) / DT, 'la cuenta empieza de nuevo');
});

test('ideas: si el objetivo se deshace, la cuenta espera', () => {
  const s = game('comuna', 'talleres');
  for (let i = 0; i < IDEAS.comuna.meta; i++) addUnit(s, 0, 'milicia', 12 + (i % 8), 4 + Math.floor(i / 8));
  run(s, 2); assert.ok(obraFinal(s, 0));
  s.ents = s.ents.filter((e) => e.type !== 'milicia');
  const f = s.players[0].idea!.falta; run(s, 5); assert.equal(s.players[0].idea!.falta, f);
});

test('ideas: cada facción avanza con lo suyo', () => {
  const lleva = (c: (typeof CIV_IDS)[number], f: (s: ReturnType<typeof game>) => void) => { const s = game(c, c === 'comuna' ? 'liga' : 'comuna'); const a = llevaHecho(s, 0); f(s); assert.ok(llevaHecho(s, 0) > a, c); };
  lleva('talleres', (s) => { s.players[0].stats.gathered += 100; });
  lleva('liga', (s) => { s.players[0].stats.viajes = 1; });
  lleva('propiedad', (s) => { run(s, 3); });
  lleva('destruccion', (s) => { s.players[0].upgrades.push('armas'); });
  lleva('comuna', (s) => { addUnit(s, 0, 'milicia', 12, 12); });
  lleva('vanguardia', (s) => { const r = buildings(s, 1, 'sede')[0]; addBuilding(s, 0, 'puesto', r.x - 9, r.y, true); run(s, 3); });
  lleva('planificacion', (s) => { command(s, 0, { t: 'plan', meta: 'cosecha' }); s.players[0].stats.gathered += 1e4; run(s, 1); });
  lleva('hegemonia', (s) => { s.players[0].stats.sumadas = 2; });
  for (const c of CIV_IDS) assert.ok(!/[{}]/.test(textoIdea(c)), textoIdea(c));
});

test('la obra final no se construye a mano y solo conquista no la levanta', () => {
  assert.ok(whyNotBuild(game(), 0, 'obrafinal'));
  const s = createGame(7, [{ civ: 'talleres', bot: null }, { civ: 'comuna', bot: null }], { reglas: 'conquista' });
  s.players[0].stats.gathered = 1e6; run(s, 3); assert.ok(!obraFinal(s, 0));
});

test('a los 40 minutos gana quien está más cerca de su objetivo', () => {
  const s = game('talleres', 'liga'); s.players[1].stats.viajes = 5; s.tick = (RULES.limitMin * 60) / DT; step(s);
  assert.equal(s.winner, 1); assert.equal(s.endReason, 'tiempo'); assert.ok(avanceIdea(s, 1) > avanceIdea(s, 0));
});

test('puntaje: sube con lo que se hace y se anota en el tiempo', () => {
  const s = game(), a = puntos(s, 0);
  s.players[0].stats.gathered += 500; s.players[0].era = 2; addUnit(s, 0, 'milicia', 12, 12);
  const b = puntos(s, 0);
  for (const k of ['economia', 'tecnologia', 'ejercito', 'pueblo'] as const) assert.ok(b[k] > a[k], k);
  assert.equal(b.total, b.economia + b.tecnologia + b.ejercito + b.pueblo + b.influencia);
  assert.ok(b.influencia > a.influencia, 'juntar acerca a La Mano Invisible a su idea');
  s.reglas = 'conquista'; assert.equal(puntos(s, 0).influencia, 0, 'en solo conquista no hay ideas que cumplir'); s.reglas = 'ideas';
  run(s, 20); assert.equal(s.puntaje!.length, s.history.length);
});

test('las partidas guardadas viejas siguen con sus reglas', () => {
  const s = game(); delete s.reglas; delete s.puntaje;
  const v = deserialize(serialize(s)); assert.equal(v.reglas, 'conquista');
  v.players[0].stats.gathered = 1e6; run(v, 12); assert.ok(!obraFinal(v, 0)); assert.ok(units(v, 0).length);
});

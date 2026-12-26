import { test } from 'node:test';
import assert from 'node:assert/strict';
import { command, unitCost } from '../src/sim/commands';
import { bureaucracy } from '../src/sim/rasgos';
import { gatherMultiplier, productionSpeed, taskCounts, workRes } from '../src/sim/civ';
import { bloqueDe, CIV_IDS, CIVS, RULES } from '../src/sim/data';
import { addBuilding, addUnit, createGame } from '../src/sim/state';
import { buildings, game, run, units } from './util';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test('La Mano Invisible: bono por grupo, cansancio y rotación', () => {
  const s = game('talleres', 'liga');
  const [a, b, c] = units(s, 0);
  const work = () => gatherMultiplier(s, a, 'comida', taskCounts(s));
  for (const u of [a, b]) u.order = { t: 'gather', tile: 0, res: 'comida' };
  near(work(), 1);
  c.order = { t: 'gather', tile: 0, res: 'comida' };
  near(work(), 1 + CIVS.talleres.groupBonus);
  a.taskTime = CIVS.talleres.tiredAfter;
  near(work(), (1 + CIVS.talleres.groupBonus) * (1 - CIVS.talleres.tiredPenalty));
  assert.ok(command(s, 0, { t: 'rotate' }));
  near(work(), 1 + CIVS.talleres.groupBonus);
  assert.equal(a.pause, CIVS.talleres.rotatePause);
  assert.ok(!command(s, 1, { t: 'rotate' }), 'solo La Mano Invisible rota');
});

test('La Ventaja Comparativa: especialidad y caravanas que comercian y se pueden atacar', () => {
  const s = createGame(7, [{ civ: 'liga', bot: null, favorite: 'metal' }, { civ: 'talleres', bot: null }]);
  const u = units(s, 0)[0];
  near(gatherMultiplier(s, u, 'metal', taskCounts(s)), 1 + CIVS.liga.bonus);
  near(gatherMultiplier(s, u, 'comida', taskCounts(s)), 1 - CIVS.liga.penalty);
  s.tiles.fill(0); s.amounts.fill(0);
  const lonja = addBuilding(s, 0, 'lonja', 14, 6, true);
  s.players[0].res = { comida: 100, materiales: 100, metal: 0, piedra: 0 };
  assert.ok(command(s, 0, { t: 'train', building: lonja.id, unit: 'caravana' }));
  const before = { ...s.players[0].res };
  run(s, 120);
  const after = s.players[0].res;
  assert.ok(after.comida + after.materiales > before.comida + before.materiales + 20, JSON.stringify(after));
  assert.equal(after.metal, 0, 'no trae la especialidad');
  const caravan = units(s, 0, 'caravana')[0];
  const raider = addUnit(s, 1, 'jinete', caravan.x + 1, caravan.y);
  assert.ok(command(s, 1, { t: 'attack', ids: [raider.id], target: caravan.id }));
  run(s, 30);
  assert.equal(units(s, 0, 'caravana').length, 0);
});

test('La Conciencia de Clase: reparto por prioridades, bono desde la era 2 y arranque lento', () => {
  const s = game('comuna', 'liga');
  s.players[0].explored.fill(1);
  command(s, 0, { t: 'priority', weights: { comida: 0, materiales: 100, metal: 0, piedra: 0 } });
  run(s, 4);
  assert.ok(units(s, 0, 'trabajador').every((u) => workRes(u) === 'materiales'));
  command(s, 0, { t: 'priority', weights: { comida: 60, materiales: 40, metal: 0, piedra: 0 } });
  run(s, 4);
  const jobs = units(s, 0, 'trabajador').map(workRes);
  assert.equal(jobs.filter((r) => r === 'comida').length, 3);
  assert.equal(jobs.filter((r) => r === 'materiales').length, 2);
  const sede = buildings(s, 0, 'sede')[0];
  near(productionSpeed(s, sede), 1 / (1 + CIVS.comuna.slowEra1));
  near(gatherMultiplier(s, units(s, 0)[0], 'comida', taskCounts(s)), 1);
  s.players[0].era = 2;
  near(productionSpeed(s, sede), 1);
  near(gatherMultiplier(s, units(s, 0)[0], 'comida', taskCounts(s)), 1 + CIVS.comuna.gatherBonus);
});

test('La Revolución Permanente: sus tropas cuestan menos', () => {
  const s = game('vanguardia', 'liga');
  assert.equal(unitCost(s, 0, 'milicia').comida, Math.round(60 * (1 - CIVS.vanguardia.discount)));
  assert.equal(unitCost(s, 1, 'milicia').comida, 60);
  assert.equal(unitCost(s, 0, 'trabajador').comida, 50);
});

test('La Revolución Permanente: los puestos frenan, cuestan mantenimiento y generan burocracia', () => {
  const s = game('vanguardia', 'liga');
  const enemy = buildings(s, 1, 'sede')[0];
  near(productionSpeed(s, enemy), 1);
  addBuilding(s, 0, 'puesto', enemy.x - 6, enemy.y, true);
  near(productionSpeed(s, enemy), 1 - CIVS.vanguardia.slow);
  addBuilding(s, 0, 'puesto', enemy.x - 6, enemy.y + 2, true);
  near(productionSpeed(s, enemy), 1 - CIVS.vanguardia.slow); // no se acumula
  const before = s.players[0].res.materiales;
  run(s, 10);
  assert.ok(Math.abs(before - s.players[0].res.materiales - 2 * CIVS.vanguardia.upkeep * 10) < 1e-6);
  s.players[0].res.materiales = 0;
  near(productionSpeed(s, enemy), 1); // sin mantenimiento no funcionan
  for (let i = 0; i < 2; i++) addBuilding(s, 0, 'puesto', 20 + i * 2, 20, true);
  near(bureaucracy(s, 0), 0.08);
  addBuilding(s, 0, 'consejo', 24, 24, true);
  near(bureaucracy(s, 0), 0);
});

test('Capitalistas: el metal guardado da interés, con tope', () => {
  const s = game('talleres', 'vanguardia'), B = RULES.bloques;
  s.players[0].res.metal = s.players[1].res.metal = 100;
  run(s, B.interesCada);
  assert.equal(s.players[0].res.metal, 100 + 100 * B.interes);
  assert.equal(s.players[1].res.metal, 100, 'los comunistas no cobran interés');
  s.players[0].res.metal = 5000;
  run(s, B.interesCada);
  assert.equal(s.players[0].res.metal, 5000 + B.interesTope);
});

test('Comunistas: el fondo común devuelve parte de cada unidad caída', () => {
  const s = game('liga', 'comuna');
  const a = units(s, 0, 'trabajador')[0], b = units(s, 1, 'trabajador')[0], antes = [s.players[0].res.comida, s.players[1].res.comida];
  a.hp = 0; b.hp = 0;
  run(s, 0.1);
  assert.equal(s.players[0].res.comida, antes[0]);
  assert.equal(s.players[1].res.comida, antes[1] + Math.round(50 * RULES.bloques.devuelve));
});

test('Hay dos facciones por bloque, con su historia completa', () => {
  assert.deepEqual(CIV_IDS.map(bloqueDe), ['mercado', 'mercado', 'comuna', 'comuna']);
  for (const c of CIV_IDS) for (const k of ['nombre', 'corto', 'lema', 'historia', 'truco', 'debil', 'victoria', 'estilo'] as const) assert.ok(CIVS[c][k].length > 3, `${c}.${k}`);
});

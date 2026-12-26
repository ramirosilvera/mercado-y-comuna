import { test } from 'node:test';
import assert from 'node:assert/strict';
import { command, unitCost } from '../src/sim/commands';
import { avancePlan, bureaucracy, enTerreno, metaDe, radioTerreno } from '../src/sim/rasgos';
import { gatherMultiplier, productionSpeed, taskCounts, workRes } from '../src/sim/civ';
import { bloqueDe, CIV_IDS, CIVS, RULES } from '../src/sim/data';
import { addBuilding, addUnit, createGame, deserialize, serialize } from '../src/sim/state';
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

test('La Propiedad Privada: el terreno rinde, lo de afuera no, y el Registro lo agranda', () => {
  const s = game('propiedad', 'liga'), C = CIVS.propiedad, u = units(s, 0, 'trabajador')[0], sede = buildings(s, 0, 'sede')[0];
  const rinde = () => gatherMultiplier(s, u, 'comida', taskCounts(s));
  near(rinde(), 1 + C.bonus);
  u.x = sede.x + 3 + C.radius + 1; u.y = sede.y + 1;
  near(rinde(), 1 - C.penalty);
  addBuilding(s, 0, 'muralla', Math.floor(u.x), Math.floor(u.y) + 1, true);
  near(rinde(), 1 - C.penalty); // las murallas no hacen terreno
  addBuilding(s, 0, 'registro', 40, 50, false);
  near(rinde(), 1 - C.penalty); // en obra todavía no cuenta
  addBuilding(s, 0, 'registro', 40, 40, true);
  assert.equal(radioTerreno(s, 0), C.radius + C.ampliar);
  near(rinde(), 1 + C.bonus);
  for (let i = 0; i < 3; i++) addBuilding(s, 0, 'registro', 40 + i * 4, 44, true);
  assert.equal(radioTerreno(s, 0), C.radius + C.ampliar * C.maxRegistros, 'tiene tope');
  assert.ok(!enTerreno(s, 1, sede.x, sede.y), 'el terreno es de cada uno');
});

test('La Propiedad Privada: sus edificios aguantan más', () => {
  const dano = (civ: 'propiedad' | 'talleres') => {
    const s = game('liga', civ), b = buildings(s, 1, 'sede')[0], hp = b.hp, u = addUnit(s, 0, 'ariete', b.x - 1, b.y + 1.5);
    u.order = { t: 'attack', target: b.id };
    run(s, 10);
    return hp - b.hp;
  };
  assert.ok(dano('talleres') > 0);
  assert.ok(Math.abs(dano('talleres') / dano('propiedad') - CIVS.propiedad.aguante) < 1e-6);
});

test('La Planificación: elegir, cumplir, cobrar y esperar', () => {
  const s = game('planificacion', 'liga'), pl = s.players[0], { objetivo, premio } = metaDe(pl, 'cosecha');
  assert.ok(!command(s, 1, { t: 'plan', meta: 'cosecha' }), 'solo La Planificación tiene metas');
  assert.ok(command(s, 0, { t: 'plan', meta: 'cosecha' }));
  assert.ok(!command(s, 0, { t: 'plan', meta: 'tropa' }), 'la meta no se cambia');
  pl.stats.gathered += objetivo - 1; run(s, 0.1);
  assert.equal(avancePlan(pl), objetivo - 1); assert.ok(!pl.plan!.cumplida);
  const antes = pl.res.metal;
  pl.stats.gathered += 1; run(s, 0.1);
  assert.equal(pl.res.metal, antes + premio); assert.ok(pl.plan!.cumplida);
  run(s, 1); assert.equal(pl.res.metal, antes + premio, 'se cobra una sola vez');
  run(s, CIVS.planificacion.cada);
  assert.equal(pl.plan, null); assert.equal(pl.castigo, 0);
  assert.ok(command(s, 0, { t: 'plan', meta: 'obra' }), 'después se elige otra');
});

test('La Planificación: si no llega rinde menos un minuto; la Oficina agranda el premio', () => {
  const s = game('planificacion', 'liga'), pl = s.players[0], sede = buildings(s, 0, 'sede')[0], u = units(s, 0, 'trabajador')[0], C = CIVS.planificacion;
  command(s, 0, { t: 'plan', meta: 'obra' });
  run(s, C.cada);
  assert.equal(pl.plan, null);
  near(productionSpeed(s, sede), 1 - C.falla);
  near(gatherMultiplier(s, u, 'comida', taskCounts(s)), 1 - C.falla);
  run(s, C.castigo);
  near(productionSpeed(s, sede), 1);
  addBuilding(s, 0, 'oficina', 14, 6, true);
  const antes = pl.res.materiales;
  command(s, 0, { t: 'plan', meta: 'obra' });
  pl.stats.obras += C.metas.obra.objetivo[0]; run(s, 0.1);
  assert.equal(pl.res.materiales, antes + Math.round(C.premio[0] * (1 + C.oficina)));
});

test('La Planificación: las murallas no cuentan como obra', () => {
  const s = game('planificacion', 'liga'), w = units(s, 0, 'trabajador'), pl = s.players[0], sede = buildings(s, 0, 'sede')[0];
  pl.res.piedra = pl.res.materiales = 500; pl.explored.fill(1); s.tiles.fill(0);
  assert.ok(command(s, 0, { t: 'build', ids: w.map((u) => u.id), type: 'muralla', x: sede.x + 6, y: sede.y }));
  run(s, 20);
  assert.equal(pl.stats.built, 1); assert.equal(pl.stats.obras, 0);
  assert.ok(command(s, 0, { t: 'build', ids: w.map((u) => u.id), type: 'vivienda', x: sede.x + 6, y: sede.y + 3 }));
  run(s, 25);
  assert.equal(pl.stats.obras, 1);
});

test('Una partida guardada antes de las facciones nuevas carga y sigue', () => {
  const s = game('talleres', 'comuna');
  run(s, 20);
  const vieja = JSON.parse(serialize(s));
  for (const p of vieja.players) { delete p.plan; delete p.castigo; delete p.stats.obras; }
  const t = deserialize(JSON.stringify(vieja));
  run(t, 30);
  assert.ok(t.players.every((p) => p.plan === null && p.castigo === 0 && Number.isFinite(p.stats.obras)));
  assert.ok(units(t, 0).length >= 5);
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

test('Hay tres facciones por bloque, con su historia completa', () => {
  assert.deepEqual(CIV_IDS.map(bloqueDe), ['mercado', 'mercado', 'mercado', 'comuna', 'comuna', 'comuna']);
  for (const c of CIV_IDS) for (const k of ['nombre', 'corto', 'lema', 'historia', 'truco', 'debil', 'victoria', 'estilo'] as const) assert.ok(CIVS[c][k].length > 3, `${c}.${k}`);
});

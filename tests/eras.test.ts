import test from 'node:test';
import assert from 'node:assert/strict';
import { command, requisitoEra, unitCost, whyNot, whyNotBuild } from '../src/sim/commands';
import { gatherMultiplier, taskCounts } from '../src/sim/civ';
import { CIV_IDS, CIVS, contra, DT, nombreDe, RULES, UNITS, type UnitType, type Upgrade } from '../src/sim/data';
import { aguantePropio, desanimado, golpePropio, pasoPropio } from '../src/sim/propias';
import { addBuilding, addUnit, deserialize, serialize, vidaMax } from '../src/sim/state';
import { rangeOf, speedOf } from '../src/sim/step';
import { buildings, game, run, units } from './util';

const rico = (s: ReturnType<typeof game>, p = 0) => Object.assign(s.players[p].res, { comida: 5000, materiales: 5000, metal: 5000, piedra: 5000 });

test('eras: son cuatro y para pasar hacen falta dos edificios distintos de la era', () => {
  const s = game('talleres', 'comuna'); rico(s); const sede = buildings(s, 0, 'sede')[0];
  assert.equal(RULES.eras.length, 4);
  assert.equal(requisitoEra(s, 0).faltan, 2);
  assert.match(whyNot(s, 0, sede, 'age', 'era')!, /Faltan 2 edificios/);
  addBuilding(s, 0, 'deposito', 16, 4, true); addBuilding(s, 0, 'deposito', 20, 4, true);
  assert.equal(requisitoEra(s, 0).faltan, 1, 'dos iguales cuentan una vez');
  addBuilding(s, 0, 'cuartel', 4, 16, false); assert.equal(requisitoEra(s, 0).faltan, 1, 'en obra no cuenta');
  addBuilding(s, 0, 'manufactura', 4, 20, true); assert.equal(requisitoEra(s, 0).faltan, 0);
  assert.ok(command(s, 0, { t: 'age' })); run(s, RULES.eras[1].time! + 1);
  assert.equal(s.players[0].era, 2);
  assert.equal(requisitoEra(s, 0).faltan, 2, 'cada era pide los suyos');
  assert.ok(!requisitoEra(s, 0).opciones.includes('consejo'), 'los de otra facción no');
});

test('eras: el Hospital cura cerca y la Fundición saca más metal', () => {
  const s = game('liga', 'comuna'), pl = s.players[0]; pl.era = 3; pl.favorite = 'comida';
  const a = addUnit(s, 0, 'milicia', 24, 24), lejos = addUnit(s, 0, 'milicia', 40, 40), m = addUnit(s, 0, 'ariete', 25, 25); for (const u of [a, lejos, m]) { u.hp = 20; u.stance = 'quieta'; }
  addBuilding(s, 0, 'hospital', 20, 20, true); run(s, 10);
  assert.ok(a.hp > 30); assert.equal(lejos.hp, 20); assert.equal(m.hp, 20, 'a las máquinas no');
  const w = units(s, 0, 'trabajador')[0], antes = gatherMultiplier(s, w, 'metal', taskCounts(s)), comida = gatherMultiplier(s, w, 'comida', taskCounts(s));
  addBuilding(s, 0, 'fundicion', 20, 30, true);
  assert.ok(Math.abs(gatherMultiplier(s, w, 'metal', taskCounts(s)) / antes - 1.2) < 1e-9);
  assert.equal(gatherMultiplier(s, w, 'comida', taskCounts(s)), comida);
  assert.ok(whyNotBuild(s, 1, 'hospital'), 'antes de Industria no se puede');
});

test('tropa: cada escalón cambia nombre, vida, golpe y alcance de todas a la vez', () => {
  const s = game('talleres', 'comuna'), pl = s.players[0]; rico(s);
  const c = addBuilding(s, 0, 'cuartel', 4, 16, true), t = addBuilding(s, 0, 'taller', 4, 21, true), u = addUnit(s, 0, 'milicia', 20, 20), q = addUnit(s, 0, 'tirador', 21, 20), x = addUnit(s, 0, 'explorador', 22, 20);
  u.hp = UNITS.milicia.hp / 2; const alcance = rangeOf(s, q);
  assert.ok(whyNot(s, 0, c, 'upgrade', 'tropa2'), 'todavía es la primera era');
  pl.era = 4;
  assert.ok(whyNot(s, 0, t, 'upgrade', 'tropa2'), 'en el Taller no');
  assert.match(whyNot(s, 0, c, 'upgrade', 'tropa3')!, /Primero/);
  assert.ok(command(s, 0, { t: 'upgrade', id: 'tropa2' })); run(s, RULES.upgrades.tropa2.time + 1);
  assert.ok(Math.abs(vidaMax(s, u) - UNITS.milicia.hp * RULES.tropa.hp[1]) < 1e-9);
  assert.ok(Math.abs(u.hp / vidaMax(s, u) - 0.5) < 1e-9, 'conserva la parte de vida');
  assert.equal(rangeOf(s, q), alcance + RULES.tropa.alcance[1]);
  assert.equal(vidaMax(s, x), UNITS.explorador.hp, 'el Explorador no cambia');
  assert.equal(nombreDe('milicia', pl.upgrades), 'Infante'); assert.equal(nombreDe('milicia', s.players[1].upgrades), 'Milicia');
  assert.equal(addUnit(s, 0, 'milicia', 23, 20).hp, vidaMax(s, u), 'las nuevas ya salen así');
});

test('tropa: una unidad convencida pasa al escalón de su nuevo bando', () => {
  const s = game('hegemonia', 'talleres'); s.players[0].upgrades.push('tropa2', 'tropa3');
  const m = addUnit(s, 0, 'maestro', 30, 30), t = addUnit(s, 1, 'milicia', 33, 30); t.stance = 'quieta'; t.hp = UNITS.milicia.hp * 0.8;
  run(s, 6); assert.equal(t.owner, 0); assert.ok(m.hp > 0);
  assert.ok(Math.abs(t.hp / vidaMax(s, t) - 0.8) < 1e-6);
});

test('tropa propia: cada facción tiene la suya y nadie más la entrena', () => {
  for (const [i, civ] of CIV_IDS.entries()) {
    const t = CIVS[civ].tropa as UnitType, otra = CIV_IDS[(i + 1) % CIV_IDS.length], s = game(civ, otra); rico(s); rico(s, 1);
    for (const p of [0, 1]) s.players[p].era = 2;
    const c = addBuilding(s, 0, 'cuartel', 4, 16, true), d = addBuilding(s, 1, 'cuartel', 50, 40, true);
    assert.equal(UNITS[t].civ, civ); assert.equal(whyNot(s, 0, c, 'unit', t), null, t); assert.match(whyNot(s, 1, d, 'unit', t)!, /otra facción/);
    assert.equal(contra('lancero', t), UNITS[t].como === 'jinete' ? UNITS.lancero.vs.jinete : 1, 'el contra de siempre vale');
  }
});

test('tropa propia: la ventaja depende de cómo juega su facción', () => {
  let s = game('liga', 'comuna'); let u = addUnit(s, 0, 'escolta', 30, 30); assert.equal(golpePropio(s, u), 1); addUnit(s, 0, 'caravana', 32, 30); assert.ok(golpePropio(s, u) > 1 && aguantePropio(s, u) < 1);
  s = game('propiedad', 'comuna'); u = addUnit(s, 0, 'guardian', 40, 40); assert.equal(aguantePropio(s, u), 1); addBuilding(s, 0, 'deposito', 41, 41, true); assert.ok(aguantePropio(s, u) < 1);
  s = game('comuna', 'liga'); u = addUnit(s, 0, 'piquete', 30, 30); assert.equal(golpePropio(s, u), 1); for (let i = 0; i < 12; i++) addUnit(s, 0, 'piquete', 30 + (i % 4) * 0.5, 31); assert.ok(Math.abs(golpePropio(s, u) - 1.48) < 1e-9, 'con tope');
  s = game('vanguardia', 'liga'); u = addUnit(s, 0, 'avanzada', 30, 30); const v = speedOf(s, u); addBuilding(s, 0, 'puesto', 34, 30, true); assert.ok(pasoPropio(s, u) > 1 && speedOf(s, u) > v);
  s = game('hegemonia', 'liga'); const r = addUnit(s, 1, 'milicia', 30, 30); assert.ok(!desanimado(s, r)); const g = addUnit(s, 0, 'agitador', 33, 30); assert.ok(desanimado(s, r)); assert.ok(!desanimado(s, g));
  s = game('planificacion', 'liga'); const caro = unitCost(s, 0, 'brigada'); command(s, 0, { t: 'plan', meta: 'cosecha' }); s.players[0].stats.gathered += 1e4; run(s, 0.1);
  assert.ok(unitCost(s, 0, 'brigada').comida! < caro.comida!); run(s, CIVS.planificacion.brigadaDura + 1); assert.deepEqual(unitCost(s, 0, 'brigada'), caro);
  assert.ok(UNITS.mercenario.time < UNITS.milicia.time / 3);
});

test('una partida guardada con tres eras carga con cuatro', () => {
  const s = game('talleres', 'comuna'); s.players[0].era = 3; s.players[1].era = 2; const v = JSON.parse(serialize(s)); delete v.eras;
  const t = deserialize(JSON.stringify(v));
  assert.deepEqual(t.players.map((p) => p.era), [4, 2]); assert.deepEqual(t.players[0].upgrades, ['tropa2', 'tropa3'] as Upgrade[]);
  run(t, 20); assert.ok(units(t, 0).length >= 5);
  assert.deepEqual(deserialize(serialize(t)).players.map((p) => p.era), [4, 2], 'se convierte una sola vez'); assert.ok(DT > 0);
});

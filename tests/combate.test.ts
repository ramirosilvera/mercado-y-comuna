import { test } from 'node:test';
import assert from 'node:assert/strict';
import { command, whyNot } from '../src/sim/commands';
import { addUnit, createGame, deserialize, serialize } from '../src/sim/state';
import { step } from '../src/sim/step';
import type { UnitType } from '../src/sim/data';
import { buildings, game, run, units } from './util';

/** Duelo entre dos grupos de igual costo de población en el centro del mapa. */
function duel(a: UnitType, na: number, b: UnitType, nb: number) {
  const s = game();
  s.tiles.fill(0); s.amounts.fill(0);
  for (let i = 0; i < na; i++) addUnit(s, 0, a, 30.5, 28.5 + i * 0.8);
  for (let i = 0; i < nb; i++) addUnit(s, 1, b, 33.5, 28.5 + i * 0.8);
  command(s, 0, { t: 'amove', ids: units(s, 0, a).map((u) => u.id), x: 33.5, y: 30.5 });
  command(s, 1, { t: 'amove', ids: units(s, 1, b).map((u) => u.id), x: 30.5, y: 30.5 });
  run(s, 60);
  return { a: units(s, 0, a).length, b: units(s, 1, b).length };
}

test('cada contraunidad gana su duelo', () => {
  for (const [strong, weak] of [['lancero', 'jinete'], ['milicia', 'lancero'], ['tirador', 'milicia'], ['tirador', 'lancero'], ['jinete', 'tirador'], ['jinete', 'artilleria']] as const) {
    const r = duel(strong, 6, weak, 6);
    assert.ok(r.a > 0 && r.b === 0, `${strong} contra ${weak}: ${JSON.stringify(r)}`);
  }
});

test('la niebla oculta al rival hasta que se lo ve', () => {
  const s = game();
  const enemy = buildings(s, 1, 'sede')[0];
  assert.equal(Object.keys(s.players[0].seen).length, 0);
  const u = units(s, 0)[0];
  u.x = enemy.x - 3; u.y = enemy.y + 1;
  run(s, 1);
  assert.ok(s.players[0].seen[enemy.id]);
});

test('avanzar de era habilita unidades', () => {
  const s = game();
  const sede = buildings(s, 0, 'sede')[0];
  assert.match(whyNot(s, 0, sede, 'unit', 'tirador')!, /no se entrena/);
  s.players[0].res = { comida: 2000, materiales: 2000, metal: 2000, piedra: 0 };
  assert.ok(command(s, 0, { t: 'age' }));
  assert.ok(!command(s, 0, { t: 'age' }), 'no se puede encargar dos veces');
  run(s, 60);
  assert.equal(s.players[0].era, 2);
});

test('destruir la Sede termina la partida y rendirse también', () => {
  const s = game();
  buildings(s, 1, 'sede')[0].hp = 0;
  step(s);
  assert.equal(s.winner, 0);
  assert.equal(s.endReason, 'sede');
  const t = game();
  command(t, 0, { t: 'surrender' });
  assert.equal(t.winner, 1);
});

test('sin trabajadores ni comida, la Sede entrena uno gratis', () => {
  const s = game();
  s.ents = s.ents.filter((e) => !(e.kind === 'unit' && e.owner === 0));
  s.players[0].res = { comida: 0, materiales: 0, metal: 0, piedra: 0 };
  run(s, 30);
  assert.equal(units(s, 0, 'trabajador').length, 1);
});

test('bot contra bot termina antes de los 40 minutos, sin trabarse, y es repetible', () => {
  for (const seed of [11, 12]) {
    const make = () => createGame(seed, [{ civ: 'comuna', bot: 'dificil' }, { civ: 'vanguardia', bot: 'normal' }]);
    const s = make(), t = make();
    while (s.winner === null) step(s);
    assert.ok(s.tick <= 40 * 600);
    // Guardar a mitad de camino (con la memoria del bot) y seguir da el mismo final.
    for (let i = 0; i < 4000 && t.winner === null; i++) step(t);
    const u = deserialize(serialize(t));
    while (u.winner === null) step(u);
    assert.equal(serialize(u), serialize(s));
  }
});

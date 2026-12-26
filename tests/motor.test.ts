import { test } from 'node:test';
import assert from 'node:assert/strict';
import { command, resOfTile } from '../src/sim/commands';
import { nearestResource } from '../src/sim/civ';
import { BUILDINGS, SIZE } from '../src/sim/data';
import { generateMap, reachable } from '../src/sim/map';
import { canPlace, deserialize, serialize } from '../src/sim/state';
import { buildings, game, run, units } from './util';

test('el mapa es simétrico, repetible y con caminos entre bases', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const m = generateMap(seed);
    assert.deepEqual(m.tiles, [...m.tiles].reverse(), `simetría, semilla ${seed}`);
    assert.ok(reachable(m.tiles, m.starts[0], m.starts[1]), `camino, semilla ${seed}`);
    for (const f of m.ferias) assert.ok(reachable(m.tiles, m.starts[0], f), `feria, semilla ${seed}`);
    for (const t of [3, 4, 5]) assert.ok(m.tiles.filter((x) => x === t).length >= 10, `recurso ${t}, semilla ${seed}`);
  }
  assert.deepEqual(generateMap(5), generateMap(5));
});

test('un trabajador camina hasta el destino rodeando obstáculos', () => {
  const s = game();
  const u = units(s, 0)[0];
  command(s, 0, { t: 'move', ids: [u.id], x: 20.5, y: 20.5 });
  run(s, 20);
  assert.ok(Math.hypot(u.x - 20.5, u.y - 20.5) < 1.2, `quedó en ${u.x},${u.y}`);
  assert.equal(u.order.t, 'idle');
});

test('recolecta y entrega los tres recursos', () => {
  for (const res of ['comida', 'materiales', 'metal'] as const) {
    const s = game();
    const u = units(s, 0)[0];
    s.players[0].explored.fill(1);
    const tile = nearestResource(s, 0, u.x, u.y, res);
    assert.ok(tile >= 0);
    assert.ok(command(s, 0, { t: 'gather', ids: [u.id], x: tile % SIZE, y: (tile / SIZE) | 0 }));
    const before = s.players[0].res[res];
    run(s, 60);
    assert.ok(s.players[0].res[res] >= before + 10, `${res}: ${s.players[0].res[res] - before}`);
  }
});

test('construye una vivienda, sube la población y cobra el costo', () => {
  const s = game();
  const ids = units(s, 0).map((u) => u.id);
  const st = s.starts[0];
  let spot: [number, number] | null = null;
  for (let y = st.y - 3; y < st.y + 5 && !spot; y++) for (let x = st.x - 4; x < st.x + 6 && !spot; x++) if (canPlace(s, 0, 'vivienda', x, y)) spot = [x, y];
  assert.ok(spot);
  const before = s.players[0].res.materiales;
  assert.ok(command(s, 0, { t: 'build', ids, type: 'vivienda', x: spot![0], y: spot![1] }));
  assert.equal(s.players[0].res.materiales, before - BUILDINGS.vivienda.cost.materiales!);
  run(s, 40);
  const house = buildings(s, 0, 'vivienda')[0];
  assert.ok(house.done);
  assert.equal(house.hp, BUILDINGS.vivienda.hp);
});

test('entrena un trabajador y lo manda al punto de reunión', () => {
  const s = game();
  const sede = buildings(s, 0, 'sede')[0];
  command(s, 0, { t: 'rally', building: sede.id, x: 14.5, y: 14.5 });
  assert.ok(command(s, 0, { t: 'train', building: sede.id, unit: 'trabajador' }));
  run(s, 30);
  assert.equal(units(s, 0, 'trabajador').length, 6);
});

test('guardar y cargar da el mismo estado, y sigue igual', () => {
  const s = game();
  s.players[0].explored.fill(1);
  const [a, b] = units(s, 0);
  const tile = nearestResource(s, 0, a.x, a.y, 'materiales');
  assert.equal(resOfTile(s.tiles[tile]), 'materiales');
  command(s, 0, { t: 'gather', ids: [a.id], x: tile % SIZE, y: (tile / SIZE) | 0 });
  command(s, 0, { t: 'move', ids: [b.id], x: 30.5, y: 30.5 });
  command(s, 0, { t: 'train', building: buildings(s, 0, 'sede')[0].id, unit: 'trabajador' });
  run(s, 7.3);
  const loaded = deserialize(serialize(s));
  assert.deepEqual(loaded, s);
  run(s, 60);
  run(loaded, 60);
  assert.equal(serialize(loaded), serialize(s));
});

test('un obrero en la punta de la casilla contigua igual llega a construir', () => {
  const s = game();
  s.players[0].explored.fill(1);
  s.tiles.fill(0); s.amounts.fill(0);
  const u = units(s, 0)[0];
  assert.ok(command(s, 0, { t: 'build', ids: [u.id], type: 'cuartel', x: 8, y: 4 }));
  u.x = 11.2; u.y = 7.9; u.path = [];
  run(s, 45);
  assert.ok(buildings(s, 0, 'cuartel')[0].done);
});

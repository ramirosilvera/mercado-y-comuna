/** Los detalles que un jugador del género da por hechos. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { command } from '../src/sim/commands';
import { SIZE, UNITS } from '../src/sim/data';
import { addBuilding, addUnit, canPlace, deserialize, serialize } from '../src/sim/state';
import type { State } from '../src/sim/types';
import { buildings, game, run, units } from './util';

const rico = (s: State) => { for (const r of ['comida', 'materiales', 'metal', 'piedra'] as const) s.players[0].res[r] = 5000; };
const lugar = (s: State, tipo: 'vivienda' | 'granja', saltear = 0) => {
  const q = buildings(s, 0, 'sede')[0];
  for (let r = 4; r < 14; r++) for (let y = q.y - r; y <= q.y + r; y++) for (let x = q.x - r; x <= q.x + r; x++) if (canPlace(s, 0, tipo, x, y) && saltear-- <= 0) return { x, y };
  throw new Error('sin lugar');
};

test('órdenes en cadena: va a un punto y después al otro, y una orden común la corta', () => {
  const s = game(), u = units(s, 0, 'explorador')[0] ?? addUnit(s, 0, 'explorador', 20, 20), x0 = u.x, y0 = u.y;
  assert.ok(command(s, 0, { t: 'move', ids: [u.id], x: x0 + 3, y: y0 }));
  assert.ok(command(s, 0, { t: 'move', ids: [u.id], x: x0, y: y0, luego: true }));
  assert.equal(u.cola?.length, 1);
  let lejos = 0; for (let i = 0; i < 15; i++) { run(s, 1); lejos = Math.max(lejos, Math.hypot(u.x - x0, u.y - y0)); }
  assert.ok(lejos > 1.8, `llegó a ${lejos}`); assert.ok(Math.hypot(u.x - x0, u.y - y0) < 1.2); assert.equal(u.cola, undefined);
  command(s, 0, { t: 'move', ids: [u.id], x: x0 + 3, y: y0 }); command(s, 0, { t: 'move', ids: [u.id], x: x0, y: y0, luego: true }); command(s, 0, { t: 'stop', ids: [u.id] });
  assert.equal(u.cola, undefined);
});

test('un trabajador levanta dos obras en el orden encargado y después junta', () => {
  const s = game(); rico(s); const u = units(s, 0, 'trabajador')[0], a = lugar(s, 'vivienda'), id = [u.id];
  assert.ok(command(s, 0, { t: 'build', ids: id, type: 'vivienda', ...a }));
  const b = lugar(s, 'vivienda', 20); assert.ok(command(s, 0, { t: 'build', ids: id, type: 'vivienda', ...b, luego: true }));
  const t = s.tiles.findIndex((k) => k === 4); assert.ok(command(s, 0, { t: 'gather', ids: id, x: t % SIZE, y: (t / SIZE) | 0, luego: true }));
  const [p, q] = buildings(s, 0, 'vivienda'); assert.equal(u.order.t === 'build' && u.order.target, p.id);
  for (let i = 0; i < 200 && !p.done; i++) run(s, 1);
  assert.ok(p.done); assert.ok(!q.done);
  const vuelta = deserialize(serialize(s)); assert.equal(units(vuelta, 0).find((x) => x.id === u.id)!.cola?.length, u.cola?.length);
  for (let i = 0; i < 200 && !q.done; i++) run(s, 1);
  assert.ok(q.done); run(s, 2); assert.equal(u.order.t, 'gather');
});

test('el Explorador automático abre mapa y para cuando le dan otra orden', () => {
  const s = game(), u = units(s, 0, 'explorador')[0] ?? addUnit(s, 0, 'explorador', 20, 20), antes = s.players[0].explored.reduce((a, b) => a + b, 0);
  assert.ok(command(s, 0, { t: 'explora', ids: [u.id] })); run(s, 120);
  const ahora = s.players[0].explored.reduce((a, b) => a + b, 0); assert.ok(ahora > antes * 2, `${antes} → ${ahora}`);
  command(s, 0, { t: 'stop', ids: [u.id] }); assert.equal(u.order.t, 'idle');
  const w = units(s, 0, 'trabajador')[0]; assert.equal(command(s, 0, { t: 'explora', ids: [w.id] }), false);
});

test('el Explorador termina el mapa aunque haya lugares a los que no se llega', () => {
  const s = game('talleres', 'liga', 11), u = units(s, 0, 'explorador')[0] ?? addUnit(s, 0, 'explorador', 20, 20); u.hp = 1e6;
  command(s, 0, { t: 'explora', ids: [u.id] }); for (let i = 0; i < 1200 && u.order.t === 'explora'; i++) run(s, 1);
  assert.equal(u.order.t, 'move'); for (let i = 0; i < 90 && u.order.t === 'move'; i++) run(s, 1);
  const c = buildings(s, 0, 'sede')[0]; assert.ok(Math.hypot(u.x - c.x, u.y - c.y) < 7, 'vuelve a casa'); assert.ok(s.players[0].explored.reduce((a, b) => a + b, 0) > SIZE * SIZE * 0.75);
});

test('cancelar devuelve lo que se pagó, y se puede sacar uno del medio', () => {
  const s = game(); rico(s); const sede = buildings(s, 0, 'sede')[0], antes = s.players[0].res.comida;
  for (let i = 0; i < 3; i++) assert.ok(command(s, 0, { t: 'train', building: sede.id, unit: 'trabajador' }));
  sede.queue[1].pago = { comida: 17 }; const con3 = s.players[0].res.comida;
  assert.ok(command(s, 0, { t: 'cancel', building: sede.id, i: 1 })); assert.equal(sede.queue.length, 2); assert.equal(s.players[0].res.comida, con3 + 17);
  assert.equal(command(s, 0, { t: 'cancel', building: sede.id, i: 9 }), false); assert.equal(sede.queue.length, 2);
  command(s, 0, { t: 'cancel', building: sede.id }); command(s, 0, { t: 'cancel', building: sede.id });
  assert.equal(s.players[0].res.comida, antes - UNITS.trabajador.cost.comida! + 17);
});

test('demoler: lo propio sí; la Sede y lo ajeno no; despedir no devuelve nada', () => {
  const s = game('comuna'); rico(s); const v = addBuilding(s, 0, 'vivienda', lugar(s, 'vivienda').x, lugar(s, 'vivienda').y, true), sede = buildings(s, 0, 'sede')[0], otra = buildings(s, 1, 'sede')[0];
  assert.equal(command(s, 0, { t: 'demoler', ids: [sede.id, otra.id] }), false);
  const u = units(s, 0, 'trabajador')[0], res = { ...s.players[0].res };
  assert.ok(command(s, 0, { t: 'demoler', ids: [v.id, u.id] })); run(s, 0.1);
  assert.ok(!s.ents.includes(v) && !s.ents.includes(u)); assert.equal(s.winner, null);
  for (const r of ['materiales', 'metal'] as const) assert.ok(s.players[0].res[r] - res[r] < 1);
});

test('entregar: deja la carga y vuelve a lo suyo; sin carga no hace nada', () => {
  const s = game(), u = units(s, 0, 'trabajador')[0]; assert.equal(command(s, 0, { t: 'entrega', ids: [u.id] }), false);
  const t = s.tiles.findIndex((k, i) => k === 4 && Math.hypot((i % SIZE) - u.x, ((i / SIZE) | 0) - u.y) < 14); command(s, 0, { t: 'gather', ids: [u.id], x: t % SIZE, y: (t / SIZE) | 0 });
  for (let i = 0; i < 60 && u.carry < 2; i++) run(s, 0.5);
  const antes = s.players[0].res.materiales; assert.ok(command(s, 0, { t: 'entrega', ids: [u.id] })); for (let i = 0; i < 60 && u.returning; i++) run(s, 0.5);
  assert.ok(s.players[0].res.materiales > antes); assert.equal(u.order.t, 'gather');
});

test('sale uno solo del refugio y el resto se queda', () => {
  const s = game(), sede = buildings(s, 0, 'sede')[0], l = units(s, 0, 'trabajador').slice(0, 3); assert.ok(command(s, 0, { t: 'garrison', ids: l.map((u) => u.id), target: sede.id }));
  for (let i = 0; i < 30 && sede.inside.length < l.length; i++) run(s, 1);
  assert.equal(sede.inside.length, l.length); const u = sede.inside[1]; assert.ok(command(s, 0, { t: 'leave', building: sede.id, unit: u.id })); run(s, 1);
  assert.equal(sede.inside.length, l.length - 1); assert.ok(s.ents.includes(u));
});

test('la reunión sobre una granja libre da trabajo al que nace', () => {
  const s = game(); rico(s); const sede = buildings(s, 0, 'sede')[0], q = lugar(s, 'granja'), g = addBuilding(s, 0, 'granja', q.x, q.y, true);
  command(s, 0, { t: 'rally', building: sede.id, x: q.x + 0.5, y: q.y + 0.5 }); const antes = new Set(units(s, 0).map((u) => u.id)); command(s, 0, { t: 'train', building: sede.id, unit: 'trabajador' });
  for (let i = 0; i < 60 && sede.queue.length; i++) run(s, 1);
  const u = units(s, 0, 'trabajador').find((x) => !antes.has(x.id))!; assert.deepEqual(u.order, { t: 'farm', target: g.id }); assert.equal(g.farmer, u.id);
});

test('la reunión sobre una Torre mete adentro al que nace', () => {
  const s = game(); rico(s); const sede = buildings(s, 0, 'sede')[0], q = lugar(s, 'vivienda'), t = addBuilding(s, 0, 'torre', q.x, q.y, true);
  command(s, 0, { t: 'rally', building: sede.id, x: q.x + 1, y: q.y + 1 }); command(s, 0, { t: 'train', building: sede.id, unit: 'trabajador' });
  for (let i = 0; i < 90 && !t.inside.length; i++) run(s, 1);
  assert.equal(t.inside.length, 1);
});

/** Errores famosos del género, buscados en este motor. Cada prueba es uno que apareció (o que no debe aparecer). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUILDINGS, RESOURCES, SIZE, UNITS } from '../src/sim/data';
import { command, porCancelar } from '../src/sim/commands';
import { FREE, idx } from '../src/sim/map';
import { addBuilding, addUnit, createGame, deserialize, serialize } from '../src/sim/state';
import { step } from '../src/sim/step';
import type { Building, State, Unit } from '../src/sim/types';

const nuevo = () => {
  const s = createGame(5, [{ civ: 'talleres', bot: null }, { civ: 'comuna', bot: null }]);
  for (let y = 24; y < 40; y++) for (let x = 24; x < 40; x++) s.tiles[idx(x, y)] = FREE;
  for (const p of s.players) { p.explored.fill(1); p.res = { comida: 5000, materiales: 5000, metal: 5000, piedra: 5000 }; }
  return s;
};
const pasos = (s: State, n: number) => { for (let i = 0; i < n; i++) step(s); };
const cerco = (s: State, p: number, x0: number, y0: number, x1: number, y1: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || y === y0 || x === x1 || y === y1) addBuilding(s, p, 'muralla', x, y, true); };

test('nadie atraviesa una muralla: encerrado y mandado lejos, se queda adentro', () => {
  const s = nuevo(); cerco(s, 0, 28, 28, 33, 33);
  const u = addUnit(s, 0, 'milicia', 30.5, 30.5); command(s, 0, { t: 'move', ids: [u.id], x: 50, y: 50 }); pasos(s, 200);
  assert.ok(u.x > 29 && u.x < 33 && u.y > 29 && u.y < 33, `quedó en ${u.x}, ${u.y}`);
});

test('un cimiento sin empezar no encierra a nadie; empezado, sí tapa', () => {
  const s = nuevo(), w = addUnit(s, 0, 'trabajador', 25.5, 25.5), r = addUnit(s, 1, 'jinete', 30.5, 30.5);
  for (let y = 28; y <= 33; y++) for (let x = 28; x <= 33; x++) if (x === 28 || y === 28 || x === 33 || y === 33) addBuilding(s, 0, 'muralla', x, y, false);
  command(s, 1, { t: 'move', ids: [r.id], x: 38.5, y: 30.5 }); command(s, 0, { t: 'stop', ids: [w.id] }); pasos(s, 60);
  assert.ok(r.x > 34, 'el jinete sale caminando');
});

test('al quedar bajo una obra, sale por su borde y no salta otra muralla', () => {
  const s = nuevo(); for (let y = 24; y < 40; y++) addBuilding(s, 0, 'muralla', 31, y, true);
  const u = addUnit(s, 1, 'milicia', 30.9, 30.5); const b = addBuilding(s, 0, 'vivienda', 29, 30, false); b.progress = 0.1; pasos(s, 3);
  assert.ok(u.x < 31, `quedó de su lado (${u.x})`);
});

test('el mercado no fabrica recursos: ida y vuelta siempre se pierde', () => {
  for (const civ of ['talleres', 'liga'] as const) for (const n of [1, 5, 10, 20, 30]) for (const feria of [false, true]) {
    const s = createGame(5, [{ civ, bot: null }, { civ: 'comuna', bot: null }], { sucesos: true }); addBuilding(s, 0, 'mercado', 20, 20, true);
    if (feria) s.valle!.ahora = { que: 'feria', desde: 0, hasta: 9999, tiles: [], empezo: true, van: 0 };
    const r = s.players[0].res; r.comida = 10000; r.metal = 0;
    for (let i = 0; i < n; i++) command(s, 0, { t: 'market', sell: 'comida', buy: 'metal' });
    while (r.metal >= 100) command(s, 0, { t: 'market', sell: 'metal', buy: 'comida' });
    assert.ok(r.comida + r.metal < 10000, `${civ} con ${n} lotes${feria ? ' en feria' : ''}: ${Math.round(r.comida + r.metal)}`);
  }
});

test('el trabajador de emergencia es gratis y cancelarlo no regala comida', () => {
  const s = nuevo(); s.ents = s.ents.filter((e) => e.type !== 'trabajador'); s.players[0].res.comida = 0; pasos(s, 2);
  const sede = s.ents.find((e): e is Building => e.type === 'sede' && e.owner === 0)!; assert.equal(sede.queue.length, 1);
  command(s, 0, { t: 'cancel', building: sede.id }); assert.equal(s.players[0].res.comida, 0);
});

test('cancelar una obra devuelve solo lo que falta hacer', () => {
  const s = nuevo(), b = addBuilding(s, 0, 'cuartel', 28, 28, false), antes = s.players[0].res.materiales; b.progress = 0.75;
  const c = porCancelar(b); command(s, 0, { t: 'cancel', building: b.id });
  assert.equal(s.players[0].res.materiales, antes + c.materiales!); assert.ok(c.materiales! < BUILDINGS.cuartel.cost.materiales! * 0.3);
});

test('una granja abandonada se puede volver a trabajar, aunque el anterior siga vivo', () => {
  const s = nuevo(), g = addBuilding(s, 0, 'granja', 30, 30, true), [a, b] = [addUnit(s, 0, 'trabajador', 29.5, 29.5), addUnit(s, 0, 'trabajador', 29.5, 31.5)];
  command(s, 0, { t: 'work', ids: [a.id], target: g.id }); command(s, 0, { t: 'move', ids: [a.id], x: 36, y: 36 });
  command(s, 0, { t: 'work', ids: [b.id], target: g.id }); assert.deepEqual(b.order, { t: 'farm', target: g.id }); assert.equal(g.farmer, b.id);
});

test('perseguir no es ver en la niebla: si se pierde de vista, va adonde estaba', () => {
  const s = nuevo(), u = addUnit(s, 0, 'lancero', 25.5, 30.5), r = addUnit(s, 1, 'jinete', 29.5, 30.5); pasos(s, 1);
  command(s, 0, { t: 'attack', ids: [u.id], target: r.id }); r.x = 60.5; r.y = 60.5; r.order = { t: 'idle' }; r.path = [];
  s.players[0].visible.fill(0); pasos(s, 8); assert.notEqual(u.order.t, 'attack');
});

test('demoler con gente adentro: salen vivos, y lo encargado se devuelve', () => {
  const s = nuevo(), t = addBuilding(s, 0, 'cuartel', 30, 30, true); t.inside.push(addUnit(s, 0, 'milicia', 1, 1)); s.ents.pop();
  s.players[0].res.comida = 1000; const antes = { ...s.players[0].res }; assert.ok(command(s, 0, { t: 'train', building: t.id, unit: 'milicia' }));
  command(s, 0, { t: 'demoler', ids: [t.id] }); pasos(s, 1);
  assert.equal(s.ents.filter((e) => e.type === 'milicia').length, 1); assert.ok(Math.abs(s.players[0].res.comida - antes.comida) < 1);
});

test('refugio que falla en el camino: el trabajador vuelve a lo suyo', () => {
  const s = nuevo(); cerco(s, 1, 28, 28, 31, 31); const w = addUnit(s, 0, 'trabajador', 29.5, 29.5), torre = addBuilding(s, 0, 'torre', 36, 36, true);
  w.order = { t: 'garrison', target: torre.id }; w.needPath = true; w.resume = { t: 'build', target: 0 }; const antes = w.order; pasos(s, 40); assert.notEqual(w.order, antes); assert.ok(w.hp > 0);
});

test('órdenes con coordenadas imposibles: se rechazan sin romper nada', () => {
  const s = nuevo(), ids = s.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === 0).map((u) => u.id);
  for (const [x, y] of [[-1, 5], [SIZE, 5], [NaN, 5], [5, Infinity], [SIZE + 9, SIZE + 9]]) {
    for (const t of ['move', 'amove', 'patrol'] as const) assert.equal(command(s, 0, { t, ids, x, y }), false, `${t} ${x},${y}`);
    assert.equal(command(s, 0, { t: 'gather', ids, x, y }), false); assert.equal(command(s, 0, { t: 'build', ids, type: 'vivienda', x, y }), false);
    assert.equal(command(s, 0, { t: 'rally', building: s.ents.find((e) => e.type === 'sede' && e.owner === 0)!.id, x, y }), false);
  }
  for (const [x, y] of [[0, 0], [SIZE - 0.001, SIZE - 0.001], [0, SIZE - 0.001]]) command(s, 0, { t: 'move', ids, x, y });
  pasos(s, 30); for (const e of s.ents) if (e.kind === 'unit') assert.ok(e.x >= 0 && e.x < SIZE && e.y >= 0 && e.y < SIZE);
});

test('órdenes al azar: nada imposible, y guardar y cargar da la misma partida', () => {
  let r = 77; const az = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; }, al = <T,>(l: readonly T[]) => l[Math.floor(az() * l.length)];
  const s = createGame(9, [{ civ: 'hegemonia', bot: 'normal' }, { civ: 'demanda', bot: 'normal' }], { sucesos: true }); for (const p of s.players) { p.res = { comida: 3000, materiales: 3000, metal: 3000, piedra: 3000 }; p.era = 4; }
  let copia: State | null = null;
  for (let t = 0; t < 900; t++) {
    if (t < 800) { const p = al([0, 1]), m = s.ents.filter((e) => e.owner === p), ids = m.filter((e) => e.kind === 'unit' && az() < 0.3).map((e) => e.id), b = al(m.filter((e) => e.kind === 'building')).id, x = az() * SIZE, y = az() * SIZE, luego = az() < 0.3;
      command(s, p, al<any>([{ t: 'amove', ids, x, y, luego }, { t: 'garrison', ids, target: b, luego }, { t: 'leave', building: b }, { t: 'bell' }, { t: 'attack', ids, target: al(s.ents).id, luego }, { t: 'gather', ids, x: x | 0, y: y | 0, luego }, { t: 'work', ids, target: b }, { t: 'build', ids, type: al(Object.keys(BUILDINGS)), x: x | 0, y: y | 0, luego }, { t: 'train', building: b, unit: al(Object.keys(UNITS)) }, { t: 'cancel', building: b }, { t: 'wall', ids, x0: x | 0, y0: y | 0, x1: (x | 0) + 3, y1: y | 0 }]));
    } else copia ??= deserialize(serialize(s));
    step(s); if (copia) step(copia);
    const vistos = new Set<number>();
    for (const e of s.ents) { assert.ok(!vistos.has(e.id)); vistos.add(e.id); if (e.kind === 'building') { assert.ok(e.inside.length <= (BUILDINGS[e.type].hold ?? 0)); for (const u of e.inside) { assert.ok(!vistos.has(u.id)); vistos.add(u.id); assert.equal(u.owner, e.owner); } } else assert.ok(Number.isFinite(e.x + e.y + e.hp)); }
    for (const p of s.players) for (const q of RESOURCES) assert.ok(p.res[q] > -0.001);
  }
  assert.equal(serialize(copia!), serialize(s));
});

/** Los sellos del rey: parejos, se toman con tropa, dan metal y se pueden perder. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAPAS, SIZE, type MapKind } from '../src/sim/data';
import { colocarSellos, SELLO } from '../src/sim/sellos';
import { addUnit, canPlace, createGame, deserialize, serialize } from '../src/sim/state';
import { events, step } from '../src/sim/step';
import type { State } from '../src/sim/types';

const nuevo = (kind?: MapKind, seed = 5) => { const s = createGame(seed, [{ civ: 'talleres', bot: null }, { civ: 'comuna', bot: null }], { sellos: true, kind }); for (const p of s.players) p.explored.fill(1); return s; };
const pasos = (s: State, n: number) => { for (let i = 0; i < n; i++) step(s); };

test('en todos los mapas hay tres, a la misma distancia de los dos', () => {
  for (const kind of Object.keys(MAPAS) as MapKind[]) for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = nuevo(kind, seed), l = s.sellos!, d = (p: number) => l.map((q) => Math.hypot(q.x - s.starts[p].x - 0.5, q.y - s.starts[p].y - 0.5)).sort((a, b) => a - b);
    assert.equal(l.length, 3, `${kind} ${seed}`); const a = d(0), b = d(1); a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < 1.6, `${kind} ${seed}: ${a} / ${b}`));
    assert.ok(Math.min(...a) > 12, `${kind} ${seed}: uno quedó pegado a una base`); assert.deepEqual(colocarSellos(s), l);
  }
});
test('lo toma la tropa, no un trabajador, y da metal mientras es suyo', () => {
  const s = nuevo(), q = s.sellos![0]; const t = addUnit(s, 0, 'trabajador', q.x, q.y); pasos(s, 120); assert.equal(q.de, -1); t.hp = 0;
  addUnit(s, 0, 'milicia', q.x + 1, q.y); pasos(s, SELLO.toma * 10 - 10); assert.equal(q.de, -1); pasos(s, 20); assert.equal(q.de, 0);
  const m = s.players[0].stats.sellos ?? 0; pasos(s, 600); const dio = s.players[0].stats.sellos! - m; assert.ok(Math.abs(dio - SELLO.metal * 60) < 0.3, `dio ${dio}, de ${q.de}`);
});
test('en disputa no cambia; si el dueño se va, el rival se lo saca', () => {
  const s = nuevo(), q = s.sellos![0]; q.de = 0; const a = addUnit(s, 0, 'lancero', q.x, q.y), b = addUnit(s, 1, 'lancero', q.x + 1, q.y);
  a.hp = b.hp = 1e6; pasos(s, 200); assert.equal(q.de, 0); a.x = 2.5; a.y = 2.5; a.order = { t: 'idle' }; a.path = []; b.order = { t: 'idle' }; b.x = q.x; b.y = q.y;
  let ev = ''; for (let i = 0; i < 110; i++) { step(s); for (const e of events) if (e.t === 'sello') ev += `${e.que}${e.p} `; } assert.equal(q.de, 1); assert.equal(ev, 'pierde0 toma1 ');
});
test('no se puede construir encima, y se guarda', () => {
  const s = nuevo(), q = s.sellos![0], x = Math.floor(q.x), y = Math.floor(q.y); assert.equal(canPlace(s, 0, 'torre', x, y), false); q.de = 1; q.va = 0.4; q.quien = 0;
  assert.deepEqual(deserialize(serialize(s))!.sellos, s.sellos); assert.ok(SIZE > 0);
});
test('los bots salen a buscarlos', () => {
  const s = createGame(8, [{ civ: 'talleres', bot: 'normal' }, { civ: 'comuna', bot: 'normal' }], { sellos: true }); let t = 0; for (let i = 0; i < 9000 && s.winner === null; i++) { step(s); if (s.sellos!.some((q) => q.de >= 0)) { t = i; break; } } assert.ok(t > 0, 'nadie tomó ninguno en 15 minutos');
});

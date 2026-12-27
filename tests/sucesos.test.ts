/** Los sucesos del Valle: repetibles, simétricos, avisados y sin dejar a nadie encerrado. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPAS, SIZE, UNITS, type MapKind } from '../src/sim/data';
import { reachable, WATER, WOOD } from '../src/sim/map';
import { createGame, deserialize, updateFog } from '../src/sim/state';
import { events, step } from '../src/sim/step';
import { marketGain } from '../src/sim/commands';
import { nuevoValle, pasa, SUCESOS } from '../src/sim/sucesos';
import { FRASES } from '../src/audio/turnos';
import type { State, SucesoId } from '../src/sim/types';

const quieta = (kind: MapKind, seed: number, sucesos = true) => createGame(seed, [{ civ: 'talleres', bot: null }, { civ: 'comuna', bot: null }], { kind, sucesos });
const TODOS: SucesoId[] = ['feria', 'cosecha', 'incendio', 'crecida', 'niebla', 'hallazgo'];
/** Avanza hasta que el suceso `que` esté pasando. */
function hasta(s: State, que: SucesoId) { const i = MAPAS[s.kind].sucesos!.indexOf(que); assert.ok(i >= 0); s.valle!.n = i; s.valle!.prox = 10; for (let k = 0; k < 400 && !pasa(s, que); k++) step(s); assert.ok(pasa(s, que), `${que} en ${s.kind}`); }

test('cada mapa tiene sucesos y todos se usan; cada uno tiene su voz de aviso y de comienzo', () => {
  const usados = new Set(Object.values(MAPAS).flatMap((m) => m.sucesos ?? [])); assert.deepEqual([...usados].sort(), [...TODOS].sort());
  for (const m of Object.values(MAPAS)) assert.ok(m.sucesos!.length >= 2, m.nombre);
  for (const q of TODOS) { assert.ok(FRASES[`valle-${q}`]); assert.ok(FRASES[`valle-${q}-aviso`]); assert.ok(SUCESOS[q].que.length > 20); }
});

test('en los trece mapas pasan solos, se avisan 30 segundos antes, son simétricos y nadie queda encerrado', () => {
  for (const kind of Object.keys(MAPAS) as MapKind[]) for (const seed of [3, 11]) {
    const s = quieta(kind, seed); s.ents = s.ents.filter((e) => e.kind === 'building'); const vistos: SucesoId[] = []; let aviso = 0; const igual = () => s.tiles.every((t, i) => t === s.tiles[SIZE * SIZE - 1 - i]);
    for (let k = 0; k < 9200; k++) {
      step(s);
      for (const e of events) if (e.t === 'valle') {
        if (e.fase === 'aviso') aviso = s.tick;
        if (e.fase === 'empieza') { assert.equal(s.tick - aviso, 300); vistos.push(e.que); assert.ok(reachable(s.tiles.map((t, i) => (Math.hypot(i % SIZE - s.starts[0].x, ((i / SIZE) | 0) - s.starts[0].y) < 3 || Math.hypot(i % SIZE - s.starts[1].x, ((i / SIZE) | 0) - s.starts[1].y) < 3 ? 0 : t)), s.starts[0], s.starts[1]), `${kind} ${e.que}`); }
        if (e.fase === 'termina') assert.ok(igual(), `${kind} ${e.que}`);
      }
      if (k % 50 === 0) assert.ok(igual(), `${kind} al paso ${s.tick}`);
    }
    assert.ok(vistos.length >= 2, `${kind}: ${vistos}`);
    assert.ok(MAPAS[kind].sucesos!.every((q) => vistos.includes(q) || vistos.length < MAPAS[kind].sucesos!.length), `${kind} (${seed}): pasó ${vistos}`);
  }
});

test('la crecida se retira, el incendio abre el monte y la niebla acorta la vista', () => {
  const r = quieta('rios', 5), agua = r.tiles.filter((t) => t === WATER).length; hasta(r, 'crecida');
  assert.ok(r.tiles.filter((t) => t === WATER).length > agua); for (let k = 0; k < 760; k++) step(r); assert.equal(r.tiles.filter((t) => t === WATER).length, agua);
  const b = quieta('bosque', 5), monte = b.tiles.filter((t) => t === WOOD).length; hasta(b, 'incendio'); for (let k = 0; k < 230; k++) step(b); assert.ok(monte - b.tiles.filter((t) => t === WOOD).length >= 10);
  const n = quieta('plaza', 5), ve = () => n.players[0].visible.reduce((a, x) => a + x, 0), antes = ve(); hasta(n, 'niebla'); updateFog(n); assert.ok(ve() < antes * 0.7); assert.ok(UNITS.explorador.sight > 5);
});

test('la feria abarata el cambio sin que ir y volver dé ganancia', () => {
  const s = quieta('camino', 5), antes = marketGain(s, 0, 'comida', 'metal'); hasta(s, 'feria'); const ahora = marketGain(s, 0, 'comida', 'metal');
  assert.ok(ahora > antes); assert.ok(ahora <= 100);
});

test('apagados no pasa nada; una partida guardada en pleno suceso sigue igual', () => {
  const s = quieta('rios', 7, false); assert.equal(s.valle, undefined); for (let k = 0; k < 3700; k++) { step(s); assert.ok(!events.some((e) => e.t === 'valle')); }
  const a = quieta('rios', 7); hasta(a, 'crecida'); const b = deserialize(JSON.stringify(a)); for (let k = 0; k < 900; k++) { step(a); step(b); } assert.deepEqual(b.tiles, a.tiles); assert.deepEqual(b.valle, a.valle);
  assert.deepEqual(nuevoValle(), { n: 0, prox: SUCESOS.primero * 10 });
});

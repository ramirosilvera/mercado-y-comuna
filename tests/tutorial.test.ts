import { test } from 'node:test';
import assert from 'node:assert/strict';
import { command } from '../src/sim/commands';
import { nearestResource } from '../src/sim/civ';
import { addUnit, canPlace, entityVisible } from '../src/sim/state';
import { porRecuadro } from '../src/seleccion';
import type { BuildingType } from '../src/sim/data';
import { step } from '../src/sim/step';
import type { State } from '../src/sim/types';
import { createTutorial, STEPS } from '../src/tutorial';
import { buildings, run, units } from './util';

function build(s: State, type: BuildingType) {
  const st = s.starts[0];
  for (let y = st.y - 6; y < st.y + 8; y++) for (let x = st.x - 6; x < st.x + 8; x++) {
    if (canPlace(s, 0, type, x, y) && command(s, 0, { t: 'build', ids: units(s, 0, 'trabajador').map((u) => u.id), type, x, y })) return;
  }
  assert.fail(`sin lugar para ${type}`);
}

test('el tutorial se puede completar paso por paso', () => {
  const s = createTutorial();
  const ctx = { panned: 0, selection: new Set<number>(), grupos: new Map() };
  const actions: (() => void)[] = [
    () => { ctx.panned = 200; },
    () => { ctx.selection = new Set([units(s, 0)[0].id]); },
    () => {
      const u = units(s, 0)[0];
      const t = nearestResource(s, 0, u.x, u.y, 'materiales');
      command(s, 0, { t: 'gather', ids: units(s, 0).map((w) => w.id), x: t % 64, y: (t / 64) | 0 });
      run(s, 40);
    },
    () => { build(s, 'vivienda'); run(s, 60); },
    () => { build(s, 'cuartel'); run(s, 60); },
    () => {
      const b = buildings(s, 0, 'cuartel')[0];
      for (let i = 0; i < 2; i++) assert.ok(command(s, 0, { t: 'train', building: b.id, unit: 'lancero' }));
      run(s, 60);
    },
    () => {
      run(s, 120);
      assert.ok(!STEPS[6].done(s, ctx), 'el jinete no muere solo: hay tiempo de leer el paso');
      assert.ok(entityVisible(s.players[0], units(s, 1, 'jinete')[0]), 'el jinete se ve: no lo tapa la niebla');
      command(s, 0, { t: 'attack', ids: units(s, 0, 'lancero').map((u) => u.id), target: units(s, 1, 'jinete')[0].id });
      run(s, 40);
    },
    () => { const st = s.starts[0]; assert.ok(command(s, 0, { t: 'wall', ids: units(s, 0).filter((u) => u.type === 'trabajador').map((w) => w.id), x0: st.x - 3, y0: st.y + 5, x1: st.x + 3, y1: st.y + 5 })); },
  ];
  actions.forEach((act, i) => {
    STEPS[i].enter?.(s);
    act();
    assert.ok(STEPS[i].done(s, ctx), `paso ${i + 1}`);
  });
});

test('el recuadro sobre los trabajadores iniciales no elige solo al Explorador', () => {
  const s = createTutorial();
  assert.deepEqual(porRecuadro(units(s, 0)).map((u) => u.type), Array(units(s, 0, 'trabajador').length).fill('trabajador'));
  const lancero = addUnit(s, 0, 'lancero', s.starts[0].x + 2, s.starts[0].y + 2);
  assert.ok(porRecuadro(units(s, 0)).includes(lancero) && porRecuadro(units(s, 0)).every((u) => u.type !== 'trabajador'), 'con tropas, gana la tropa');
});

test('tocar al costado del Jinete también termina en pelea', () => {
  const s = createTutorial(), ctx = { panned: 0, selection: new Set<number>(), grupos: new Map<number, number[]>() }, st = s.starts[0];
  const l = [addUnit(s, 0, 'lancero', st.x + 4, st.y - 1.5), addUnit(s, 0, 'lancero', st.x + 4.6, st.y - 1.5)];
  STEPS[6].enter!(s);
  const pasa = (seg: number) => { for (let i = 0; i < seg * 10; i++) { step(s); if (STEPS[6].done(s, ctx)) return true; } return false; };
  assert.ok(!pasa(30), 'sin órdenes, espera');
  const j = s.ents.find((e) => e.owner === 1 && e.type === 'jinete')!;
  assert.ok(command(s, 0, { t: 'move', ids: l.map((u) => u.id), x: j.x - 1.6, y: j.y - 0.6 }));
  assert.ok(pasa(60), 'llegan al lado y pelean solos');
});

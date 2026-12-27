import test from 'node:test';
import assert from 'node:assert/strict';
import { command } from '../src/sim/commands';
import { UNITS, type UnitType } from '../src/sim/data';
import { addUnit, createGame } from '../src/sim/state';
import { step } from '../src/sim/step';
import type { Unit } from '../src/sim/types';

const campo = () => {
  const s = createGame(5, [{ civ: 'talleres', bot: null }, { civ: 'comuna', bot: null }], { reglas: 'conquista' });
  s.tiles.fill(0); s.ents = s.ents.filter((e) => e.type === 'sede');
  return s;
};
const vale = (t: UnitType) => Object.values(UNITS[t].cost).reduce((a, n) => a + n, 0);
/** Pelean dos bandos que costaron lo mismo; devuelve qué parte de su vida le queda a cada uno. */
function pelea(a: UnitType, b: UnitType, plata = 800, gira = false) {
  const s = campo(), m = s.size / 2, bandos = [a, b].map((t, p) => {
    const n = Math.round(plata / vale(t)), l: Unit[] = [];
    for (let i = 0; i < n; i++) l.push(addUnit(s, gira ? 1 - p : p, t, m + (p ? 7 : -7) + (p ? 1 : -1) * Math.floor(i / 5), m - 2 + (i % 5)));
    return l;
  });
  bandos.forEach((l, p) => command(s, gira ? 1 - p : p, { t: 'amove', ids: l.map((u) => u.id), x: m + (p ? -6 : 6), y: m, f: 'cuadro' }));
  const queda = (l: Unit[]) => l.reduce((n, u) => n + Math.max(0, u.hp), 0) / l.reduce((n, u) => n + UNITS[u.type].hp, 0);
  for (let i = 0; i < 900 && queda(bandos[0]) > 0 && queda(bandos[1]) > 0; i++) step(s);
  return bandos.map(queda);
}

for (const [gana, pierde] of [['lancero', 'jinete'], ['jinete', 'tirador'], ['tirador', 'milicia'], ['tirador', 'lancero'], ['milicia', 'lancero']] as [UnitType, UnitType][]) {
  test(`${gana} le gana a ${pierde} con la misma plata`, () => {
    for (const plata of [600, 900]) for (const gira of [false, true]) {
      const [a, b] = pelea(gana, pierde, plata, gira);
      assert.ok(a > 0 && b === 0, `${plata}: ${gana} ${a.toFixed(2)}, ${pierde} ${b.toFixed(2)}`);
    }
  });
}

test('las tropas no se apilan ni al marchar ni al pelear', () => {
  const s = campo(), m = s.size / 2, l: Unit[] = [];
  for (let p = 0; p < 2; p++) for (let i = 0; i < 20; i++) l.push(addUnit(s, p, i % 3 ? 'milicia' : 'lancero', m + (p ? 8 : -8) + (i % 4), m - 2 + (i >> 2)));
  for (let p = 0; p < 2; p++) command(s, p, { t: 'amove', ids: l.filter((u) => u.owner === p).map((u) => u.id), x: m, y: m, f: 'cuadro' });
  let mal = 0, pares = 0;
  for (let i = 0; i < 120; i++) {
    step(s); if (i < 40) continue;
    const v = l.filter((u) => u.hp > 0);
    for (let a = 0; a < v.length; a++) for (let b = a + 1; b < v.length; b++) { const d = Math.hypot(v[a].x - v[b].x, v[a].y - v[b].y); if (d < 1) { pares++; if (d < 0.42) mal++; } }
  }
  assert.ok(mal / pares < 0.06, `${mal} de ${pares} pares encimados`);
});

test('una flecha se esquiva caminando de costado y no estando quieto', () => {
  const dano = (camina: boolean) => {
    const s = campo(), m = s.size / 2, t = addUnit(s, 0, 'tirador', m, m), b = addUnit(s, 1, 'jinete', m - 6, m + 3.8);
    b.stance = 'quieta'; if (!camina) b.x = m; let tiros = 0;
    for (let i = 0; i < 200; i++) { b.hp = 110; if (camina && i % 40 === 0) command(s, 1, { t: 'move', ids: [b.id], x: m + (i % 80 ? -6 : 6), y: m + 3.8 }); command(s, 0, { t: 'attack', ids: [t.id], target: b.id }); step(s); if (b.hp < 110) tiros++; }
    return tiros;
  };
  const quieto = dano(false), va = dano(true);
  assert.ok(quieto >= 12, `quieto recibe ${quieto}`); assert.ok(va < quieto, `caminando recibe ${va}, quieto ${quieto}`);
});

test('el Jinete que llega corriendo pega más, y un Lancero quieto lo frena', () => {
  const primero = (contra: UnitType, desde: number) => {
    const s = campo(), m = s.size / 2, j = addUnit(s, 0, 'jinete', m - desde, m), b = addUnit(s, 1, contra, m, m); b.stance = 'quieta';
    command(s, 0, { t: 'attack', ids: [j.id], target: b.id });
    for (let i = 0; i < 100 && b.hp === UNITS[contra].hp; i++) { step(s); if (contra !== 'lancero') b.cd = 9; else b.cd = Math.max(b.cd, 0.2); }
    return { golpe: UNITS[contra].hp - b.hp, vuelto: UNITS.jinete.hp - j.hp };
  };
  assert.ok(primero('milicia', 8).golpe > primero('milicia', 1.5).golpe * 1.5);
  const f = primero('lancero', 8); assert.ok(f.golpe <= UNITS.jinete.dmg && f.vuelto > 10, JSON.stringify(f));
});

test('guardar con tiros en el aire y seguir da lo mismo', () => {
  const s = campo(), m = s.size / 2; for (let i = 0; i < 6; i++) { addUnit(s, 0, 'tirador', m - 3, m + i); addUnit(s, 1, 'jinete', m + 3, m + i); }
  for (let i = 0; i < 100 && !s.tiros?.length; i++) step(s);
  assert.ok(s.tiros?.length);
  const c = JSON.parse(JSON.stringify(s)); for (let i = 0; i < 60; i++) { step(s); } for (let i = 0; i < 60; i++) step(c);
  assert.equal(JSON.stringify(c), JSON.stringify(s));
});

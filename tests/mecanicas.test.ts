import { test } from 'node:test';
import assert from 'node:assert/strict';
import { command, formation, marketGain, upgradeCost, wallLine } from '../src/sim/commands';
import { bloqueDe, BUILDINGS, CIV_IDS, CIVS, MAPAS, RULES, SIZE, UNITS, useSize, type BuildingType, type CivId, type MapKind, type Res } from '../src/sim/data';
import { gatherMultiplier, taskCounts } from '../src/sim/civ';
import { delSuelo } from '../src/sim/rasgos';
import { findPath } from '../src/sim/path';
import { reachable } from '../src/sim/map';
import { addBuilding, addUnit, blockedGrid, createGame, deserialize, popUsed, serialize } from '../src/sim/state';
import { rangeOf, speedOf, step } from '../src/sim/step';
import type { State } from '../src/sim/types';
import { buildings, game, run, units } from './util';

const vacio = (): State => { const s = game(); s.tiles.fill(0); s.amounts.fill(0); s.players.forEach((p) => { p.explored.fill(1); p.res = { comida: 2000, materiales: 2000, metal: 2000, piedra: 2000 }; }); return s; };

test('piedra: se recolecta y paga murallas y torres', () => {
  const s = game();
  s.players[0].explored.fill(1);
  const i = s.tiles.indexOf(6);
  assert.ok(i >= 0, 'el mapa tiene piedra');
  const w = units(s, 0, 'trabajador'), antes = s.players[0].res.piedra;
  assert.ok(command(s, 0, { t: 'gather', ids: w.map((u) => u.id), x: i % s.size, y: Math.floor(i / s.size) }));
  run(s, 60);
  assert.ok(s.players[0].res.piedra > antes + 10);
  assert.ok(BUILDINGS.torre.cost.piedra! > 0 && BUILDINGS.muralla.cost.piedra! > 0);
});

test('muralla: se traza cerrada, corta el paso y la puerta solo deja pasar al dueño', () => {
  const linea = wallLine(3, 4, 9, 7);
  for (let i = 1; i < linea.length; i++) assert.equal(Math.abs(linea[i].x - linea[i - 1].x) + Math.abs(linea[i].y - linea[i - 1].y), 1, 'sin huecos en diagonal');
  const s = vacio();
  const w = units(s, 0, 'trabajador').map((u) => u.id), piedra = s.players[0].res.piedra;
  assert.ok(command(s, 0, { t: 'wall', ids: w, x0: 15, y0: 5, x1: 15, y1: 14 }));
  assert.equal(buildings(s, 0, 'muralla').length, 10);
  assert.equal(s.players[0].res.piedra, piedra - 10 * BUILDINGS.muralla.cost.piedra!);
  run(s, 60);
  assert.ok(buildings(s, 0, 'muralla').every((b) => b.done), 'los trabajadores siguen solos con el próximo tramo');
  assert.ok(command(s, 0, { t: 'build', ids: w, type: 'puerta', x: 15, y: 9 }), 'la puerta reemplaza un tramo');
  assert.equal(buildings(s, 0, 'muralla').length, 9);
  run(s, 30);
  const meta = { x0: 17, y0: 9, x1: 17, y1: 9 };
  assert.ok(findPath(blockedGrid(s, 0), 13, 9, meta).length < 6, 'el dueño pasa por la puerta');
  assert.ok(findPath(blockedGrid(s, 1), 13, 9, meta).length > 6, 'el rival tiene que rodear');
});

test('tropa encerrada: derriba la muralla que le corta el paso', () => {
  const s = vacio();
  for (const [x, y] of [...wallLine(28, 28, 36, 28), ...wallLine(28, 36, 36, 36), ...wallLine(28, 29, 28, 35), ...wallLine(36, 29, 36, 35)].map((q) => [q.x, q.y])) addBuilding(s, 1, 'muralla', x, y, true);
  const m = [0, 1, 2, 3].map((i) => addUnit(s, 0, 'milicia', 31.5 + i * 0.6, 32.5));
  command(s, 0, { t: 'amove', ids: m.map((u) => u.id), x: 32.5, y: 45.5 });
  run(s, 120);
  assert.ok(buildings(s, 1, 'muralla').length < 32, 'rompió un tramo');
  assert.ok(m.some((u) => u.y > 37), 'salió');
});

test('guarnecer: refugia, cura, suma disparos y al salir retoman la tarea', () => {
  const s = vacio();
  s.tiles[8 * 64 + 14] = 4; s.amounts[8 * 64 + 14] = 500;
  const w = units(s, 0, 'trabajador'), sede = buildings(s, 0, 'sede')[0], pob = popUsed(s, 0);
  command(s, 0, { t: 'gather', ids: w.map((u) => u.id), x: 14, y: 8 });
  run(s, 5); w[0].hp = 5;
  assert.ok(command(s, 0, { t: 'bell' }));
  run(s, 15);
  assert.equal(sede.inside.length, w.length); assert.equal(units(s, 0, 'trabajador').length, 0);
  assert.equal(popUsed(s, 0), pob, 'los refugiados siguen contando');
  assert.ok(sede.inside.every((u) => u.hp > 20), 'se curan');
  assert.ok(command(s, 0, { t: 'bell' }), 'la segunda campanada los saca');
  run(s, 5);
  assert.equal(units(s, 0, 'trabajador').length, w.length);
  assert.ok(units(s, 0, 'trabajador').every((u) => u.order.t === 'gather'), 'vuelven a trabajar');
  // Una torre llena pega más.
  const daño = (dentro: number) => {
    const q = vacio(), torre = addBuilding(q, 0, 'torre', 30, 30, true);
    const t = Array.from({ length: dentro }, (_, i) => addUnit(q, 0, 'tirador', 29.5, 29.5 + i * 0.3));
    if (dentro) command(q, 0, { t: 'garrison', ids: t.map((u) => u.id), target: torre.id });
    run(q, 4); assert.equal(torre.inside.length, dentro);
    const e = addUnit(q, 1, 'ariete', 33.5, 30.5); e.type = 'milicia'; e.hp = 5000;
    run(q, 10); return 5000 - e.hp;
  };
  assert.ok(daño(4) > daño(0) * 1.7);
});

test('si cae el refugio, salen los de adentro', () => {
  const s = vacio(), t = addBuilding(s, 0, 'torre', 30, 30, true), u = addUnit(s, 0, 'milicia', 29.5, 30.5);
  command(s, 0, { t: 'garrison', ids: [u.id], target: t.id }); run(s, 3);
  assert.equal(t.inside.length, 1);
  t.hp = 0; run(s, 1);
  assert.equal(units(s, 0, 'milicia').length, 1);
});

test('más constructores terminan antes, con rendimiento decreciente', () => {
  const tiempo = (n: number) => {
    const s = vacio(), w = units(s, 0, 'trabajador').slice(0, n);
    w.forEach((u, i) => { u.x = 13.5; u.y = 13.5 + i * 0.5; });
    command(s, 0, { t: 'build', ids: w.map((u) => u.id), type: 'cuartel', x: 15, y: 13 });
    let t = 0; while (!buildings(s, 0, 'cuartel')[0].done && t < 2000) { step(s); t++; }
    return t;
  };
  const uno = tiempo(1), tres = tiempo(3);
  assert.ok(tres < uno * 0.62 && tres > uno * 0.33, `${uno} contra ${tres}`);
});

test('ariete: solo ataca edificios y aguanta flechas', () => {
  const s = vacio(), a = addUnit(s, 0, 'ariete', 30.5, 30.5), e = addUnit(s, 1, 'trabajador', 31.5, 30.5);
  assert.equal(command(s, 0, { t: 'attack', ids: [a.id], target: e.id }), false);
  const casa = addBuilding(s, 1, 'vivienda', 33, 30, true);
  run(s, 25);
  assert.ok(casa.hp < BUILDINGS.vivienda.hp * 0.8 || !s.ents.includes(casa));
  const q = vacio(), r = addUnit(q, 0, 'ariete', 30.5, 30.5), f = addUnit(q, 1, 'tirador', 33.5, 30.5);
  command(q, 1, { t: 'attack', ids: [f.id], target: r.id }); run(q, 20);
  assert.ok(r.hp > UNITS.ariete.hp * 0.75);
});

test('sanitario: cura solo y por orden', () => {
  const s = vacio(), m = addUnit(s, 0, 'milicia', 30.5, 30.5), c = addUnit(s, 0, 'sanitario', 32.5, 30.5);
  m.hp = 20; run(s, 12);
  assert.ok(m.hp > 60, String(m.hp));
  m.hp = 20; c.stance = 'quieta';
  assert.ok(command(s, 0, { t: 'heal', ids: [c.id], target: m.id })); run(s, 12);
  assert.ok(m.hp > 60);
});

test('explorador ve más lejos y corre más que nadie', () => {
  for (const [k, u] of Object.entries(UNITS)) if (k !== 'explorador') assert.ok(UNITS.explorador.sight > u.sight && UNITS.explorador.speed > u.speed);
  assert.equal(units(game(), 0, 'explorador').length, 1, 'cada bando arranca con uno');
});

test('mercado: cambia recursos, mueve los precios y se recupera', () => {
  const s = vacio();
  assert.equal(command(s, 0, { t: 'market', sell: 'comida', buy: 'metal' }), false, 'sin mercado no hay cambio');
  addBuilding(s, 0, 'mercado', 20, 20, true);
  const g = marketGain(s, 0, 'comida', 'metal'), antes = { ...s.players[0].res };
  assert.ok(command(s, 0, { t: 'market', sell: 'comida', buy: 'metal' }));
  assert.equal(s.players[0].res.comida, antes.comida - RULES.market.lot); assert.equal(s.players[0].res.metal, antes.metal + g);
  assert.ok(g < RULES.market.lot, 'cobra comisión');
  assert.ok(marketGain(s, 0, 'comida', 'metal') < g, 'cada vez rinde menos');
  const p = s.market.comida; run(s, 60); assert.ok(s.market.comida > p);
});

test('patrulla: va y viene, y ataca lo que encuentra', () => {
  const s = vacio(), u = addUnit(s, 0, 'milicia', 25.5, 30.5);
  assert.ok(command(s, 0, { t: 'patrol', ids: [u.id], x: 31.5, y: 30.5 }));
  let min = 99, max = 0;
  for (let i = 0; i < 300; i++) { step(s); min = Math.min(min, u.x); if (i > 80) max = Math.max(max, u.x); }
  assert.ok(max > 30 && min < 26.5 && u.order.t === 'patrol', `${min} ${max} ${JSON.stringify(u.order)}`);
  const e = addUnit(s, 1, 'trabajador', 28.5, 31.5); run(s, 15);
  assert.ok(!s.ents.includes(e)); assert.equal(u.order.t, 'patrol', 'sigue patrullando');
});

test('actitud: quieta no persigue, defensiva vuelve, agresiva sigue', () => {
  const lejos = (stance: 'quieta' | 'defensiva' | 'agresiva') => {
    const s = vacio(), u = addUnit(s, 0, 'milicia', 25.5, 30.5), e = addUnit(s, 1, 'milicia', 27.6, 30.5);
    command(s, 0, { t: 'stance', ids: [u.id], stance });
    e.hp = 9999; e.stance = 'quieta';
    command(s, 1, { t: 'move', ids: [e.id], x: 50.5, y: 30.5 });
    let max = 0; for (let i = 0; i < 200; i++) { step(s); max = Math.max(max, u.x - 25.5); }
    return max;
  };
  const q = lejos('quieta'), d = lejos('defensiva'), a = lejos('agresiva');
  assert.ok(q < 0.3, `quieta ${q}`); assert.ok(d > 0.5 && d < 8, `defensiva ${d}`); assert.ok(a >= d, `agresiva ${a}`);
});

test('formaciones: sin superponerse, tiradores atrás y todos al mismo paso', () => {
  const g = [...Array(6)].map((_, i) => ({ x: 10 + i * 0.3, y: 30, type: (i < 3 ? 'tirador' : 'milicia') as 'tirador' | 'milicia' }));
  for (const f of ['linea', 'cuadro', 'suelta'] as const) {
    const p = formation(g, 30, 30, f);
    for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y) > 0.8);
    if (f !== 'linea') assert.ok(Math.max(...p.slice(0, 3).map((q) => q.x)) <= Math.min(...p.slice(3).map((q) => q.x)) + 0.01, f);
  }
  const s = vacio(), m = addUnit(s, 0, 'milicia', 20.5, 30.5), j = addUnit(s, 0, 'jinete', 20.5, 31.5);
  command(s, 0, { t: 'move', ids: [m.id, j.id], x: 40.5, y: 30.5, f: 'linea' }); run(s, 5);
  assert.ok(Math.abs(m.x - j.x) < 1.5, 'el jinete no se adelanta');
});

test('mejoras nuevas: puntería, herraduras y carros cambian lo que dicen', () => {
  const s = vacio(), t = addUnit(s, 0, 'tirador', 30, 30), j = addUnit(s, 0, 'jinete', 31, 30), w = units(s, 0, 'trabajador')[0];
  const a = rangeOf(s, t), v = speedOf(s, j), x = speedOf(s, w);
  s.players[0].upgrades.push('punteria', 'herraduras', 'carros');
  assert.equal(rangeOf(s, t), a + 1); assert.ok(speedOf(s, j) > v && speedOf(s, w) > x);
});

test('mapas: todos los tipos y los 2 tamaños son simétricos, con paso y recursos', () => {
  for (const kind of Object.keys(MAPAS) as MapKind[]) for (const size of ['chico', 'grande'] as const) for (let seed = 1; seed <= 25; seed++) {
    const s = createGame(seed, [{ civ: 'liga', bot: null }, { civ: 'comuna', bot: null }], { kind, size }), n = s.size;
    assert.equal(s.tiles.length, n * n); assert.equal(n, RULES.maps[size].size);
    for (let i = 0; i < n * n; i++) assert.equal(s.tiles[i], s.tiles[n * n - 1 - i], `${kind} ${size} ${seed}`);
    const [a, b] = s.starts;
    assert.ok(reachable(s.tiles, a, b), `sin paso: ${kind} ${size} ${seed}`);
    for (const t of [3, 4, 5, 6]) assert.ok(s.tiles.some((v, i) => v === t && Math.hypot((i % n) - a.x, Math.floor(i / n) - a.y) < 14), `falta recurso ${t} cerca: ${kind} ${size} ${seed}`);
    if (kind === 'rios') assert.ok(s.tiles.filter((v) => v === 1).length > 60);
  }
  useSize(64);
});

test('guardar y cargar conserva refugiados, precios y tamaño, y sigue igual', () => {
  const s = createGame(9, [{ civ: 'comuna', bot: 'normal' }, { civ: 'vanguardia', bot: 'dificil' }], { kind: 'rios', size: 'grande' });
  run(s, 200);
  command(s, 0, { t: 'bell' }); run(s, 10);
  const c = deserialize(serialize(s));
  assert.deepEqual(c, JSON.parse(JSON.stringify(s)));
  run(s, 60); run(c, 60);
  assert.equal(serialize(c), serialize(s));
});

test('el bot usa las mecánicas nuevas', () => {
  const visto = new Set<string>();
  for (const [seed, kind] of [[4, 'llanura'], [5, 'rios'], [6, 'bosque']] as const) {
    const s = createGame(seed, [{ civ: 'talleres', bot: 'dificil' }, { civ: 'liga', bot: 'dificil' }], { kind });
    while (s.winner === null) {
      step(s);
      if (s.tick % 20) continue;
      for (const e of s.ents) { visto.add(e.type); if (e.kind === 'building' && e.inside.length) visto.add('refugio'); }
      if (s.market.comida !== 1 || s.market.metal !== 1) visto.add('cambio');
    }
  }
  for (const k of ['lancero', 'explorador', 'sanitario', 'ariete', 'muralla', 'puerta', 'mercado', 'torre', 'refugio', 'cambio'] as (BuildingType | string)[]) assert.ok(visto.has(k), `nunca usó: ${k}`);
});

test('mapas: el que le conviene a alguien lo dice, explica cómo frenarlo y hay uno por bando', () => {
  const con = Object.values(MAPAS).filter((m) => m.favorece);
  for (const m of con) assert.ok(m.porque && m.freno && m.terreno, m.nombre);
  const de = (b: string) => con.filter((m) => bloqueDe(m.favorece!) === b).length;
  assert.equal(de('mercado'), de('comuna')); assert.equal(new Set(con.map((m) => m.favorece)).size, con.length);
});
test('suelo: cada facción aprovecha solo su terreno, y la ficha y el mapa dicen cuánto', () => {
  for (const k of Object.keys(MAPAS) as MapKind[]) {
    const m = MAPAS[k];
    for (const civ of CIV_IDS) {
      const s = createGame(3, [{ civ, bot: null }, { civ: 'liga', bot: null }], { kind: k }), b = CIVS[civ].suelo;
      assert.equal(delSuelo(s, 0), m.favorece === civ ? b.bono : 0, `${k} ${civ}`);
      if (m.favorece !== civ) continue;
      const cuanto = `${Math.round(b.bono * 100)}% `;
      if (b.bono) for (const t of [b.texto, m.porque!]) assert.ok(t.includes(` ${cuanto}`), `${civ}: ${t}`);
      else for (const t of [b.texto, m.porque!]) assert.doesNotMatch(t, /%/);
    }
  }
});
test('suelo: lo que se junta de más', () => {
  const rinde = (civ: CivId, kind: MapKind, n: number, res: Res = 'materiales') => {
    const s = createGame(3, [{ civ, bot: null }, { civ: 'liga', bot: null }], { kind }), w = units(s, 0, 'trabajador').slice(0, n);
    for (const u of w) u.order = { t: 'gather', res, tile: 0 } as typeof u.order;
    return gatherMultiplier(s, w[0], res, taskCounts(s));
  };
  const casi = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ${b}`);
  for (const [civ, suyo, otro, res] of [['talleres', 'cuenca', 'mosaico', 'materiales'], ['comuna', 'mosaico', 'cuenca', 'materiales']] as [CivId, MapKind, MapKind, Res][]) {
    casi(rinde(civ, suyo, 3, res) / rinde(civ, 'llanura', 3, res), 1 + CIVS[civ].suelo.bono); casi(rinde(civ, otro, 3, res), rinde(civ, 'llanura', 3, res));
  }
  casi(rinde('talleres', 'cuenca', 2), rinde('talleres', 'llanura', 2)); // de a dos no es un grupo
  // La Planificación: metas más cortas en el campo abierto; La Destrucción Creativa: mejoras más baratas en la veta.
  const plan = (kind: MapKind) => { const s = createGame(3, [{ civ: 'planificacion', bot: null }, { civ: 'liga', bot: null }], { kind }); assert.ok(command(s, 0, { t: 'plan', meta: 'cosecha' })); return s.players[0].plan!; };
  const a = plan('llano'), b = plan('llanura'), k = 1 - CIVS.planificacion.suelo.bono;
  assert.equal(a.objetivo, Math.round(b.objetivo * k)); assert.equal(a.hasta, Math.round(b.hasta * k)); assert.equal(a.premio, b.premio);
  const mejora = (kind: MapKind) => upgradeCost(createGame(3, [{ civ: 'destruccion', bot: null }, { civ: 'liga', bot: null }], { kind }), 0, 'herramientas').materiales!;
  assert.ok(Math.abs(mejora('veta') - mejora('llanura') * (1 - CIVS.destruccion.suelo.bono)) <= 1);
});

test('nadie sale del mapa al rodear a un rival pegado al borde', () => {
  const s = game(); s.players.forEach((p) => { p.bot = null; }); s.tiles.fill(0); s.ents = s.ents.filter((e) => e.kind === 'building');
  const blanco = addUnit(s, 1, 'lancero', SIZE - 0.5, 40); blanco.hp = 1e6; blanco.order = { t: 'idle' };
  for (let i = 0; i < 14; i++) { const u = addUnit(s, 0, 'milicia', SIZE - 1 - (i % 3), 36 + i * 0.6); u.hp = 1e6; u.order = { t: 'attack', target: blanco.id }; }
  for (let i = 0; i < 600; i++) { step(s); for (const e of s.ents) if (e.kind === 'unit') assert.ok(e.x >= 0 && e.y >= 0 && e.x < SIZE && e.y < SIZE, `${e.type} en ${e.x}, ${e.y}`); }
});

test('escolta: acompaña, defiende, vuelve, y se suelta si el otro ya no está', () => {
  const s = vacio(), m = addUnit(s, 0, 'milicia', 10.5, 10.5), c = addUnit(s, 0, 'trabajador', 12.5, 10.5), d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  assert.ok(!command(s, 0, { t: 'escolta', ids: [m.id], target: m.id }), 'nadie se escolta a sí mismo');
  assert.ok(!command(s, 1, { t: 'escolta', ids: [m.id], target: c.id }), 'ni se manda a las del otro');
  assert.ok(command(s, 0, { t: 'escolta', ids: [m.id], target: c.id }));
  command(s, 0, { t: 'move', ids: [c.id], x: 26.5, y: 12.5 }); run(s, 15);
  assert.equal(m.order.t, 'escolta'); assert.ok(d(m, c) < 4, `lo sigue (${d(m, c).toFixed(1)})`);
  const r = addUnit(s, 1, 'milicia', c.x + 4, c.y); r.hp = 12; run(s, 12);
  assert.ok(!s.ents.includes(r), 'lo defiende'); run(s, 6);
  assert.equal(m.order.t, 'escolta', 'y sigue'); assert.ok(d(m, c) < 4);
  assert.equal(serialize(deserialize(serialize(s))), serialize(s), 'se guarda y se retoma igual');
  s.ents.splice(s.ents.indexOf(c), 1); run(s, 1); assert.equal(m.order.t, 'idle');
});

test('escolta: no abandona a quien cuida por perseguir', () => {
  const s = vacio(), m = addUnit(s, 0, 'milicia', 10.5, 10.5), c = addUnit(s, 0, 'trabajador', 11.5, 10.5), r = addUnit(s, 1, 'jinete', 15.5, 10.5);
  command(s, 0, { t: 'escolta', ids: [m.id], target: c.id }); r.hp = 5000; command(s, 1, { t: 'move', ids: [r.id], x: 40.5, y: 10.5 }); let lejos = 0;
  for (let i = 0; i < 300; i++) { step(s); lejos = Math.max(lejos, Math.hypot(m.x - c.x, m.y - c.y)); }
  assert.ok(lejos < 9, `se alejó ${lejos.toFixed(1)}`); assert.equal(m.order.t, 'escolta'); assert.ok(Math.hypot(m.x - c.x, m.y - c.y) < 4);
});

/** La orden cambia con cada paso del motor: se lee como texto. */
const orden = (u: { order: { t: string } }): string => u.order.t;

test('retirada: con la orden de ir, la tropa sale de la pelea aunque le sigan pegando', () => {
  const s = vacio(), a = addUnit(s, 0, 'milicia', 20.5, 20.5), r = addUnit(s, 1, 'milicia', 21.5, 20.5); a.hp = r.hp = 5000; run(s, 3);
  assert.equal(orden(a), 'attack', 'están peleando');
  command(s, 1, { t: 'attack', ids: [r.id], target: a.id });
  assert.ok(command(s, 0, { t: 'move', ids: [a.id], x: 10.5, y: 20.5 })); run(s, 1); assert.equal(orden(a), 'move');
  let pasos = 0; while (orden(a) === 'move' && pasos++ < 150) step(s);
  // Termina la orden al llegar, sin haberse vuelto a enganchar; recién ahí se defiende del que la siguió.
  assert.ok(Math.hypot(a.x - 10.5, a.y - 20.5) < 1.5, `llegó (${a.x.toFixed(1)}, ${a.order.t})`);
});

test('actitudes: en paz no ataca solo, firmes no persigue, y las nuevas nacen como se pida', () => {
  const s = vacio(), a = addUnit(s, 0, 'milicia', 20.5, 20.5), r = addUnit(s, 1, 'milicia', 23.5, 20.5); r.stance = 'paz'; a.hp = 5000; run(s, 2);
  assert.equal(orden(a), 'attack');
  assert.ok(command(s, 0, { t: 'stance', ids: [a.id], stance: 'paz' })); assert.equal(orden(a), 'idle', 'suelta la pelea en el acto');
  r.x = a.x + 1; r.y = a.y; const vida = r.hp; run(s, 8); assert.equal(orden(a), 'idle'); assert.equal(r.hp, vida, 'no pega');
  command(s, 1, { t: 'attack', ids: [r.id], target: a.id }); run(s, 5); assert.equal(orden(a), 'idle', 'ni respondiendo');
  assert.ok(command(s, 0, { t: 'attack', ids: [a.id], target: r.id }), 'mandada, sí ataca'); run(s, 3); assert.ok(r.hp < vida);
  assert.equal(r.order.t === 'idle' || r.stance === 'paz', true);
  const t = vacio(), q = addUnit(t, 0, 'milicia', 20.5, 20.5); addUnit(t, 1, 'milicia', 25.5, 20.5).stance = 'paz'; command(t, 0, { t: 'stance', ids: [q.id], stance: 'quieta' }); run(t, 5); assert.ok(Math.hypot(q.x - 20.5, q.y - 20.5) < 0.2, 'firmes no se mueve');
  assert.ok(command(s, 0, { t: 'nacen', stance: 'defensiva' })); assert.equal(addUnit(s, 0, 'lancero', 5.5, 5.5).stance, 'defensiva'); assert.equal(addUnit(s, 1, 'lancero', 40.5, 5.5).stance, 'agresiva');
  assert.equal(serialize(deserialize(serialize(s))), serialize(s));
});

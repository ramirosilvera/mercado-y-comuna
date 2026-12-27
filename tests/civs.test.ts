import { test } from 'node:test';
import assert from 'node:assert/strict';
import { command, unitCost, upgradeCost, whyNot } from '../src/sim/commands';
import { avancePlan, bureaucracy, enTerreno, metaDe, radioTerreno } from '../src/sim/rasgos';
import { gatherMultiplier, productionSpeed, taskCounts, workRes } from '../src/sim/civ';
import { bloqueDe, CIV_IDS, CIVS, RULES, UNITS } from '../src/sim/data';
import { addBuilding, addUnit, createGame, deserialize, popUsed, serialize } from '../src/sim/state';
import { buildings, game, run, units } from './util';

const near = (a: number, b: number, que = '') => assert.ok(Math.abs(a - b) < 1e-9, `${que} ${a} ≠ ${b}`);

test('La Mano Invisible: bono por grupo, cansancio y rotación', () => {
  const s = game('talleres', 'liga');
  const [a, b, c] = units(s, 0);
  const work = () => gatherMultiplier(s, a, 'comida', taskCounts(s));
  for (const u of [a, b]) u.order = { t: 'gather', tile: 0, res: 'comida' };
  near(work(), 1);
  c.order = { t: 'gather', tile: 0, res: 'comida' };
  near(work(), 1 + CIVS.talleres.groupBonus);
  a.taskTime = CIVS.talleres.tiredAfter;
  near(work(), (1 + CIVS.talleres.groupBonus) * (1 - CIVS.talleres.tiredPenalty));
  assert.ok(command(s, 0, { t: 'rotate' }));
  near(work(), 1 + CIVS.talleres.groupBonus);
  assert.equal(a.pause, CIVS.talleres.rotatePause);
  assert.ok(!command(s, 1, { t: 'rotate' }), 'solo La Mano Invisible rota');
  addBuilding(s, 0, 'manufactura', 40, 40, true);
  near(work(), 1 + CIVS.talleres.groupBonus + CIVS.talleres.porManufactura);
});

test('La Ventaja Comparativa: especialidad y caravanas que comercian y se pueden atacar', () => {
  const s = createGame(7, [{ civ: 'liga', bot: null, favorite: 'metal' }, { civ: 'talleres', bot: null }]);
  const u = units(s, 0)[0];
  near(gatherMultiplier(s, u, 'metal', taskCounts(s)), 1 + CIVS.liga.bonus);
  near(gatherMultiplier(s, u, 'comida', taskCounts(s)), 1 - CIVS.liga.penalty);
  s.tiles.fill(0); s.amounts.fill(0);
  const lonja = addBuilding(s, 0, 'lonja', 14, 6, true);
  s.players[0].res = { comida: 100, materiales: 100, metal: 0, piedra: 0 };
  const carro = addUnit(s, 0, 'caravana', 20, 6);
  near(gatherMultiplier(s, u, 'metal', taskCounts(s)), 1 + CIVS.liga.bonus + CIVS.liga.porCaravana);
  s.ents.splice(s.ents.indexOf(carro), 1);
  assert.ok(command(s, 0, { t: 'train', building: lonja.id, unit: 'caravana' }));
  const before = { ...s.players[0].res };
  run(s, 120);
  const after = s.players[0].res;
  assert.ok(after.comida + after.materiales > before.comida + before.materiales + 20, JSON.stringify(after));
  assert.equal(after.metal, 0, 'no trae la especialidad');
  const caravan = units(s, 0, 'caravana')[0];
  const raider = addUnit(s, 1, 'jinete', caravan.x + 1, caravan.y);
  assert.ok(command(s, 1, { t: 'attack', ids: [raider.id], target: caravan.id }));
  run(s, 30);
  assert.equal(units(s, 0, 'caravana').length, 0);
});

test('La Conciencia de Clase: reparto por prioridades, el bono crece con las eras', () => {
  const s = game('comuna', 'liga');
  s.players[0].explored.fill(1);
  command(s, 0, { t: 'priority', weights: { comida: 0, materiales: 100, metal: 0, piedra: 0 } });
  run(s, 4);
  assert.ok(units(s, 0, 'trabajador').every((u) => workRes(u) === 'materiales'));
  command(s, 0, { t: 'priority', weights: { comida: 60, materiales: 40, metal: 0, piedra: 0 } });
  run(s, 4);
  const jobs = units(s, 0, 'trabajador').map(workRes);
  assert.equal(jobs.filter((r) => r === 'comida').length, 3);
  assert.equal(jobs.filter((r) => r === 'materiales').length, 2);
  for (const era of [1, 2, 3, 4]) {
    s.players[0].era = era;
    near(gatherMultiplier(s, units(s, 0)[0], 'comida', taskCounts(s)), 1 + CIVS.comuna.organizacion[era - 1]);
  }
  assert.ok(CIVS.comuna.organizacion[0] > 0 && CIVS.comuna.organizacion[0] < CIVS.comuna.organizacion[2]);
});

test('La Revolución Permanente: sus tropas cuestan menos', () => {
  const s = game('vanguardia', 'liga');
  assert.equal(unitCost(s, 0, 'milicia').comida, Math.round(60 * (1 - CIVS.vanguardia.discount)));
  assert.equal(unitCost(s, 1, 'milicia').comida, 60);
  assert.equal(unitCost(s, 0, 'trabajador').comida, 50);
});

test('La Revolución Permanente: los puestos frenan, cuestan mantenimiento y generan burocracia', () => {
  const s = game('vanguardia', 'liga');
  const enemy = buildings(s, 1, 'sede')[0];
  near(productionSpeed(s, enemy), 1);
  addBuilding(s, 0, 'puesto', enemy.x - 6, enemy.y, true);
  near(productionSpeed(s, enemy), 1 - CIVS.vanguardia.slow);
  addBuilding(s, 0, 'puesto', enemy.x - 6, enemy.y + 2, true);
  near(productionSpeed(s, enemy), 1 - CIVS.vanguardia.slow); // no se acumula
  const before = s.players[0].res.materiales;
  run(s, 10);
  assert.ok(Math.abs(before - s.players[0].res.materiales - (2 - CIVS.vanguardia.gratis) * CIVS.vanguardia.upkeep * 10) < 1e-6);
  s.players[0].res.materiales = 0;
  near(productionSpeed(s, enemy), 1); // sin mantenimiento no funcionan
  for (let i = 0; i < 2; i++) addBuilding(s, 0, 'puesto', 20 + i * 2, 20, true);
  near(bureaucracy(s, 0), 0.08);
  addBuilding(s, 0, 'consejo', 24, 24, true);
  near(bureaucracy(s, 0), 0);
});

test('La Propiedad Privada: el terreno rinde, lo de afuera no, y el Registro lo agranda', () => {
  const s = game('propiedad', 'liga'), C = CIVS.propiedad, u = units(s, 0, 'trabajador')[0], sede = buildings(s, 0, 'sede')[0];
  const rinde = () => gatherMultiplier(s, u, 'comida', taskCounts(s));
  near(rinde(), 1 + C.bonus);
  u.x = sede.x + 3 + C.radius + 1; u.y = sede.y + 1;
  near(rinde(), 1 - C.penalty);
  addBuilding(s, 0, 'muralla', Math.floor(u.x), Math.floor(u.y) + 1, true);
  near(rinde(), 1 - C.penalty); // las murallas no hacen terreno
  addBuilding(s, 0, 'registro', 40, 50, false);
  near(rinde(), 1 - C.penalty); // en obra todavía no cuenta
  addBuilding(s, 0, 'registro', 40, 40, true);
  assert.equal(radioTerreno(s, 0), C.radius + C.ampliar);
  near(rinde(), 1 + C.bonus + C.porRegistro);
  for (let i = 0; i < 3; i++) addBuilding(s, 0, 'registro', 40 + i * 4, 44, true);
  assert.equal(radioTerreno(s, 0), C.radius + C.ampliar * C.maxRegistros, 'tiene tope');
  assert.ok(!enTerreno(s, 1, sede.x, sede.y), 'el terreno es de cada uno');
});

test('La Propiedad Privada: sus edificios aguantan más', () => {
  const dano = (civ: 'propiedad' | 'talleres') => {
    const s = game('liga', civ), b = buildings(s, 1, 'sede')[0], hp = b.hp, u = addUnit(s, 0, 'ariete', b.x - 1, b.y + 1.5);
    u.order = { t: 'attack', target: b.id };
    run(s, 10);
    return hp - b.hp;
  };
  assert.ok(dano('talleres') > 0);
  assert.ok(Math.abs(dano('talleres') / dano('propiedad') - CIVS.propiedad.aguante) < 1e-6);
});

test('La Planificación: elegir, cumplir, cobrar y esperar', () => {
  const s = game('planificacion', 'liga'), pl = s.players[0], { objetivo, premio } = metaDe(s, 0, 'cosecha');
  assert.ok(!command(s, 1, { t: 'plan', meta: 'cosecha' }), 'solo La Planificación tiene metas');
  assert.ok(command(s, 0, { t: 'plan', meta: 'cosecha' }));
  assert.ok(!command(s, 0, { t: 'plan', meta: 'tropa' }), 'la meta no se cambia');
  pl.stats.gathered += objetivo - 1; run(s, 0.1);
  assert.equal(avancePlan(pl), objetivo - 1); assert.ok(!pl.plan!.cumplida);
  const antes = pl.res.metal;
  pl.stats.gathered += 1; run(s, 0.1);
  assert.equal(pl.res.metal, antes + premio); assert.ok(pl.plan!.cumplida);
  run(s, 1); assert.equal(pl.res.metal, antes + premio, 'se cobra una sola vez');
  run(s, CIVS.planificacion.cada);
  assert.equal(pl.plan, null); assert.equal(pl.castigo, 0);
  assert.ok(command(s, 0, { t: 'plan', meta: 'obra' }), 'después se elige otra');
});

test('La Planificación: si no llega rinde menos un minuto; la Oficina agranda el premio', () => {
  const s = game('planificacion', 'liga'), pl = s.players[0], sede = buildings(s, 0, 'sede')[0], u = units(s, 0, 'trabajador')[0], C = CIVS.planificacion;
  command(s, 0, { t: 'plan', meta: 'obra' });
  run(s, C.cada);
  assert.equal(pl.plan, null);
  near(productionSpeed(s, sede), 1 - C.falla);
  near(gatherMultiplier(s, u, 'comida', taskCounts(s)), 1 - C.falla);
  run(s, C.castigo);
  near(productionSpeed(s, sede), 1);
  addBuilding(s, 0, 'oficina', 14, 6, true);
  const antes = pl.res.materiales;
  command(s, 0, { t: 'plan', meta: 'obra' });
  pl.stats.obras += C.metas.obra.objetivo[0]; run(s, 0.1);
  assert.equal(pl.res.materiales, antes + Math.round(C.premio[0] * (1 + C.oficina)));
});

test('La Planificación: las murallas no cuentan como obra', () => {
  const s = game('planificacion', 'liga'), w = units(s, 0, 'trabajador'), pl = s.players[0], sede = buildings(s, 0, 'sede')[0];
  pl.res.piedra = pl.res.materiales = 500; pl.explored.fill(1); s.tiles.fill(0);
  assert.ok(command(s, 0, { t: 'build', ids: w.map((u) => u.id), type: 'muralla', x: sede.x + 6, y: sede.y }));
  run(s, 20);
  assert.equal(pl.stats.built, 1); assert.equal(pl.stats.obras, 0);
  assert.ok(command(s, 0, { t: 'build', ids: w.map((u) => u.id), type: 'vivienda', x: sede.x + 6, y: sede.y + 3 }));
  run(s, 25);
  assert.equal(pl.stats.obras, 1);
});

test('Una partida guardada antes de las facciones nuevas carga y sigue', () => {
  const s = game('talleres', 'comuna');
  run(s, 20);
  const vieja = JSON.parse(serialize(s));
  for (const p of vieja.players) { delete p.plan; delete p.castigo; delete p.impulso; delete p.stats.obras; }
  const t = deserialize(JSON.stringify(vieja));
  run(t, 30);
  assert.ok(t.players.every((p) => p.plan === null && p.castigo === 0 && p.impulso === 0 && Number.isFinite(p.stats.obras)));
  assert.ok(units(t, 0).length >= 5);
});

test('Capitalistas: el metal guardado da interés, con tope', () => {
  const s = game('talleres', 'vanguardia'), B = RULES.bloques;
  s.players[0].res.metal = s.players[1].res.metal = 100;
  run(s, B.interesCada);
  assert.equal(s.players[0].res.metal, 100 + 100 * B.interes);
  assert.equal(s.players[1].res.metal, 100, 'los comunistas no cobran interés');
  s.players[0].res.metal = 5000;
  run(s, B.interesCada);
  assert.equal(s.players[0].res.metal, 5000 + B.interesTope);
});

test('Comunistas: el fondo común devuelve parte de cada unidad caída', () => {
  const s = game('liga', 'comuna');
  const a = units(s, 0, 'trabajador')[0], b = units(s, 1, 'trabajador')[0], antes = [s.players[0].res.comida, s.players[1].res.comida];
  a.hp = 0; b.hp = 0;
  run(s, 0.1);
  assert.equal(s.players[0].res.comida, antes[0]);
  assert.equal(s.players[1].res.comida, antes[1] + Math.round(50 * RULES.bloques.devuelve));
});

test('Comunistas: una obra hecha entre varios avanza más rápido; sola, igual que la de cualquiera', () => {
  const avance = (civ: 'liga' | 'comuna', n: number) => {
    const s = game(civ, 'talleres'), b = addBuilding(s, 0, 'cuartel', 20, 20, false);
    if (s.players[0].priorities) s.players[0].priorities = null;
    for (const [i, u] of units(s, 0, 'trabajador').slice(0, n).entries()) { u.x = 19.5; u.y = 20.5 + i; u.order = { t: 'build', target: b.id }; }
    run(s, 3);
    return b.progress;
  };
  near(avance('comuna', 1), avance('liga', 1));
  near(avance('comuna', 2) / avance('liga', 2), 1 + RULES.bloques.juntos);
});

test('La Hegemonía: cerca del Ateneo se trabaja mejor', () => {
  const s = game('hegemonia', 'liga'), u = units(s, 0, 'trabajador')[0], rinde = () => gatherMultiplier(s, u, 'comida', taskCounts(s));
  near(rinde(), 1);
  const a = addBuilding(s, 0, 'ateneo', Math.floor(u.x) + 3, Math.floor(u.y), false);
  near(rinde(), 1); // en obra todavía no
  a.done = true;
  near(rinde(), 1 + CIVS.hegemonia.aula);
  u.x = a.x + 3 + CIVS.hegemonia.aulaRadio + 1;
  near(rinde(), 1);
});

test('La Destrucción Creativa: mejoras más baratas y una era antes, en el Laboratorio', () => {
  const s = game('destruccion', 'talleres'), C = CIVS.destruccion, pl = s.players[0];
  const lab = addBuilding(s, 0, 'laboratorio', 14, 14, true), costo = RULES.upgrades.herramientas.cost;
  Object.assign(pl.res, { comida: 500, materiales: 500, metal: 500, piedra: 500 });
  assert.deepEqual(upgradeCost(s, 0, 'herramientas'), { comida: Math.round(costo.comida! * (1 - C.descuento)), materiales: Math.round(costo.materiales! * (1 - C.descuento)) });
  assert.deepEqual(upgradeCost(s, 1, 'herramientas'), costo);
  assert.ok(whyNot(s, 0, lab, 'upgrade', 'blindaje'), 'las de Máquinas todavía no, en la primera era');
  assert.ok(command(s, 0, { t: 'upgrade', id: 'herramientas' }));
  assert.equal(pl.res.materiales, 500 - Math.round(costo.materiales! * (1 - C.descuento)));
  run(s, RULES.upgrades.herramientas.time + 1);
  assert.ok(pl.upgrades.includes('herramientas'));
  const sede = buildings(s, 0, 'sede')[0];
  near(productionSpeed(s, sede), 1 + C.impulso, 'la mejora da impulso');
  run(s, C.dura);
  near(productionSpeed(s, sede), 1, 'el impulso se termina');
});

test('La Destrucción Creativa: al cambiar de era quedan viejas las tropas, no los trabajadores ni las nuevas', () => {
  const s = game('destruccion', 'talleres'), a = addUnit(s, 0, 'milicia', 30, 30), b = addUnit(s, 1, 'tirador', 33, 30);
  s.players[0].res.comida = s.players[0].res.materiales = 1000; s.players[0].explored.fill(1);
  assert.ok(!command(s, 0, { t: 'age' }), 'sin edificios no se avanza');
  addBuilding(s, 0, 'cuartel', 4, 16, true); addBuilding(s, 0, 'deposito', 16, 4, true);
  assert.ok(command(s, 0, { t: 'age' }));
  a.stance = b.stance = 'quieta'; s.players[1].res.comida = 0; b.x = 60; b.y = 60;
  run(s, RULES.eras[1].time! + 1);
  assert.equal(s.players[0].era, 2); assert.equal(a.vieja, true);
  assert.ok(units(s, 0, 'trabajador').every((u) => !u.vieja));
  assert.ok(!addUnit(s, 0, 'milicia', 31, 31).vieja);
  // La misma flecha le saca más a la vieja.
  const golpe = (vieja: boolean) => { const t = game('destruccion', 'talleres'), u = addUnit(t, 0, 'milicia', 30, 30), q = addUnit(t, 1, 'tirador', 33, 30); u.vieja = vieja; u.stance = 'quieta'; run(t, 1.5); assert.ok(q.hp > 0); return UNITS.milicia.hp - u.hp; };
  near(golpe(true), golpe(false) / (1 - CIVS.destruccion.vieja), 'aguante');
});

test('La Hegemonía: el Maestro suma a una unidad rival, que queda sin tareas y de su lado', () => {
  const s = game('hegemonia', 'talleres'), C = CIVS.hegemonia;
  const m = addUnit(s, 0, 'maestro', 30, 30), t = addUnit(s, 1, 'milicia', 33, 30); t.stance = 'quieta';
  const [antes, rival] = [popUsed(s, 0), popUsed(s, 1)];
  run(s, 1 + C.segundos * 0.6); // un segundo para verla
  assert.equal(m.order.t, 'convence'); assert.equal(t.owner, 1); assert.ok(t.duda! > 0.4 && t.duda! < 0.8);
  run(s, C.segundos * 0.5);
  assert.equal(t.owner, 0); assert.equal(t.order.t, 'idle'); assert.equal(t.duda, undefined);
  assert.ok(m.cd > C.descanso - 1.5, 'descansa');
  assert.equal(popUsed(s, 0), antes + 1); assert.equal(popUsed(s, 1), rival - 1);
  assert.equal(s.players[0].stats.killed, 1); assert.equal(s.players[1].stats.lost, 1);
  // Y ahora obedece al nuevo dueño, no al anterior.
  assert.ok(!command(s, 1, { t: 'move', ids: [t.id], x: 40, y: 40 })); assert.ok(command(s, 0, { t: 'move', ids: [t.id], x: 34, y: 34 }));
});

test('La Hegemonía: dos Maestros tardan la mitad, y la duda se va si callan', () => {
  const C = CIVS.hegemonia, s = game('hegemonia', 'talleres');
  addUnit(s, 0, 'maestro', 30, 30); addUnit(s, 0, 'maestro', 30, 31); const t = addUnit(s, 1, 'milicia', 33, 30); t.stance = 'quieta';
  run(s, 1 + C.segundos * 0.62); assert.equal(t.owner, 0);
  const z = game('hegemonia', 'talleres'), m = addUnit(z, 0, 'maestro', 30, 30), u = addUnit(z, 1, 'milicia', 33, 30); u.stance = 'quieta'; m.stance = 'quieta';
  run(z, 1 + C.segundos * 0.7); const d = u.duda!; assert.ok(d > 0.5);
  command(z, 0, { t: 'move', ids: [m.id], x: 20, y: 30 }); run(z, C.segundos * 2.5);
  u.x = m.x + 3; u.y = m.y; u.order = { t: 'idle' }; command(z, 0, { t: 'attack', ids: [m.id], target: u.id }); run(z, 0.4);
  assert.ok((u.duda ?? 0) < 0.2, 'empieza casi de nuevo');
});

test('La Hegemonía: no convence máquinas, caravanas, edificios ni otros Maestros', () => {
  const s = game('hegemonia', 'hegemonia'); s.players[0].visible.fill(1); s.players[0].explored.fill(1);
  const m = addUnit(s, 0, 'maestro', 30, 30);
  for (const k of ['ariete', 'artilleria', 'caravana', 'maestro'] as const) { const t = addUnit(s, 1, k, 33, 30); assert.ok(!command(s, 0, { t: 'attack', ids: [m.id], target: t.id }), k); s.ents.splice(s.ents.indexOf(t), 1); }
  assert.ok(!command(s, 0, { t: 'attack', ids: [m.id], target: buildings(s, 1, 'sede')[0].id }));
});

test('La Hegemonía: el que atacaba, curaba o cargaba deja de hacerlo cuando el blanco cambia de bando', () => {
  const s = game('hegemonia', 'talleres');
  const amigo = addUnit(s, 0, 'milicia', 32, 30), t = addUnit(s, 1, 'lancero', 33, 30), medico = addUnit(s, 1, 'sanitario', 34, 30); t.hp = 40;
  amigo.order = { t: 'attack', target: t.id }; medico.order = { t: 'heal', target: t.id }; t.order = { t: 'attack', target: amigo.id };
  addUnit(s, 0, 'maestro', 30, 30); t.duda = 0.99; t.dudaEn = s.tick;
  run(s, 1);
  assert.equal(t.owner, 0); const hp = t.hp; medico.x = medico.y = 60; medico.order = { t: 'idle' };
  run(s, 3);
  assert.equal(t.hp, hp, 'nadie de su bando le sigue pegando ni lo cura el rival'); assert.notEqual(amigo.order.t, 'attack');
  const w = units(s, 1, 'trabajador')[0]; w.carry = 8; w.carryRes = 'comida'; w.x = 31; w.y = 33; w.duda = 0.999; w.dudaEn = s.tick; const m2 = addUnit(s, 0, 'maestro', 30, 33); command(s, 0, { t: 'attack', ids: [m2.id], target: w.id }); run(s, 0.6);
  assert.equal(w.owner, 0); assert.equal(w.carry, 0);
  run(s, 60); // y la partida sigue sin romperse
  assert.ok(Number.isFinite(s.players[0].res.comida));
});

test('Hay cuatro facciones por bloque, con su historia completa', () => {
  assert.deepEqual(CIV_IDS.map(bloqueDe), ['mercado', 'mercado', 'mercado', 'mercado', 'comuna', 'comuna', 'comuna', 'comuna']);
  for (const c of CIV_IDS) for (const k of ['nombre', 'corto', 'lema', 'historia', 'truco', 'debil', 'victoria', 'estilo'] as const) assert.ok(CIVS[c][k].length > 3, `${c}.${k}`);
});

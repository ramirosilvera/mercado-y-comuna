import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aplicar, avance, BANDOS, CAMPANA, capituloDe, capituloDeCampana, crearCapitulo, crearFinal, crearRevancha, DICHOS, dilemaDe, elegir, hayMesa, hayRevancha, llegaAliado, mide, PARADAS, pasoCampana, PAUSA, progresoVacio, queTarjeta, quienDice, siguiente, TARJETAS, type TarjetaId } from '../src/campana';
import { bloqueDe, BUILDINGS, CIV_IDS, MAPAS, UNITS, type CivId } from '../src/sim/data';
import { deserialize, serialize } from '../src/sim/state';
import { step } from '../src/sim/step';
import type { State } from '../src/sim/types';
import { game, run, units } from './util';

const FICHAS = CIV_IDS.map((c) => CAMPANA.fichas[c]);
test('hay una campaña por bando: los cinco propios, contra los cinco del otro, y una batalla final', () => {
  assert.deepEqual(CAMPANA.capitulos.map((k) => k.civ).sort(), [...CIV_IDS].sort());
  for (const b of BANDOS) {
    const C = CAMPANA.campanas[b], todos = [...C.capitulos, C.final]; assert.equal(todos.length, PARADAS);
    for (const k of todos) {
      assert.equal(bloqueDe(k.civ), b, k.titulo); assert.notEqual(bloqueDe(k.rival), b, k.titulo); assert.equal(k.mision.length, 4); assert.equal(k.dilemas.length, 2); assert.match(k.fecha, /^Año \d+/);
      for (const m of k.mision) if (m.mide === 'edificio') assert.ok(m.que! in BUILDINGS); else if (m.mide === 'unidad') assert.ok(m.que! in UNITS);
    }
    assert.equal(new Set(C.capitulos.map((k) => k.rival)).size, 5, 'enfrente aparecen las cinco del otro bando');
    // El relato avanza en el tiempo y la dificultad no baja.
    const años = todos.map((k) => Number(/\d+/.exec(k.fecha)![0])), nivel = todos.map((k) => ['facil', 'normal', 'dificil'].indexOf(k.bot ?? 'facil'));
    for (const l of [años, nivel]) assert.deepEqual(l, [...l].sort((x, y) => x - y));
    for (const k of C.capitulos) assert.equal(MAPAS[k.mapa!].favorece, k.civ, 'cada uno se juega en su terreno');
  }
});
test('los dos bandos reciben la misma extensión: fortaleza, crítica y simplificación', () => {
  for (const k of ['juego', 'teoria', 'critica', 'simplifica'] as const) { const l = FICHAS.map((f) => f[k].length); assert.ok(Math.max(...l) / Math.min(...l) < 1.2, `${k}: ${l}`); }
  for (const t of TARJETAS) {
    const de = (b: string) => CIV_IDS.filter((c) => bloqueDe(c) === b).reduce((a, c) => a + CAMPANA.tarjetas[c][t].length, 0), k = de('mercado') / de('comuna');
    assert.ok(k > 0.8 && k < 1.2, `${t}: ${k}`);
    for (const c of CIV_IDS) assert.ok(CAMPANA.tarjetas[c][t].length <= 140, `${c} ${t} no entra`);
  }
  for (const f of FICHAS) { assert.equal(f.preguntas.length, 3); assert.match(f.obra, /\d{4}/); }
});
test('la fortaleza la cuenta el propio y la crítica, el otro', () => {
  for (const c of CIV_IDS) { assert.equal(quienDice(c, 'bono'), bloqueDe(c)); assert.notEqual(quienDice(c, 'critica'), bloqueDe(c)); assert.notEqual(quienDice(c, 'precio'), bloqueDe(c)); }
  assert.equal(Object.keys(DICHOS).length, CIV_IDS.length * 7 + 4 + CAMPANA.mesa.dichos.length);
  assert.equal(DICHOS['c-final_mercado-cierre'][0], 'comuna', 'el cierre también lo dice el otro');
});
test('los dilemas no tienen una opción gratis y otra cara: las dos cuestan algo', () => {
  for (const k of [...CAMPANA.capitulos, ...BANDOS.map((b) => CAMPANA.campanas[b].final)]) for (const d of k.dilemas) {
    assert.equal(d.opciones.length, 2);
    const signo = (o: typeof d.opciones[number]) => { const e = o.efecto, r = Object.values(e.res ?? {}).reduce((a, b) => a + b, 0); return { gana: r > 0 || (e.animo?.[0] ?? 0) > 0 || !!e.llega || !!e.gente, pierde: Object.values(e.res ?? {}).some((n) => n < 0) || (e.animo?.[0] ?? 0) < 0 || !!e.asalto }; };
    for (const o of d.opciones) { const g = signo(o); assert.ok(g.gana && g.pierde, `${k.civ}: ${o.texto}`); }
  }
});
test('el efecto de un dilema se siente y se guarda con la partida', () => {
  const s = crearCapitulo('talleres'), t = crearCapitulo('talleres'); aplicar(s, { animo: [0.5, 60] });
  for (const q of [s, t]) { q.players[0].bot = 'normal'; run(q, 55); }
  assert.ok(s.players[0].stats.gathered > t.players[0].stats.gathered * 1.1);
  const v = deserialize(serialize(s)); assert.deepEqual(v.campana, s.campana); assert.deepEqual(v.players[0].animo, s.players[0].animo);
  const a = crearCapitulo('liga'); a.campana!.paso = 3; elegir(a, 0); const n = units(a, 1).length; assert.ok(dilemaDe(a)); elegir(a, 0); assert.equal(units(a, 1, 'jinete').length, 2); assert.equal(units(a, 1).length, n + 2); assert.equal(dilemaDe(a), null);
});
test('las tarjetas van de a una, espaciadas, nunca en combate y se pueden apagar', () => {
  const s = game('talleres', 'comuna'); s.players[0].bot = 'normal'; run(s, 90);
  const nada = () => false, d = new Set<TarjetaId>();
  assert.equal(queTarjeta(s, 'no', d, 999, false, nada), null); assert.equal(queTarjeta(s, 'breves', d, 999, true, nada), null);
  assert.equal(queTarjeta(s, 'breves', d, 999, false, nada), 'bono'); d.add('bono');
  assert.equal(queTarjeta(s, 'completas', d, PAUSA - 1, false, nada), null); assert.equal(queTarjeta(s, 'completas', d, PAUSA, false, nada), 'concepto');
  assert.equal(queTarjeta(s, 'breves', d, PAUSA, false, nada), null);
  assert.equal(queTarjeta(s, 'breves', new Set(), 999, false, () => true), null, 'lo que ya vio no se repite');
});
/** Un bot juega el capítulo entero, con la primera o la segunda opción en los dilemas. */
export function jugar(s: State, op: number, tope = 1800) {
  const K = capituloDeCampana(s.campana!); s.players[0].bot = 'normal'; const cuando: number[] = [];
  while (s.tick < tope * 10 && s.winner === null) {
    step(s); if (s.tick % 2) continue; llegaAliado(s);
    if (dilemaDe(s)) elegir(s, op);
    const q = pasoCampana(s); if (q) cuando.push(Math.round(s.tick / 10)); if (q === 'fin') break;
  }
  return { s, cuando, falta: K.mision[s.campana!.paso], va: K.mision[s.campana!.paso] ? mide(s, K.mision[s.campana!.paso]) : 0 };
}
for (const k of CAMPANA.capitulos) test(`se puede terminar: ${k.titulo}`, () => {
  // Ganar la partida antes de cumplir el último objetivo también cierra el capítulo (finish en main.ts), pero los objetivos tienen que poder completarse.
  let completos = 0;
  for (const op of [0, 1]) {
    const r = jugar(crearCapitulo(k.civ), op); if (process.env.VER) console.log(k.civ, op, r.cuando.join(' '), r.falta ? `falta ${r.falta.mide} ${r.va}/${r.falta.n} ganó ${r.s.winner}` : 'terminado');
    if (!r.falta) completos++; assert.ok(!r.falta || r.s.winner === 0, `falta ${r.falta?.texto} (${r.va})`);
  }
  assert.ok(completos > 0, 'ninguna opción completa los objetivos');
});

test('la revancha es el mismo Valle desde el otro bando, y se guarda sin confundirse con el capítulo', () => {
  for (const c of CIV_IDS.filter(hayRevancha)) {
    const a = crearCapitulo(c), b = crearRevancha(c);
    assert.deepEqual(a.tiles, b.tiles); assert.equal(a.kind, b.kind); assert.equal(MAPAS[b.kind].favorece, c);
    assert.equal(b.players[0].civ, capituloDe(c).rival); assert.equal(b.players[1].civ, c); assert.equal(b.players[1].bot, 'facil'); assert.equal(b.campana, undefined);
    assert.equal(deserialize(serialize(b)).revancha, c);
  }
  assert.ok(hayRevancha('talleres') && hayRevancha('comuna'));
});

test('la batalla final: van los que ya ayudaste, de a uno, y se puede ganar con cualquiera', () => {
  const solo = crearFinal('mercado', 'liga', []); solo.tick = 5000; assert.equal(llegaAliado(solo), null);
  const s = crearFinal('comuna', 'comuna', ['comuna', 'huelga', 'hegemonia', 'talleres']); assert.deepEqual(s.campana!.aliados, ['huelga', 'hegemonia'], 'ni el propio ni los del otro bando');
  assert.equal(llegaAliado(s), null); s.tick = 1500; const a = llegaAliado(s)!; assert.equal(a.civ, 'huelga'); assert.equal(units(s, 0, a.tipo).length, a.n); assert.equal(llegaAliado(s), null, 'el otro tarda');
  assert.deepEqual(deserialize(serialize(s)).campana, s.campana);
});
// Medido en 30 batallas, un bot normal gana el 63%: con solo cinco, pedir tres fallaría por azar una de cada cuatro veces.
for (const b of BANDOS) test(`se puede ganar la batalla final: ${CAMPANA.campanas[b].titulo}`, () => {
  const todos = CAMPANA.campanas[b].capitulos.map((k) => k.civ), r = todos.map((c, i) => jugar(crearFinal(b, c, todos), i % 2, 2700));
  if (process.env.VER) console.log(b, r.map((x, i) => `${todos[i]} ${x.s.winner === 0 ? 'gana' : 'pierde'} ${Math.round(x.s.tick / 600)}m paso ${x.s.campana!.paso}`).join(' | '));
  assert.ok(r.filter((x) => x.s.winner === 0).length >= 2, 'un bot normal gana al menos con dos de las cinco');
});
test('el progreso viejo sigue valiendo, y la mesa se abre con las dos campañas', () => {
  const p = { ...progresoVacio(), hechos: ['talleres', 'comuna', 'propiedad'] as CivId[] }; // así quedaba guardado antes
  assert.equal(avance(p, 'mercado'), 2); assert.equal(siguiente(p, 'mercado'), 'liga'); assert.equal(siguiente(p, 'comuna'), 'huelga'); assert.ok(!hayMesa(p));
  const q = { ...p, hechos: [...CIV_IDS] }; assert.equal(siguiente(q, 'comuna'), 'final'); assert.ok(hayMesa({ ...q, finales: [...BANDOS] }));
});
test('después de perder se puede volver con ayuda', () => {
  const a = crearCapitulo('hegemonia'), b = crearCapitulo('hegemonia', true); assert.equal(a.players[1].bot, 'normal'); assert.equal(b.players[1].bot, 'facil'); assert.ok(b.players[0].res.comida > a.players[0].res.comida); assert.equal(units(b, 0, 'lancero').length, 3);
});

test('la campaña se gana jugando con calma, y el rival no la termina antes de tiempo', () => {
  // Alguien que da órdenes una de cada tres veces. Antes, el primer capítulo del Mercado se perdía siempre.
  for (const k of CAMPANA.capitulos) {
    const s = crearCapitulo(k.civ), K = capituloDeCampana(s.campana!); let fin = false;
    while (s.tick < 15000 && s.winner === null && !fin) { s.players[0].bot = (s.tick + 10) % 200 < 70 ? 'normal' : null; step(s); if (s.tick % 2) continue; if (dilemaDe(s)) elegir(s, 0); fin = pasoCampana(s) === 'fin'; }
    assert.ok(fin || s.winner === 0, `${k.titulo}: ${s.winner === 1 ? 'lo perdió' : 'no terminó'} en el objetivo ${s.campana!.paso + 1} de ${K.mision.length}`);
  }
});
test('el rival aprieta más en cada capítulo, y menos con «Más fácil»', () => {
  for (const b of BANDOS) {
    const r = CAMPANA.campanas[b].capitulos.map((k) => crearCapitulo(k.civ).campana!.ritmo!), f = crearFinal(b, CAMPANA.campanas[b].capitulos[0].civ, []).campana!.ritmo!;
    r.reduce((a, q) => { assert.ok(q.tope > a.tope && q.primera < a.primera, b); return q; }); assert.ok(f.tope > r[4].tope, b);
    const m = crearCapitulo(CAMPANA.campanas[b].capitulos[4].civ, true).campana!.ritmo!; assert.ok(m.tope < r[4].tope && m.primera > r[4].primera);
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aplicar, CAMPANA, capituloDe, crearCapitulo, crearRevancha, DICHOS, dilemaDe, elegir, hayRevancha, mide, pasoCampana, PAUSA, queTarjeta, quienDice, TARJETAS, type TarjetaId } from '../src/campana';
import { bloqueDe, BUILDINGS, CIV_IDS, MAPAS, UNITS, type CivId } from '../src/sim/data';
import { deserialize, serialize } from '../src/sim/state';
import { step } from '../src/sim/step';
import { game, run, units } from './util';

const FICHAS = CIV_IDS.map((c) => CAMPANA.fichas[c]);
test('hay un capítulo por facción, siempre contra el otro bando, y se alternan', () => {
  assert.deepEqual(CAMPANA.capitulos.map((k) => k.civ).sort(), [...CIV_IDS].sort());
  for (const k of CAMPANA.capitulos) {
    assert.notEqual(bloqueDe(k.civ), bloqueDe(k.rival), k.titulo); assert.equal(k.mision.length, 4); assert.equal(k.dilemas.length, 2);
    for (const m of k.mision) if (m.mide === 'edificio') assert.ok(m.que! in BUILDINGS); else if (m.mide === 'unidad') assert.ok(m.que! in UNITS);
  }
  assert.deepEqual(new Set(CAMPANA.capitulos.map((k) => k.rival)).size, 8, 'cada facción es rival una vez');
  for (let i = 0; i < 8; i += 2) assert.notEqual(bloqueDe(CAMPANA.capitulos[i].civ), bloqueDe(CAMPANA.capitulos[i + 1].civ));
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
  assert.equal(Object.keys(DICHOS).length, 8 * 7);
});
test('los dilemas no tienen una opción gratis y otra cara: las dos cuestan algo', () => {
  for (const k of CAMPANA.capitulos) for (const d of k.dilemas) {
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
export function jugar(c: CivId, op: number, tope = 1800) {
  const s = crearCapitulo(c), K = capituloDe(c); s.players[0].bot = 'normal'; const cuando: number[] = [];
  while (s.tick < tope * 10 && s.winner === null) {
    step(s); if (s.tick % 2) continue;
    if (dilemaDe(s)) elegir(s, op);
    const q = pasoCampana(s); if (q) cuando.push(Math.round(s.tick / 10)); if (q === 'fin') break;
  }
  return { s, cuando, falta: K.mision[s.campana!.paso], va: K.mision[s.campana!.paso] ? mide(s, K.mision[s.campana!.paso]) : 0 };
}
for (const k of CAMPANA.capitulos) test(`se puede terminar: ${k.titulo}`, () => {
  for (const op of [0, 1]) {
    const r = jugar(k.civ, op); if (process.env.VER) console.log(k.civ, op, r.cuando.join(' '), r.falta ? `falta ${r.falta.mide} ${r.va}/${r.falta.n} ganó ${r.s.winner}` : 'terminado');
    assert.equal(r.falta, undefined, `falta ${r.falta?.texto} (${r.va})`);
  }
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

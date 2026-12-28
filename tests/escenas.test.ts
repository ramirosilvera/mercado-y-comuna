import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { BANDOS } from '../src/campana';
import { CIV_IDS } from '../src/sim/data';
import { rueda } from '../src/sim/rasgos';
import { step } from '../src/sim/step';
import { bandoDe, ESCENAS, Funcion, guionDe, medidorDe, vozDe, type Momento, type Pieza } from '../src/escenas';

const PIEZAS: Pieza[] = [...CIV_IDS, ...BANDOS.flatMap((b) => [`final_${b}`, `campana_${b}`] as Pieza[])];

const todas = PIEZAS.flatMap((c) => (['apertura', 'cierre'] as Momento[]).flatMap((m) => { const g = guionDe(c, m); return g ? [{ c, m, g }] : []; }));
const correr = (c: Pieza, m: Momento, ver: (f: Funcion) => void = () => {}) => { const f = new Funcion(c, m, guionDe(c, m)!); f.prepara(step); let n = 0; while (f.paso() !== 'fin') { assert.ok(n++ < 1000, 'la escena no termina'); step(f.s); ver(f); } return f; };

test('las escenas se actúan enteras, duran lo justo y nadie desobedece', () => {
  assert.equal(todas.length, 28);
  for (const { c, m, g } of todas) {
    const f = correr(c, m), seg = g.tomas.reduce((n, t) => n + t.seg, 0);
    assert.deepEqual(f.fallas, [], `${c} ${m}`); assert.equal(f.s.winner, null); const [min, max] = c.startsWith('campana_') ? [40, 60] : [22, 36]; assert.ok(seg >= min && seg <= max, `${c} ${m}: ${seg} s`);
    for (const t of g.tomas) assert.ok(t.texto.length <= 110, `subtítulo largo: ${t.texto}`);
  }
});
test('todas las piezas abren y cierran, y ningún bando se queda con la última palabra', () => {
  assert.deepEqual(Object.keys(ESCENAS).filter((k) => k !== 'nota').sort(), [...PIEZAS].sort());
  for (const c of PIEZAS) {
    const t = guionDe(c, 'cierre')!.tomas, u = t[t.length - 1]; assert.ok(u.rotulo?.includes('?'), c);
    // El capítulo lo cierra el otro bando; en el epílogo hablan los dos.
    if (c.startsWith('campana_')) assert.equal(new Set(t.map((q) => q.dice)).size, 2, c); else assert.notEqual(u.dice, bandoDe(c), c);
  }
});
test('los dos bandos tienen las mismas escenas y casi el mismo tiempo', () => {
  const [a, b] = BANDOS.map((q) => { const l = todas.filter((x) => bandoDe(x.c) === q).flatMap((x) => x.g.tomas); return { n: l.length, seg: l.reduce((k, t) => k + t.seg, 0), letras: l.reduce((k, t) => k + t.texto.length, 0) }; });
  assert.equal(a.n, b.n); assert.ok(Math.abs(a.seg - b.seg) / a.seg < 0.05, `${a.seg} y ${b.seg} segundos`); assert.ok(Math.abs(a.letras - b.letras) / a.letras < 0.05, `${a.letras} y ${b.letras} letras`);
});
test('lo que se ve pasa de verdad: el número del cierre supera al de la apertura', () => {
  for (const c of CIV_IDS) {
    if (c === 'propiedad') continue; // su apertura es antes de que haya dueños
    let tope = 0; const a = medidorDe(correr(c, 'apertura').s).lleno; correr(c, 'cierre', (f) => { if (f.actual.dato) tope = Math.max(tope, medidorDe(f.s).lleno); }); assert.ok(tope > a && tope >= 0.3, `${c}: ${a} y ${tope}`);
  }
});
test('nadie muere donde el relato dice que no', () => {
  for (const { c, m } of todas) { const f = correr(c, m), n = f.s.players[0].stats.lost + f.s.players[1].stats.lost, s = f.s.players[0].stats.sumadas ?? 0; if (c === 'liga' && m === 'cierre' || c.startsWith('final_') && m === 'cierre') assert.ok(n > 0, c); else assert.equal(n - s, 0, `${c} ${m}`); }
  assert.equal(correr('hegemonia', 'cierre').s.players[0].stats.sumadas, 5); assert.ok(correr('planificacion', 'cierre').s.players[0].plan?.cumplida);
});
test('cada toma tiene voz y le entra el texto (40 kbps)', () => {
  for (const { c, m, g } of todas) g.tomas.forEach((t, i) => { const f = `arte/voz/${vozDe(c, m, i)}.mp3`; assert.ok(existsSync(f), f); assert.ok(statSync(f).size / 5000 + 0.8 <= t.seg, `${f} no entra en ${t.seg} s`); });
});
test('El año flaco: en la apertura la rueda está parada y en el cierre arranca con la deuda a cuestas', () => {
  const a = correr('demanda', 'apertura'); assert.equal(rueda(a.s, 0), 0); assert.ok(a.s.ents.filter((e) => e.owner === 0 && e.kind === 'unit').every((e) => e.kind === 'unit' && e.order.t === 'idle'), 'al final nadie trabaja');
  let tope = 0; const z = correr('demanda', 'cierre', (f) => { tope = Math.max(tope, rueda(f.s, 0)); });
  assert.ok(tope > 0.6, `la rueda llegó a ${tope}`); assert.ok(z.s.players[0].deuda! > 0);
});
test('no sobra ninguna voz de escena', () => {
  const van = new Set(todas.flatMap(({ c, m, g }) => g.tomas.map((_, i) => `${vozDe(c, m, i)}.mp3`)));
  for (const f of readdirSync('arte/voz')) if (f.startsWith('c-esc-')) assert.ok(van.has(f), `sobra ${f}`);
});

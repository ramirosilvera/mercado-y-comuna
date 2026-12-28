import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { bloqueDe, CIV_IDS, type CivId } from '../src/sim/data';
import { rueda } from '../src/sim/rasgos';
import { step } from '../src/sim/step';
import { ESCENAS, Funcion, guionDe, vozDe, type Momento } from '../src/escenas';

const todas = CIV_IDS.flatMap((c) => (['apertura', 'cierre'] as Momento[]).flatMap((m) => { const g = guionDe(c, m); return g ? [{ c, m, g }] : []; }));
const correr = (c: CivId, m: Momento, ver: (f: Funcion) => void = () => {}) => { const f = new Funcion(c, m, guionDe(c, m)!); f.prepara(step); let n = 0; while (f.paso() !== 'fin') { assert.ok(n++ < 1000, 'la escena no termina'); step(f.s); ver(f); } return f; };

test('las escenas se actúan enteras, duran lo justo y nadie desobedece', () => {
  assert.ok(todas.length >= 2);
  for (const { c, m, g } of todas) {
    const f = correr(c, m), seg = g.tomas.reduce((n, t) => n + t.seg, 0);
    assert.deepEqual(f.fallas, [], `${c} ${m}`); assert.equal(f.s.winner, null); assert.ok(seg >= 22 && seg <= 36, `${c} ${m}: ${seg} s`);
    for (const t of g.tomas) assert.ok(t.texto.length <= 110, `subtítulo largo: ${t.texto}`);
  }
});
test('quien tiene apertura tiene cierre, y el cierre lo termina el otro bando', () => {
  for (const c of Object.keys(ESCENAS).filter((k) => k !== 'nota') as CivId[]) {
    assert.ok(guionDe(c, 'apertura') && guionDe(c, 'cierre'), c); const u = guionDe(c, 'cierre')!.tomas.slice(-1)[0]; assert.notEqual(u.dice, bloqueDe(c)); assert.ok(u.rotulo?.includes('?'));
  }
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

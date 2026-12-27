import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { DESCANSO, FRASES, Turnos } from '../src/audio/turnos';
import { CIV_IDS, RULES, UNITS } from '../src/sim/data';

const hay = (g: string) => Object.keys(FRASES).filter((k) => k === g || new RegExp(`^${g}-\\d+$`).test(k)).length;

test('cada frase tiene su audio, y no sobra ninguno', () => {
  for (const k of Object.keys(FRASES)) assert.ok(existsSync(`arte/voz/${k}.mp3`), `falta ${k}`);
  for (const f of readdirSync('arte/voz')) assert.ok(f.slice(0, -4) in FRASES, `sobra ${f}`);
  const v = JSON.parse(readFileSync('data/voces.json', 'utf8'));
  for (const [k, [quien]] of Object.entries(FRASES)) assert.ok(v.hablantes[quien], `${k}: no existe la voz ${quien}`);
});

test('cada unidad contesta al elegirla, al moverse y al pelear, con variantes', () => {
  for (const [t, d] of Object.entries(UNITS)) {
    assert.ok(hay(`${t}-elige`) >= 3, `${t} elige`); assert.ok(hay(`${t}-va`) >= 2, `${t} va`); assert.ok(hay(`${t}-nace`) >= 1, `${t} nace`);
    if (d.heal) assert.ok(hay(`${t}-cura`) >= 2); else if (t !== 'caravana') assert.ok(hay(`${t}-ataca`) >= 2, `${t} ataca`);
  }
  for (const k of ['comida', 'madera', 'metal', 'piedra', 'granja', 'obra', 'repara']) assert.ok(hay(`trabajador-${k}`) >= 2, k);
});

test('cada era, mejora, facción y recurso que falta tiene su frase', () => {
  for (let era = 2; era <= RULES.eras.length; era++) for (const k of [`era-${era}`, `era-rival-${era}`]) assert.ok(FRASES[k], k);
  for (const k of Object.keys(RULES.upgrades)) assert.ok(FRASES[`mejora-${k}`], k);
  for (const c of CIV_IDS) assert.ok(FRASES[`lema-${c}`], c);
  for (const r of ['comida', 'materiales', 'metal', 'piedra']) assert.ok(FRASES[`falta-${r}`], r);
});

test('una voz a la vez: el aviso manda y la unidad no repite la misma frase', () => {
  const T = new Turnos();
  assert.ok(T.pedir('ataque-sede', 'aviso', 0));
  assert.equal(T.pedir('milicia-elige', 'unidad', 0.5), null, 'mientras hay un aviso, las unidades se callan');
  let antes = '', seguidas = 0;
  for (let t = 10; t < 200; t += 6) { const q = T.pedir('milicia-elige', 'unidad', t)!; assert.ok(q); if (q.clave === antes) seguidas++; antes = q.clave; }
  assert.equal(seguidas, 0);
  assert.equal(T.pedir('milicia-elige', 'unidad', 300)!.corta, false);
  assert.equal(T.pedir('jinete-elige', 'unidad', 300.3)!.corta, true, 'elegir otra corta a la anterior');
  assert.ok(T.pedir('ataque-aldea', 'aviso', 300.5)!.corta, 'el aviso corta a la unidad');
});

test('no cansa: el mismo aviso espera, y tocar muchas veces lo mismo se queda sin palabras', () => {
  const T = new Turnos();
  assert.ok(T.pedir('lleno', 'aviso', 0)); assert.equal(T.pedir('lleno', 'aviso', DESCANSO - 1), null); assert.ok(T.pedir('lleno', 'aviso', DESCANSO + 1));
  let dijo = 0; for (let i = 0; i < 12; i++) if (T.pedir('milicia-elige', 'unidad', 60 + i)) dijo++;
  assert.equal(dijo, 3);
  // Se junta mucho a la vez: como mucho queda uno esperando.
  const U = new Turnos(), l = ['ataque-aldea', 'falta-metal', 'avistado', 'lleno', 'cerca', 'tiempo'].filter((g) => U.pedir(g, 'aviso', 0));
  assert.ok(l.length < 6 && l.length >= 2, String(l.length));
  assert.equal(new Turnos().pedir('no-existe', 'aviso', 0), null);
});

test('la unidad nueva saluda solo si nadie habla', () => {
  const T = new Turnos(); T.pedir('milicia-elige', 'unidad', 0);
  assert.equal(T.pedir('lancero-nace', 'fondo', 0.5), null); assert.ok(T.pedir('lancero-nace', 'fondo', 6)); assert.equal(T.pedir('lancero-nace', 'fondo', 12), null);
});

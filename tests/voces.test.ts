import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { Comentarios, DESCANSO, FRASES, PROPIAS, Turnos } from '../src/audio/turnos';
import { CIV_IDS, CIVS, RULES, UNITS } from '../src/sim/data';

const F = JSON.parse(readFileSync('data/voces-facciones.json', 'utf8')) as { hablantes: Record<string, Record<string, unknown>>; frases: Record<string, Record<string, [string, string]>>; rival: Record<string, Record<string, string>> };

const T4 = JSON.parse(readFileSync('data/voces-tropas.json', 'utf8')) as { hablantes: Record<string, unknown>; frases: Record<string, Record<string, Record<string, string>>> }, BASICAS = ['milicia', 'lancero', 'tirador', 'jinete'];
const hay = (g: string) => Object.keys(FRASES).filter((k) => k === g || new RegExp(`^${g}-\\d+$`).test(k)).length;

test('cada frase tiene su audio, y no sobra ninguno', () => {
  for (const k of Object.keys(FRASES)) assert.ok(existsSync(`arte/voz/${k}.mp3`), `falta ${k}`);
  for (const f of readdirSync('arte/voz')) assert.ok(f.slice(0, -4) in FRASES || f.startsWith('c-esc-'), `sobra ${f}`); // las de las escenas, en escenas.test.ts
  const v = JSON.parse(readFileSync('data/voces.json', 'utf8'));
  for (const [k, [quien]] of Object.entries(FRASES)) if (!k.includes('.')) assert.ok(v.hablantes[quien], `${k}: no existe la voz ${quien}`);
  for (const [k, [quien]] of Object.entries(PROPIAS)) { const [c, q] = quien.split('.'); assert.ok(q === 'coro' || F.hablantes[c][q] || T4.hablantes[q], `${k}: no existe la voz ${quien}`); }
});

test('cada unidad contesta al elegirla, al moverse y al pelear, con variantes', () => {
  for (const [t0, d] of Object.entries(UNITS)) for (const t of BASICAS.includes(t0) ? CIV_IDS.map((c) => `${c}.${t0}`) : [t0]) {
    assert.ok(hay(`${t}-elige`) >= 3, `${t} elige`); assert.ok(hay(`${t}-va`) >= 2, `${t} va`); assert.ok(hay(`${t}-nace`) >= 1, `${t} nace`);
    if (d.heal) assert.ok(hay(`${t}-cura`) >= 2); else if (t0 !== 'caravana') assert.ok(hay(`${t}-ataca`) >= 2, `${t} ataca`);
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
  assert.equal(T.pedir('maestro-elige', 'unidad', 0.5), null, 'mientras hay un aviso, las unidades se callan');
  let antes = '', seguidas = 0;
  for (let t = 10; t < 200; t += 6) { const q = T.pedir('maestro-elige', 'unidad', t)!; assert.ok(q); if (q.clave === antes) seguidas++; antes = q.clave; }
  assert.equal(seguidas, 0);
  assert.equal(T.pedir('maestro-elige', 'unidad', 300)!.corta, false);
  assert.equal(T.pedir('explorador-elige', 'unidad', 300.3)!.corta, true, 'elegir otra corta a la anterior');
  assert.ok(T.pedir('ataque-aldea', 'aviso', 300.5)!.corta, 'el aviso corta a la unidad');
});

test('no cansa: el mismo aviso espera, y tocar muchas veces lo mismo se queda sin palabras', () => {
  const T = new Turnos();
  assert.ok(T.pedir('lleno', 'aviso', 0)); assert.equal(T.pedir('lleno', 'aviso', DESCANSO - 1), null); assert.ok(T.pedir('lleno', 'aviso', DESCANSO + 1));
  let dijo = 0; for (let i = 0; i < 12; i++) if (T.pedir('maestro-elige', 'unidad', 60 + i)) dijo++;
  assert.equal(dijo, 3);
  // Se junta mucho a la vez: como mucho queda uno esperando.
  const U = new Turnos(), l = ['ataque-aldea', 'falta-metal', 'avistado', 'lleno', 'cerca', 'tiempo'].filter((g) => U.pedir(g, 'aviso', 0));
  assert.ok(l.length < 6 && l.length >= 2, String(l.length));
  assert.equal(new Turnos().pedir('no-existe', 'aviso', 0), null);
});

test('la unidad nueva saluda solo si nadie habla', () => {
  const T = new Turnos(); T.pedir('maestro-elige', 'unidad', 0);
  assert.equal(T.pedir('maestro-nace', 'fondo', 0.5), null); assert.ok(T.pedir('maestro-nace', 'fondo', 6)); assert.equal(T.pedir('maestro-nace', 'fondo', 12), null);
});

test('las diez facciones hablan lo mismo: igual cantidad, largo parecido y ninguna frase repetida', () => {
  assert.deepEqual(Object.keys(F.frases).sort(), [...CIV_IDS].sort());
  const claves = Object.keys(F.frases.comuna).sort(), largo = (c: string) => Object.values(F.frases[c]).reduce((a, [, t]) => a + t.length, 0) / claves.length;
  for (const c of CIV_IDS) { assert.deepEqual(Object.keys(F.frases[c]).sort(), claves, c); assert.ok(Math.abs(largo(c) / largo('comuna') - 1) < 0.2, `${c}: ${largo(c)}`); }
  const limpio = (t: string) => t.toLowerCase().replace(/[^a-záéíóúñü ]/g, ''), vistas = new Map<string, string>();
  for (const [k, [, t]] of [...Object.entries(FRASES).filter(([k]) => !k.includes('.')), ...CIV_IDS.flatMap((c) => Object.entries(F.frases[c]).map(([k, v]) => [`${c}.${k}`, v] as const)), ...CIV_IDS.flatMap((c) => BASICAS.flatMap((u) => Object.entries(T4.frases[c][u]).map(([k, t]) => [`${c}.${u}-${k}`, ['', t]] as [string, [string, string]]))), ...CIV_IDS.flatMap((c) => Object.entries(F.rival[c]).map(([k, t]) => [`${c}.rival-${k}`, ['', t]] as [string, [string, string]]))]) {
    assert.ok(!vistas.has(limpio(t)) || !k.includes('.'), `${k} repite ${vistas.get(limpio(t))}: ${t}`); vistas.set(limpio(t), k);
  }
  // Solo la Comuna habla a coro, y las cinco lo hacen la misma cantidad de veces.
  const coros = (c: string) => Object.values(F.frases[c]).filter(([q]) => q === 'coro').length;
  for (const c of CIV_IDS) assert.equal(coros(c), CIVS[c].bloque === 'comuna' ? coros('comuna') : 0, c);
});

test('cada tropa básica tiene sus frases en cada facción: igual cantidad y largo parecido, y ninguna nombra un arma que cambia con las eras', () => {
  assert.deepEqual(Object.keys(T4.frases).sort(), [...CIV_IDS].sort());
  const claves = ['ataca-1', 'ataca-2', 'elige-1', 'elige-2', 'elige-3', 'nace-1', 'va-1', 'va-2'], largo = (c: string) => BASICAS.flatMap((u) => Object.values(T4.frases[c][u])).join('').length;
  for (const c of CIV_IDS) {
    assert.deepEqual(Object.keys(T4.frases[c]).sort(), [...BASICAS].sort(), c); assert.ok(Math.abs(largo(c) / largo('comuna') - 1) < 0.2, `${c}: ${largo(c)}`);
    for (const u of BASICAS) {
      assert.deepEqual(Object.keys(T4.frases[c][u]).sort(), claves, `${c} ${u}`); const l = Object.values(T4.frases[c][u]);
      assert.equal(l.filter((t) => t[0] === '*').length, CIVS[c].bloque === 'comuna' ? 1 : 0, `${c} ${u}: coro`);
      for (const t of l) assert.ok(!/lanza|honda|arco|flecha|ballesta|fusil|espada|pica\b|granada/i.test(t), `${c} ${u}: ${t}`);
    }
  }
});

test('trabajador y tropas básicas hablan siempre como su facción, cada una con lo suyo; en grupo grita la facción', () => {
  for (const c of CIV_IDS) {
    const T = new Turnos(c), oye = (g: string) => Array.from({ length: 60 }, (_, i) => T.pedir(g, 'unidad', i * 10)!.clave);
    for (const g of ['trabajador-elige', 'trabajador-va', 'trabajador-obra', 'trabajador-ataca', 'trabajador-madera', 'trabajador-repara']) assert.ok(oye(g).every((k) => k.startsWith(`${c}.`)), `${c} ${g}`);
    for (const u of BASICAS) for (const q of ['elige', 'va', 'ataca', 'nace']) assert.ok(oye(`${u}-${q}`).every((k) => k.startsWith(`${c}.${u}-${q}`)), `${c} ${u}-${q}`);
    assert.equal(new Set(oye('tropa-ataca')).size, 3, c);
    assert.ok(oye(`${CIVS[c].tropa}-elige`).every((k) => k.startsWith(CIVS[c].tropa)));
  }
  assert.ok(!new Turnos().pedir('trabajador-elige', 'unidad', 0)!.clave.includes('.'), 'mirando a los bots no habla ninguna facción');
  assert.equal(new Turnos().pedir('milicia-elige', 'unidad', 0), null);
});

test('como rivales, las diez comentan lo mismo y con el mismo largo', () => {
  const claves = ['ataca', 'era', 'gana', 'pierde', 'saluda'].flatMap((m) => [`${m}-1`, `${m}-2`]), largo = (c: string) => Object.values(F.rival[c]).join('').length;
  for (const c of CIV_IDS) { assert.deepEqual(Object.keys(F.rival[c]).sort(), claves, c); assert.ok(Math.abs(largo(c) / largo('comuna') - 1) < 0.2, `${c}: ${largo(c)}`); }
});

test('el rival comenta poco: espera a que nadie hable, descansa dos minutos y no se repite', () => {
  const R = new Comentarios('liga');
  R.pasa('saluda', 10); assert.equal(R.toca(11, false), null); assert.match(R.toca(13, true)!, /^liga\.rival-saluda-/); assert.equal(R.toca(14, true), null);
  R.pasa('ataca', 60); assert.equal(R.toca(61, true), null, 'todavía descansa');
  R.pasa('ataca', 140); assert.equal(R.toca(160, true), null, 'un comentario tarde no se dice'); assert.equal(R.toca(161, true), null);
  const dichas: string[] = []; for (let t = 300; t < 6000; t++) { R.pasa((['ataca', 'era', 'gana', 'pierde', 'saluda'] as const)[t % 5], t); const k = R.toca(t, true); if (k) { dichas.push(`${t}`); dichas.push(k); } }
  const f = dichas.filter((_, i) => i % 2), t = dichas.filter((_, i) => !(i % 2)).map(Number);
  assert.equal(new Set(f).size, f.length); assert.ok(f.length >= 8 && f.length <= 9, String(f.length)); assert.ok(t.every((x, i) => !i || x - t[i - 1] >= Comentarios.CADA));
});

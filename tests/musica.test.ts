import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMA, hz, leer, TEMAS } from '../src/audio/musica';
import { readFileSync } from 'node:fs';
import { COMPASES, CONJUNTOS, SIEMPRE } from '../src/audio/orquesta';
import { CIV_IDS } from '../src/sim/data';

test('Cada facción y cada pantalla tiene su tema, con los compases completos', () => {
  for (const k of ['menu', 'historia', 'armar', ...CIV_IDS]) assert.ok(TEMAS[k], k);
  for (const [k, T] of Object.entries(TEMAS)) {
    for (const [frase, acordes] of [[T.A, T.acordesA], [T.B, T.acordesB]] as const) {
      assert.equal(frase.length, 4, k); assert.equal(acordes.length, 4, k);
      for (const c of frase) {
        const notas = leer(c), ultima = notas[notas.length - 1];
        assert.equal(ultima[0] + ultima[2], T.compas, `${k}: "${c}" no llena el compás`);
        for (const [, g] of notas) if (g !== null) assert.ok(hz(T, g) > 80 && hz(T, g) < 2200, `${k}: nota fuera de rango en "${c}"`);
      }
    }
  }
  assert.ok(FORMA.length >= 8);
});

test('No hay dos temas con la misma melodía', () => {
  const m = Object.values(TEMAS).map((T) => [...T.A, ...T.B].join('|'));
  assert.equal(new Set(m).size, m.length);
  assert.equal(new Set(Object.values(TEMAS).map((T) => T.nombre)).size, m.length);
});

test('Cada tema tiene su conjunto propio y todos los instrumentos están grabados', () => {
  const indice = JSON.parse(readFileSync('arte/sonido/indice.json', 'utf8'));
  for (const k of Object.keys(TEMAS)) for (const q of [...Object.values(CONJUNTOS[k]), ...SIEMPRE]) assert.ok(indice[q], `${k}: falta ${q}`);
  assert.equal(new Set(Object.values(CONJUNTOS).map((c) => Object.values(c).join())).size, Object.keys(TEMAS).length);
  assert.ok(COMPASES >= 48);
});

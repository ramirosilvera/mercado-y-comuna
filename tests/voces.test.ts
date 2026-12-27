import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { RULES } from '../src/sim/data';

test('cada frase tiene su audio y cada era tiene sus dos anuncios', () => {
  const v = JSON.parse(readFileSync('data/voces.json', 'utf8'));
  for (const k of Object.keys(v.frases)) assert.ok(existsSync(`arte/voz/${k}.mp3`), `falta ${k}`);
  for (let era = 2; era <= RULES.eras.length; era++) for (const k of [`era-${era}`, `era-rival-${era}`]) assert.ok(v.frases[k], `falta la frase ${k}`);
});

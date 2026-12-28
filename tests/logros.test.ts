/** Logros, títulos y provocaciones. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alGanar, enPartida, LOGROS, LOGRO_IDS, titulo } from '../src/logros';
import { CIV_IDS } from '../src/sim/data';
import { GOLPE_IDS, GOLPES } from '../src/sim/pensadores';
import { createGame } from '../src/sim/state';
import voces from '../data/voces.json';

const FR = voces.frases as unknown as Record<string, [string, string]>;
const juego = (civ: (typeof CIV_IDS)[number] = 'talleres') => createGame(5, [{ civ, bot: null }, { civ: 'comuna', bot: 'dificil' }], { pensadores: true, ovejas: true, sellos: true });

test('cada logro tiene nombre y explicación propios', () => {
  assert.equal(LOGRO_IDS.length, 18); assert.equal(new Set(LOGRO_IDS.map((l) => LOGROS[l][0])).size, 18);
  for (const l of LOGRO_IDS) assert.ok(LOGROS[l][1].endsWith('.') && LOGROS[l][1].length < 80, l);
});

test('ganar da los que corresponden, y perder ninguno', () => {
  const s = juego(), H = { tiene: [], civs: [] as string[] }; s.tick = 600 * 11; s.winner = 1; assert.deepEqual(alGanar(s, H), []); assert.deepEqual(H.civs, []);
  s.winner = 0; s.endReason = 'sede'; assert.deepEqual(alGanar(s, H).sort(), ['calle', 'conquista', 'postre', 'primera']);
  s.ents.find((e) => e.owner === 0 && e.type === 'sede')!.hp = 5; s.tick = 600 * 36; s.endReason = 'idea';
  assert.deepEqual(alGanar(s, H).sort(), ['calle', 'idea', 'pelo', 'primera', 'sobremesa']); assert.deepEqual(H.civs, ['talleres']);
});

test('ganar con las cinco facciones de un bando da el logro de ese bando y no el otro', () => {
  const H = { tiene: [], civs: [] as string[] }; let l: string[] = [];
  for (const c of ['talleres', 'liga', 'propiedad', 'destruccion', 'demanda'] as const) { const s = juego(c); s.winner = 0; l = alGanar(s, H); }
  assert.ok(l.includes('mercado') && !l.includes('comuna'));
});

test('en la partida: ovejas, sellos y convencidas cuentan; con palabras mágicas, nada', () => {
  const s = juego(); s.tick = 1; assert.deepEqual(enPartida(s), []);
  s.players[0].stats.ovejas = 6; s.players[0].stats.sumadas = 10; for (const q of s.sellos!) q.de = 0;
  assert.deepEqual(enPartida(s).sort(), ['convence', 'pastor', 'sellos']);
  s.trampa = true; assert.deepEqual(enPartida(s), []); s.winner = 0; assert.deepEqual(alGanar(s, { tiene: [], civs: [] }), []);
});

test('el título sube con el puntaje y es propio de cada bando', () => {
  const pasos = [0, 1500, 2500, 3500, 5000, 7000, 9500, 13000];
  assert.equal(new Set(pasos.flatMap((p) => [titulo('mercado', p), titulo('comuna', p)])).size, 16); assert.equal(titulo('comuna', 1499), titulo('comuna', 0));
});

test('las 14 provocaciones tienen voz y respuesta de los dos bandos; cada golpe dice lo que se lee', () => {
  for (let n = 1; n <= 14; n++) { assert.ok(FR[`dicho-${n}`]?.[1]); assert.notEqual(FR[`replica-mercado-${n}`]?.[1], FR[`replica-comuna-${n}`]?.[1]); }
  for (const g of GOLPE_IDS) for (const b of ['mercado', 'comuna'] as const) assert.equal(FR[`golpe-${g}-${b}`][1], GOLPES[g][b].grito);
});

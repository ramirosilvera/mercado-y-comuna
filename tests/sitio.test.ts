import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CIVS, CIV_IDS, MAPAS } from '../src/sim/data';

const X = JSON.parse(readFileSync('sitio/datos.json', 'utf8')) as { whatsapp: string; test: { p: string; o: [string, Record<string, number>][] }[] };
const pagina = readFileSync('sitio/index.html', 'utf8');

test('la página ofrece los mismos archivos que publica la compilación', () => {
  const pide = [...pagina.matchAll(/__BAJAR__([^"]+)"/g)].map((m) => m[1]).sort(), pc = JSON.parse(readFileSync('pc/package.json', 'utf8')).build;
  assert.deepEqual(pide, [pc.linux.artifactName, pc.nsis.artifactName, pc.portable.artifactName].map((n: string, i) => n.replace('${ext}', i ? 'exe' : 'AppImage')).concat('lucha-de-clases.apk', 'lucha-de-clases.ipa').sort());
});
test('la página cuenta bien facciones y mapas, y tiene sus dibujos', () => {
  assert.equal(CIV_IDS.length, 10); assert.equal(Object.keys(MAPAS).length, 13);
  for (const c of CIV_IDS) assert.ok(existsSync(`sitio/img/${CIVS[c].tropa}.webp`), c);
  for (const [, f] of pagina.matchAll(/(?:src|poster|data-video)="(img\/[^"]+)"/g)) assert.ok(existsSync(`sitio/${f}`), f);
  assert.match(X.whatsapp, /mercado-y-comuna\/age-of-ideology\//);
});
test('en el test de la página puede salir cualquiera de las diez, sin inclinarse a un bando', () => {
  const max = Object.fromEntries(CIV_IDS.map((c) => [c, X.test.reduce((a, q) => a + Math.max(...q.o.map((x) => x[1][c] ?? 0)), 0)]));
  const sale: Record<string, number> = {}; let total = 0;
  const probar = (i: number, p: Record<string, number>) => {
    if (i === X.test.length) { let mejor = '', m = -1; for (const c of CIV_IDS) if ((p[c] ?? 0) / max[c] > m) { m = (p[c] ?? 0) / max[c]; mejor = c; } sale[mejor] = (sale[mejor] ?? 0) + 1; total++; return; }
    for (const [, v] of X.test[i].o) { const q = { ...p }; for (const k in v) q[k] = (q[k] ?? 0) + v[k]; probar(i + 1, q); }
  };
  probar(0, {});
  for (const c of CIV_IDS) assert.ok((sale[c] ?? 0) / total > 0.04, `${c} sale ${sale[c] ?? 0} de ${total}`);
  const m = CIV_IDS.filter((c) => CIVS[c].bloque === 'mercado').reduce((a, c) => a + sale[c], 0) / total;
  assert.ok(m > 0.42 && m < 0.58, `el Mercado sale ${(100 * m).toFixed(0)}%`);
});

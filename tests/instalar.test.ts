import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('El instalador pide los mismos archivos que publica la compilación', () => {
  const pagina = readFileSync('web/instalar.html', 'utf8');
  const pc = JSON.parse(readFileSync('pc/package.json', 'utf8')).build, ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  const pide = [...pagina.matchAll(/archivo: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(pide, [pc.nsis.artifactName.replace('${ext}', 'exe'), 'mercado-y-comuna.apk', pc.linux.artifactName.replace('${ext}', 'AppImage')]);
  assert.match(ci, /gh release create .*mercado-y-comuna\.apk MercadoYComuna-\*/);
  assert.match(ci, /needs: \[apk, humo-android, pc\]/);
});

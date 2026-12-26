// Genera dist/ (web/PWA) y copia los archivos a los assets de Android.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('web', 'dist', { recursive: true });
await build({
  entryPoints: ['src/main.ts'], bundle: true, format: 'iife', target: 'es2019',
  outfile: 'dist/juego.js', minify: true, legalComments: 'none',
});
// La versión de la caché sale del contenido: si cambia un archivo, cambia la caché.
const files = readdirSync('dist').filter((f) => f !== 'sw.js').sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(`dist/${f}`));
const version = hash.digest('hex').slice(0, 12);
const sw = readFileSync('dist/sw.js', 'utf8')
  .replace('__VERSION__', version)
  .replace('__ARCHIVOS__', JSON.stringify(['./', ...files]));
writeFileSync('dist/sw.js', sw);

// Las apps llevan los mismos archivos, sin el service worker.
for (const assets of ['android/app/src/main/assets', 'ios/www']) {
  rmSync(assets, { recursive: true, force: true });
  cpSync('dist', assets, { recursive: true });
  rmSync(`${assets}/sw.js`);
}
console.log('dist listo, versión', version);

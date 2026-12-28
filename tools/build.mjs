// Genera dist/ (web/PWA) y copia los archivos a los assets de Android.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import qr from 'qrcode';
import { armarSitio } from './sitio.mjs';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('web', 'dist', { recursive: true });
// La versión que se ve en el menú y en la página de descarga: es la de la publicación en GitHub.
const PUBLICA = process.env.VERSION_JUEGO || 'de prueba';
await build({
  entryPoints: ['src/main.ts'], bundle: true, format: 'iife', target: 'es2019',
  outfile: 'dist/juego.js', minify: true, legalComments: 'none', define: { __VERSION_JUEGO__: JSON.stringify(PUBLICA) },
});
// Los dibujos van como texto dentro de un script: abiertos como archivo suelto, WebGL los rechaza en Android.
const uri = (f) => `data:image/webp;base64,${readFileSync(f).toString('base64')}`;
const ATLAS = JSON.parse(readFileSync('arte/atlas.json', 'utf8'));
writeFileSync('dist/arte.js', `window.ARTE=${JSON.stringify({ indice: ATLAS, retratos: uri('arte/hoja-retratos.webp'), terreno: uri('arte/terreno.webp') })};`);
for (const k of Object.keys(ATLAS.hojas)) if (k !== 'retratos') writeFileSync(`dist/arte-${k}.js`, `(window.HOJAS=window.HOJAS||{})[${JSON.stringify(k)}]="${uri(`arte/hoja-${k}.webp`)}";`);
// Los instrumentos grabados (CC0) van en su propio archivo, que se pide recién al primer toque.
const indice = JSON.parse(readFileSync('arte/sonido/indice.json', 'utf8'));
writeFileSync('dist/sonido.js', `window.SONIDO=${JSON.stringify({ indice, pistas: Object.fromEntries(Object.keys(indice).map((k) => [k, readFileSync(`arte/sonido/${k}.mp3`).toString('base64')])) })};`);
// Las frases habladas (tools/voces.py).
const FRASES = JSON.parse(readFileSync('data/voces.json', 'utf8')).frases, HABLADAS = readdirSync('arte/voz').map((f) => f.slice(0, -4));
const voz = (que, l) => writeFileSync(`dist/${que}.js`, `(window.VOCES=window.VOCES||{})[${JSON.stringify(que)}]=${JSON.stringify(Object.fromEntries(l.map((k) => [k, readFileSync(`arte/voz/${k}.mp3`).toString('base64')])))};`);
const CHARLA = (k) => /^(dicho|replica)-/.test(k);
voz('voz', HABLADAS.filter((k) => k in FRASES && !CHARLA(k))); voz('voz-charla', HABLADAS.filter(CHARLA)); voz('voz-campana', HABLADAS.filter((k) => k.startsWith('c-') && !k.startsWith('c-esc-'))); voz('voz-escenas', HABLADAS.filter((k) => k.startsWith('c-esc-')));
const RIVAL = HABLADAS.filter((k) => k.includes('.rival-'));
for (const c of new Set(RIVAL.map((k) => k.split('.')[0]))) voz(`voz-rival-${c}`, RIVAL.filter((k) => k.startsWith(`${c}.`)));
for (const c of new Set(HABLADAS.filter((k) => k.includes('.')).map((k) => k.split('.')[0]))) voz(`voz-${c}`, HABLADAS.filter((k) => k.startsWith(`${c}.`) && !RIVAL.includes(k)));
// El código para pasar de la computadora al teléfono se dibuja al compilar.
const INSTALAR = 'https://ramirosilvera.github.io/mercado-y-comuna/instalar.html';
const svg = await qr.toString(INSTALAR, { type: 'svg', margin: 0 });
writeFileSync('dist/instalar.html', readFileSync('dist/instalar.html', 'utf8').replace('__VERSION_JUEGO__', PUBLICA).replace('__QR__', () => svg.replace('<svg ', '<svg role="img" aria-label="Código para instalar en el teléfono" ')));
// La versión de la caché sale del contenido: si cambia un archivo, cambia la caché.
const files = readdirSync('dist').filter((f) => f !== 'sw.js' && f !== 'portada.jpg').sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(`dist/${f}`));
const version = hash.digest('hex').slice(0, 12);
const sw = readFileSync('dist/sw.js', 'utf8')
  .replace('__VERSION__', version)
  .replace('__ARCHIVOS__', JSON.stringify(['./', ...files]));
writeFileSync('dist/sw.js', sw);

// Las apps llevan los mismos archivos, sin lo que solo sirve en la web.
for (const assets of ['android/app/src/main/assets', 'ios/www', 'pc/www']) {
  rmSync(assets, { recursive: true, force: true });
  cpSync('dist', assets, { recursive: true });
  rmSync(`${assets}/sw.js`); rmSync(`${assets}/instalar.html`); rmSync(`${assets}/portada.jpg`);
}
// La página para compartir va al final: es solo de la web, ni en las apps ni en la caché del juego.
armarSitio(PUBLICA, (await qr.toString('https://ramirosilvera.github.io/mercado-y-comuna/age-of-ideology/', { type: 'svg', margin: 0 })).replace('<svg ', '<svg role="img" aria-label="Código para abrir esta página en el teléfono" '));
// El juego no se conecta a nada: si aparece una dirección escrita, no se arma.
for (const f of ['juego.js', 'index.html', 'estilo.css']) {
  const l = readFileSync(`dist/${f}`, 'utf8').match(/https?:\/\/[a-zA-Z0-9.-]+/g);
  if (l) { console.error(`dist/${f} nombra direcciones externas: ${[...new Set(l)].join(', ')}`); process.exit(1); }
}
console.log('dist listo, versión', PUBLICA, version);

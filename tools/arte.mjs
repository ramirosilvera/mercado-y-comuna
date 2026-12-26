// Genera los atlas de sprites a partir de los modelos 3D.
//   node tools/arte.mjs                    todo, en calidad final → arte/ (se guarda en el repositorio)
//   node tools/arte.mjs sede,milicia --rapido   vista previa → .tmp/arte/
// Cada modelo se guarda en .tmp/arte-cache: solo se vuelve a retratar lo que cambió.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }

const args = process.argv.slice(2), rapido = args.includes('--rapido');
const solo = args.find((a) => !a.startsWith('--'))?.split(',');
const out = solo || rapido ? '.tmp/arte' : 'arte', CACHE = '.tmp/arte-cache';
const [N1, N2] = rapido ? [24, 6] : [96, 16];
mkdirSync(out, { recursive: true }); mkdirSync(CACHE, { recursive: true });
const { outputFiles } = await build({ entryPoints: ['tools/arte/estudio.js'], bundle: true, format: 'iife', write: false });
const abrir = async () => {
  const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  p.on('pageerror', (e) => { console.error(e); process.exit(1); });
  p.setDefaultTimeout(0);
  await p.setContent('<body></body>'); await p.addScriptTag({ content: outputFiles[0].text });
  return [b, p];
};
const [b0, p0] = await abrir();
const nombres = await p0.evaluate(() => window.nombres());
const fuente = (f) => readFileSync(`tools/arte/${f}.js`, 'utf8');
const comun = ['materiales', 'formas', 'estudio'].map(fuente).join('');
// Cada definición "nombre: {" entra por separado en la huella, junto con lo común de su archivo.
const huella = (tipo, k) => {
  const t = fuente(tipo), i = t.search(/export const [A-Z]+ = \{/), cuerpo = t.slice(i), partes = cuerpo.split(/\n(?=  [a-zA-Z0-9]+: \{)/);
  return createHash('sha1').update(comun + t.slice(0, i) + (partes.find((x) => x.startsWith(`  ${k}: {`)) ?? cuerpo) + N1 + '/' + N2).digest('hex').slice(0, 12);
};
const lista = Object.entries(nombres).flatMap(([t, ks]) => ks.map((k) => [k, `${CACHE}/${k}-${huella(t, k)}.json`, t])).filter(([k]) => !solo || solo.includes(k));
const faltan = lista.filter(([, f]) => !existsSync(f)).sort((a, b) => (b[2] === 'unidades') - (a[2] === 'unidades'));
console.log(`${lista.length} modelos, ${faltan.length} por retratar`);
await Promise.all(Array.from({ length: Math.min(4, faltan.length) }, async () => {
  const [b, p] = await abrir();
  for (let m; (m = faltan.shift());) {
    const t = Date.now(), r = await p.evaluate(([k, a, c]) => window.modelo(k, a, c), [m[0], N1, N2]);
    writeFileSync(m[1], JSON.stringify(r));
    console.log(`  ${m[0]}: ${r.cuadros.length} cuadros, ${((Date.now() - t) / 1000).toFixed(0)} s${r.cortados ? `, ¡${r.cortados} cortados!` : ''}`);
  }
  await b.close();
}));
const r = await p0.evaluate(([m, P, v]) => window.juntar(m, P, v), [lista.map(([k, f]) => [k, JSON.parse(readFileSync(f))]), solo ? 2048 : 4096, !!solo]);
for (const [i, d] of r.paginas.entries()) {
  let b = Buffer.from(d.split(',')[1], 'base64');
  // Casi sin pérdida: no toca los bordes de color de equipo y pesa un tercio menos.
  if (!solo) b = await sharp(b).webp({ nearLossless: true, quality: 60, effort: 5 }).toBuffer();
  const f = `atlas${i}.${solo ? 'png' : 'webp'}`; writeFileSync(`${out}/${f}`, b); console.log(f, (b.length / 1e6).toFixed(2), 'MB');
}
writeFileSync(`${out}/atlas.json`, JSON.stringify(r.indice));
writeFileSync(`${out}/terreno.webp`, Buffer.from((await p0.evaluate(() => window.terreno())).split(',')[1], 'base64'));
console.log('alto usado en la última página:', r.usado);
await b0.close();

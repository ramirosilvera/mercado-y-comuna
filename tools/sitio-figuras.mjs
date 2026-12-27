// Retrata en grande, desde los modelos 3D, las figuras de la página para compartir → sitio/img.
//   node tools/sitio-figuras.mjs [solo,estas]
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { chromium } from './navegador.mjs';

const C = JSON.parse(readFileSync('data/civs.json', 'utf8')), solo = process.argv[2]?.split(',');
const lista = [
  ...Object.values(C).map((c) => ({ k: c.tropa, a: c.tropa, rgb: c.rgb, tw: 560, alto: 440 })),
  ...[1, 2, 3, 4].map((n) => ({ k: `sede_${n}`, a: `sede_${n}`, rgb: C.liga.rgb, tw: 300, alto: 560 })),
  { k: 'sede_4', a: 'sede_mercado', rgb: C.talleres.rgb, tw: 150, alto: 200 }, { k: 'sede_4', a: 'sede_comuna', rgb: C.comuna.rgb, tw: 150, alto: 200 },
].filter((f) => !solo || solo.includes(f.a));
// El mismo estudio del juego, con otra medida y una sola pose, mirando hacia adelante.
const { outputFiles } = await build({
  entryPoints: ['tools/arte/estudio.js'], bundle: true, format: 'iife', write: false,
  plugins: [{ name: 'grande', setup(b) { b.onLoad({ filter: /estudio\.js$/ }, (a) => ({ contents: readFileSync(a.path, 'utf8').replace('const TW_FIJOS = 192, TW_UNIDADES = 136;', 'let TW_FIJOS = 192, TW_UNIDADES = 136;') + `
window.figura = (k, tw, N) => {
  TW_FIJOS = TW_UNIDADES = tw; let f;
  if (EDIFICIOS[k]) f = fijo(EDIFICIOS[k], N);
  else {
    const def = UNIDADES[k], J = def.armar('quieto'), caja = new THREE.Group(); medida(tw);
    const w = Math.ceil((def.lado ?? (def.montado ? 256 : 208)) * E), cx = w >> 1, cy = Math.round(w * 0.66);
    caja.add(J.raiz); caja.scale.setScalar(def.escala ?? 1); def.anims.quieto[1](J, 0); caja.rotation.y = -Math.PI / 4;
    f = recortar(retratar(caja, w, w, cx, cy, def.radio ?? 1.1, N, 2048), cx, cy);
  }
  const c = document.createElement('canvas'); c.width = f.w; c.height = f.h; c.getContext('2d').putImageData(f.img, 0, 0); return c.toDataURL('image/png');
};` })); } }],
});
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all([0, 1, 2].map(async () => {
  const p = await b.newPage(); p.setDefaultTimeout(0); await p.setContent('<body></body>'); await p.addScriptTag({ content: outputFiles[0].text });
  for (let f; (f = lista.shift());) {
    const url = await p.evaluate(([k, tw, N]) => window.figura(k, tw, N), [f.k, f.tw, 40]);
    const { data: d, info: { width, height } } = await sharp(Buffer.from(url.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    // El magenta marca lo que lleva el color de la facción.
    for (let i = 0; i < d.length; i += 4) { const m = Math.max(0, Math.min(d[i], d[i + 2]) - d[i + 1]); if (m > 6) for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, d[i + j] - (j === 1 ? 0 : m) + (m * f.rgb[j]) / 200); }
    const r = await sharp(d, { raw: { width, height, channels: 4 } }).resize({ height: f.alto, withoutEnlargement: true }).webp({ quality: 86, alphaQuality: 90, effort: 5 }).toFile(`sitio/img/${f.a}.webp`);
    console.log(f.a, r.width, r.height, r.size);
  }
}));
await b.close();

// Afiche para redes. node tools/afiche.mjs [--rapido] [--texto] → web/tweet.jpg (o .tmp/afiche.jpg)
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from './navegador.mjs';
const rapido = process.argv.includes('--rapido'), [W, H, N] = rapido ? [960, 540, 6] : [1920, 1080, 48];
const { outputFiles } = await build({ entryPoints: ['tools/arte/afiche.js'], bundle: true, format: 'iife', write: false });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', (e) => { console.error(e); process.exit(1); }); p.setDefaultTimeout(0);
await p.setContent('<body></body>'); await p.addScriptTag({ content: outputFiles[0].text });
const FONDO = '.tmp/afiche-sin-texto.png'; // con --texto se reusa la última escena
if (!process.argv.includes('--texto')) writeFileSync(FONDO, Buffer.from((await p.evaluate(([w, h, n]) => window.afiche(w, h, n), [W, H, N])).split(',')[1], 'base64'));
const url = `data:image/png;base64,${readFileSync(FONDO, 'base64')}`;
// El texto va aparte, así se cambia sin volver a dibujar la escena.
const q = await b.newPage({ viewport: { width: 1600, height: 900 } });
await q.setContent(`<style>body{margin:0;width:1600px;height:900px;overflow:hidden;color:#fff;text-align:center;background:url(${url}) center/cover;font-family:Georgia,'Liberation Serif',serif}
.v{position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,5,18,.62),transparent 33%),radial-gradient(ellipse at 50% 55%,transparent 55%,rgba(4,3,12,.6))}
h1{position:absolute;top:4px;left:0;right:0;margin:0;font-size:116px;line-height:1.3;font-weight:700;letter-spacing:2px;background:linear-gradient(180deg,#fff3c9 12%,#f2c258 52%,#c07f2a 86%);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 3px 0 #2a1405) drop-shadow(0 8px 20px #000c)}
p{position:absolute;top:154px;left:0;right:0;margin:0;font-size:45px;font-style:italic;font-weight:700;text-shadow:0 2px 4px #000,0 4px 18px #000}</style>
<div class="v"></div><h1>Age of Ideology</h1><p>Cayó el rey. Dos campañas, un solo Valle.</p>`);
await q.screenshot({ path: rapido ? '.tmp/afiche.jpg' : 'web/tweet.jpg', type: 'jpeg', quality: 92 });
await b.close();

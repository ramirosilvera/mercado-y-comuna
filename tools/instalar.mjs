// Comprueba la página de instalación: qué ofrece en cada dispositivo y qué descarga empieza sola.
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const f = req.url.split('?')[0].slice(1) || 'index.html';
  try { const b = await readFile(`dist/${f}`); res.writeHead(200, { 'content-type': types[f.split('.').pop()] ?? 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(0);
// Con URL_INSTALAR se prueba la página ya publicada en lugar de la compilada acá.
const url = process.env.URL_INSTALAR ?? `http://localhost:${server.address().port}/instalar.html`;
const M = 'Mozilla/5.0 ', K = ' AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 ', S = ' AppleWebKit/605.1.15 (KHTML, like Gecko) ';
const CASOS = [
  ['windows', `${M}(Windows NT 10.0; Win64; x64)${K}Safari/537.36`, 'windows', 'ManoContraPuno-Instalar-Windows.exe'],
  ['android', `${M}(Linux; Android 15; SM-A556E)${K}Mobile Safari/537.36`, 'android', 'mano-contra-puno.apk', 5],
  ['android-instagram', `${M}(Linux; Android 15; SM-A556E; wv)${K}Mobile Safari/537.36 Instagram 350.0`, 'android', null, 5, 'Abrir en Chrome'],
  ['linux', `${M}(X11; Linux x86_64)${K}Safari/537.36`, 'linux', 'ManoContraPuno-Linux.AppImage'],
  ['iphone', `${M}(iPhone; CPU iPhone OS 18_5 like Mac OS X)${S}Version/18.5 Mobile/15E148 Safari/604.1`, 'iphone', null, 5, 'Agregar a inicio'],
  ['iphone-whatsapp', `${M}(iPhone; CPU iPhone OS 18_5 like Mac OS X)${S}Mobile/15E148`, 'iphone', null, 5, 'Abrir en Safari'],
  ['ipad', `${M}(Macintosh; Intel Mac OS X 10_15_7)${S}Version/18.5 Safari/605.1.15`, 'iphone', null, 5, 'Agregar a inicio'],
  ['mac', `${M}(Macintosh; Intel Mac OS X 10_15_7)${S}Version/18.5 Safari/605.1.15`, 'mac', null, 0, 'Agregar al Dock'],
  ['chromebook', `${M}(X11; CrOS x86_64 14541.0.0)${K}Safari/537.36`, 'web', null, 0, 'Jugar en el navegador'],
];
mkdirSync('.tmp', { recursive: true });
const browser = await pw.chromium.launch();
const malos = (await Promise.all(CASOS.map(async ([n, userAgent, espera, archivo, toques = 0, texto]) => {
  const c = await browser.newContext({ userAgent, viewport: toques ? { width: 390, height: 780 } : { width: 1100, height: 900 }, hasTouch: !!toques, isMobile: !!toques });
  await c.addInitScript((t) => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => t }), toques);
  const p = await c.newPage(), pedidos = [], fallas = [];
  p.on('pageerror', (e) => fallas.push(e.message));
  await c.route('https://github.com/**', (r) => { pedidos.push(r.request().url().split('/').pop()); r.fulfill({ status: 204 }); });
  await p.goto(url); await p.waitForTimeout(2500);
  const d = await p.evaluate(() => ({ cual: document.documentElement.dataset.dispositivo, texto: document.querySelector('main').innerText, ancho: document.documentElement.scrollWidth - innerWidth }));
  if (d.cual !== espera) fallas.push(`detectó ${d.cual}`);
  if ((pedidos[0] ?? null) !== archivo || pedidos.length > 1) fallas.push(`descargó ${pedidos}`);
  if (texto && !d.texto.includes(texto)) fallas.push(`falta «${texto}»`);
  if (d.ancho > 0) fallas.push(`se sale ${d.ancho} px`);
  await p.reload(); await p.waitForTimeout(1600);
  if (pedidos.length > (archivo ? 1 : 0)) fallas.push('vuelve a descargar al recargar');
  await p.screenshot({ path: `.tmp/instalar-${n}.png` });
  console.log(fallas.length ? 'FALLA' : 'bien ', n, '→', d.cual, archivo ?? '', fallas.join('; '));
  await c.close();
  return fallas.length;
}))).filter(Boolean).length;
await browser.close(); server.closeAllConnections(); server.close();
process.exit(malos ? 1 : 0);

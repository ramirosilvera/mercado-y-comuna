// Comprueba que la web vuelve a abrir sin conexión después de la primera carga.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }

const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0].replace(/^\/juego\//, '') || 'index.html';
  try {
    const body = await readFile(`dist/${path}`);
    res.writeHead(200, { 'content-type': types[path.split('.').pop()] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const url = `http://localhost:${server.address().port}/juego/`;
const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
await page.goto(url);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload();
server.closeAllConnections();
await new Promise((r) => server.close(r));
await page.context().setOffline(true);
await page.reload();
await page.waitForFunction(() => window.juego?.partida?.state, null, { timeout: 30000 });
await page.getByRole('button', { name: 'Jugar', exact: true }).click();
await page.getByRole('button', { name: 'Empezar', exact: true }).click();
await page.waitForFunction(() => window.juego.partida.escena.lista, null, { timeout: 60000 }); await page.waitForTimeout(500);
const ok = await page.evaluate(() => !!window.juego.state && window.juego.state.tick > 0);
await browser.close();
console.log(ok ? 'Sin conexión: abre y se puede jugar' : 'FALLA sin conexión');
process.exit(ok ? 0 : 1);

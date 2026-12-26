// Prueba la muestra gráfica en Chromium: gestos reales (pellizco, arrastre, mantener y arrastrar) y costo por cuadro.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const dir = process.argv[2] ?? '.tmp/muestra'; mkdirSync(dir, { recursive: true });
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let mal = 0;
const ver = (ok, que) => { console.log(ok ? '  bien' : '  MAL ', que); if (!ok) mal++; };
const espera = (p, ms) => p.waitForTimeout(ms);
await Promise.all([[667, 375], [915, 412]].map(async ([width, height]) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const errores = []; page.on('pageerror', (e) => errores.push(e.message)); page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
  await page.goto(pathToFileURL('dist/index.html').href + '#muestra');
  await page.waitForFunction(() => window.muestra?.estad.fps > 0, null, { timeout: 30000 });
  const cdp = await page.context().newCDPSession(page);
  const toque = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const cam = () => page.evaluate(() => ({ ...window.muestra.cam }));
  const cx = width / 2, cy = height / 2, a = await cam();
  await toque('touchStart', [cx - 40, cy], [cx + 40, cy]);
  for (let i = 1; i <= 8; i++) { await toque('touchMove', [cx - 40 - i * 8, cy], [cx + 40 + i * 8, cy]); await espera(page, 30); }
  await toque('touchEnd');
  const b = await cam();
  ver(b.tw > a.tw * 1.8, `${width}×${height} pellizco: casilla de ${a.tw.toFixed(0)} a ${b.tw.toFixed(0)} px`);
  await page.evaluate((c) => Object.assign(window.muestra.cam, c), a);
  await toque('touchStart', [cx, cy]);
  for (let i = 1; i <= 6; i++) { await toque('touchMove', [cx - i * 15, cy]); await espera(page, 20); }
  await toque('touchEnd');
  const c = await cam();
  ver(Math.hypot(c.x - a.x, c.y - a.y) > 0.8 && c.tw === a.tw, `${width}×${height} arrastrar mueve la cámara`);
  await page.evaluate((k) => Object.assign(window.muestra.cam, k), a);
  await toque('touchStart', [30, 70]); await espera(page, 900);
  for (let i = 1; i <= 8; i++) { await toque('touchMove', [30 + (i * (width - 60)) / 8, 70 + (i * (height - 90)) / 8]); await espera(page, 40); }
  await espera(page, 400); await page.screenshot({ path: `${dir}/seleccion-${width}.png` });
  await toque('touchEnd'); await espera(page, 300);
  const n = await page.evaluate(() => window.muestra.elegidas.size);
  const d = await cam();
  ver(n > 5 && d.x === a.x, `${width}×${height} mantener y arrastrar eligió ${n} unidades sin mover la cámara`);
  let mojadas = 0;
  for (let i = 0; i < 24; i++) { mojadas = Math.max(mojadas, await page.evaluate(() => window.muestra.mojadas())); await espera(page, 400); }
  ver(!mojadas, `${width}×${height} nadie camina sobre el agua (${mojadas})`);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await espera(page, 4000);
  const e = await page.evaluate(() => window.muestra.estad);
  ver(e.cpu < 16, `${width}×${height} con CPU 4x: ${e.cpu.toFixed(1)} ms de procesador por cuadro, ${e.cuadros} dibujos en ${e.lotes} llamadas (${e.fps.toFixed(0)} fps con placa simulada por software)`);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.evaluate(() => { const l = window.muestra.iso.canvas.getContext('webgl2').getExtension('WEBGL_lose_context'); l.loseContext(); setTimeout(() => l.restoreContext(), 300); });
  await espera(page, 3000); await page.screenshot({ path: `${dir}/recuperada-${width}.png` });
  ver(await page.evaluate(() => !window.muestra.iso.perdido && window.muestra.estad.fps > 0), `${width}×${height} se recupera si el sistema le saca la placa de video`);
  await page.evaluate(() => window.juegoAtras()); await espera(page, 300);
  ver(await page.locator('.muestra-caja').count() === 0 && await page.getByText('Muestra gráfica nueva').isVisible(), `${width}×${height} el botón atrás vuelve al menú`);
  ver(!errores.length, `${width}×${height} sin errores ${errores.join(' | ')}`);
}));
await browser.close();
process.exit(mal ? 1 : 0);

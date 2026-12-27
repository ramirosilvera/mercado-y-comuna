// Hace de «adb» sobre Chromium: traduce toques, deslizamientos y teclas del recorrido de Android.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }

const DPR = 2.625, dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await pw.chromium.launch({ args: [`--remote-debugging-port=${process.env.PUERTO ?? 9222}`] });
const ctx = await browser.newContext({ viewport: { width: 914, height: 411 }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true });
let page = null, cdp = null;
const registro = [];
async function abrir() {
  if (!page) {
    page = await ctx.newPage();
    page.on('pageerror', (e) => registro.push(`Uncaught ${e.message}`));
    cdp = await ctx.newCDPSession(page);
    await page.goto(pathToFileURL('dist/index.html').href);
  } else await page.bringToFront();
}
const toque = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 0 }] });
const css = (v) => Number(v) / DPR;

async function shell(c) {
  if (c.startsWith('pidof')) return '1';
  if (c.startsWith('am start')) { await abrir(); return 'TotalTime: 1'; }
  if (c.startsWith('am force-stop')) { await page?.close(); page = null; return ''; }
  if (c === 'input keyevent KEYCODE_BACK') { await page.evaluate(() => window.juegoAtras()); return ''; }
  if (c === 'input keyevent KEYCODE_HOME') { await page.evaluate(() => window.juegoFondo()); return ''; }
  for (const orden of c.split(';').map((s) => s.trim())) {
    const p = orden.split(' ');
    if (orden.startsWith('sleep ')) await dormir(Number(p[1]) * 1000);
    else if (p[1] === 'tap') { await toque('touchStart', css(p[2]), css(p[3])); await dormir(40); await toque('touchEnd'); }
    else if (p[1] === 'swipe') {
      const [x0, y0, x1, y1, ms] = p.slice(2).map(Number);
      await toque('touchStart', x0 / DPR, y0 / DPR);
      for (let i = 1; i <= 8; i++) { await dormir(ms / 8); await toque('touchMove', (x0 + ((x1 - x0) * i) / 8) / DPR, (y0 + ((y1 - y0) * i) / 8) / DPR); }
      await toque('touchEnd');
    } else if (p[1] === 'motionevent') await toque({ DOWN: 'touchStart', MOVE: 'touchMove', UP: 'touchEnd' }[p[2]], css(p[3]), css(p[4]));
  }
  return '';
}
export async function adb(...a) {
  if (a[0] === 'shell') return Buffer.from(await shell(a[1]));
  if (a[0] === 'exec-out') return page.screenshot({ scale: 'css' });
  if (a[0] === 'logcat' && a[1] === '-d') return Buffer.from(registro.join('\n'));
  return Buffer.from('');
}
export const cerrar = () => browser.close();

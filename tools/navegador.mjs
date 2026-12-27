// Ayudas comunes para las pruebas en Chromium.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
export const chromium = pw.chromium;
export const URL_JUEGO = pathToFileURL(process.env.JUEGO ?? 'dist/index.html').href;

/** Abre el juego y espera a que esté listo. Junta los errores de consola. */
export async function abrir(browser, { width, height, dpr = 1, tactil = true, hash = '', url = URL_JUEGO }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: tactil, isMobile: tactil });
  const page = await ctx.newPage(), errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
  await page.goto(url + hash);
  await page.waitForFunction(() => window.juego?.partida?.state, null, { timeout: 40000 });
  /** Espera a que estén subidos los dibujos de la partida: hasta entonces no corre ni recibe toques. */
  const cargada = () => page.waitForFunction(() => window.juego.partida.escena.lista, null, { timeout: 60000 });
  const cdp = await ctx.newCDPSession(page);
  const toque = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  /** Botón por su texto o su nombre accesible. */
  const boton = (t) => page.getByRole('button', { name: t, exact: true }).first();
  const apretar = async (t) => { await (tactil ? boton(t).tap() : boton(t).click()); await page.waitForTimeout(120); };
  /** Dónde se ve en pantalla la primera cosa propia de ese tipo. */
  const donde = (tipo, dueño = 0) => page.evaluate(([tipo, dueño]) => {
    const p = window.juego.partida, e = p.state.ents.find((x) => x.type === tipo && x.owner === dueño); if (!e) return null;
    const n = e.kind === 'unit' ? 0 : { sede: 3, cuartel: 3, vivienda: 2 }[tipo] ?? 1, q = p.escena.aPantalla(p.vista, e.x + n / 2, e.y + n / 2);
    return { x: q.x, y: q.y - (e.kind === 'unit' ? p.vista.tw * 0.24 : 0), id: e.id };
  }, [tipo, dueño]);
  return { cargada, ctx, page, cdp, errores, toque, boton, apretar, donde, espera: (ms) => page.waitForTimeout(ms) };
}
export function planilla() {
  let mal = 0;
  return { ver(ok, que) { console.log(ok ? '  bien' : '  MAL ', que); if (!ok) mal++; }, fin() { console.log(mal ? `${mal} fallas` : 'Todo bien'); process.exit(mal ? 1 : 0); } };
}

// Qué hace el juego si el sistema le saca la placa de video justo al abrir (pasa en iPhone con poca memoria).
import { chromium, URL_JUEGO, planilla } from './navegador.mjs';
const { ver, fin } = planilla(), b = await chromium.launch();
// modo: «vuelve» la saca y la devuelve; «una» no la devuelve la primera vez; «nunca» no la devuelve; «nula» no la da la primera vez.
async function caso(modo) {
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 } }), p = await ctx.newPage(), errores = []; let cargas = 0;
  p.on('pageerror', (e) => errores.push(e.message)); p.on('load', () => cargas++);
  await p.addInitScript((modo) => {
    const n = Number(sessionStorage.getItem('prueba') ?? 0); sessionStorage.setItem('prueba', String(n + 1));
    const g = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...o) {
      if (this.id !== 'mundo' || !String(t).startsWith('webgl') || (n && modo !== 'nunca')) return g.call(this, t, ...o);
      if (modo === 'nula') return null;
      const c = g.call(this, t, ...o); if (!c || c.tocado) return c; c.tocado = true;
      // Como Safari: sin placa no hay programa, y pasarle nada a shaderSource es un error.
      const crear = c.createShader.bind(c); c.createShader = (x) => (c.isContextLost() ? null : crear(x));
      const x = c.getExtension('WEBGL_lose_context'); x.loseContext(); if (modo === 'vuelve') setTimeout(() => x.restoreContext(), 700);
      return c;
    };
  }, modo);
  await p.goto(URL_JUEGO);
  return { p, errores, cargas: () => cargas, cerrar: () => ctx.close() };
}
const menu = (p, t) => p.getByRole('button', { name: 'Jugar', exact: true }).waitFor({ timeout: t }).then(() => true, () => false);
const dibuja = (p) => p.waitForFunction(() => { const e = window.juego?.partida?.escena; return e && !e.iso.perdido && e.lista; }, null, { timeout: 60000 }).then(() => true, () => false);
await Promise.all([
  (async () => { const c = await caso('vuelve'); ver(await menu(c.p, 40000) && await dibuja(c.p) && c.cargas() === 1, 'si la sacan y vuelve, el menú abre solo y dibuja'); ver(!c.errores.length, `sin errores ${c.errores[0] ?? ''}`); await c.cerrar(); })(),
  (async () => { const c = await caso('una'); ver(await c.p.waitForFunction(() => sessionStorage.getItem('prueba') === '2', null, { timeout: 60000 }).then(() => true, () => false) && await menu(c.p, 40000) && await dibuja(c.p), 'si no vuelve, el juego se reabre solo'); await c.cerrar(); })(),
  (async () => { const c = await caso('nula'); ver(await dibuja(c.p), 'si al principio no la da, reintenta solo'); await c.cerrar(); })(),
  (async () => { const c = await caso('nunca'); const ok = await c.p.getByText('No se pudo abrir el juego').waitFor({ timeout: 90000 }).then(() => true, () => false);
    ver(ok && await c.p.evaluate(() => sessionStorage.getItem('prueba')) === '3', 'si nunca la da, insiste dos veces y lo explica'); await c.p.waitForTimeout(12000); ver(await c.p.getByRole('button', { name: 'Reintentar' }).isVisible(), 'y se queda ahí, sin reabrirse para siempre'); await c.cerrar(); })(),
]);
await b.close(); fin();

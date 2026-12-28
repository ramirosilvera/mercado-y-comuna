// Prueba con gestos reales: dedo (dos tamaños de teléfono) y mouse con teclado.
import { abrir, chromium, planilla } from './navegador.mjs';
const browser = await chromium.launch(), { ver, fin } = planilla();
const cam = (page) => page.evaluate(() => { const v = window.juego.partida.vista; return { x: v.x, y: v.y, tw: v.tw }; });
const cargada = (page) => page.waitForFunction(() => window.juego.partida.escena.lista, null, { timeout: 60000 });
const empezar = async (page) => { await page.evaluate(() => { const j = window.juego; j.begin(j.createGame(5, [{ civ: 'talleres', bot: null }, { civ: 'liga', bot: 'facil' }]), 'juega'); }); await cargada(page); };
const elegidas = (page) => page.evaluate(() => window.juego.partida.vista.selection.size);

async function telefono(width, height) {
  const T = `${width}×${height}`, { page, toque, apretar, boton, donde, espera, errores, ctx } = await abrir(browser, { width, height });
  await empezar(page); await espera(300);
  const cx = width / 2, cy = height * 0.45, a = await cam(page);
  await toque('touchStart', [cx - 40, cy], [cx + 40, cy]);
  for (let i = 1; i <= 6; i++) { await toque('touchMove', [cx - 40 - i * 8, cy], [cx + 40 + i * 8, cy]); await espera(20); }
  await toque('touchEnd');
  const b = await cam(page); ver(b.tw > a.tw * 1.5, `${T} pellizcar acerca (${a.tw.toFixed(0)} a ${b.tw.toFixed(0)})`);
  const volver = () => page.evaluate((c) => Object.assign(window.juego.partida.vista, c), a); await volver();
  await toque('touchStart', [cx, cy]); for (let i = 1; i <= 6; i++) { await toque('touchMove', [cx - i * 15, cy]); await espera(20); } await toque('touchEnd');
  const c = await cam(page); ver(Math.hypot(c.x - a.x, c.y - a.y) > 0.8 && c.tw === a.tw, `${T} arrastrar mueve la cámara`); await volver();

  await toque('touchStart', [20, 60]); await espera(600);
  for (let i = 1; i <= 6; i++) { await toque('touchMove', [20 + (i * (width - 40)) / 6, 60 + (i * (height - 80)) / 6]); await espera(30); }
  await toque('touchEnd'); await espera(250);
  const troncos = await elegidas(page); ver(troncos >= 1, `${T} mantener y arrastrar eligió ${troncos}`);
  await apretar('Soltar');
  let p = await donde('trabajador'); await page.touchscreen.tap(p.x, p.y); await espera(300);
  ver(await elegidas(page) === 1, `${T} tocar elige un trabajador`);
  // Construir una vivienda con el dedo.
  await apretar('Construir'); await apretar('Vivienda'); await espera(250);
  const g0 = await page.evaluate(() => ({ ...window.juego.partida.vista.ghost }));
  await toque('touchStart', [cx, cy]); for (let i = 1; i <= 8; i++) { await toque('touchMove', [cx + i * 14, cy + i * 4]); await espera(15); } await toque('touchEnd');
  const g1 = await page.evaluate(() => ({ ...window.juego.partida.vista.ghost })); ver(g1.x !== g0.x || g1.y !== g0.y, `${T} el dedo arrastra el edificio a colocar`);
  await page.evaluate((g) => { Object.assign(window.juego.partida.vista.ghost, g); }, g0); await espera(250); await apretar('Construir');
  ver(await page.evaluate(() => window.juego.state.ents.some((e) => e.type === 'vivienda' && e.owner === 0)), `${T} la Vivienda quedó en obra`);
  // Muralla trazada con el dedo.
  await page.evaluate(() => { window.juego.state.players[0].res.piedra = 300; });
  p = await donde('trabajador'); await page.touchscreen.tap(p.x, p.y); await espera(250);
  if (await elegidas(page) !== 1) await page.evaluate(() => { const j = window.juego; j.partida.elegir([j.state.ents.find((e) => e.type === 'trabajador' && e.owner === 0).id]); });
  await espera(250); await apretar('Construir'); while (!(await boton('Muralla').count())) await page.locator('.orden', { hasText: 'Más' }).tap().then(() => espera(120));
  await apretar('Muralla'); await espera(250);
  const antes = await cam(page);
  await toque('touchStart', [width * 0.62, height * 0.3]); for (let i = 1; i <= 8; i++) { await toque('touchMove', [width * 0.62 + i * 14, height * 0.3 + i * 7]); await espera(20); } await toque('touchEnd'); await espera(200);
  const muros = await page.evaluate(() => window.juego.state.ents.filter((e) => e.type === 'muralla').length), des = await cam(page);
  ver(muros >= 3 && antes.x === des.x, `${T} muralla trazada con el dedo: ${muros} tramos`);
  await apretar('Listo');
  // Todos los botones, tocables y dentro de la pantalla.
  const chicos = () => page.evaluate(() => [...document.querySelectorAll('.hud button, .pantalla button')].filter((b) => b.offsetParent && !b.closest('.caja') && getComputedStyle(b).pointerEvents !== 'none').map((b) => { const r = b.getBoundingClientRect(); return r.width < 47.5 || r.height < 47.5 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1 ? `${b.getAttribute('aria-label') ?? b.textContent} ${Math.round(r.width)}×${Math.round(r.height)}` : null; }).filter(Boolean));
  await page.evaluate(() => { const j = window.juego; j.partida.elegir(j.state.ents.filter((e) => e.type === 'trabajador' && e.owner === 0).map((e) => e.id)); j.partida.modo({ t: 'buildMenu' }); }); await espera(300);
  let mal = await chicos(); ver(!mal.length, `${T} botones de 48 puntos o más y dentro de la pantalla ${mal.join('; ')}`);
  const pisan = await page.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), a = r('.panel'), b = r('.marco-mini'), c = r('.rapidos'); return a.right > b.left + 26 || (a.right > c.left && a.top < c.bottom); });
  ver(!pisan, `${T} el panel no pisa el minimapa`);
  // Le sacan la placa de video y vuelve.
  await page.evaluate(() => { const l = document.getElementById('mundo').getContext('webgl2').getExtension('WEBGL_lose_context'); l.loseContext(); setTimeout(() => l.restoreContext(), 200); }); await espera(1200);
  ver(await page.evaluate(() => !window.juego.partida.escena.iso.perdido), `${T} se recupera si el sistema le saca la placa de video`);
  // Botón atrás, guardar y continuar.
  await page.evaluate(() => window.juegoAtras()); await page.evaluate(() => window.juegoAtras()); await espera(200); await apretar('Guardar y salir'); await apretar('Continuar partida'); await espera(300);
  ver(await page.evaluate(() => window.juego.state.ents.some((e) => e.type === 'muralla')), `${T} guardar, salir y continuar`);
  // Espectador: no puede dar órdenes.
  await page.evaluate(() => { const j = window.juego; j.begin(j.createGame(9, [{ civ: 'comuna', bot: 'normal' }, { civ: 'vanguardia', bot: 'normal' }]), 'mira'); }); await cargada(page); await espera(400);
  await apretar('Más rápido'); await apretar('Más rápido'); const t0 = await page.evaluate(() => window.juego.state.tick); await espera(2000); const t1 = await page.evaluate(() => window.juego.state.tick);
  ver(t1 - t0 > 45, `${T} espectador a 4×: ${t1 - t0} pasos en 2 segundos`);
  p = await donde('trabajador', 0); if (p) await page.touchscreen.tap(p.x, p.y); await page.touchscreen.tap(cx, cy); await espera(250);
  ver(await page.evaluate(() => !document.querySelector('.grilla:not(.oculto)') && window.juego.partida.ordenar({ t: 'surrender' }) === false), `${T} el espectador no puede dar órdenes`);
  mal = await chicos(); ver(!mal.length, `${T} mandos del espectador tocables ${mal.join('; ')}`);
  await apretar('Estadísticas'); ver(await page.locator('.grafico').isVisible(), `${T} gráfico de la partida`);
  ver(!errores.length, `${T} sin errores ${errores.join(' | ')}`); await ctx.close();
}

async function computadora() {
  const T = 'PC', { page, donde, espera, errores, ctx, apretar } = await abrir(browser, { width: 1366, height: 768, tactil: false });
  await empezar(page); await espera(400);
  const u = () => page.evaluate(() => window.juego.state.ents.find((e) => window.juego.partida.vista.selection.has(e.id)));
  let p = await donde('trabajador'); await page.mouse.click(p.x, p.y); await espera(250); ver((await u())?.type === 'trabajador', `${T} clic izquierdo elige`);
  await page.mouse.click(p.x + 160, p.y + 60, { button: 'right' }); await espera(200); ver(['move', 'gather'].includes((await u()).order.t), `${T} clic derecho ordena`);
  await page.mouse.click(p.x + 200, p.y + 160); ver(await elegidas(page) === 0, `${T} clic en el piso suelta`);
  await page.mouse.move(300, 120); await page.mouse.down(); await page.mouse.move(1100, 560, { steps: 6 }); await page.mouse.up(); await espera(250); const n = await elegidas(page); ver(n >= 1, `${T} recuadro con el mouse eligió ${n}`);
  await page.evaluate(() => { const j = window.juego; j.partida.elegir(j.state.ents.filter((e) => e.type === 'trabajador' && e.owner === 0).map((e) => e.id)); }); await espera(250);
  await page.keyboard.press('Control+1'); await page.evaluate(() => window.juego.partida.elegir([])); await page.keyboard.press('1'); ver(await elegidas(page) === 5, `${T} Ctrl+1 arma el grupo y 1 lo elige`);
  const a = await cam(page); await page.keyboard.down('ArrowRight'); await espera(400); await page.keyboard.up('ArrowRight'); const b = await cam(page); ver(b.x > a.x && b.y < a.y, `${T} flechas mueven la cámara`);
  await page.mouse.move(683, 300); await page.mouse.wheel(0, -240); await espera(150); ver((await cam(page)).tw > a.tw * 1.1, `${T} la rueda acerca`);
  await page.mouse.down({ button: 'middle' }); await page.mouse.move(560, 260, { steps: 4 }); await page.mouse.up({ button: 'middle' }); const c = await cam(page); ver(c.x > b.x, `${T} botón del medio arrastra`);
  await page.keyboard.press('h'); await espera(250); await page.keyboard.press('q'); await espera(250); ver(await page.evaluate(() => window.juego.state.ents.find((e) => e.type === 'sede' && e.owner === 0).queue.length) === 1, `${T} H elige la Sede y Q entrena`);
  // Construir siguiendo el mouse.
  await page.keyboard.press('1'); await espera(250); await page.keyboard.press('q'); await espera(250); await page.keyboard.press('q'); await espera(150);
  let puesto = false; for (const [x, y] of [[500, 420], [820, 460], [620, 520], [900, 300], [420, 300]]) { await page.mouse.move(x, y); await espera(80); if (await page.evaluate(() => window.juego.partida.vista.ghost?.ok)) { await page.mouse.click(x, y); puesto = true; break; } }
  ver(puesto && await page.evaluate(() => window.juego.state.ents.some((e) => e.type === 'vivienda' && e.owner === 0)), `${T} construir con el mouse`);
  await page.keyboard.press('Escape'); await espera(200); ver(await page.getByText('Pausa', { exact: true }).isVisible(), `${T} Escape abre la pausa`); await apretar('Opciones');
  await page.getByRole('button', { name: 'Controles', exact: true }).click(); await espera(200); ver(await page.getByText('Clic izquierdo', { exact: true }).isVisible(), `${T} las opciones explican los controles`);
  ver(!errores.length, `${T} sin errores ${errores.join(' | ')}`); await ctx.close();
}
await Promise.all([telefono(667, 375), telefono(915, 412), computadora()]);
await browser.close(); fin();

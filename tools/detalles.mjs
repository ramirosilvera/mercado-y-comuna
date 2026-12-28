// Los detalles de control que un jugador del género da por hechos, con dedo y con mouse de verdad.
import { abrir, chromium, planilla } from './navegador.mjs';
const browser = await chromium.launch(), { ver, fin } = planilla(), FOTOS = process.env.FOTOS;
const nueva = (page) => page.evaluate(() => { const j = window.juego, s = j.createGame(5, [{ civ: 'talleres', bot: null }, { civ: 'liga', bot: 'facil' }]); for (const r of ['comida', 'materiales', 'metal', 'piedra']) s.players[0].res[r] = 3000; s.players[0].era = 2; j.begin(s, 'juega'); });
const est = (page, f) => page.evaluate(`(() => { const s = window.juego.state, P = window.juego.partida, de = (t) => s.ents.filter((e) => e.type === t && e.owner === 0), sel = s.ents.filter((e) => P.vista.selection.has(e.id)); return (${f}); })()`);
const elegir = (page, tipo, n = 99) => page.evaluate(([t, n]) => { const j = window.juego; j.partida.elegir(j.state.ents.filter((e) => e.type === t && e.owner === 0).slice(0, n).map((e) => e.id)); }, [tipo, n]);
// La ficha se rehace cada segundo: se toca donde está, como un dedo.
const tocar = async (page, q) => { const r = await page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, q); await page.touchscreen.tap(...r); };
const foto = async (page, n) => { if (FOTOS) await page.screenshot({ path: `${FOTOS}/${n}.png` }); };

async function telefono(width, height) {
  const T = `${width}×${height}`, { cargada, page, apretar, boton, espera, errores, ctx } = await abrir(browser, { width, height, dpr: FOTOS ? 2 : 1 });
  await nueva(page); await cargada(); await espera(400); const cx = width / 2, cy = height * 0.42;
  // Los retratos están listos antes de tocar nada: en iPhone, si no, se ve un cuadro vacío.
  await espera(2500); ver(await page.evaluate(() => window.juego.partida.porPintar.length === 0), `${T} los retratos se preparan solos`);
  // Explorador automático.
  await elegir(page, 'explorador', 1); await espera(300); await foto(page, `explorador-${width}`); await apretar('Explorar'); await espera(400);
  ver(await est(page, "de('explorador')[0].order.t") === 'explora', `${T} el Explorador recorre solo`);
  // Órdenes en cadena con el dedo.
  await elegir(page, 'explorador', 1); await espera(250); await apretar('Frenar'); await apretar('En cadena');
  for (const [x, y] of [[cx + 75, cy - 60], [cx + 125, cy - 25], [cx + 60, cy - 85]]) { await page.touchscreen.tap(x, y); await espera(400); } await espera(300);
  ver(await est(page, "(de('explorador')[0].cola ?? []).length") === 2, `${T} tres toques encadenan tres órdenes`); await foto(page, `cadena-${width}`);
  // La cola de la Sede: sacar uno del medio.
  await elegir(page, 'sede'); await espera(300); await page.evaluate(() => { const s = window.juego.state; s.players[0].res.comida = 3000; }); for (let i = 0; i < 4; i++) await apretar('Trabajador'); await espera(300); await foto(page, `cola-${width}`);
  const q0 = await est(page, "de('sede')[0].queue.length"), c0 = await est(page, 's.players[0].res.comida'); await tocar(page, '.en-cola'); await espera(300);
  ver(await est(page, "de('sede')[0].queue.length") === q0 - 1 && await est(page, 's.players[0].res.comida') > c0 + 30, `${T} tocar un pedido lo saca y devuelve lo pagado`);
  const chico = await page.evaluate(() => [...document.querySelectorAll('.en-cola')].some((b) => { const r = b.getBoundingClientRect(); return r.width < 47 || r.height < 47 || r.right > innerWidth || r.bottom > innerHeight; })); ver(!chico, `${T} la cola se puede tocar y no se sale`);
  // Refugiados: sale uno solo.
  await page.evaluate(() => { const j = window.juego, s = j.state, b = s.ents.find((e) => e.type === 'sede' && e.owner === 0), l = s.ents.filter((e) => e.type === 'trabajador' && e.owner === 0).slice(0, 3); b.queue = []; s.ents = s.ents.filter((e) => !l.includes(e)); b.inside.push(...l); }); await espera(400); await foto(page, `refugio-${width}`);
  await tocar(page, '.en-cola'); await espera(500); ver(await est(page, "de('sede')[0].inside.length") === 2, `${T} tocar a un refugiado lo saca solo a él`);
  // Demoler pide dos toques.
  await page.evaluate(() => { const j = window.juego, s = j.state, t = s.ents.find((e) => e.type === 'trabajador' && e.owner === 0), S = s.ents.find((e) => e.type === 'sede' && e.owner === 0); for (let r = 4; r < 12; r++) for (let y = S.y - r; y < S.y + r; y++) for (let x = S.x - r; x < S.x + r; x++) if (!s.ents.some((e) => e.type === 'vivienda' && e.owner === 0)) j.command(s, 0, { t: 'build', ids: [t.id], type: 'vivienda', x, y }); const v = s.ents.find((e) => e.type === 'vivienda' && e.owner === 0); v.done = true; v.hp = 300; v.progress = 1; j.partida.elegir([v.id]); }); await espera(400);
  await apretar('Demoler'); await espera(250); ver(await est(page, "de('vivienda').length") === 1 && await boton('¿Seguro?').count() === 1, `${T} Demoler pregunta antes`); await foto(page, `demoler-${width}`);
  await apretar('¿Seguro?'); await espera(500); ver(await est(page, "de('vivienda').length") === 0, `${T} al segundo toque la derriba`);
  ver(!(await page.locator('.registro').textContent()).includes('Perdiste'), `${T} no lo anuncia como pérdida`);
  // Empezar otra no borra la anterior.
  await page.evaluate(() => { window.juego.state.tick = 900; }); await page.evaluate(() => window.juegoAtras()); await espera(150); if (await boton('Guardar y salir').count() === 0) await page.evaluate(() => window.juegoAtras()); await espera(200); await apretar('Guardar y salir'); await espera(300);
  await apretar('Jugar'); await espera(300); await apretar('Empezar'); await cargada(); await espera(500); await page.evaluate(() => window.juegoAtras()); await espera(250); await apretar('Guardar y salir'); await espera(300);
  await foto(page, `menu-${width}`); ver(await boton('Partidas guardadas (1)').isVisible(), `${T} la partida anterior quedó guardada`);
  await apretar('Partidas guardadas (1)'); await espera(300); await foto(page, `guardadas-${width}`); await page.locator('.guardada > button').first().tap(); await cargada(); await espera(400);
  ver(await est(page, 's.tick') > 890, `${T} y se puede retomar`);
  ver(!errores.length, `${T} sin errores ${errores.join(' | ')}`); await ctx.close();
}

async function computadora() {
  const T = 'PC', { cargada, page, donde, espera, errores, ctx } = await abrir(browser, { width: 1366, height: 768, tactil: false });
  await nueva(page); await cargada(); await espera(400); const cursor = () => page.evaluate(() => decodeURIComponent(document.getElementById('mundo').style.cursor));
  await elegir(page, 'explorador', 1); await page.mouse.click(760, 250, { button: 'right' }); await page.keyboard.down('Shift'); await page.mouse.click(860, 330, { button: 'right' }); await page.mouse.click(640, 420, { button: 'right' }); await page.keyboard.up('Shift'); await espera(200);
  ver(await est(page, "(de('explorador')[0].cola ?? []).length") === 2, `${T} Mayúsculas encadena`);
  await page.mouse.click(860, 330, { button: 'right' }); await espera(150); ver(await est(page, "(de('explorador')[0].cola ?? []).length") === 0, `${T} sin Mayúsculas, la orden nueva corta la cadena`);
  // Puntero según lo que va a pasar.
  await elegir(page, 'trabajador'); const R = await page.evaluate(() => { const j = window.juego, s = j.state, S = s.ents.find((e) => e.type === 'sede' && e.owner === 0), n = s.size; let m = 1e9, k = 0; s.tiles.forEach((t, i) => { const d = Math.hypot((i % n) - S.x, ((i / n) | 0) - S.y); if (t === 4 && s.players[0].explored[i] && d < m) { m = d; k = i; } }); const x = (k % n) + 0.5, y = ((k / n) | 0) + 0.5; j.partida.enfocar(x, y); return { x, y }; }); await espera(250);
  const q = await page.evaluate((r) => { const P = window.juego.partida; return P.escena.aPantalla(P.vista, r.x, r.y); }, R); await page.mouse.move(q.x + 40, q.y - 60); await espera(100); await page.mouse.move(q.x, q.y); await espera(150);
  ver((await cursor()).includes('image/png'), `${T} el puntero cambia sobre un árbol`);
  ver(await page.evaluate(() => new Promise((si) => { const u = document.getElementById('mundo').style.cursor.match(/url\("(.*?)"\)/)?.[1], i = new Image(); i.onload = () => si(i.width === 40); i.onerror = () => si(false); i.src = u; })), `${T} y su dibujo es válido`);
  // De a cinco.
  await page.keyboard.press('h'); await espera(250); await page.evaluate(() => { window.juego.state.ents.find((e) => e.type === 'sede' && e.owner === 0).queue = []; }); await page.keyboard.press('Shift+Q'); await espera(250); const n5 = await est(page, "de('sede')[0].queue.length"); ver(n5 === 5, `${T} Mayúsculas + Q entrena cinco (${n5})`);
  // Varias casas en orden.
  await elegir(page, 'trabajador', 1); await espera(250); await page.keyboard.press('q'); await espera(250); await page.keyboard.press('q'); await espera(150); await page.keyboard.down('Shift'); let casas = 0;
  for (let y = 200; y < 560 && casas < 3; y += 70) for (let x = 300; x < 1000 && casas < 3; x += 110) { await page.mouse.move(x, y); await espera(40); if (await page.evaluate(() => window.juego.partida.vista.ghost?.ok)) { await page.mouse.click(x, y); casas++; await espera(60); } }
  await page.keyboard.up('Shift'); await espera(200);
  ver(casas === 3 && await est(page, "sel[0].order.target === de('vivienda')[0].id && sel[0].cola.length === 2"), `${T} tres casas con Mayúsculas se hacen en ese orden`);
  await page.keyboard.press('Escape'); await espera(100); await page.keyboard.press('p'); await espera(200); ver(await page.getByText('Pausa', { exact: true }).isVisible(), `${T} P pausa`); await page.keyboard.press('Escape'); await espera(200);
  await elegir(page, 'trabajador', 1); await espera(250); const antes = await est(page, "de('trabajador').length"); await page.keyboard.press('Delete'); await espera(250); ver(await est(page, "de('trabajador').length") === antes, `${T} Suprimir pregunta antes`); await page.keyboard.press('Delete'); await espera(300); ver(await est(page, "de('trabajador').length") === antes - 1, `${T} Suprimir dos veces despide`);
  ver(!errores.length, `${T} sin errores ${errores.join(' | ')}`); await ctx.close();
}
/** Gráfico final con sus marcas. */
async function grafico() {
  const { page, espera, errores, ctx, cargada } = await abrir(browser, { width: 852, height: 393, dpr: FOTOS ? 2 : 1 });
  await page.evaluate(() => { const j = window.juego, s = j.createGame(12, [{ civ: 'talleres', bot: 'normal' }, { civ: 'comuna', bot: 'normal' }]); for (let i = 0; i < 9000 && s.winner === null; i++) j.step(s); j.begin(s, 'mira'); }); await cargada(); await espera(400);
  await page.getByRole('button', { name: 'Estadísticas', exact: true }).first().tap(); await espera(500); await page.locator('.grafico').scrollIntoViewIfNeeded(); await espera(200); await foto(page, 'grafico');
  ver(await page.locator('.clave').isVisible() && (await est(page, "s.hitos.filter((k) => k.q === 'era').length")) >= 2, 'el gráfico marca las eras y el primer ataque');
  ver(!errores.length, `gráfico sin errores ${errores.join(' | ')}`); await ctx.close();
}
// Con un nombre corre solo esa parte: chico, grande, pc o grafico.
const partes = { chico: () => telefono(667, 375), grande: () => telefono(852, 393), pc: computadora, grafico }, cual = process.argv[2];
await Promise.all(Object.entries(partes).filter(([k]) => !cual || k === cual).map(([, f]) => f()));
await browser.close(); fin();

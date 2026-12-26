// Recorre el juego en tamaños de celular, saca capturas y falla si hay errores en consola.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const out = process.argv[2] ?? '.tmp/capturas';
mkdirSync(out, { recursive: true });
const url = pathToFileURL('dist/index.html').href;
const browser = await pw.chromium.launch();
const errors = [];

for (const [name, width, height] of [['chico', 667, 375], ['grande', 915, 412]]) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  await page.goto(url);
  const shot = (n) => page.screenshot({ path: `${out}/${name}-${n}.png` });
  const tapText = (t) => page.getByRole('button', { name: t }).first().tap();
  await shot('01-menu');
  await tapText('Civilizaciones'); await shot('02-civs'); await tapText('Volver');
  await tapText('Jugar'); await shot('03-nueva');
  await tapText('Empezar'); await page.waitForTimeout(600); await shot('04-inicio');

  // Tocar un trabajador y abrir el menú de construcción con gestos reales.
  const worker = async () => page.evaluate(() => {
    const { state, view, renderer } = window.juego;
    const u = state.ents.find((e) => e.owner === 0 && e.type === 'trabajador');
    return renderer.toScreen(view, u.x, u.y);
  });
  let p = await worker();
  await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(400); await shot('05-trabajador');
  await tapText('Construir'); await page.waitForTimeout(300); await shot('06-construir');
  await tapText('Vivienda'); await page.waitForTimeout(300); await shot('07-colocar');
  await tapText('✓ Construir'); await page.waitForTimeout(300);
  const built = await page.evaluate(() => window.juego.state.ents.some((e) => e.owner === 0 && e.type === 'vivienda'));
  if (!built) errors.push(`${name}: la Vivienda no se colocó`);
  await tapText('Ir a la base'); await page.waitForTimeout(300); await shot('08-sede');
  await tapText('Pausa'); await shot('09-pausa'); await tapText('Guardar y salir');
  await tapText('Continuar partida'); await page.waitForTimeout(300);
  if (!(await page.evaluate(() => window.juego.state?.ents.some((e) => e.type === 'vivienda')))) errors.push(`${name}: continuar no recuperó la partida`);

  // Una partida avanzada entre bots, mirada con la niebla levantada.
  await page.evaluate(() => {
    const j = window.juego;
    const s = j.createGame(21, [{ civ: 'vanguardia', bot: 'dificil' }, { civ: 'comuna', bot: 'normal' }]);
    j.begin(s);
  });
  // Se adelanta la partida hasta que haya un choque grande y se mira ahí.
  await page.evaluate(() => {
    const j = window.juego, s = j.state;
    const fighting = () => s.ents.filter((e) => e.kind === 'unit' && e.order.t === 'attack');
    while (s.winner === null && !(s.tick > 6000 && fighting().length >= 10)) j.step(s);
    s.players[0].explored.fill(1);
    const f = fighting()[0];
    if (f) { j.view.x = f.x; j.view.y = f.y; }
  });
  await page.waitForTimeout(500);
  await shot('10-combate');
  await page.getByRole('button', { name: 'Pausa' }).tap();
  await tapText('Opciones'); await shot('11-opciones'); await tapText('Volver'); await tapText('Guardar y salir');
  await tapText('Tutorial'); await page.waitForTimeout(300); await shot('12-tutorial');
  // Botones de la partida: ninguno menor a 48 px ni fuera de la pantalla.
  p = await worker();
  await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(400);
  await tapText('Construir'); await page.waitForTimeout(300);
  const bad = await page.evaluate(() => [...document.querySelectorAll('.hud button')].filter((b) => b.offsetParent).map((b) => {
    const r = b.getBoundingClientRect();
    return (r.width < 48 || r.height < 48 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1)
      ? `${b.textContent} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}` : null;
  }).filter(Boolean));
  if (bad.length) errors.push(`${name}: botones chicos o fuera de pantalla: ${bad.join('; ')}`);
  await shot('13-tutorial-construir');
  await ctx.close();
}
await browser.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('Sin errores. Capturas en', out);

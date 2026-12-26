// Mira una partida completa de dos bots a 8× y con cámara automática, hasta la pantalla final.
import { abrir, chromium, planilla } from './navegador.mjs';
const browser = await chromium.launch(), { ver, fin } = planilla();
const t0 = Date.now(), { page, errores, apretar } = await abrir(browser, { width: 667, height: 375 });
console.log(`abre en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await page.evaluate((semilla) => { const j = window.juego; j.begin(j.createGame(semilla, [{ civ: 'liga', bot: 'dificil' }, { civ: 'talleres', bot: 'facil' }]), 'mira'); }, Number(process.argv[2] ?? 3));
for (let i = 0; i < 3; i++) await apretar('Más rápido');
await page.waitForFunction(() => window.juego.state.winner !== null, null, { timeout: 420000, polling: 1000 });
await page.waitForTimeout(500);
const r = await page.evaluate(() => ({ min: window.juego.state.tick / 600, causa: window.juego.state.endReason, titulo: document.querySelector('.fin h1')?.textContent }));
ver(!!r.titulo, `partida entera: ${r.min.toFixed(1)} minutos de juego en ${((Date.now() - t0) / 1000).toFixed(0)} s reales, terminó por ${r.causa}: «${r.titulo}»`);
await page.screenshot({ path: '.tmp/espectador-fin.png' });
ver(!errores.length, `sin errores ${errores.join(' | ')}`);
await browser.close(); fin();

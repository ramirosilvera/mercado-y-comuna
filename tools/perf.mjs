// Costo por cuadro con 120 unidades peleando y el procesador frenado 4x. La placa de video es simulada: no reemplaza a un teléfono.
import { abrir, chromium } from './navegador.mjs';
const browser = await chromium.launch(), { page, cdp, espera, cargada } = await abrir(browser, { width: 844, height: 390 });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
for (const tw of [44, 80]) {
  await page.evaluate((tw) => {
    const j = window.juego, s = j.createGame(5, [{ civ: 'talleres', bot: 'dificil' }, { civ: 'liga', bot: 'dificil' }]);
    s.tiles.fill(0, 64 * 24, 64 * 40);
    const base = s.ents.find((e) => e.kind === 'unit'), tipos = ['milicia', 'tirador', 'jinete', 'lancero'];
    for (let i = 0; i < 120; i++) s.ents.push({ ...structuredClone(base), id: s.nextId++, owner: i % 2, type: tipos[(i >> 1) % 4], hp: 1e5, x: (i % 2 ? 36 : 22) + (i % 6) + 0.5, y: 26 + ((i / 6) | 0) * 0.6 });
    for (const p of [0, 1]) j.command(s, p, { t: 'amove', ids: s.ents.filter((e) => e.kind === 'unit' && e.owner === p).map((e) => e.id), x: p ? 25 : 39, y: 32 });
    j.begin(s, 'mira'); const P = j.partida; P.sigue = false; Object.assign(P.vista, { x: 32, y: 32, tw });
  }, tw);
  await cargada(); await espera(9000);
  const r = await page.evaluate(() => ({ ...window.juego.partida.medicion, n: window.juego.state.ents.filter((e) => e.kind === 'unit').length, t: window.juego.state.tick / 10, d: window.juego.partida.escena.iso.cuadros, l: window.juego.partida.escena.iso.lotes }));
  console.log(`casilla ${tw}: ${r.cpu.toFixed(1)} ms de procesador por cuadro (motor + dibujo), ${r.fps.toFixed(0)} fps con placa simulada, ${r.n} unidades, ${r.d} dibujos en ${r.l} llamadas, ${r.t.toFixed(1)} s de juego en 9 s`);
  if (r.cpu > 16) process.exitCode = 1;
}
await browser.close();

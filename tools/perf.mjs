// Cuadros por segundo con 120 unidades peleando y la CPU frenada 4x. No reemplaza a un celular real.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }

const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await page.goto(pathToFileURL('dist/index.html').href);
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
for (const zoom of [30, 14]) {
  const r = await page.evaluate(async (zoom) => {
    const j = window.juego;
    const s = j.createGame(5, [{ civ: 'talleres', bot: null }, { civ: 'liga', bot: null }]);
    j.begin(s);
    s.tiles.fill(0, 64 * 24, 64 * 40);
    const template = s.ents.find((e) => e.kind === 'unit');
    s.ents = s.ents.filter((e) => e.kind !== 'unit');
    const types = ['milicia', 'tirador', 'jinete'];
    for (let i = 0; i < 120; i++) {
      const owner = i % 2;
      s.ents.push({ ...structuredClone(template), id: s.nextId++, owner, type: types[i % 3], hp: 100000,
        x: (owner ? 36 : 22) + (i % 6) + 0.5, y: 26 + ((i / 6) | 0) * 0.6 });
    }
    for (const p of [0, 1]) j.command(s, p, { t: 'amove', ids: s.ents.filter((e) => e.kind === 'unit' && e.owner === p).map((e) => e.id), x: p ? 25 : 39, y: 32 });
    s.players[0].explored.fill(1);
    j.view.x = 32; j.view.y = 32; j.view.zoom = zoom;
    const frames = [];
    await new Promise((done) => {
      let last = performance.now();
      const start = last;
      const tick = (t) => { frames.push(t - last); last = t; if (t - start < 10000) requestAnimationFrame(tick); else done(); };
      requestAnimationFrame(tick);
    });
    frames.sort((a, b) => a - b);
    const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
    return { fps: 1000 / avg, p95: frames[Math.floor(frames.length * 0.95)], unidades: s.ents.filter((e) => e.kind === 'unit').length, segundosJugados: s.tick / 10 };
  }, zoom);
  console.log(`zoom ${zoom}: ${r.fps.toFixed(1)} fps (p95 ${r.p95.toFixed(0)} ms), ${r.unidades} unidades, ${r.segundosJugados.toFixed(1)} s de juego en 10 s reales`);
}
await browser.close();

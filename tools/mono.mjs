// Toques, clics y teclas al azar durante un rato, para encontrar errores inesperados.
import { abrir, chromium, planilla } from './navegador.mjs';
const browser = await chromium.launch(), { ver, fin } = planilla(), dura = Number(process.argv[2] ?? 45) * 1000;
const azar = (semilla) => () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 2 ** 32; };
await Promise.all([[667, 375, true, 7], [1366, 768, false, 8]].map(async ([width, height, tactil, semilla]) => {
  const { page, toque, errores, espera } = await abrir(browser, { width, height, tactil }), r = azar(semilla), T = tactil ? 'dedo' : 'mouse';
  // Partida avanzada, con de todo construido.
  await page.evaluate(() => { const j = window.juego, s = j.createGame(21, [{ civ: 'liga', bot: 'dificil' }, { civ: 'vanguardia', bot: 'dificil' }]); while (s.winner === null && s.tick < 7000) j.step(s); s.players[0].bot = null; for (const k of Object.keys(s.players[0].res)) s.players[0].res[k] = 5000; j.begin(s, 'juega'); });
  const hasta = Date.now() + dura; let n = 0; const vistos = new Set();
  while (Date.now() < hasta) {
    n++;
    const x = 4 + r() * (width - 8), y = 4 + r() * (height - 8), k = r();
    if (k < 0.45) {
      const b = await page.evaluate((q) => { const l = [...document.querySelectorAll('button')].filter((e) => e.offsetParent && !e.disabled); const e = l[Math.floor(q * l.length)]; if (!e || /rindo|Salir$|Guardar y salir/.test(e.textContent)) return null; const c = e.getBoundingClientRect(); return { x: c.x + c.width / 2, y: c.y + c.height / 2, t: e.getAttribute('aria-label') ?? e.textContent }; }, r());
      if (b) { vistos.add(b.t); await (tactil ? page.touchscreen.tap(b.x, b.y) : page.mouse.click(b.x, b.y)); }
    } else if (k < 0.7) await (tactil ? page.touchscreen.tap(x, y) : page.mouse.click(x, y, { button: r() < 0.5 ? 'right' : 'left' }));
    else if (k < 0.85) {
      const x2 = r() * width, y2 = r() * height;
      if (tactil) { await toque('touchStart', [x, y]); if (r() < 0.5) await espera(480); await toque('touchMove', [(x + x2) / 2, (y + y2) / 2]); await toque('touchMove', [x2, y2]); await toque('touchEnd'); }
      else { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 3 }); await page.mouse.up(); }
    } else if (!tactil) await page.keyboard.press(['q', 'w', 'e', 'r', 't', 'a', 's', 'd', 'f', 'g', 'z', 'x', 'h', '.', ',', ' ', 'Escape', 'Control+2', '2', '1'][Math.floor(r() * 20)]);
    else await page.evaluate(() => window.juegoAtras());
    if (errores.length > 3) break;
  }
  const e = await page.evaluate(() => { const s = window.juego.state; return s ? { t: s.tick, malos: s.ents.filter((u) => !Number.isFinite(u.x) || !Number.isFinite(u.y) || !Number.isFinite(u.hp)).length, neg: Object.values(s.players[0].res).some((v) => v < 0 || !Number.isFinite(v)) } : null; });
  ver(!errores.length, `${T}: ${n} acciones, ${vistos.size} botones distintos, sin errores ${[...new Set(errores)].join(' | ')}`);
  ver(e && !e.malos && !e.neg, `${T}: el estado de la partida sigue sano (${JSON.stringify(e)})`);
}));
await browser.close(); fin();

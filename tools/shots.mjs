// Saca capturas de todas las pantallas en tamaños de teléfono y PC. Falla si hay errores en consola.
import { mkdirSync } from 'node:fs';
import { abrir, chromium } from './navegador.mjs';
const out = process.argv[2] ?? '.tmp/capturas', dpr = Number(process.argv[3] ?? 1); mkdirSync(out, { recursive: true });
const browser = await chromium.launch(), mal = [];
await Promise.all([['chico', 667, 375, true], ['grande', 915, 412, true], ['pc', 1366, 768, false]].map(async ([n, width, height, tactil]) => {
  const { page, apretar, espera, errores, cargada } = await abrir(browser, { width, height, dpr, tactil }), foto = (k) => page.screenshot({ path: `${out}/${n}-${k}.png` });
  await espera(1200); await foto('01-menu');
  await apretar('Historia y facciones'); await foto('02-arbol'); await apretar('Volver');
  await apretar('Opciones'); await foto('03-opciones'); await apretar('Volver');
  await apretar('Jugar'); await foto('04-jugar'); await apretar('Observar dos bots'); await foto('05-observar'); await apretar('Volver');
  await apretar('Tutorial'); await cargada(); await espera(700); await foto('06-tutorial');
  await page.evaluate(() => { const j = window.juego, s = j.createGame(21, [{ civ: 'vanguardia', bot: 'dificil' }, { civ: 'comuna', bot: 'normal' }]); while (s.winner === null && !(s.tick > 6000 && s.ents.filter((e) => e.order?.t === 'attack').length >= 12)) j.step(s); s.players[0].bot = null; j.begin(s, 'juega'); const f = s.ents.find((e) => e.order?.t === 'attack'); if (f) j.partida.enfocar(f.x, f.y); });
  await cargada(); await espera(1500); await foto('07-combate');
  await apretar('Ir a la Sede'); await espera(400); await foto('08-sede'); await apretar('Todo el ejército'); await espera(400); await foto('09-ejercito');
  await page.evaluate(() => { const j = window.juego; j.partida.elegir(j.state.ents.filter((e) => e.type === 'mercado' && e.owner === 0).map((e) => e.id)); }); await espera(400); await foto('10-mercado');
  await apretar('Pausa'); await foto('11-pausa');
  mal.push(...errores.map((e) => `${n}: ${e}`));
}));
await browser.close(); if (mal.length) { console.error(mal.join('\n')); process.exit(1); } console.log('Sin errores. Capturas en', out);

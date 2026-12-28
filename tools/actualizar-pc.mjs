// Actualizar la app de computadora: node tools/actualizar-pc.mjs <puerto> vieja|nueva, con la app abierta con --remote-debugging-port=<puerto>.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { chromium } from './navegador.mjs';
const [puerto, modo] = process.argv.slice(2), NOTA = `${tmpdir()}/myc-actualizar.json`; let b;
for (let i = 0; i < 60 && !b; i++) { try { b = await chromium.connectOverCDP(`http://127.0.0.1:${puerto}`); } catch { await new Promise((r) => setTimeout(r, 1000)); } }
const p = b.contexts()[0].pages()[0], boton = (name) => p.getByRole('button', { name }).first(), lista = () => p.waitForFunction(() => window.juego.partida.escena.lista, null, { timeout: 180000 });
await p.waitForFunction(() => window.juego?.partida?.state, null, { timeout: 90000 }); await p.waitForTimeout(1500);
const version = () => p.evaluate(() => document.body.innerText.match(/Versión ([\d.]+)/)?.[1]);
if (modo === 'vieja') {
  await boton(/^Jugar$/).click(); await p.waitForTimeout(500); await boton('Empezar').click(); await lista();
  await p.evaluate(() => { const j = window.juego, s = j.state; s.players[0].bot = 'normal'; for (let i = 0; i < 2000; i++) j.step(s); s.players[0].bot = null; });
  await p.keyboard.press('Escape'); await p.waitForTimeout(500); await boton('Guardar y salir').click(); await p.waitForTimeout(6000); // el disco tarda unos segundos en recibirlo
  const v = { version: await version(), tick: await p.evaluate(() => JSON.parse(localStorage.getItem('myc.partida')).tick) }; writeFileSync(NOTA, JSON.stringify(v)); console.log(`En la ${v.version} quedó guardada una partida en el paso ${v.tick}`);
} else {
  const antes = existsSync(NOTA) ? JSON.parse(readFileSync(NOTA, 'utf8')) : null;
  if (await p.locator('.novedades').count()) await boton('Volver al menú').click(); await p.waitForTimeout(400); const v = await version();
  await boton('Continuar partida').click(); await lista(); await p.waitForTimeout(1500); const t = await p.evaluate(() => window.juego.state.tick);
  if (!antes || v === antes.version || t < antes.tick || t > antes.tick + 300) { console.log(`MAL: de ${JSON.stringify(antes)} a ${v}, paso ${t}`); process.exit(1); }
  console.log(`Pasó de ${antes.version} a ${v} y la partida sigue (paso ${antes.tick} → ${t})`);
}
await b.close(); process.exit(0);

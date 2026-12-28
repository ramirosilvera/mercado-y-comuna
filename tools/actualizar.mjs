// Actualizar encima de una versión anterior: lo jugado, la campaña, las opciones y los logros tienen que seguir ahí.
//   node tools/actualizar.mjs <carpeta vieja> <carpeta nueva>     (carpetas con index.html; se sirven en la misma dirección, como la web)
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { chromium, planilla } from './navegador.mjs';
const [vieja, nueva] = process.argv.slice(2), { ver, fin } = planilla(); let raiz = vieja;
const TIPO = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = createServer((q, r) => { const f = join(raiz, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TIPO[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(readFileSync(f)); }).listen(0);
await new Promise((ok) => srv.on('listening', ok));
const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true }), page = await ctx.newPage(), errores = [];
page.on('pageerror', (e) => errores.push(e.message));
const abre = async () => { await page.goto(`http://localhost:${srv.address().port}/`); await page.waitForFunction(() => window.juego?.partida?.state, null, { timeout: 40000 }); await page.waitForTimeout(800); };
const boton = (t) => page.getByRole('button', { name: t }).first(), hay = async (t) => (await boton(t).count()) > 0, espera = (n) => page.waitForTimeout(n), lista = () => page.waitForFunction(() => window.juego.partida.escena.lista, null, { timeout: 60000 });
const guardado = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('myc.'))));
const cierra = async () => { if (await page.locator('.novedades').count()) { await boton('Volver al menú').tap(); await espera(400); } };
try {
  // En la versión vieja: una partida libre a medias, un capítulo a medias, un capítulo hecho y opciones cambiadas.
  await abre(); await cierra(); const v0 = await page.evaluate(() => document.body.innerText.match(/Versión ([\d.]+)/)?.[1] ?? 'sin número');
  await page.getByRole('button', { name: /^Jugar$/ }).first().tap(); await espera(500); await boton('Empezar').tap(); await lista();
  await page.evaluate(() => { const j = window.juego, s = j.state; s.players[0].bot = 'normal'; for (let i = 0; i < 3000; i++) j.step(s); s.players[0].bot = null; }); await espera(300);
  await page.evaluate(() => window.juegoAtras()); await espera(400); await boton('Guardar y salir').tap(); await espera(700);
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('myc.campana') ?? '{"hechos":[],"vistas":[],"epilogo":false}'); p.hechos = [...new Set([...p.hechos, 'talleres', 'comuna'])]; localStorage.setItem('myc.campana', JSON.stringify(p)); });
  await boton('Opciones').tap(); await espera(400); await page.locator('input[type=range]').first().fill('0.35').catch(() => {}); await page.locator('input[type=range]').first().evaluate((e) => { e.value = String((+e.min + +e.max) * 0.3); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }); await espera(300); await page.evaluate(() => window.juegoAtras()); await espera(300);
  const conLogros = await hay('Logros'); if (conLogros) await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('myc.logros') ?? '{}'); localStorage.setItem('myc.logros', JSON.stringify({ ...l, tiene: ['primera'] })); });
  const antes = await guardado(), foto = (t) => { const s = JSON.parse(t); return { tick: s.tick, ents: s.ents.length, res: JSON.stringify(s.players[0].res), civ: s.players[0].civ, era: s.players[0].era }; }, k = Object.keys(antes).find((x) => /partida|save|juego/i.test(x) && antes[x].includes('"tick"')) ?? Object.keys(antes).find((x) => antes[x].includes('"tick"'));
  ver(!!k, `en la ${v0} quedó una partida guardada (${Object.keys(antes).join(', ')})`); const f0 = foto(antes[k]);
  // Se actualiza. Con la app web la página nueva puede llegar recién en la segunda apertura.
  raiz = nueva; await abre(); for (let i = 0; i < 3 && (await page.evaluate(() => document.body.innerText.match(/Versión ([\d.]+)/)?.[1])) === v0; i++) { if (await hay('Actualizar')) await boton('Actualizar').tap(); await espera(1500); await abre(); }
  const v1 = await page.evaluate(() => document.body.innerText.match(/Versión ([\d.]+)/)?.[1]); ver(v1 && v1 !== v0, `pasó de ${v0} a ${v1}`); ver(await page.locator('.novedades').count() || await page.getByText('Novedades').count(), 'cuenta las novedades'); await cierra();
  const despues = await guardado(); ver(despues[k] && foto(despues[k]).tick >= f0.tick, 'la partida sigue guardada'); ver(JSON.parse(despues['myc.campana']).hechos.length === 2, 'los capítulos hechos siguen hechos');
  ver(!!antes['myc.opciones'] && despues['myc.opciones'] === antes['myc.opciones'], 'las opciones siguen igual'); if (conLogros) ver(/1 de 18/.test(await boton('Logros').textContent()), 'los logros siguen');
  for (const q of Object.keys(antes)) if (!(q in despues)) ver(false, `se perdió ${q}`);
  await boton('Continuar partida').tap(); await lista(); await espera(1500); const s = await page.evaluate(() => { const s = window.juego.state; return { tick: s.tick, ents: s.ents.length, civ: s.players[0].civ, era: s.players[0].era, papel: window.juego.partida.papel }; });
  ver(s.papel === 'juega' && s.civ === f0.civ && s.era === f0.era && s.tick >= f0.tick, `continúa donde estaba (paso ${f0.tick} → ${s.tick}, ${f0.ents} → ${s.ents} cosas)`);
  const t = await page.evaluate(() => { const j = window.juego, s = j.state; s.players[0].bot = 'normal'; for (let i = 0; i < 18000 && s.winner === null; i++) j.step(s); return { min: s.tick / 600, gano: s.winner, fin: s.endReason }; }); ver(t.gano !== null, `y se puede terminar (${t.min.toFixed(0)} minutos, por ${t.fin})`);
  await abre(); await cierra(); await boton('Campaña').tap(); await espera(700); ver(await page.locator('.cap.hecho').count() >= 1, 'la campaña muestra lo hecho'); await page.screenshot({ path: '.tmp/actualizar.png' });
} catch (e) { ver(false, String(e).split('\n')[0]); await page.screenshot({ path: '.tmp/actualizar-mal.png' }); }
ver(!errores.length, `sin errores ${[...new Set(errores)].join('; ')}`); await b.close(); srv.close(); fin();

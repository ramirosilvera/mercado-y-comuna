// Prueba de sonido: cada efecto tiene que oírse, no saturar y terminar; y el audio tiene que arrancar con el primer toque.
//   node tools/sonidos.mjs
import { readFileSync } from 'node:fs';
import { abrir, chromium } from './navegador.mjs';
const lee = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const browser = await chromium.launch(), { page, errores, espera } = await abrir(browser, { width: 915, height: 412, tactil: true });
let mal = 0; const dice = (bien, t) => { if (!bien) mal++; console.log(`${bien ? 'bien ' : 'FALLA'} ${t}`); };
await page.waitForFunction(() => window.juego?.partida?.state, null, { timeout: 60000 });
dice((await page.evaluate(() => window.juego.sonidos.estado().estado)) === 'sin arrancar', 'no suena nada antes del primer toque');
await page.touchscreen.tap(20, 20); await espera(500);
dice((await page.evaluate(() => window.juego.sonidos.estado().estado)) === 'running', 'el audio arranca con el primer toque');
const pico = () => page.evaluate(async () => { let m = 0; for (let i = 0; i < 40; i++) { m = Math.max(m, window.juego.sonidos.estado().nivel); await new Promise((r) => setTimeout(r, 50)); } return m; });
await espera(1500); const con = await pico(); dice(con > 0.01, `se oye la música y el ambiente (${con.toFixed(3)})`);
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Apagar el sonido').click()); await espera(1500);
const sin = await pico(); dice(sin < 0.002, `el botón apaga todo (${sin.toFixed(4)})`);
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Prender el sonido').click()); await espera(1500);
dice((await pico()) > 0.01, 'y lo vuelve a prender');
const t = await page.evaluate(() => window.juego.sonidos.tienen), falta = [...Object.keys(lee('units')).filter((u) => !t.unidades.includes(u)), ...Object.keys(lee('buildings')).filter((b) => !t.edificios.includes(b)), ...Object.keys(lee('civs')).filter((c) => !t.facciones.includes(c))];
dice(!falta.length, `cada unidad, edificio y facción tiene su sonido${falta.length ? `; faltan ${falta.join(', ')}` : ''}`);
// Los instrumentos grabados se abren solos después del primer toque y la orquesta toma la posta.
await page.waitForFunction(() => window.juego.sonidos.estado().grabados >= 20, null, { timeout: 60000 }).catch(() => {});
const g = await page.evaluate(() => window.juego.sonidos.estado()); dice(g.grabados >= 20 && g.memoria < 60, `${g.grabados} instrumentos grabados abiertos, ${g.memoria} MB de memoria`);
const r = await page.evaluate(() => window.juego.sonidos.medir());
for (const x of r) if (x.pico < 0.1 || x.pico > 0.98 || x.dura > 3.4 || x.dura < 0.02) dice(false, `${x.nombre}: pico ${x.pico}, dura ${x.dura} s`);
if (process.argv.includes('--todo')) for (const x of r) console.log(x.nombre.padEnd(26), x.pico, x.rms, x.dura);
const ps = r.map((x) => x.pico).sort((a, b) => a - b); console.log(`${r.length} sonidos medidos, pico entre ${ps[0]} y ${ps.at(-1)}`);
// La banda sonora: cada tema suena, sin saturar, y la batalla y las eras lo cambian.
for (const k of t.temas) {
  const m = await page.evaluate((k) => window.juego.sonidos.tema(k), k);
  dice(m.pico > 0.08 && m.pico < 0.98 && m.rms > 0.01, `tema ${k}: pico ${m.pico}, volumen medio ${m.rms}`);
}
const MOMENTOS = ['calma', 'prospera', 'acecho', 'batalla', 'ganando', 'perdiendo', 'final'], temas = t.temas, malos = []; let cuantos = 0;
for (const k of temas) { const v = {}; for (const mo of MOMENTOS) { const m = await page.evaluate(([k, mo]) => window.juego.sonidos.tema(k, 3, false, 3, mo), [k, mo]); cuantos++; v[mo] = m.rms; if (m.pico < 0.08 || m.pico > 0.98 || m.rms < 0.01) malos.push(`${k}/${mo}: pico ${m.pico}, medio ${m.rms}`); }
  if (!(v.batalla > v.calma * 1.1)) malos.push(`${k}: la batalla (${v.batalla}) no crece sobre la calma (${v.calma})`); if (process.argv.includes('--todo')) console.log(k, JSON.stringify(v)); }
dice(!malos.length, `${cuantos} arreglos con instrumentos grabados: ninguno satura ni queda mudo, y la batalla siempre crece ${malos.join('; ')}`);
const [e1, e3, bat] = await page.evaluate(async () => { const s = window.juego.sonidos; return [await s.tema('talleres', 8, false, 1), await s.tema('talleres', 8, false, 3), await s.tema('talleres', 8, true, 3)]; });
dice(e3.rms > e1.rms * 1.1 && bat.rms > e3.rms * 1.1, `la música crece con la era y en batalla (${e1.rms} → ${e3.rms} → ${bat.rms})`);
// Cada pantalla y cada momento piden su música.
const tema = () => page.evaluate(() => window.juego.sonidos.estado().tema);
const ir = async (nombre) => { await page.evaluate((n) => [...document.querySelectorAll('button')].find((b) => b.offsetWidth && (b.getAttribute('aria-label') === n || b.textContent.trim() === n)).click(), nombre); await espera(700); };
dice((await tema()) === 'menu', 'en el menú suena el tema del menú');
await ir('Jugar'); dice((await tema()) === 'armar', 'al armar la partida cambia');
await ir('La Hegemonía'); await ir('Empezar'); dice((await tema()) === 'hegemonia', 'en la partida suena el tema de tu facción');
await page.evaluate(() => { const p = window.juego.partida, s = p.state; const a = s.ents.find((e) => e.type === 'sede' && e.owner === 0); s.players[0].alert = { x: a.x, y: a.y, tick: s.tick }; });
const oye = (f) => page.waitForFunction(f, null, { timeout: 12000 }).then(() => true, () => false), estado = () => page.evaluate(() => JSON.stringify(window.juego.sonidos.estado()));
dice(await oye(() => { const e = window.juego.sonidos.estado(); return e.orquesta && e.momento === 'calma'; }), 'la partida arranca en calma y con la orquesta grabada');
await page.evaluate(() => { window.juego.state.players[0].stats.sumadas = 99; });
dice(await oye(() => window.juego.sonidos.estado().momento === 'final'), `con la obra final en pie, entra la música de la cuenta final`);
await ir('Pausa'); await ir('Rendirme'); await ir('Sí, me rindo'); dice(await oye(() => window.juego.sonidos.estado().cierre === 'derrota'), 'al perder, el tema se despide'); void estado;
await ir('Menú'); await ir('Historia y facciones'); dice((await tema()) === 'historia', 'la historia tiene su música');
await ir('La Liga de la Ventaja Comparativa').catch(() => ir('La Ventaja Comparativa')); dice((await tema()) === 'liga', 'cada ficha toca el tema de su facción');
dice(!errores.length, `sin errores${errores.length ? `: ${errores.join(' / ')}` : ''}`);
await browser.close(); process.exit(mal ? 1 : 0);

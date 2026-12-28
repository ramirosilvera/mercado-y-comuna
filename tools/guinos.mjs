// Pensadores, ovejas, charla, palabras mágicas y logros, tocados como los toca una persona.
//   node tools/guinos.mjs [chico|grande|pc]    FOTOS=carpeta guarda capturas
import { abrir, chromium, planilla } from './navegador.mjs';
const T = { chico: [667, 375, true, 2], grande: [852, 393, true, 2], pc: [1366, 768, false, 1] }, quien = process.argv[2] ?? 'grande', [width, height, tactil, dpr] = T[quien];
const browser = await chromium.launch(), { page, errores, espera, apretar, boton, cargada, donde } = await abrir(browser, { width, height, tactil, dpr }), { ver, fin } = planilla();
const foto = async (n) => { if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/${quien}-${n}.png` }); };
const S = (f, a) => page.evaluate(f, a), adentro = (sel) => S((sel) => [...document.querySelectorAll(sel)].every((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1; }), sel);
await espera(400); await foto('menu'); ver((await page.title()).startsWith('Age of Ideology'), 'el nombre nuevo');
await apretar('Logros'); ver(await S(() => document.querySelectorAll('.logro').length) === 18 && await adentro('.logro'), 'pantalla de logros'); await foto('logros'); await apretar('Volver');
await S(() => { const j = window.juego; j.begin(j.createGame(77, [{ civ: 'talleres', bot: null }, { civ: 'comuna', bot: 'facil' }], { pensadores: true, ovejas: true })); });
await cargada(); await espera(900);
ver(await S(() => window.juego.state.ovejas.length) >= 6, 'hay ovejas sueltas');
// La oveja más cercana: se manda a alguien y se la trae.
await S(() => { const s = window.juego.state, o = s.ovejas.filter((o) => o.de < 0).sort((a, b) => Math.hypot(a.x - s.starts[0].x, a.y - s.starts[0].y) - Math.hypot(b.x - s.starts[0].x, b.y - s.starts[0].y))[0], u = s.ents.find((e) => e.owner === 0 && e.type === 'explorador') ?? s.ents.find((e) => e.owner === 0 && e.kind === 'unit'); window.juego.command(s, 0, { t: 'move', ids: [u.id], x: o.x, y: o.y }); window.juego.partida.enfocar(o.x, o.y); });
ver(await page.waitForFunction(() => window.juego.state.ovejas.some((o) => o.de === 0), null, { timeout: 25000 }).then(() => true, () => false), 'al acercarse, la oveja es tuya'); await espera(700); await foto('oveja');
ver(await S(() => [...document.querySelectorAll('.registro .msj')].some((e) => /oveja/i.test(e.textContent))), 'avisa de la oveja');
// Pasar de era y elegir pensador.
await S(() => { const s = window.juego.state; s.players[0].era = 2; });
ver(await boton('Elegir pensador').waitFor({ timeout: 6000 }).then(() => true, () => false), 'aparece el libro al pasar de era'); await foto('era');
await apretar('Elegir pensador'); await espera(200); ver(await S(() => document.querySelectorAll('.pensador').length) === 2 && await adentro('.pensador'), 'dos pensadores para elegir'); await foto('pensador');
ver(await S(() => { const c = document.querySelector('.elige-p'); return c.scrollHeight <= c.clientHeight + 2; }), 'entran sin deslizar');
await apretar('Frédéric Bastiat'); await espera(300); ver(await boton('Golpes de ideas').isVisible(), 'queda el golpe para usar');
await apretar('Golpes de ideas'); await espera(250); await foto('golpes'); await apretar('Lo que no se ve'); await espera(200);
const m = { x: width * 0.55, y: height * 0.42 }; if (tactil) await page.touchscreen.tap(m.x, m.y); else { await page.mouse.move(m.x, m.y); await espera(120); await foto('apunta'); await page.mouse.click(m.x, m.y); }
await espera(450); await foto('golpe'); ver(await S(() => window.juego.state.players[0].golpes[0].usado !== undefined && window.juego.state.zonas?.length === 1), 'el golpe cae donde se tocó');
ver(!(await boton('Golpes de ideas').isVisible().catch(() => false)), 'y no se puede repetir');
await S(() => { const s = window.juego.state; s.players[0].era = 4; s.players[0].golpes.push({ id: 'obra' }, { id: 'refuerzo' }); }); await espera(400);
await apretar('Golpes de ideas'); await espera(200); await apretar('Ejército voluntario'); await espera(400); ver(await S(() => window.juego.state.ents.filter((e) => e.owner === 0 && e.type === 'milicia').length) >= 5, 'llegan los refuerzos'); await foto('refuerzo');
// Charla: desde la pausa y, en la computadora, con Enter.
const charla = async () => { if (tactil) { await apretar('Pausa'); await apretar('Decir algo'); } else await page.keyboard.press('Enter'); await espera(250); };
await charla(); ver(await S(() => document.querySelectorAll('.dichos button').length) === 14 && await adentro('.dichos button'), 'catorce provocaciones'); await foto('charla');
await page.locator('.dichos button').nth(10).click(); await espera(300); ver(await S(() => !!document.querySelector('.logro-nuevo')), 'el once da un logro'); await foto('logro');
await espera(2600); ver(await S(() => [...document.querySelectorAll('.registro .msj.rival')].some((e) => /Reír/.test(e.textContent))), 'el rival contesta'); await foto('replica');
const magia = async (t) => { await charla(); await page.locator('.charla input').fill(t); await page.locator('.charla .fila button').first().click(); await espera(350); };
const antes = await S(() => window.juego.state.players[0].res.comida); await magia('Asado con cuero'); ver(await S(() => window.juego.state.players[0].res.comida) >= antes + 990, 'asado con cuero: mil de comida');
await magia('¿Dónde para el bondi?'); await espera(1500); await foto('bondi');
ver(await S(() => { const s = window.juego.state, u = s.ents.find((e) => e.bondi); return !!u && window.juego.partida.vista.selection.has(u.id); }), 'llegó el colectivo y queda elegido');
ver(await S(() => { const E = window.juego.partida.escena; return !!E.U.bondi && E.Q[E.U.bondi.quieto[0]][0] >= 0; }), 'el colectivo tiene su dibujo');
ver(await S(() => /Colectivo/.test(document.querySelector('.ficha-sel').textContent)), 'su ficha dice qué es');
await magia('piedra libre'); await espera(600); await foto('todo');
ver(await S(() => window.juego.state.trampa === true), 'la partida queda marcada');
// Al ganar con palabras mágicas no cuenta; sin ellas, sí. Y hay título.
await S(() => { const s = window.juego.state, e = s.ents.find((x) => x.owner === 1 && x.type === 'sede'); e.hp = 0; }); await page.locator('.fin').waitFor({ timeout: 8000 }); await espera(300); await foto('fin');
ver(await S(() => /Te retirás como/.test(document.body.textContent) && /palabras mágicas/i.test(document.body.textContent)), 'el final dice el título y que hubo magia');
ver(await S(() => !JSON.parse(localStorage.getItem('myc.logros')).tiene.includes('primera')), 'con magia no hay logro por ganar');
ver(!errores.length, `sin errores ${errores.slice(0, 3).join(' | ')}`); void donde;
await browser.close(); fin();

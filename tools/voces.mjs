// Prueba de voces y avisos: elegir, ordenar, quedarse sin recursos y que te ataquen tienen que decir lo suyo y dejar el mensaje.
//   node tools/voces.mjs
import { abrir, chromium } from './navegador.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let mal = 0;
await Promise.all([[852, 393], [667, 375]].map(async ([w, h]) => {
  const { page, espera, errores, cargada } = await abrir(b, { width: w, height: h, dpr: 2 }), dice = (bien, t) => { if (!bien) mal++; console.log(`${bien ? 'bien ' : 'FALLA'} ${w}: ${t}`); };
  await page.evaluate(() => { const j = window.juego, s = j.createGame(5, [{ civ: 'comuna', bot: 'dificil' }, { civ: 'talleres', bot: 'facil' }]); for (let i = 0; i < 3600; i++) j.step(s); s.players[0].bot = null; s.ents = s.ents.filter((e) => e.owner === 0 || e.kind === 'building'); s.players[1].bot = null; j.begin(s, 'juega'); });
  await cargada(); await page.touchscreen.tap(5, h / 2); await espera(600);
  const frases = () => page.evaluate(() => window.juego.sonidos.estado().frases), mirar = (f) => page.evaluate(f);
  const hasta = async (re, t) => { for (let i = 0; i < 40; i++) { if ((await frases()).some((k) => re.test(k))) return dice(true, t); await espera(200); } dice(false, `${t} (dijo: ${(await frases()).join(' ')})`); };
  // Si justo habla el pregonero, las unidades se callan: se vuelve a tocar, como haría cualquiera.
  let sub = 0;
  for (let i = 0; i < 12 && !(await frases()).some((k) => /^comuna\.trabajador-elige/.test(k)); i++) {
    await mirar(() => { const p = window.juego.partida, u = p.state.ents.find((e) => e.owner === 0 && e.type === 'trabajador'); p.elegir([u.id]); p.presentarse(); });
    await espera(500); sub += await page.locator('.dicho:not(.oculto)').count(); await espera(900);
  }
  await hasta(/^comuna\.trabajador-elige/, 'el trabajador contesta al elegirlo, con la voz de su facción'); dice(sub > 0, 'con subtítulo'); await espera(1000);
  await mirar(() => { const p = window.juego.partida, s = p.state, u = s.ents.find((e) => e.owner === 0 && e.type === 'trabajador'), i = s.tiles.findIndex((t, k) => t === 4 && s.players[0].explored[k]); p.ordenar({ t: 'gather', ids: [u.id], x: i % s.size, y: (i / s.size) | 0 }); });
  await hasta(/^comuna\.trabajador-(madera|junta)/, 'y dice a qué va'); await espera(1500);
  // Las cuatro tropas básicas: cada una con lo suyo al elegirla y, si ataca un grupo grande, grita la facción.
  for (const t of ['milicia', 'lancero', 'tirador', 'jinete']) {
    const re = new RegExp(`^comuna\\.${t}-elige`); let hablo = false;
    for (let i = 0; i < 14 && !hablo; i++) {
      await page.evaluate((t) => { const p = window.juego.partida, s = p.state; let u = s.ents.find((e) => e.owner === 0 && e.type === t); if (!u) { const w = s.ents.find((e) => e.owner === 0 && e.type === 'trabajador'); u = { ...structuredClone(w), id: s.nextId++, type: t, task: { t: 'idle' } }; s.ents.push(u); } p.elegir([u.id]); p.presentarse(); }, t);
      await espera(700); hablo = (await frases()).some((k) => re.test(k));
    }
    dice(hablo, `${t} contesta con lo suyo`); await espera(600);
  }
  let grito = false;
  for (let i = 0; i < 14 && !grito; i++) {
    await mirar(() => { const p = window.juego.partida, s = p.state, l = s.ents.filter((e) => e.owner === 0 && e.type === 'milicia'); while (l.length < 7) { const u = { ...structuredClone(l[0]), id: s.nextId++ }; s.ents.push(u); l.push(u); } p.sonidoDe({ t: 'attack', ids: l.map((u) => u.id), target: 0 }); });
    await espera(1300); grito = (await frases()).some((k) => /^comuna\.tropa-ataca/.test(k));
  }
  dice(grito, 'un grupo grande grita como facción'); await espera(1500);
  await mirar(() => { const p = window.juego.partida, s = p.state; s.players[0].res.metal = 0; s.players[0].res.comida = 900; p.negar('No alcanzan los recursos', { comida: 50, metal: 40 }); });
  await hasta(/^falta-metal/, 'avisa qué recurso falta'); await espera(1500);
  await mirar(() => { const p = window.juego.partida, s = p.state, e = s.ents.find((x) => x.owner === 0 && x.type === 'sede'); s.players[0].alert = { x: e.x + 2, y: e.y + 2, tick: s.tick + 1 }; });
  await hasta(/^ataque-sede/, 'distingue que atacan la Sede');
  await page.screenshot({ path: `.tmp/voz-${w}.png` });
  const m = await mirar(() => window.juego.partida.mensajes.map((x) => x.texto)); dice(m.some((t) => /Sede/.test(t)), 'queda en el registro');
  const boton = page.locator('button.msj').filter({ hasText: 'Sede' }).last(); await mirar(() => window.juego.partida.enfocar(40, 40)); await espera(700);
  // Con el dedo, en el medio del aviso, y aunque enseguida llegue otro mensaje.
  await mirar(() => window.juego.partida.hud.anotar('Obra lista: Granja', 'bien', { x: 40, y: 40 })); await espera(200);
  const caja = await boton.boundingBox();
  if (caja) { await page.touchscreen.tap(caja.x + caja.width / 2, caja.y + caja.height / 2); await espera(500); dice(await mirar(() => window.juego.partida.vista.x < 25), 'tocar el mensaje lleva la cámara'); } else dice(false, 'no hay mensaje para tocar');
  dice(!errores.length, `sin errores de consola ${errores.join(';')}`);
}));
await b.close(); process.exit(mal ? 1 : 0);

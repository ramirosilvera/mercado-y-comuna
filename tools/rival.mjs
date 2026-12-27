// Prueba del rival que comenta: saluda al cruzarse, no habla encima de otros, descansa, y se puede apagar.
//   node tools/rival.mjs
import { abrir, chromium } from './navegador.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let mal = 0;
await Promise.all([[852, 393, 'comuna', 'propiedad', true], [667, 375, 'destruccion', 'hegemonia', false]].map(async ([w, h, yo, otro, quiere]) => {
  const { page, espera, errores, cargada } = await abrir(b, { width: w, height: h, dpr: w === 852 ? 2 : 1 }), dice = (bien, t) => { if (!bien) mal++; console.log(`${bien ? 'bien ' : 'FALLA'} ${w}: ${t}`); };
  const mirar = (f, x) => page.evaluate(f, x), dichos = () => mirar(() => window.juego.partida.mensajes.filter((m) => m.tipo === 'rival').map((m) => m.texto)), frases = () => mirar(() => window.juego.sonidos.estado().frases);
  await mirar(([yo, otro, quiere]) => { const j = window.juego; j.partida.op.rival = quiere; const s = j.createGame(5, [{ civ: yo, bot: 'normal' }, { civ: otro, bot: 'normal' }]); for (let i = 0; i < 1500; i++) j.step(s); s.players[0].bot = s.players[1].bot = null; s.players[0].alert = null; j.begin(s, 'juega'); }, [yo, otro, quiere]);
  await cargada(); await page.touchscreen.tap(5, h / 2); await espera(5000);
  // Una tropa rival aparece al lado de la Sede.
  await mirar(() => { const p = window.juego.partida, s = p.state, c = s.ents.find((e) => e.owner === 0 && e.type === 'sede'); p.avisado.visto = false; const r = s.ents.find((e) => e.owner === 1 && e.kind === 'unit'); r.type = 'milicia'; r.hp = 40; r.order = { t: 'idle' }; r.path = []; r.x = c.x + 6; r.y = c.y + 2; });
  for (let i = 0; i < 40 && !(await dichos()).length; i++) await espera(300);
  const l = await dichos();
  if (!quiere) { dice(!l.length, 'apagado en Opciones, no comenta'); dice(!(await mirar(() => Object.keys(window.VOCES))).some((k) => /rival/.test(k)), 'y no carga sus voces'); }
  else {
    dice(l.length === 1 && /^Propiedad Privada: «/.test(l[0]), `saluda al cruzarse: ${l[0]}`); await espera(300); dice((await frases()).some((k) => /^propiedad\.rival-saluda/.test(k)), 'con su voz');
    await page.screenshot({ path: '.tmp/rival.png' });
    await mirar(() => { const p = window.juego.partida, s = p.state, c = s.ents.find((e) => e.owner === 0 && e.type === 'sede'); s.players[0].alert = { x: c.x + 2, y: c.y + 2, tick: s.tick + 1 }; }); await espera(6000);
    dice((await dichos()).length === 1, 'no vuelve a hablar enseguida'); dice((await frases()).some((k) => /^ataque-/.test(k)), 'el aviso de ataque suena igual');
    await mirar(() => { const p = window.juego.partida, s = p.state, c = s.ents.find((e) => e.owner === 0 && e.type === 'sede'); s.tick += 1300; p.visto.alertas = {}; s.players[0].alert = { x: c.x + 2, y: c.y + 2, tick: s.tick + 1 }; });
    for (let i = 0; i < 40 && (await dichos()).length < 2; i++) await espera(300); dice((await dichos()).length === 2, `a los dos minutos, otra: ${(await dichos())[1]}`);
  }
  dice(!errores.length, `sin errores ${errores.slice(0, 2).join(';')}`);
}));
await b.close(); process.exit(mal ? 1 : 0);

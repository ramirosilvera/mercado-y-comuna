// El toque hace lo obvio (dedo) y el mapa se corre con el mouse contra el borde.
import { abrir, chromium, planilla, URL_JUEGO } from './navegador.mjs';
const { ver, fin } = planilla(), b = await chromium.launch(), FOTOS = process.env.FOTOS;
const nueva = (page) => page.evaluate(() => { const j = window.juego; j.begin(j.createGame(5, [{ civ: 'talleres', bot: null }, { civ: 'liga', bot: null }]), 'juega'); });
async function dedo(width, height) {
  const T = `${width}×${height}`, { page, cargada, toque, espera, errores, ctx } = await abrir(b, { width, height, dpr: FOTOS ? 2 : 1 });
  await nueva(page); await cargada(); await espera(300);
  await page.evaluate(() => {
    const s = juego.state, P = juego.partida, S = s.ents.find((e) => e.type === 'sede' && e.owner === 0), n = s.size, molde = s.ents.find((e) => e.type === 'trabajador' && e.owner === 0); let id = 91000;
    // Un claro grande al lado de la Sede, sin gente dando vueltas.
    for (let y = S.y - 9; y < S.y + 12; y++) for (let x = S.x - 9; x < S.x + 12; x++) if (x > 0 && y > 0 && x < n && y < n) s.tiles[y * n + x] = 0;
    const M = window.M = { S, base: s.ents.filter((e) => e.owner !== 0 || e.kind === 'building') };
    M.limpiar = () => { s.ents = M.base.slice(); S.hp = 1600; S.inside = []; P.elegir([]); P.enfocar(S.x + 1.5, S.y + 1.5); };
    M.u = (type, owner, dx, dy, mas = {}) => { const u = structuredClone(molde); Object.assign(u, { id: id++, type, owner, x: S.x + dx, y: S.y + dy, hp: 40, carry: 0, order: { t: 'idle' }, path: [], cola: undefined, returning: false }, mas); s.ents.push(u); return u; };
    M.casa = (type, dx, dy, mas = {}) => { const e = structuredClone(S); Object.assign(e, { id: id++, type, x: S.x + dx, y: S.y + dy, queue: [], inside: [], done: true, hp: 350 }, mas); s.ents.push(e); return e; };
    M.en = (e, k) => P.escena.aPantalla(P.vista, e.x + k, e.y + k); M.sel = () => [...P.vista.selection];
  });
  const cartel = () => page.evaluate(() => { const e = document.querySelector('.que-pasa'); return e.classList.contains('se-ve') ? e.textContent : ''; });
  // Prepara, apoya, lee el cartelito y suelta.
  const caso = async (prep, foto) => { const p = await page.evaluate(prep); await espera(90); await toque('touchStart', [p.x, p.y]); await espera(70); const c = await cartel(); if (foto && FOTOS) await page.screenshot({ path: `${FOTOS}/${foto}-${width}.png` }); await toque('touchEnd'); await espera(60); return { c, ...await page.evaluate(() => ({ o: juego.state.ents.filter((e) => M.gente?.includes(e.id)).map((e) => ({ t: e.order.t, a: e.order.target, r: e.returning })), sel: M.sel(), gente: M.gente, meta: M.meta })) }; };
  const otra = async () => { await espera(500); const p = await page.evaluate(() => M.p); await toque('touchStart', [p.x, p.y]); await espera(60); const c = await cartel(); await toque('touchEnd'); await espera(60); return { c, sel: await page.evaluate(() => M.sel()) }; };
  let r = await caso(() => { M.limpiar(); const u = M.u('trabajador', 0, -2.5, 1, { carry: 8, carryRes: 'comida' }); M.gente = [u.id]; M.meta = M.S.id; juego.partida.elegir(M.gente); return M.p = M.en(M.S, 1.5); }, 'entrega');
  ver(r.c === 'Dejar la carga' && r.o[0].r && r.sel.length === 1 && r.sel[0] === r.gente[0], `${T} con carga, tocar la Sede la deja (${r.c})`);
  r = { ...r, ...await otra() }; ver(r.c === '' && r.sel[0] === r.meta, `${T} el segundo toque elige la Sede`);
  r = await caso(() => { M.limpiar(); const u = M.u('trabajador', 0, -2.5, 1), v = M.u('milicia', 0, -2.5, 2); M.gente = [u.id, v.id]; M.meta = M.S.id; juego.partida.elegir(M.gente); return M.p = M.en(M.S, 1.5); });
  ver(r.c === '' && r.sel[0] === r.meta && r.o.every((o) => o.t === 'idle'), `${T} sin peligro ni carga, tocar la Sede la elige y nadie se mete`);
  r = await caso(() => { M.limpiar(); const l = [M.u('trabajador', 0, -3, 1), M.u('milicia', 0, -3, 2)]; M.u('milicia', 1, 8.5, 1.5, { hp: 4000 }); juego.state.players[0].visible.fill(1); M.gente = l.map((u) => u.id); M.meta = M.S.id; juego.partida.elegir(M.gente); return M.p = M.en(M.S, 1.5); }, 'refugio');
  ver(r.c === 'Refugiarse' && r.o.every((o) => o.t === 'garrison'), `${T} con un rival cerca, se refugian (${r.c}; ${r.o.map((o) => o.t)})`);
  // Dañada y con el rival encima: primero a salvo, después reparar, después elegirla.
  r = await caso(() => { M.limpiar(); const u = M.u('trabajador', 0, -7, 1); M.S.hp = 900; M.u('milicia', 1, 8.5, 1.5, { hp: 4000 }); juego.state.players[0].visible.fill(1); M.gente = [u.id]; M.meta = M.S.id; juego.partida.elegir(M.gente); return M.p = M.en(M.S, 1.5); });
  const c2 = (await otra()).c, tres = await otra(); ver(r.c === 'Refugiarse' && c2 === 'Reparar' && tres.sel[0] === r.meta, `${T} dañada y con el rival encima: ${r.c}, ${c2} y elegir`);
  r = await caso(() => { M.limpiar(); const u = M.u('trabajador', 0, -3, 1); M.S.hp = 900; M.gente = [u.id]; M.meta = M.S.id; juego.partida.elegir(M.gente); return M.p = M.en(M.S, 1.5); });
  ver(r.c === 'Reparar' && r.o[0].t === 'build' && r.o[0].a === r.meta, `${T} dañada, la reparan (${r.c})`);
  r = { ...r, ...await otra() }; ver(r.sel[0] === r.meta, `${T} y mientras la reparan se la puede elegir`);
  r = await caso(() => { M.limpiar(); const g = M.casa('granja', 4, 1), l = [M.u('trabajador', 0, 3.5, 4), M.u('trabajador', 0, 4.5, 4)]; M.gente = l.map((u) => u.id); M.meta = g.id; juego.partida.elegir(M.gente); return M.p = M.en(g, 1); }, 'granja');
  ver(r.c === 'Trabajar' && r.o.filter((o) => o.t === 'farm' && o.a === r.meta).length === 1, `${T} granja libre: uno la trabaja, aunque haya dos elegidos (${r.c})`);
  r = { ...r, ...await otra() }; ver(r.sel[0] === r.meta, `${T} granja ocupada: se elige`);
  r = await caso(() => { M.limpiar(); const u = M.u('milicia', 0, -3, 1), e = M.u('milicia', 1, -5, 1, { hp: 4000 }); juego.state.players[0].visible.fill(1); M.gente = [u.id]; M.meta = e.id; juego.partida.elegir(M.gente); const p = M.en(e, 0); return { x: p.x, y: p.y - 10 }; });
  ver(r.c === 'Atacar' && r.o[0].t === 'attack', `${T} rival: atacar (${r.c})`);
  // Arrastrar no ordena y borra el cartel.
  await page.evaluate(() => { M.limpiar(); const u = M.u('trabajador', 0, -2.5, 1, { carry: 8, carryRes: 'comida' }); M.gente = [u.id]; juego.partida.elegir(M.gente); M.p = M.en(M.S, 1.5); }); await espera(80); const p = await page.evaluate(() => M.p);
  await toque('touchStart', [p.x, p.y]); await espera(40); for (let i = 1; i < 6; i++) await toque('touchMove', [p.x + i * 14, p.y]); const c = await cartel(); await toque('touchEnd'); await espera(60);
  ver(c === '' && await page.evaluate(() => juego.state.ents.find((e) => e.id === M.gente[0]).order.t === 'idle'), `${T} correr el mapa no da órdenes`);
  ver(!errores.length, `${T} sin errores ${errores[0] ?? ''}`); await ctx.close();
}
async function mouse() {
  const T = 'PC', { page, cargada, espera, errores, ctx } = await abrir(b, { width: 1366, height: 768, tactil: false });
  await nueva(page); await cargada(); await espera(300); const cam = () => page.evaluate(() => { const v = juego.partida.vista; return [v.x, v.y]; });
  const corre = async (x, y, ms = 500) => { await page.evaluate(() => { const n = juego.state.size / 2; juego.partida.enfocar(n, n); }); await page.mouse.move(683, 300); await page.mouse.move(x, y); const a = await cam(); await espera(ms); const z = await cam(); await page.mouse.move(683, 300); return Math.hypot(z[0] - a[0], z[1] - a[1]); };
  ver(await page.evaluate(() => juego.partida.op.bordes), `${T} en el navegador vienen encendidos`);
  const izq = await corre(1, 300), suave = await corre(13, 300), centro = await corre(300, 300);
  ver(izq > 1 && await corre(1364, 330) > 1 && await corre(683, 766) > 1, `${T} contra el borde se corre (${izq.toFixed(1)} casillas en medio segundo)`);
  ver(suave > 0.1 && suave < izq * 0.8, `${T} más despacio al acercarse (${suave.toFixed(1)})`); ver(centro === 0, `${T} en el medio, quieto`);
  const pausa = await page.locator('.pausa').boundingBox(); ver(await corre(pausa.x + pausa.width / 2, Math.max(8, pausa.y + 8)) === 0, `${T} sobre un botón del borde no se corre`);
  await page.evaluate(() => { juego.partida.op.camara = 2; }); const doble = await corre(1, 300); ver(doble > izq * 1.4, `${T} la velocidad se ajusta (${doble.toFixed(1)})`);
  await page.evaluate(() => { juego.partida.op.bordes = false; }); ver(await corre(1, 300) === 0, `${T} se puede apagar`);
  await page.keyboard.press('p'); await espera(200); const pc = page.getByRole('button', { name: 'Pantalla completa', exact: true });
  if (await pc.count()) { await pc.click(); await espera(500); ver(await page.evaluate(() => !!document.fullscreenElement), `${T} pantalla completa`); } else ver(false, `${T} falta el botón de pantalla completa`);
  ver(!errores.length, `${T} sin errores ${errores[0] ?? ''}`); await ctx.close();
  // Quien ya tenía guardado «apagado» de antes lo recibe encendido una vez, y si lo apaga, queda apagado.
  const c = await b.newContext({ viewport: { width: 1366, height: 768 } }), q = await c.newPage(); await q.addInitScript(() => { if (!localStorage.getItem('myc.opciones')) localStorage.setItem('myc.opciones', JSON.stringify({ bordes: false, musica: 0.1 })); });
  const lee = async () => { await q.goto(URL_JUEGO); await q.waitForFunction(() => window.juego?.partida?.state, null, { timeout: 40000 }); return q.evaluate(() => { const o = juego.partida.op; return [o.bordes, o.musica]; }); };
  let o = await lee(); ver(o[0] === true && o[1] === 0.1, `${T} opciones viejas: enciende los bordes y respeta lo demás`);
  await q.evaluate(() => localStorage.setItem('myc.opciones', JSON.stringify({ bordes: false, camara: 1 }))); await q.waitForTimeout(600); o = await lee(); ver(o[0] === false, `${T} apagado a propósito, sigue apagado`); await c.close();
}
await Promise.all([dedo(852, 393), dedo(667, 375), mouse()]); await b.close(); fin();

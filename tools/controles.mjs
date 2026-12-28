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
  // Dedo apretado sobre una propia: escoltarla.
  const e = await page.evaluate(() => { M.limpiar(); const u = M.u('milicia', 0, 5, 1), v = M.u('trabajador', 0, 4, -2); M.gente = [u.id, v.id]; juego.partida.elegir([u.id]); return new Promise((si) => setTimeout(() => { const p = M.en(v, 0); si({ x: p.x, y: p.y - 10 }); }, 120)); });
  await toque('touchStart', [e.x, e.y]); await page.waitForFunction(() => document.querySelector('.que-pasa.se-ve'), null, { timeout: 4000 }).catch(() => {}); const ce = await cartel(); if (FOTOS) await page.screenshot({ path: `${FOTOS}/escolta-${width}.png` }); await toque('touchEnd'); await espera(80);
  ver(ce === 'Escoltar' && await page.evaluate(() => juego.state.ents.find((e) => e.id === M.gente[0]).order).then((o) => o.t === 'escolta'), `${T} dedo apretado sobre una propia: la escolta (${ce})`);
  // Actitudes a la vista, y retirada de una pelea tocando el suelo.
  const g = await page.evaluate(() => { M.limpiar(); const u = M.u('milicia', 0, -1, 7, { hp: 9000 }), e = M.u('milicia', 1, 0, 7, { hp: 9000 }); juego.state.players[0].visible.fill(1); M.gente = [u.id]; juego.partida.elegir(M.gente); return [u.id, e.id]; }); await espera(900);
  const de = () => page.evaluate((id) => { const u = juego.state.ents.find((e) => e.id === id); return { t: u.order.t, s: u.stance, x: u.x }; }, g[0]);
  ver((await de()).t === 'attack', `${T} están peleando`);
  const cuatro = await page.locator('.actitudes button').all(); ver(cuatro.length === 4 && (await page.locator('.actitudes button.elegido').getAttribute('aria-label')) === 'Agresiva', `${T} las cuatro actitudes, con la actual marcada`);
  const caja = await page.locator('.actitudes').boundingBox(), rincon = await page.locator('.abajo-der').boundingBox(); ver(caja.x >= 0 && caja.x + caja.width < rincon.x + 1 && caja.y > 40, `${T} entran sin tapar el minimapa (${Math.round(caja.x + caja.width)} de ${width})`);
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/actitudes-${width}.png` });
  const libre = () => page.evaluate(() => juego.partida.escena.aPantalla(juego.partida.vista, M.S.x - 5, M.S.y + 5)), dest = await libre(), x0 = (await de()).x; await toque('touchStart', [dest.x, dest.y]); await espera(60); await toque('touchEnd'); await espera(120);
  ver((await de()).t === 'move', `${T} tocar el suelo en plena pelea: se retira`); await espera(1800); const d2 = await de(); ver(d2.t !== 'attack' || Math.abs(d2.x - x0) > 2, `${T} y se aleja`);
  await page.getByRole('button', { name: 'No atacar', exact: true }).tap(); await espera(200); ver((await de()).s === 'paz', `${T} No atacar`);
  await page.getByRole('button', { name: 'Atacar avanzando', exact: true }).tap(); await espera(200); const p2 = await page.evaluate((id) => { const P = juego.partida, u = juego.state.ents.find((e) => e.id === id), a = P.escena.aPantalla(P.vista, u.x, u.y); for (let y = 90; y < innerHeight; y += 12) for (let x = 40; x < innerWidth; x += 12) if (Math.hypot(x - a.x, y - a.y) > 110 && document.elementFromPoint(x, y)?.id === 'mundo' && !P.bajo(x, y)) { const w = P.escena.aMundo(P.vista, x, y), n = juego.state.size; if (w.x > 2 && w.y > 2 && w.x < n - 2 && w.y < n - 2 && Math.hypot(w.x - u.x, w.y - u.y) > 3) return { x, y }; } }, g[0]); await toque('touchStart', [p2.x, p2.y]); await espera(60); await toque('touchEnd'); await espera(150); ver((await de()).t === 'amove', `${T} Atacar avanzando`);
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
  // Puntero: qué dibujo sale sobre cada cosa, sin mover el mouse después de elegir.
  const cual = () => page.evaluate(() => juego.partida.punteroDe + (getComputedStyle(document.getElementById('mundo')).cursor.includes('data:image/png') ? '' : ' SIN DIBUJO'));
  const en = async (id, dx = 0, dy = 0) => { const p = await page.evaluate(([id, dx, dy]) => { const P = juego.partida, e = juego.state.ents.find((x) => x.id === id), k = e.kind === 'unit' ? 0 : 1.5, q = P.escena.aPantalla(P.vista, e.x + k + dx, e.y + k + dy); return [q.x, q.y - (k ? 0 : 10)]; }, [id, dx, dy]); await page.mouse.move(...p); return p; };
  const I = await page.evaluate(() => { const s = juego.state, S = s.ents.find((e) => e.type === 'sede' && e.owner === 0), m = s.ents.find((e) => e.type === 'trabajador' && e.owner === 0), n = s.size; let id = 95000; s.players.forEach((p) => p.visible.fill(1));
    for (let y = S.y - 9; y < S.y + 12; y++) for (let x = S.x - 9; x < S.x + 12; x++) if (x > 0 && y > 0 && x < n && y < n) s.tiles[y * n + x] = 0;
    s.ents = s.ents.filter((e) => e.kind === 'building'); const u = (type, owner, dx, dy, mas = {}) => { const e = structuredClone(m); Object.assign(e, { id: id++, type, owner, x: S.x + dx, y: S.y + dy, hp: 40, carry: 0, order: { t: 'idle' }, path: [], stance: 'quieta' }, mas); s.ents.push(e); return e.id; };
    const cua = structuredClone(S); Object.assign(cua, { id: id++, type: 'cuartel', x: S.x + 5, y: S.y - 4, queue: [], inside: [], hp: 700 }); s.ents.push(cua); const cu2 = structuredClone(cua); Object.assign(cu2, { id: id++, y: S.y + 6 }); s.ents.push(cu2);
    for (const [k, t] of [[0, 4], [1, 5], [2, 3]]) { const i = (S.y - 3) * n + S.x - 4 + k * 3; s.tiles[i] = t; s.amounts[i] = 300; }
    const r = { S: S.id, n, sx: S.x, sy: S.y, mil: u('milicia', 0, -3, 1), mil2: u('milicia', 0, -3, 3), tra: u('trabajador', 0, -5, 1), her: u('milicia', 0, -5, 4, { hp: 5 }), san: u('sanitario', 0, -7, 1), mae: u('maestro', 0, -7, 3), riv: u('jinete', 1, -6, 6, { hp: 9000 }), cuas: [cua.id, cu2.id] }; juego.partida.pausada = true; juego.partida.enfocar(S.x - 1, S.y + 2); return r; });
  const elige = async (id) => { await page.evaluate((id) => juego.partida.elegir(id ? [id] : []), id); await espera(260); return cual(); };
  await en(I.riv); await espera(150);
  const P1 = [await elige(0), await elige(I.mil), await elige(I.mae), await elige(I.san)]; ver(P1.join() === ',atacar,hablar,', `${T} con el mouse quieto sobre un rival: nada, espada, convencer, y el Sanitario no ataca (${P1})`);
  await en(I.her); await espera(150); const P2 = [await elige(I.san), await elige(I.mil)]; ver(P2.join() === 'curar,defensiva', `${T} sobre una propia herida: curar y escoltar (${P2})`);
  await en(I.S); await espera(150); ver(await elige(I.mil) === 'guarnecer', `${T} sobre la Sede: refugiarse`); ver(await elige(I.cuas[0]) === 'reunion', `${T} con un edificio elegido: reunión`);
  await elige(I.tra); const P3 = []; for (const k of [0, 1, 2]) { const p = await page.evaluate(([x, y]) => { const P = juego.partida, q = P.escena.aPantalla(P.vista, x, y); return [q.x, q.y]; }, [I.sx - 4 + k * 3 + 0.5, I.sy - 2.5]); await page.mouse.move(...p); await espera(200); P3.push(await cual()); }
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/recursos.png` });
  ver(P3.join() === 'hacha,pico,canasta', `${T} sobre árbol, metal y comida: ${P3}`);
  await elige(I.mil); const P4 = []; for (const t of ['patrol', 'amove', 'garrison', 'escolta']) { await page.evaluate((t) => juego.partida.modo({ t }), t); await espera(200); P4.push(await cual()); } await page.evaluate(() => juego.partida.modo({ t: 'normal' })); ver(P4.join() === 'patrulla,atacar,guarnecer,defensiva', `${T} eligiendo un lugar: ${P4}`);
  // Clic izquierdo mira, derecho ataca o escolta.
  const orden = (id) => page.evaluate((id) => { const o = juego.state.ents.find((e) => e.id === id).order; return [o.t, o.target]; }, id);
  await elige(I.mil); await page.mouse.click(...await en(I.riv), { button: 'right' }); let o1 = await orden(I.mil); ver(o1[0] === 'attack' && o1[1] === I.riv, `${T} clic derecho sobre el rival: ataca`);
  await page.mouse.click(...await en(I.tra), { button: 'right' }); o1 = await orden(I.mil); ver(o1[0] === 'escolta' && o1[1] === I.tra, `${T} clic derecho sobre una propia: la escolta`);
  await page.mouse.click(...await en(I.riv)); await espera(120); ver(await page.evaluate((r) => juego.partida.vista.selection.has(r) && document.body.textContent.includes('clic derecho sobre el rival'), I.riv), `${T} clic izquierdo sobre el rival: lo muestra y avisa cómo atacar`);
  await page.keyboard.down('Control'); await page.mouse.click(...await en(I.mil)); await page.keyboard.up('Control'); ver(await page.evaluate(() => juego.partida.vista.selection.size) === 3, `${T} Control + clic: todos los del tipo`);
  const J = []; for (let i = 0; i < 3; i++) { await page.keyboard.press('j'); await espera(80); J.push(await page.evaluate(() => [...juego.partida.vista.selection][0])); } ver(J[0] !== J[1] && J[0] === J[2] && I.cuas.includes(J[0]), `${T} J va de un Cuartel al otro`);
  await page.evaluate(() => { juego.partida.pausada = false; });
  await page.evaluate(() => { juego.partida.op.camara = 2; }); const doble = await corre(1, 300); ver(doble > izq * 1.4, `${T} la velocidad se ajusta (${doble.toFixed(1)})`);
  await page.evaluate(() => { juego.partida.op.bordes = false; }); ver(await corre(1, 300) === 0, `${T} se puede apagar`);
  await page.keyboard.press('p'); await espera(200); const pc = page.getByRole('button', { name: 'Pantalla completa', exact: true });
  if (await pc.count()) { await pc.click(); await espera(500); ver(await page.evaluate(() => !!document.fullscreenElement), `${T} pantalla completa`); } else ver(false, `${T} falta el botón de pantalla completa`);
  await page.getByRole('button', { name: 'Opciones', exact: true }).click(); await espera(150); await page.getByRole('button', { name: 'Controles', exact: true }).click(); await espera(200); ver(await page.locator('.controles').count() === 2, `${T} pantalla de controles`); if (FOTOS) await page.screenshot({ path: `${FOTOS}/controles.png` });
  await page.getByRole('button', { name: 'Volver', exact: true }).click(); await espera(150); ver(await page.getByRole('button', { name: 'Controles', exact: true }).isVisible(), `${T} y vuelve a Opciones`);
  ver(!errores.length, `${T} sin errores ${errores[0] ?? ''}`); await ctx.close();
  // Quien ya tenía guardado «apagado» de antes lo recibe encendido una vez, y si lo apaga, queda apagado.
  const c = await b.newContext({ viewport: { width: 1366, height: 768 } }), q = await c.newPage(); await q.addInitScript(() => { if (!localStorage.getItem('myc.opciones')) localStorage.setItem('myc.opciones', JSON.stringify({ bordes: false, musica: 0.1 })); });
  const lee = async () => { await q.goto(URL_JUEGO); await q.waitForFunction(() => window.juego?.partida?.state, null, { timeout: 40000 }); return q.evaluate(() => { const o = juego.partida.op; return [o.bordes, o.musica]; }); };
  let o = await lee(); ver(o[0] === true && o[1] === 0.1, `${T} opciones viejas: enciende los bordes y respeta lo demás`);
  await c.close(); const c3 = await b.newContext({ viewport: { width: 1366, height: 768 } }), q3 = await c3.newPage(); await q3.addInitScript(() => localStorage.setItem('myc.opciones', JSON.stringify({ bordes: false, camara: 1 })));
  await q3.goto(URL_JUEGO); await q3.waitForFunction(() => window.juego?.partida?.state, null, { timeout: 40000 }); ver(await q3.evaluate(() => juego.partida.op.bordes) === false, `${T} apagado a propósito, sigue apagado`); await c3.close();
}
await Promise.all([dedo(852, 393), dedo(667, 375), mouse()]); await b.close(); fin();

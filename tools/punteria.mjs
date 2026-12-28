// Puntería del dedo: toca como una persona (con error, corrimiento y apuro) y mide cuántas veces el juego hace lo que se quiso.
//   node tools/punteria.mjs            todo, y falla si algo baja del mínimo
//   JUEGO=otra/index.html node tools/punteria.mjs --medir   solo mide
// El error es de 8 puntos de desvío: un dedo yerra cerca de 1,3 mm y un iPhone tiene unos 6 puntos por milímetro.
import { abrir, chromium } from './navegador.mjs';
const medir = process.argv.includes('--medir'), N = +(process.env.N ?? 12), DESVIO = 8;
const browser = await chromium.launch(); let mal = 0; const filas = {};

async function telefono(width, height, semilla) {
  const { page, toque, espera, errores, ctx } = await abrir(browser, { width, height });
  let q = semilla; const r = () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; }, g = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.283 * r());
  const dedo = async (x, y, { desvio = DESVIO, dura = 60 + r() * 90, corre = 3 } = {}) => {
    x += g() * desvio; y += g() * desvio; const a = r() * 6.283;
    await toque('touchStart', [x, y]); await espera(dura / 2); await toque('touchMove', [x + Math.cos(a) * corre, y + Math.sin(a) * corre]); await espera(dura / 2); await toque('touchEnd'); await espera(30);
  };
  // Tablero fijo: Cuartel, seis trabajadores, dos ejércitos y bosque.
  await page.evaluate(() => {
    const j = window.juego; j.begin(j.createGame(5, [{ civ: 'talleres', bot: null }, { civ: 'liga', bot: null }]), 'juega');
  });
  await page.waitForFunction(() => window.juego.partida.escena.lista, null, { timeout: 60000 }); await espera(300);
  await page.evaluate(() => {
    const j = window.juego, P = j.partida, S = Math.sqrt(j.state.tiles.length), esc = P.escena;
    const M = window.M = { S, molde: j.state.ents.find((e) => e.type === 'trabajador' && e.owner === 0), id: 90000 };
    const sede = j.state.ents.find((e) => e.type === 'sede' && e.owner === 0);
    // Un claro lejos de la Sede para las tropas, con todo a la vista.
    j.state.players[0].explored.fill(1);
    M.claro = null; for (let y = 8; y < S - 8 && !M.claro; y++) for (let x = 8; x < S - 8 && !M.claro; x++) { let ok = Math.hypot(x - sede.x, y - sede.y) > 11; for (let b = -6; b <= 6 && ok; b++) for (let a = -6; a <= 6; a++) if (j.state.tiles[(y + b) * S + x + a] !== 0 && j.state.tiles[(y + b) * S + x + a] !== undefined && j.state.tiles[(y + b) * S + x + a] > 1) { ok = false; break; } if (ok) M.claro = { x, y }; }
    M.poner = (type, owner, x, y, mas = {}) => { const u = structuredClone(M.molde); Object.assign(u, { id: M.id++, type, owner, x, y, hp: 40, carry: 0, order: { t: 'idle' }, path: [], cola: undefined, cd: 0 }, mas); j.state.ents.push(u); return u; };
    M.limpiar = () => { j.state.ents = j.state.ents.filter((e) => e.id < 90000); P.elegir([]); };
    // Dónde se VE algo en la pantalla: lo que mira la persona, no lo que sabe el motor.
    M.ve = (e) => { const d = esc.dondeSeVe?.(e) ?? e; return esc.aPantalla(P.vista, d.x, d.y); };
    M.quien = () => [...P.vista.selection]; M.tw = P.vista.tw;
  });
  const casos = {
    async 'elegir un trabajador quieto'() {
      const p = await page.evaluate(() => { M.limpiar(); const c = M.claro, l = [0, 1, 2, 3].map((i) => M.poner('trabajador', 0, c.x + (i % 2) * 2.2 - 1, c.y + (i >> 1) * 2.2 - 1)); juego.partida.enfocar(c.x, c.y); const u = l[(Math.random() * 4) | 0]; M.meta = u.id; const p = M.ve(u); return { x: p.x, y: p.y - M.tw * 0.3 }; }); await espera(40);
      await dedo(p.x, p.y); return page.evaluate(() => M.quien().length === 1 && M.quien()[0] === M.meta);
    },
    async 'elegir uno que camina'() {
      await page.evaluate(() => { M.limpiar(); const c = M.claro, u = M.poner('explorador', 0, c.x - 3, c.y); juego.partida.enfocar(c.x, c.y); M.meta = u.id; juego.partida.ordenar({ t: 'move', ids: [u.id], x: c.x + 5, y: c.y + (Math.random() - 0.5) * 4, f: false }); }); await espera(350 + r() * 300);
      const p = await page.evaluate(() => { const p = M.ve(juego.state.ents.find((e) => e.id === M.meta)); return { x: p.x, y: p.y - M.tw * 0.35 }; });
      await dedo(p.x, p.y); return page.evaluate(() => M.quien()[0] === M.meta);
    },
    async 'talar tocando el árbol'() {
      const p = await page.evaluate(() => {
        M.limpiar(); const P = juego.partida, E = P.escena, W = E.w, H = E.h, s = juego.state, c = M.claro;
        // Un árbol con pasto atrás: se toca cualquier parte que se ve, del tronco a la copa.
        const N = E.natura.filter((n) => s.tiles[n.i] === 4 && n.x > 5 && n.y > 5 && n.x < M.S - 5 && n.y < M.S - 5 && s.tiles[n.i - 1] < 2 && s.tiles[n.i - M.S] < 2 && s.tiles[n.i - M.S - 1] < 2), a = N[(Math.random() * N.length) | 0];
        P.enfocar(a.x, a.y + 0.5); const u = M.poner('trabajador', 0, a.x - 2.5, a.y - 0.5); P.elegir([u.id]); M.meta = u.id; const q = E.aPantalla(P.vista, a.x, a.y); return { x: q.x, y: q.y - M.tw * (0.1 + Math.random() * 0.75) * a.esc };
      }); await espera(40);
      await dedo(p.x, p.y, { desvio: 6 }); return page.evaluate(() => juego.state.ents.find((e) => e.id === M.meta).order.t === 'gather');
    },
    async 'atacar en plena pelea'() {
      const p = await page.evaluate(() => {
        M.limpiar(); const c = M.claro, P = juego.partida; P.enfocar(c.x, c.y); juego.state.players[0].visible.fill(1);
        const mias = [], suyas = []; for (let i = 0; i < 8; i++) { mias.push(M.poner('milicia', 0, c.x - 0.45 - (i % 2) * 0.8, c.y - 2 + (i >> 1) * 1.05, { hp: 4000 })); suyas.push(M.poner('milicia', 1, c.x + 0.45 + (i % 2) * 0.8, c.y - 2 + (i >> 1) * 1.05, { hp: 4000 })); }
        P.elegir(mias.map((u) => u.id)); M.mias = mias.map((u) => u.id); const e = suyas[(Math.random() * 8) | 0]; M.meta = e.id; const p = M.ve(e); return { x: p.x, y: p.y - M.tw * 0.3 };
      }); await espera(40);
      // Vale si ataca y no se perdió la selección.
      await page.evaluate(() => { const P = juego.partida, o = P.ordenar.bind(P); M.orden = null; P.ordenar = (c) => { M.orden = c; return o(c); }; });
      await dedo(p.x, p.y); const ok = await page.evaluate(() => { const o = M.orden, e = o && juego.state.ents.find((x) => x.id === o.target); delete juego.partida.ordenar; return o?.t === 'attack' && e?.owner === 1 && M.quien().length === 8; }); return ok;
    },
    async 'mover cerca de la propia tropa'() {
      const p = await page.evaluate(() => {
        M.limpiar(); const c = M.claro, P = juego.partida; P.enfocar(c.x, c.y); const l = []; for (let i = 0; i < 6; i++) l.push(M.poner('milicia', 0, c.x + (i % 3) * 0.9 - 1, c.y + (i >> 1) * 0.9 - 1)); P.elegir(l.map((u) => u.id));
        // A dos dedos de distancia del borde del grupo.
        const ps = l.map((u) => M.ve(u)), x = Math.max(...ps.map((p) => p.x)), y = Math.max(...ps.map((p) => p.y)); return { x: x + 30, y: y + 4 };
      }); await espera(40);
      await dedo(p.x, p.y); return page.evaluate(() => M.quien().length === 6 && juego.state.ents.some((e) => e.id >= 90000 && e.order.t === 'amove'));
    },
    async 'elegir otro teniendo uno'() {
      const p = await page.evaluate(() => { M.limpiar(); const c = M.claro, P = juego.partida, a = M.poner('trabajador', 0, c.x - 0.6, c.y), b = M.poner('trabajador', 0, c.x + 0.6, c.y - 0.3); P.enfocar(c.x, c.y); P.elegir([a.id]); M.meta = b.id; const p = M.ve(b); return { x: p.x, y: p.y - M.tw * 0.3 }; }); await espera(40);
      await dedo(p.x, p.y); return page.evaluate(() => M.quien().length === 1 && M.quien()[0] === M.meta);
    },
    async 'sumar gente a un yacimiento lleno'() {
      const p = await page.evaluate(() => {
        M.limpiar(); const P = juego.partida, s = juego.state, l = P.escena.natura.filter((n) => [3, 5, 6].includes(s.tiles[n.i]) && n.x > 6 && n.y > 6 && n.x < M.S - 6 && n.y < M.S - 6), a = l[(Math.random() * l.length) | 0]; P.enfocar(a.x, a.y);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1], [1, 1]]) { const u = M.poner('trabajador', 0, a.x + dx, a.y + dy); P.ordenar({ t: 'gather', ids: [u.id], x: a.i % M.S, y: (a.i / M.S) | 0 }); }
        const u = M.poner('trabajador', 0, a.x - 4, a.y + 2); P.elegir([u.id]); M.meta = u.id; const q = P.escena.aPantalla(P.vista, a.x, a.y); return { x: q.x, y: q.y - M.tw * 0.15 };
      }); await espera(40);
      await dedo(p.x, p.y, { desvio: 5 }); return page.evaluate(() => juego.state.ents.find((e) => e.id === M.meta).order.t === 'gather');
    },
    async 'doble toque elige a todos'() {
      const p = await page.evaluate(() => { M.limpiar(); const c = M.claro, P = juego.partida, l = [0, 1, 2, 3].map((i) => M.poner('lancero', 0, c.x + (i % 2) * 1.6 - 1, c.y + (i >> 1) * 1.6 - 1)); P.enfocar(c.x, c.y); const p = M.ve(l[(Math.random() * 4) | 0]); return { x: p.x, y: p.y - M.tw * 0.3 }; }); await espera(40);
      // Los dos toques se dan desde la página, para que el tiempo entre ellos sea el de una persona y no el de la máquina de pruebas.
      await page.evaluate(async (l) => { const m = document.getElementById('mundo'), e = (t, [x, y]) => m.dispatchEvent(new PointerEvent(t, { pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true })), z = (n) => new Promise((r) => setTimeout(r, n)); for (const q of l) { e('pointerdown', q); await z(60); e('pointerup', q); await z(90); } }, [0, 1].map(() => [p.x + g() * 5, p.y + g() * 5])); return page.evaluate(() => M.quien().length === 4);
    },
    async 'botón apretado sin puntería'() {
      const p = await page.evaluate(() => { M.limpiar(); const c = M.claro, P = juego.partida, u = M.poner('trabajador', 0, c.x, c.y); P.enfocar(c.x, c.y); P.elegir([u.id]); return null; }); await espera(260);
      const b = await page.evaluate(() => { const r = [...document.querySelectorAll('.orden')].find((b) => b.getAttribute('aria-label') === 'Construir').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
      await dedo(b.x, b.y, { desvio: 6, corre: 13 }); await espera(120); return page.evaluate(() => juego.partida.mode.t === 'buildMenu' && M.quien().length === 1);
    },
    async 'elegir tocando un techo'() {
      const p = await page.evaluate(() => { M.limpiar(); const P = juego.partida, b = juego.state.ents.find((e) => e.type === 'sede' && e.owner === 0); P.enfocar(b.x + 1.5, b.y + 1.5); M.meta = b.id; const q = P.escena.aPantalla(P.vista, b.x + 1.5, b.y + 1.5); return { x: q.x + (Math.random() - 0.5) * M.tw * 1.3, y: q.y - M.tw * (0.2 + Math.random() * 0.7) }; }); await espera(40);
      await dedo(p.x, p.y); return page.evaluate(() => M.quien()[0] === M.meta);
    },
    async 'toque apurado que se corre'() {
      const p = await page.evaluate(() => { M.limpiar(); const c = M.claro, u = M.poner('milicia', 0, c.x, c.y); juego.partida.enfocar(c.x, c.y); M.meta = u.id; const p = M.ve(u); return { x: p.x, y: p.y - M.tw * 0.3 }; }); await espera(40);
      await dedo(p.x, p.y, { desvio: 5, dura: 90 + r() * 60, corre: 11 + r() * 5 }); return page.evaluate(() => M.quien()[0] === M.meta);
    },
    async 'toque lento que se corre'() {
      const p = await page.evaluate(() => { M.limpiar(); const c = M.claro, P = juego.partida, l = [0, 1, 2].map((i) => M.poner('milicia', 0, c.x - 2 + i * 0.8, c.y - 1)); P.enfocar(c.x, c.y); P.elegir(l.map((u) => u.id)); return P.escena.aPantalla(P.vista, c.x + 1.5, c.y + 1); }); await espera(40);
      await dedo(p.x, p.y, { desvio: 5, dura: 420 + r() * 200, corre: 11 + r() * 5 }); const ok = await page.evaluate(() => M.quien().length === 3 && juego.state.ents.some((e) => e.id >= 90000 && e.order.t === 'amove')); if (!ok && process.env.VER) console.log('lento', p.x | 0, p.y | 0, await page.evaluate(([x, y]) => [document.elementFromPoint(x, y)?.className || document.elementFromPoint(x, y)?.id, M.quien().length, juego.state.ents.filter((e) => e.id >= 90000).map((e) => e.order.t).join()].join(' '), [p.x, p.y])); return ok;
    },
    async 'después de un dedo perdido'() {
      // El sistema se queda con un dedo (aviso, borde) y nunca avisa que se levantó.
      const p = await page.evaluate(() => { M.limpiar(); document.getElementById('mundo').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 777 + M.id, pointerType: 'touch', clientX: 200, clientY: 120, bubbles: true, isPrimary: false })); const c = M.claro, u = M.poner('milicia', 0, c.x, c.y); juego.partida.enfocar(c.x, c.y); M.meta = u.id; const p = M.ve(u); return { x: p.x, y: p.y - M.tw * 0.3 }; }); await espera(40);
      await dedo(p.x, p.y, { desvio: 5 }); return page.evaluate(() => M.quien()[0] === M.meta);
    },
  };
  const solo = process.env.CASOS && new RegExp(process.env.CASOS);
  for (const [n, f] of Object.entries(casos)) { if (solo && !solo.test(n)) continue; const c = n.includes('perdido') ? Math.min(5, N) : N; let ok = 0; for (let i = 0; i < c; i++) if (await f()) ok++; (filas[n] ??= {})[`${width}×${height}`] = Math.round((ok / c) * 100); }
  // Girar el teléfono: el dibujo y el dedo tienen que seguir coincidiendo.
  await page.setViewportSize({ width: height, height: width }); await espera(500); await page.setViewportSize({ width: width - 40, height: height - 30 }); await espera(500);
  const calza = await page.evaluate(() => { const c = document.getElementById('mundo'), r = c.getBoundingClientRect(), e = juego.partida.escena; return r.left === 0 && r.top === 0 && Math.abs(r.width - e.w) < 1 && Math.abs(r.height - e.h) < 1 && Math.abs(c.width / c.height - r.width / r.height) < 0.01; });
  (filas['dedo y dibujo coinciden al girar'] ??= {})[`${width}×${height}`] = calza ? 100 : 0;
  if (errores.length) { console.log('MAL errores:', errores.join(' | ')); mal++; } await ctx.close();
}
await Promise.all([telefono(852, 393, 11), telefono(667, 375, 23)]); await browser.close();
// En la mina llena se acepta menos: a veces el dedo cae de verdad sobre otro trabajador.
for (const [n, f] of Object.entries(filas)) { const peor = Math.min(...Object.values(f)), ok = medir || peor >= (/lleno/.test(n) ? 65 : 85); if (!ok) mal++; console.log(`${ok ? '  bien' : '  MAL '} ${n.padEnd(34)} ${Object.entries(f).map(([k, v]) => `${k}: ${v}%`).join('   ')}`); }
console.log(mal ? `${mal} fallas` : 'Todo bien'); process.exit(mal ? 1 : 0);

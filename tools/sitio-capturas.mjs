// Saca del juego las imágenes y el video de la página para compartir → sitio/img.  node tools/sitio-capturas.mjs [fotos|video]
import { spawn } from 'node:child_process';
import sharp from 'sharp';
import { abrir, chromium } from './navegador.mjs';

const que = process.argv[2] ?? 'todo', b = await chromium.launch(), W = 1280, H = 720;
const guardar = async (page, n, q = 80, ancho = W) => { const r = await sharp(await page.screenshot()).resize(ancho).webp({ quality: q, effort: 5 }).toFile(`sitio/img/${n}.webp`); console.log(n, r.size); };
const pelado = (page) => page.addStyleTag({ content: '#ui > *, .hud, .presentacion, .brindis { visibility: hidden !important; } .hud * { visibility: hidden !important; }' });
/** Una partida entre bots, adelantada; se encuadra lo que se pida. */
async function partida({ semilla, a, c, kind = 'llanura', ticks, tw, foco = 'sede' }, dpr = 1) {
  const j = await abrir(b, { width: W, height: H, dpr, tactil: false });
  await j.page.evaluate(({ semilla, a, c, kind, ticks }) => { const j = window.juego; j.begin(j.createGame(semilla, [{ civ: a, bot: 'normal' }, { civ: c, bot: 'normal' }], { kind, pensadores: true, ovejas: true, sellos: true }), 'mira'); for (let i = 0; i < ticks && j.state.winner === null; i++) j.step(j.state);
    // La aldea nace en una esquina: para la foto se corre todo hacia el centro y se congela, así no sale el borde del mapa.
    const s = structuredClone(j.state), D = 14, N = 64, viejo = s.tiles.slice(); s.tiles.fill(0);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const t = viejo[(y - D) * N + x - D]; s.tiles[y * N + x] = y >= D && x >= D ? t : ((x * 7 + y * 13) % 11 < 5 ? 4 : 0); }
    s.ents = s.ents.filter((e) => e.x < N - D - 4 && e.y < N - D - 4); for (const e of s.ents) { e.x += D; e.y += D; }
    j.begin(s, 'mira'); j.partida.pausada = true; }, { semilla, a, c, kind, ticks });
  await j.cargada();
  await j.page.evaluate(({ tw, foco }) => { const P = window.juego.partida, s = P.state, e = s.ents.find((x) => x.type === foco && x.owner === 0) ?? s.ents[0]; P.sigue = false; P.enfocar(e.x + 3.5, e.y + 3.5); P.vista.tw = tw; }, { tw, foco });
  await j.page.addStyleTag({ content: '.presentacion { display: none !important; }' }); await j.espera(2500); return j;
}
/** Un decorado: un pueblo de cada lado, monte alrededor y dos ejércitos que se cruzan en el medio. */
async function choque(a, c, tw, dpr = 1) {
  const j = await abrir(b, { width: W, height: H, dpr, tactil: false });
  await j.page.evaluate(({ a, c, tw }) => {
    const j = window.juego, s = j.createGame(5, [{ civ: a, bot: 'dificil' }, { civ: c, bot: 'dificil' }]), CX = 32, CY = 31;
    s.players[0].era = s.players[1].era = 4;
    // u: de izquierda a derecha de la pantalla; v: de arriba a abajo.
    const lugar = (u, v) => [CX + (v + u) / 2, CY + (v - u) / 2];
    const base = s.ents.find((e) => e.kind === 'unit'), sede = s.ents.find((e) => e.type === 'sede'), PROPIO = { talleres: 'manufactura', destruccion: 'laboratorio', comuna: 'comunal', huelga: 'sindicato' };
    s.ents = []; s.tiles.fill(0);
    let q = 11; const azar = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let y = 8; y < 56; y++) for (let x = 8; x < 56; x++) { const u = x - CX - (y - CY), v = x - CX + (y - CY), lejos = Math.abs(u) / 15 + Math.abs(v) / 9; if (lejos > 1.05 && azar() < 0.34 + (lejos - 1) * 0.5) s.tiles[y * 64 + x] = azar() < 0.93 ? 4 : 6; }
    const casa = (p, type, u, v) => { const [x, y] = lugar(p ? u : -u, v), B = { ...structuredClone(sede), id: s.nextId++, owner: p, type, x: Math.round(x) - 1, y: Math.round(y) - 1 }; s.ents.push(B); for (let i = -1; i < 4; i++) for (let k = -1; k < 4; k++) s.tiles[(B.y + i) * 64 + B.x + k] = 0; };
    for (const p of [0, 1]) { casa(p, PROPIO[p ? c : a], 12, -3); casa(p, 'cuartel', 11, 5); casa(p, 'sede', 17, 1); casa(p, 'vivienda', 8, -8); casa(p, 'vivienda', 13, -9); }
    const T = ['milicia', 'lancero', 'jinete', 'lancero', 'milicia', 'lancero', 'jinete'];
    for (const p of [0, 1]) for (let i = 0; i < 28; i++) { const f = (i / 7) | 0, k = i % 7, [x, y] = lugar((p ? 1 : -1) * (3.6 + f * 1.3), (k - 3) * 1.6); s.ents.push({ ...structuredClone(base), id: s.nextId++, owner: p, type: f > 1 ? 'tirador' : T[k], hp: 260, x, y }); }
    for (const p of [0, 1]) { const [x, y] = lugar(p ? -5 : 5, 0); j.command(s, p, { t: 'amove', ids: s.ents.filter((e) => e.kind === 'unit' && e.owner === p).map((e) => e.id), x, y }); }
    j.begin(s, 'mira'); const P = j.partida; P.sigue = false; P.enfocar(CX, CY); P.vista.tw = tw; Object.defineProperty(P.escena, 'sinBarras', { get: () => true, set: () => {} });
  }, { a, c, tw });
  await j.cargada(); return j;
}
/** Un suceso del Valle en pleno, con el mapa entero a la vista. */
async function suceso(nombre, kind, semilla, extra) {
  const j = await abrir(b, { width: W, height: H, tactil: false });
  await j.page.evaluate(({ nombre, kind, semilla, extra }) => { const J = window.juego, s = J.createGame(semilla, [{ civ: 'talleres', bot: 'normal' }, { civ: 'comuna', bot: 'normal' }], { kind, sucesos: true });
    for (let i = 0; i < 4500; i++) { s.valle.prox = 1e9; J.step(s); } s.valle.prox = 0; s.valle.n = nombre === 'incendio' ? 0 : 0; for (let i = 0; i < 311 + extra; i++) J.step(s);
    J.begin(s, 'mira'); const P = J.partida; P.sigue = false; P.pausada = true; const t = s.valle.ahora?.tiles ?? []; if (t.length) { const c = t.map((i) => [i % 64, (i / 64) | 0]).sort((a, z) => Math.hypot(a[0] - 32, a[1] - 32) - Math.hypot(z[0] - 32, z[1] - 32))[0]; P.enfocar(c[0], c[1]); } P.vista.tw = 74; }, { nombre, kind, semilla, extra });
  await j.cargada(); await j.page.addStyleTag({ content: '.presentacion { display: none !important; }' }); await j.espera(5000); await guardar(j.page, nombre); await j.ctx.close();
}
if (que !== 'video') {
  const solo = process.argv[3];
  if (solo === 'sucesos') { await suceso('incendio', 'bosque', 2, 90); await suceso('crecida', 'rios', 11, 60); await b.close(); process.exit(0); }
  let j;
  // Los guiños: un sello del rey en disputa y la elección de pensador.
  j = await partida({ semilla: 9, a: 'huelga', c: 'liga', ticks: 5200, tw: 104 });
  await j.page.evaluate(() => { const P = window.juego.partida, s = P.state, q = s.sellos[0], base = s.ents.find((e) => e.kind === 'unit'); for (const p of [0, 1]) ['lancero', 'milicia', 'lancero', 'tirador', 'jinete', 'tirador'].forEach((type, i) => { const a = (p ? 0 : Math.PI) - Math.PI / 4 + (i % 3 - 1) * 0.5, d = i < 3 ? 1.9 : 3.1, x = q.x + Math.cos(a) * d, y = q.y + Math.sin(a) * d; s.ents.push({ ...structuredClone(base), id: s.nextId++, owner: p, type, x, y, px: x, py: y, hp: 40, order: { t: 'idle' }, path: [] }); }); q.de = 0; P.pausada = true; P.enfocar(q.x, q.y); });
  await j.espera(900); await guardar(j.page, 'sello'); await j.ctx.close();
  j = await abrir(b, { width: W, height: H, tactil: false });
  await j.page.evaluate(() => { const J = window.juego, s = J.createGame(9, [{ civ: 'comuna', bot: null }, { civ: 'liga', bot: 'normal' }], { pensadores: true, ovejas: true, sellos: true }); s.players[0].era = 3; s.players[0].golpes = [{ id: 'faena' }]; J.begin(s); });
  await j.cargada(); await j.page.addStyleTag({ content: '.presentacion { display: none !important; }' }); await j.espera(600);
  await j.apretar('Elegir pensador'); await j.espera(900); await guardar(j.page, 'pensador'); await j.ctx.close();
  if (solo === 'guinos') { await b.close(); process.exit(0); }
  j = await partida({ semilla: 9, a: 'talleres', c: 'comuna', ticks: 8400, tw: 74 }); await guardar(j.page, 'pueblo'); await pelado(j.page); await j.ctx.close();
  j = await partida({ semilla: 4, a: 'demanda', c: 'huelga', kind: 'seca', ticks: 6000, tw: 66 }); await guardar(j.page, 'seca'); await j.ctx.close();
  await suceso('incendio', 'bosque', 2, 90); await suceso('crecida', 'rios', 11, 60);
  if (solo === 'pueblos') { await b.close(); process.exit(0); }
  j = await choque('destruccion', 'huelga', 84); await j.espera(3200); await guardar(j.page, 'batalla'); await j.ctx.close();
  j = await abrir(b, { width: W, height: H, tactil: false });
  await j.apretar('Historia y facciones'); await j.page.getByRole('button', { name: 'La Huelga General' }).first().click(); await j.espera(500); await guardar(j.page, 'facciones');
  await j.apretar('Volver'); await j.page.getByRole('button', { name: 'Campaña' }).first().click(); await j.espera(500); await guardar(j.page, 'campana'); await j.ctx.close();
  j = await choque('talleres', 'comuna', 96, 1.5); await pelado(j.page); await j.espera(3200); await guardar(j.page, 'tapa', 72, 1600); await j.ctx.close();
}
if (que !== 'fotos') {
  // Cuadro por cuadro: la partida se detiene y avanza lo justo, así el video sale fluido aunque la máquina sea lenta.
  const j = await choque('talleres', 'comuna', 96); await pelado(j.page); await j.espera(1200);
  const FPS = 20, N = +(process.argv[3] ?? 9 * FPS), t0 = Date.now();
  const f = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', 'sitio/img/batalla.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  await j.page.evaluate(() => { window.juego.partida.pausada = true; });
  for (let i = 0; i < N; i++) {
    await j.page.evaluate((i) => new Promise((ok) => { const J = window.juego; if (i % 2) J.step(J.state); requestAnimationFrame(() => requestAnimationFrame(ok)); }), i);
    f.stdin.write(await j.page.screenshot({ type: 'jpeg', quality: 92 }));
  }
  f.stdin.end(); await new Promise((ok) => f.on('close', ok)); console.log('video', N, 'cuadros', ((Date.now() - t0) / 1000).toFixed(0), 's');
}
await b.close();

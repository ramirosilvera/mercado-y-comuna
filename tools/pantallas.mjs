// Todas las pantallas en cuatro tamaños: nada cortado, nada fuera, nada encimado y botones que el dedo pueda tocar.
//   node tools/pantallas.mjs [chico|grande|tableta|pc]    FOTOS=carpeta guarda capturas
import { abrir, chromium, planilla } from './navegador.mjs';
const T = { chico: [667, 375, true], grande: [932, 430, true], tableta: [1180, 820, true], pc: [1366, 768, false] }, cual = process.argv[2], browser = await chromium.launch(), { ver, fin } = planilla();
/** Lo que está mal en la pantalla de arriba de todo. */
const mira = (tactil) => {
  const malo = [], capas = [...document.querySelectorAll('.pantalla, .cine')].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed'), raiz = capas.at(-1) ?? document.body, nombre = (e) => (e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 34);
  const desliza = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const c = getComputedStyle(p); if (/auto|scroll/.test(c.overflowY + c.overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) return p; } return null; };
  const visible = (e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && +c.opacity > 0.05; };
  const B = [...raiz.querySelectorAll('button, input, a')].filter(visible);
  for (const b of B) { const r = b.getBoundingClientRect();
    if (!desliza(b) && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) malo.push(`fuera: ${nombre(b)}`);
    if (tactil && b.tagName === 'BUTTON' && Math.min(r.width, r.height) < 38) malo.push(`chico ${r.width | 0}×${r.height | 0}: ${nombre(b)}`); }
  for (const e of raiz.querySelectorAll('h1, h2, h3, p, b, span, small, button')) { if (!visible(e) || !e.textContent.trim()) continue; const c = getComputedStyle(e), r = e.getBoundingClientRect();
    if (c.overflowX === 'hidden' && e.scrollWidth > e.clientWidth + 2) malo.push(`cortado: ${nombre(e)}`);
    if (!desliza(e) && r.right > innerWidth + 1) malo.push(`se sale: ${nombre(e)}`); }
  for (let i = 0; i < B.length; i++) for (let k = i + 1; k < B.length; k++) { if (B[i].contains(B[k]) || B[k].contains(B[i]) || desliza(B[i]) || desliza(B[k])) continue; const a = B[i].getBoundingClientRect(), b = B[k].getBoundingClientRect(), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 3 && h > 3) malo.push(`encimados: ${nombre(B[i])} / ${nombre(B[k])}`); }
  return [...new Set(malo)];
};
async function tamaño(n) {
  const [width, height, tactil] = T[n], { page, cargada, boton, espera, errores, ctx } = await abrir(browser, { width, height, tactil });
  const revisa = async (q) => { await espera(450); const m = await page.evaluate(mira, tactil); ver(!m.length, `${n} ${q}${m.length ? ': ' + m.slice(0, 6).join(' | ') : ''}`); if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/${n}-${q.replace(/\W+/g, '-')}.png` }); };
  const va = (t) => (tactil ? boton(t).tap() : boton(t).click()), atras = async () => { await page.evaluate(() => window.juegoAtras()); await espera(250); };
  await page.evaluate(() => { localStorage.setItem('myc.campana', JSON.stringify({ hechos: ['propiedad', 'talleres', 'liga', 'destruccion', 'demanda', 'comuna', 'huelga', 'vanguardia', 'planificacion', 'hegemonia'], vistas: [], epilogo: true, escenas: [] })); }); await page.reload(); await page.waitForFunction(() => window.juego?.partida?.state); await espera(700);
  await revisa('menu'); for (const t of ['Jugar', 'Observar', 'Historia y facciones', 'Logros', 'Opciones', 'Campaña']) { await va(t); await revisa(t); if (t === 'Campaña') { for (const s of ['.saltar', '.cine button']) if (await page.locator('.cine').count()) await page.getByRole('button', { name: 'Saltar' }).first().click().catch(() => {}); } await atras(); if (!(await boton('Tutorial').isVisible().catch(() => false))) await atras(); }
  // En partida: con cada cosa elegida, que es cuando la ficha se llena.
  await page.evaluate(() => { const j = window.juego, s = j.createGame(5, [{ civ: 'hegemonia', bot: null }, { civ: 'talleres', bot: 'facil' }], { sucesos: true, pensadores: true, ovejas: true, sellos: true }); s.players[0].bot = 'normal'; for (let i = 0; i < 7500; i++) j.step(s); s.players[0].bot = null; for (const r of ['comida', 'materiales', 'metal', 'piedra']) s.players[0].res[r] = 12345; j.begin(s, 'juega'); }); await cargada(); await espera(1200); await revisa('partida');
  for (const t of ['trabajador', 'explorador', 'sede', 'cuartel', 'ateneo', 'milicia', 'maestro']) { if (await page.evaluate((t) => { const j = window.juego, l = j.state.ents.filter((e) => e.type === t && e.owner === 0).map((e) => e.id); j.partida.elegir(l); return l.length; }, t)) await revisa(`ficha ${t}`); }
  await page.evaluate(() => { const j = window.juego; j.partida.elegir(j.state.ents.filter((e) => e.kind === 'unit' && e.owner === 0).map((e) => e.id)); }); await revisa('ficha de todos');
  await page.evaluate(() => window.juego.partida.elegir([])); await va('Pausa'); await revisa('pausa'); await va('Decir algo'); await revisa('decir algo'); await atras();
  if (tactil) { await page.setViewportSize({ width: height, height: width }); await espera(700); await page.setViewportSize({ width, height }); await espera(900); await revisa('después de girar'); }
  await page.evaluate(() => { window.juego.state.ents.find((e) => e.owner === 1 && e.type === 'sede').hp = 0; }); if (await page.getByRole('button', { name: 'Seguir' }).count()) await va('Seguir'); await page.locator('.fin').waitFor({ timeout: 9000 }); await revisa('final');
  ver(!errores.length, `${n} sin errores ${errores.slice(0, 2).join(' | ')}`); await ctx.close();
}
await Promise.all(Object.keys(T).filter((k) => !cual || k === cual).map((k) => tamaño(k).catch((e) => ver(false, `${k} se cortó: ${String(e).split('\n')[0]}`)))); await browser.close(); fin();

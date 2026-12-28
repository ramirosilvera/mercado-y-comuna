// Las escenas de la campaña en pantalla: del mapa de capítulos a la apertura, la misión, el cierre y el informe.  node tools/escenas.mjs [ancho]
import { abrir, chromium } from './navegador.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), solo = Number(process.argv[2]); let mal = 0;
await Promise.all([[852, 393], [667, 375], [1366, 768]].filter(([w]) => !solo || w === solo).map(async ([w, h]) => {
  const j = await abrir(b, { width: w, height: h }), { page, espera } = j, dice = (ok, t) => { if (!ok) mal++; console.log(`${ok ? 'bien ' : 'FALLA'} ${w}: ${t}`); };
  const boton = (t) => page.getByRole('button', { name: t }).first(), esc = () => page.evaluate(() => { const a = window.juego.partida.actuando; return a && { toma: a.f.toma, m: a.f.momento }; });
  const entra = () => page.evaluate(() => [...document.querySelectorAll('.cine button, .cine-abajo p, .cine-rotulo, .cine-rueda')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }) && document.querySelector('.cine-rueda').getBoundingClientRect().bottom <= document.querySelector('.cine-abajo p').getBoundingClientRect().top);
  const oida = (k) => page.evaluate((k) => window.juego.sonidos.estado().frases.includes(k), k);
  try {
    await boton('Campaña').tap(); await espera(400); await page.getByRole('tab', { name: /Mercado/ }).tap(); await espera(300);
    await page.locator('.cap').nth(4).tap(); await espera(200); await boton('Jugar').tap(); await j.cargada(); await espera(900);
    const pieza = () => page.evaluate(() => window.juego.partida.actuando?.f.pieza); dice(await pieza() === 'campana_mercado', 'la primera vez va el prólogo de la campaña'); dice(await entra(), 'el prólogo entra en pantalla');
    for (let i = 0; i < 6; i++) { await boton('Seguir').tap(); await espera(250); } await espera(1300); dice(await pieza() === 'demanda', 'del prólogo se pasa solo al capítulo');
    dice((await esc())?.m === 'apertura', 'antes de la misión va la apertura'); dice(await entra(), 'subtítulo, rueda y botones entran sin taparse'); dice(await oida('c-esc-demanda-apertura-1'), 'se oye a Elvira');
    // Al esconderse la app se detiene; al volver, sigue.
    await page.evaluate(() => window.juegoFondo()); dice(!(await page.getByText('Pausa', { exact: true }).count()), 'salir a otra app no abre la pausa de partida');
    for (let i = 0; i < 3; i++) { await boton('Seguir').tap(); await espera(250); } dice((await esc())?.toma === 3, 'Seguir pasa a la toma siguiente'); await page.evaluate(() => window.dispatchEvent(new Event('orientationchange')));
    await boton('Seguir').tap(); await espera(400); dice(!(await esc()) && await boton('Empezar').isVisible(), 'al terminar queda la misión');
    await boton('Ver la escena').tap(); await espera(500); dice((await esc())?.toma === 0, 'se puede volver a ver'); await page.evaluate(() => window.juegoAtras()); await espera(300); dice(await boton('Empezar').isVisible(), 'el botón atrás la saltea');
    await boton('Volver').tap(); await espera(400); await page.locator('.cap').nth(4).tap(); await boton('Jugar').tap(); await espera(300); dice(!(await esc()), 'la segunda vez va directo a la misión');
    await boton('Empezar').tap(); await j.cargada(); await espera(500); dice(await page.evaluate(() => window.juego.partida.papel === 'juega' && window.juego.state.ents.filter((e) => e.owner === 0).length < 9), 'la partida arranca limpia, sin nada de la escena');
    await page.evaluate(() => { const s = window.juego.state; s.campana.eligio = [0, 0]; s.winner = 0; }); await espera(1800); dice((await esc())?.m === 'cierre', 'al ganar va el cierre'); dice(await entra(), 'el cierre entra en pantalla');
    await boton('Saltar').tap(); await espera(400); dice(await page.locator('.informe').count() === 1, 'después, el informe');
    await boton('Capítulos').tap(); await espera(400); dice(await page.evaluate(() => !window.juego.partida.pausada && window.juego.partida.papel === 'demo'), 'de vuelta en la campaña el fondo se mueve');
    await boton('Cuaderno').tap(); await espera(300); await page.getByRole('button', { name: 'La Demanda Efectiva' }).tap(); await boton('Ver el cierre').tap(); await espera(500); dice((await esc())?.m === 'cierre', 'el cuaderno las guarda');
    await boton('Saltar').tap(); await espera(200); dice(await page.locator('.cuaderno').count() === 1, 'y vuelve al cuaderno');
    await boton('El comienzo').tap(); await espera(500); dice(await pieza() === 'campana_mercado', 'el prólogo también queda en el cuaderno'); await boton('Saltar').tap(); await espera(200);
    // Todas las tomas de todas las escenas entran en la pantalla, con el número a la vista donde lo hay.
    const mala = await page.evaluate(async () => { const pausa = (n) => new Promise((r) => setTimeout(r, n)), J = window.juego, m = [], civs = ['propiedad', 'talleres', 'liga', 'destruccion', 'demanda', 'comuna', 'huelga', 'vanguardia', 'planificacion', 'hegemonia', 'final_mercado', 'final_comuna', 'campana_mercado', 'campana_comuna'];
      for (const c of civs) for (const q of ['apertura', 'cierre']) { let fin = false, n = 0; J.verEscena(c, q, () => { fin = true; });
        while (!fin && n++ < 9) { await pausa(60); const a = J.partida.actuando; if (!a) break;
          const caja = (s) => document.querySelector(s)?.getBoundingClientRect(), dentro = (r) => r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, choca = (x, y) => x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom;
          const p = caja('.cine-abajo'), r = caja('.cine-rueda'), rt = document.querySelector('.cine-rotulo'), t = rt && (() => { const g = document.createRange(); g.selectNodeContents(rt); return g.getBoundingClientRect(); })(), ti = caja('.cine-titulo small'), b = caja('.cine-arriba button');
          if (!dentro(p) || a.f.actual.dato && (!dentro(r) || choca(r, p)) || a.f.actual.rotulo && (!dentro(t) || choca(t, b) || choca(t, ti))) m.push(`${c}-${q}-${a.f.toma + 1}:${!dentro(p) ? 'subtítulo' : a.f.actual.dato && !dentro(r) ? 'número afuera' : a.f.actual.dato && choca(r, p) ? `número sobre subtítulo ${r.bottom | 0}/${p.top | 0}` : 'rótulo'}`);
          [...document.querySelectorAll('.cine button')].find((x) => x.textContent === 'Seguir')?.click(); } }
      return m; }); dice(!mala.length, `las 120 tomas entran en pantalla ${mala.join(' ')}`);
  } catch (e) { dice(false, String(e).split('\n')[0]); await page.screenshot({ path: `.tmp/escenas-${w}.png` }); }
  dice(!j.errores.length, `sin errores ${j.errores.join(';')}`);
}));
await b.close(); process.exit(mal ? 1 : 0);

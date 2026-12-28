// Prueba de la campaña en pantalla: menú → capítulo → tarjeta → dilema → informe → cuaderno.
//   node tools/campana.mjs [ancho]   (capturas en .tmp/camp-*.png)
import { abrir, chromium } from './navegador.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let mal = 0;
const solo = Number(process.argv[2]);
await Promise.all([[852, 393], [667, 375], [1366, 768]].filter(([w]) => !solo || w === solo).map(async ([w, h]) => {
  const { page, espera, errores, cargada } = await abrir(b, { width: w, height: h, dpr: w === 1366 ? 1 : 2 }), dice = (bien, t) => { if (!bien) mal++; console.log(`${bien ? 'bien ' : 'FALLA'} ${w}: ${t}`); };
  const foto = (n) => page.screenshot({ path: `.tmp/camp-${w}-${n}.png` }), boton = (t) => page.getByRole('button', { name: t }).first(), hay = async (sel, t, ms = 6000) => { try { await page.locator(sel).first().waitFor({ state: 'visible', timeout: ms }); dice(true, t); } catch { dice(false, t); } };
  // Nada cortado ni más ancho que la pantalla, y los botones de abajo a la vista.
  const entra = async (t) => dice(await page.evaluate(() => [...document.querySelectorAll('.pantalla .pie button, .opciones-d button, .tarjeta-c button, .mision')].filter((e) => e.offsetParent).every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }) && document.documentElement.scrollWidth <= innerWidth), `entra en pantalla: ${t}`);
  // Las escenas se prueban aparte, en escenas.mjs: acá se saltan todas las que aparezcan.
  const salta = async (seguro = true) => { for (let i = 0; i < (seguro ? 30 : 1) && !(await page.locator('.cine').count()); i++) await espera(200); while (await page.locator('.cine').count()) { await boton('Saltar').click(); await espera(400); } };
  try {
    await boton('Campaña').click(); await espera(500); await foto('1-capitulos'); await entra('capítulos'); dice(await page.locator('.cap').count() === 6, 'cinco capítulos y el final');
    await page.getByRole('tab', { name: /Comuna/ }).click(); await espera(400); await foto('1b-comuna'); await entra('la otra campaña'); dice(await page.locator('.cap.comuna').count() === 6, 'la campaña de la Comuna');
    await page.locator('.cap.final').click(); await espera(200); await foto('1c-final'); await boton('Jugar').click(); await salta(); await espera(300); await foto('1d-elige'); await entra('batalla final'); dice(await page.locator('.elige-c button').count() === 5, 'se elige entre cinco'); await boton('Volver').click(); await espera(300);
    await page.getByRole('tab', { name: /Mercado/ }).click(); await espera(300);
    await boton('Jugar').click(); await salta(); await espera(300); await foto('2-intro'); await entra('presentación');
    await boton('Empezar').click(); await cargada(); await hay('.mision', 'se ve la misión');
    // Juega un bot en lugar de la persona, a cámara rápida, para llegar a cada momento.
    const avanza = (n) => page.evaluate((n) => { const j = window.juego, p = j.partida, s = p.state; s.players[0].bot ??= 'normal'; for (let i = 0; i < n && s.winner === null; i++) j.step(s); }, n);
    let tarjeta = false, dilemas = 0, consejo = false;
    for (let i = 0; i < 90 && !(await page.locator('.informe').count()); i++) {
      if (await page.locator('.dilema').count()) {
        if (!dilemas) { await foto('4-dilema'); await entra('dilema'); }
        await page.locator('.opciones-d button').nth(dilemas % 2).click(); await espera(250); if (!dilemas) { await foto('5-eleccion'); await entra('resultado'); }
        dilemas++; await boton('Seguir').click();
      }
      if (!tarjeta && await page.locator('.tarjeta-c').count()) { tarjeta = true; await espera(900); await foto('3-tarjeta'); await entra('tarjeta'); consejo = (await page.evaluate(() => window.juego.sonidos.estado().frases)).some((k) => /^c-/.test(k)); await page.locator('.tarjeta-c .mas').click(); await espera(300); dice(await page.locator('.cuaderno').count() === 1, '«Saber más» abre el cuaderno'); await boton('Volver').click(); }
      await avanza(120); await espera(260); await salta(false);
    }
    dice(tarjeta, 'apareció una tarjeta'); dice(consejo, 'el consejero la dijo en voz alta'); dice(dilemas === 2, `dos dilemas (${dilemas})`); await hay('.informe', 'llega al informe');
    await espera(500); await foto('6-informe'); await boton('Cuaderno').click(); await espera(400); await foto('7-cuaderno'); await boton('Volver').click();
    await boton('Capítulos').click(); await espera(500); dice(await page.locator('.cap.hecho').count() === 1, 'queda marcado como terminado');
    // Un capítulo a medias se guarda aparte de la partida libre.
    await page.locator('.cap').nth(1).click(); await boton('Jugar').click(); await salta(); await boton('Empezar').click(); await cargada(); await page.evaluate(() => window.juegoAtras()); await espera(300); await foto('8-pausa'); await entra('pausa'); await boton('Guardar y salir').click(); await espera(400);
    dice(!(await boton('Continuar partida').count()), 'no pisa la partida libre'); await boton('Campaña').click(); await espera(300); dice(await page.getByRole('button', { name: /^Seguir \(/ }).count() === 1, 'se puede retomar el capítulo');
    // La batalla final de punta a punta: con los cinco capítulos hechos llegan aliados; al ganar, invita a la otra campaña, y con las dos se abre la mesa.
    await page.evaluate(() => { const l = ['talleres', 'liga', 'propiedad', 'destruccion', 'demanda', 'comuna', 'vanguardia', 'planificacion', 'hegemonia', 'huelga']; localStorage.setItem('myc.campana', JSON.stringify({ hechos: l, vistas: [], epilogo: false, finales: ['comuna'] })); });
    await boton('Volver').click(); await espera(200); await boton('Campaña').click(); await espera(300); await page.getByRole('tab', { name: /Mercado/ }).click(); await espera(300); await page.locator('.cap.final').click(); await boton('Jugar').click(); await salta(false); await espera(300); await foto('9-final'); await entra('final con aliados'); await boton('Empezar').click(); await cargada();
    await avanza(1560); await espera(500); dice((await page.locator('.registro').textContent()).includes('Llegan aliados'), 'llegan aliados'); await foto('9b-aliados');
    await page.evaluate(() => { const s = window.juego.state; s.campana.eligio = [0, 1]; s.winner = 0; }); await espera(1500); await salta(); await hay('.informe', 'al ganar, el informe final'); await espera(400); await foto('9c-ganaste'); await boton('El epílogo').click(); await espera(600); dice(await page.evaluate(() => window.juego.partida.actuando?.f.pieza === 'campana_mercado'), 'la campaña cierra con su epílogo'); await salta(); await espera(500); await foto('9d-mesa'); await entra('la mesa');
  } catch (e) { dice(false, String(e).split('\n')[0]); await foto('error'); }
  dice(!errores.length, `sin errores de consola ${errores.join(';')}`);
}));
await b.close(); process.exit(mal ? 1 : 0);

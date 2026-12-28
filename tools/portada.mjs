// Arma la imagen que se ve al compartir el enlace: una escena del juego con el nombre encima.
import { abrir, chromium } from './navegador.mjs';
import { readFileSync } from 'node:fs';

const browser = await chromium.launch();
// Una partida entre bots, adelantada hasta que hay pueblo y tropas.
const { page, espera, ctx, cargada } = await abrir(browser, { width: 1200, height: 630, tactil: false });
await page.getByRole('button', { name: 'Historia y facciones', exact: true }).click();
const [mano, puno] = await page.evaluate(() => [...document.querySelectorAll('.comparar .emblema')].filter((_, i) => i === 0 || i === 5).map((e) => e.outerHTML));
await page.getByRole('button', { name: 'Volver', exact: true }).click();
await page.evaluate(() => {
  const j = window.juego;
  j.begin(j.createGame(9, [{ civ: 'talleres', bot: 'normal' }, { civ: 'comuna', bot: 'normal' }]), 'mira');
  for (let i = 0; i < 4200; i++) j.step(j.state);
});
await cargada(); await espera(1500);
await page.addStyleTag({ content: '#ui, .hud, .presentacion, .brindis { display: none !important; }' });
await page.evaluate(() => {
  const j = window.juego, s = j.state, v = j.partida.vista, sede = s.ents.find((e) => e.type === 'sede' && e.owner === 0);
  j.partida.pausada = true; j.partida.sigue = false;
  Object.defineProperty(j.partida.escena, 'sinBarras', { get: () => true, set: () => {} }); // sin barras de vida
  j.partida.enfocar(sede.x + 1.5, sede.y + 1.5); v.tw = 108;
});
await espera(800);
const fondo = (await page.screenshot()).toString('base64');
await ctx.close();

const lienzo = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await lienzo.setContent(`<style>${readFileSync('web/estilo.css', 'utf8')}</style><style>
  body { margin: 0; width: 1200px; height: 630px; font-family: Georgia, serif; color: #fff; background: url(data:image/png;base64,${fondo}); }
  .velo { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(20,60,140,.55), rgba(20,13,6,.55) 45%, rgba(20,13,6,.55) 55%, rgba(150,25,20,.55)); }
  .c { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; text-shadow: 0 3px 10px #000; }
  h1 { font-size: 118px; line-height: 1; margin: 0; color: #f3d27e; letter-spacing: -1px; }
  h2 { font: 700 46px system-ui, sans-serif; letter-spacing: 6px; text-transform: uppercase; margin: 0 0 8px; } p { margin: 6px 0; } .t { font-style: italic; font-size: 40px; } .s { font: 600 26px system-ui, sans-serif; }
  .d { display: flex; gap: 46px; align-items: center; margin-top: 30px; font: 800 34px system-ui, sans-serif; }
  .d > div { display: flex; align-items: center; gap: 16px; } .d .emblema { width: 80px; height: 80px; padding: 12px; box-shadow: 0 3px 12px #000a; }
</style><div class="velo"></div><div class="c">
  <h1>Age of Ideology</h1><h2>Lucha de clases</h2><p class="t">Dos ideas. Diez facciones. Un solo Valle.</p>
  <div class="d"><div>${mano}Mercado</div><i>o</i><div>Comuna${puno}</div></div>
  <p class="s" style="margin-top:26px">Estrategia en tiempo real · gratis · sin cuenta · sin internet</p>
</div>`);
await lienzo.screenshot({ path: 'web/portada.jpg', type: 'jpeg', quality: 84 });
await browser.close();

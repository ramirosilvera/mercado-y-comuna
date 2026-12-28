// Prueba de punta a punta la página para compartir, en ocho equipos simulados.
//   node tools/pagina.mjs          la compilada en dist/ · URL_PAGINA=https://… la publicada (además pide los enlaces de descarga)
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { chromium } from './navegador.mjs';

const tipos = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', mp4: 'video/mp4', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => {
  let f = req.url.split('?')[0].slice(1); if (!f || f.endsWith('/')) f += 'index.html';
  try { const b = await readFile(`dist/${f}`); res.writeHead(200, { 'content-type': tipos[f.split('.').pop()] ?? 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(0);
const url = process.env.URL_PAGINA ?? `http://localhost:${server.address().port}/age-of-ideology/`, publicada = !!process.env.URL_PAGINA;
const M = 'Mozilla/5.0 ', K = ' AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 ', S = ' AppleWebKit/605.1.15 (KHTML, like Gecko) ';
const EXE = 'LuchaDeClases-Instalar-Windows.exe', APK = 'lucha-de-clases.apk', APP = 'LuchaDeClases-Linux.AppImage';
const CASOS = [
  ['windows', `${M}(Windows NT 10.0; Win64; x64)${K}Safari/537.36`, 'windows', EXE, [1366, 768]],
  ['android', `${M}(Linux; Android 15; SM-A556E)${K}Mobile Safari/537.36`, 'android', APK, [360, 740]],
  ['android-whatsapp', `${M}(Linux; Android 15; SM-A556E; wv)${K}Mobile Safari/537.36 WhatsApp/2.25`, 'android', APK, [412, 915], 'abrí esta página en Chrome'],
  ['linux', `${M}(X11; Linux x86_64)${K}Safari/537.36`, 'linux', APP, [1920, 1080]],
  ['iphone', `${M}(iPhone; CPU iPhone OS 18_5 like Mac OS X)${S}Version/18.5 Mobile/15E148 Safari/604.1`, 'iphone', '#iphone', [393, 852]],
  ['iphone-acostado', `${M}(iPhone; CPU iPhone OS 18_5 like Mac OS X)${S}Version/18.5 Mobile/15E148 Safari/604.1`, 'iphone', '#iphone', [852, 393]],
  ['ipad', `${M}(Macintosh; Intel Mac OS X 10_15_7)${S}Version/18.5 Safari/605.1.15`, 'iphone', '#iphone', [820, 1180]],
  ['mac', `${M}(Macintosh; Intel Mac OS X 10_15_7)${S}Version/18.5 Safari/605.1.15`, 'mac', '#descargar', [1440, 900]],
];
mkdirSync('.tmp', { recursive: true });
const b = await chromium.launch(); let malos = 0;
await Promise.all([0, 1].map(async (h) => { for (const [n, userAgent, equipo, enlace, [width, height], texto] of CASOS.filter((_, i) => i % 2 === h)) {
  const toque = /android|ip/.test(n), fallas = [], ver = (ok, q) => { if (!ok) fallas.push(q); };
  const c = await b.newContext({ userAgent, viewport: { width, height }, hasTouch: toque, isMobile: toque, reducedMotion: 'reduce' });
  await c.addInitScript((t) => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => t }), toque ? 5 : 0);
  const p = await c.newPage(), pedidos = [];
  p.on('pageerror', (e) => fallas.push(e.message)); p.on('response', (r) => { if (r.status() >= 400) fallas.push(`${r.status()} ${r.url()}`); });
  await c.route('https://github.com/**', (r) => { pedidos.push(r.request().url().split('/').pop()); r.fulfill({ status: 204 }); });
  await p.goto(url); await p.waitForTimeout(300);
  const d = await p.evaluate(() => ({ e: document.documentElement.dataset.equipo, href: document.getElementById('principal').getAttribute('href'), ancho: document.documentElement.scrollWidth - innerWidth, tuyo: document.querySelectorAll('.tuyo').length, texto: document.body.innerText, h1: document.fonts.check('20px Bevan'), titulo: document.querySelector('.tapa').getBoundingClientRect().bottom }));
  ver(d.e === equipo, `detectó ${d.e}`); ver(d.href.endsWith(enlace), `el botón va a ${d.href}`); ver(d.ancho <= 0, `se sale ${d.ancho} px`); ver(d.tuyo === 1, 'no marca tu equipo'); ver(d.h1, 'falta la letra'); ver(!/__[A-Z]/.test(d.texto), 'quedó un hueco sin llenar'); if (texto) ver(d.texto.includes(texto), `falta «${texto}»`);
  await p.locator('#principal').click(); await p.waitForTimeout(700);
  if (!enlace.startsWith('#')) ver(pedidos.length === 1 && pedidos[0] === enlace, `descargó ${pedidos}`);
  await p.locator('#f-demanda summary').click(); ver(await p.locator('#f-demanda blockquote').isVisible(), 'la ficha no abre');
  await p.locator('#f-huelga summary').click(); await p.waitForTimeout(200); ver(await p.locator('.ficha[open]').count() === 1, 'quedan dos fichas abiertas');
  for (let i = 0; i < 5; i++) await p.locator('.opciones button').first().click();
  ver(await p.locator('.resultado h3').isVisible(), 'el test no da resultado'); const wa = await p.locator('.resultado a').getAttribute('href'); ver(decodeURIComponent(wa).includes('age-of-ideology/#test'), 'el resultado no lleva el enlace');
  await p.getByRole('button', { name: 'Hacerlo de nuevo' }).click(); ver((await p.locator('.paso').innerText()) === '1 de 5', 'el test no recomienza');
  ver(decodeURIComponent(await p.locator('#whatsapp').getAttribute('href')).includes('age-of-ideology/'), 'WhatsApp sin enlace');
  await p.locator('#copiar').click(); await p.waitForTimeout(100); ver(/copiado|https:/.test(await p.locator('#copiar').innerText()), 'no copia');
  // Recorre toda la página para que carguen las imágenes.
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.7) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 60)); } for (const i of document.images) i.loading = 'eager'; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
  const r = await p.evaluate(() => ({ rotas: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src), chicos: [...document.querySelectorAll('.boton, nav a, footer a, summary, .opciones button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.height < 43; }).map((e) => e.textContent.trim().slice(0, 20)), sinAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).length }));
  ver(!r.rotas.length, `imágenes rotas ${r.rotas}`); ver(!r.chicos.length, `chicos para el dedo: ${r.chicos}`); ver(!r.sinAlt, 'imágenes sin descripción');
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.screenshot({ path: `.tmp/pagina-${n}.png` });
  // El juego abre desde la página.
  if (n === 'windows' || n === 'iphone') { await p.getByRole('link', { name: 'Jugar en el navegador' }).first().click(); await p.waitForFunction(() => window.juego, null, { timeout: 60000 }); ver(/Age of Ideology/.test(await p.title()), 'el juego no abre'); }
  if (fallas.length) malos++; console.log(fallas.length ? 'FALLA' : 'bien ', n, fallas.join('; ')); await c.close();
} }));
if (publicada) for (const f of [EXE, 'LuchaDeClases-Windows.exe', APP, APK, 'lucha-de-clases.ipa']) {
  const r = await fetch(`https://github.com/ramirosilvera/mercado-y-comuna/releases/latest/download/${f}`, { method: 'HEAD' }); if (!r.ok) malos++; console.log(r.ok ? 'bien ' : 'FALLA', f, r.status, r.headers.get('content-length'));
}
await b.close(); server.closeAllConnections(); server.close(); process.exit(malos ? 1 : 0);

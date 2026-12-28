// Arma la página para compartir el juego (dist/age-of-ideology/) con los mismos datos que usa el juego.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const leer = (f) => JSON.parse(readFileSync(f, 'utf8'));
const e = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const BAJAR = 'https://github.com/ramirosilvera/mercado-y-comuna/releases/latest/download/';
export const DESTINO = 'dist/age-of-ideology';
/** La dirección anterior ya se compartió: lleva a la nueva sin perder lo que venga después de la almohadilla. */
const VIEJA = 'dist/age-of-ideas', NUEVA = 'https://ramirosilvera.github.io/mercado-y-comuna/age-of-ideology/';

export function armarSitio(version, qr) {
  const C = leer('data/civs.json'), M = leer('data/mapas.json'), U = leer('data/units.json'), K = leer('data/campana.json').campanas, X = leer('sitio/datos.json');
  const BANDO = { mercado: 'Capitalista', comuna: 'Comunista' }, de = (b) => Object.keys(C).filter((c) => C[c].bloque === b);
  const suMapa = (c) => Object.values(M).find((m) => m.favorece === c);
  const img = (n, alt = '') => `<img src="img/${n}.webp" alt="${e(alt)}" loading="lazy">`;
  const ficha = (c) => { const F = C[c], m = suMapa(c); return `<details class="ficha ${F.bloque}" id="f-${c}" style="--c:${F.color}"><summary><span class="figura">${img(F.tropa)}</span><span class="bando">${BANDO[F.bloque]}</span><b>${e(F.nombre)}</b><span class="autor">${e(F.autor)}</span><span class="pide">Conocerla</span></summary>
<div class="mas"><blockquote>«${e(F.lema)}»</blockquote><p>${e(F.historia)}</p><p><b>Cómo se juega:</b> ${e(F.truco)}</p><p><b>Punto débil:</b> ${e(F.debil)}</p><p><b>Tropa propia:</b> ${e(U[F.tropa].nombre)}. <b>Su mapa:</b> ${e(m.nombre)}.</p></div></details>`; };
  const campana = (b) => { const k = K[b]; return `<div class="camp" style="--c:var(--${b})"><h3>${e(k.titulo)}</h3><p>${e(k.presenta)}</p><ol>${k.capitulos.map((x) => `<li>${img(C[x.civ].tropa)}<div><b>${e(x.titulo)}</b><span>${e(x.fecha)} · ${e(C[x.civ].nombre)}</span></div></li>`).join('')}<li>${img(`sede_${b}`)}<div><b>${e(k.final.titulo)}</b><span>${e(k.final.fecha)} · con la facción que elijas</span></div></li></ol></div>`; };
  const datos = { ...X, facciones: Object.fromEntries(Object.entries(C).map(([c, F]) => [c, { nombre: F.nombre, autor: F.autor, lema: F.lema, idea: F.idea, color: F.color, tropa: F.tropa, bando: BANDO[F.bloque] }])) };
  const llenar = {
    SPRITES_MERCADO: de('mercado').map((c) => img(C[c].tropa, U[C[c].tropa].nombre)).join(''), SPRITES_COMUNA: de('comuna').map((c) => img(C[c].tropa, U[C[c].tropa].nombre)).join(''),
    // Intercaladas: ningún bando va primero en bloque.
    FACCIONES: de('mercado').flatMap((c, i) => [ficha(c), ficha(de('comuna')[i])]).join('\n'),
    CAMPANAS: campana('mercado') + campana('comuna'), VERSION_JUEGO: version, BAJAR, QR: qr, DATOS: JSON.stringify(datos).replace(/</g, '\\u003c'),
  };
  cpSync('sitio', DESTINO, { recursive: true, filter: (f) => !f.endsWith('datos.json') });
  writeFileSync(`${DESTINO}/index.html`, readFileSync('sitio/index.html', 'utf8').replace(/__([A-Z_]+?)__/g, (t, k) => { if (!(k in llenar)) throw new Error(`Falta ${t}`); return llenar[k]; }));
  mkdirSync(VIEJA, { recursive: true });
  const cabeza = readFileSync(`${DESTINO}/index.html`, 'utf8').match(/<meta (?:property|name)="(?:og:|twitter:|description)[^>]*>/g).join('\n');
  writeFileSync(`${VIEJA}/index.html`, `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Age of Ideology: Lucha de clases</title>
${cabeza}
<link rel="canonical" href="${NUEVA}"><meta http-equiv="refresh" content="1; url=../age-of-ideology/"><script>location.replace('../age-of-ideology/' + location.search + location.hash)</script></head>
<body><p>El juego ahora se llama Age of Ideology. <a href="../age-of-ideology/">Ir a la página</a></p></body></html>\n`);
}

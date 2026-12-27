// Arma los instrumentos grabados del juego a partir de dos bibliotecas de dominio público (CC0):
//   https://github.com/sgossner/VSCO-2-CE  y  https://github.com/sgossner/VCSL
//   node tools/instrumentos.mjs <carpeta con vsco-2-ce y vcsl clonados> [instrumentos]
// De cada nota: recorta el silencio, mide la altura, empareja el volumen y guarda todo junto en un MP3 por instrumento.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const [bib, solo] = process.argv.slice(2), SR = 44100, OUT = 'arte/sonido', CACHE = '.tmp/notas';
mkdirSync(OUT, { recursive: true }); mkdirSync(CACHE, { recursive: true });
const V = 'vsco-2-ce', C = 'vcsl';
/** nombre: [biblioteca, archivos, segundos por nota, de grave a agudo (nota MIDI), separación mínima en semitonos, y en las campanas (que confunden al medidor) cuánto sumarle a la nota del nombre] */
const NOTAS = {
  flauta: [C, /Baroque Alto Recorder\/SusVib\/.*wav$/, 2.6, 53, 90, 2],
  flautin: [C, /Baroque Soprano Recorder\/Staccato\/.*wav$/, 0.6, 60, 100, 2],
  tenor: [C, /Baroque Tenor Recorder\/SusVib\/.*wav$/, 2.6, 48, 80, 3],
  laud: [C, /Harpsichord, English\/Sustains\/Lute\/.*rr1.wav$/, 1.6, 36, 88, 3],
  clave: [C, /Harpsichord, Italian\/Sustains\/stop1\/.*wav$/, 1.6, 36, 88, 3],
  arpa: [C, /Folk Harp\/.*_v2_RR1.wav$/, 2.2, 36, 90, 3],
  salterio: [C, /Psaltery, Bowed and Plucked\/Pluck\/.*wav$/, 2.0, 55, 96, 2],
  arcos: [C, /Psaltery, Bowed and Plucked\/LongBow\/.*wav$/, 2.4, 55, 96, 3],
  organo: [C, /Renaissance Organ\/8'\/.*rr1.wav$/, 2.4, 40, 88, 4],
  violines: [V, /Violin Section\/susVib\/.*_v1.wav$/, 3.2, 55, 96, 3],
  violin: [V, /Solo Violin\/Arco Vib\/.*_p.wav$/, 2.6, 55, 90, 3],
  violas: [V, /Viola Section\/susvib\/.*_v1_1.wav$/, 3.2, 48, 80, 3],
  chelos: [V, /Cello Section\/susvib\/.*_v1_1.wav$/, 3.2, 36, 72, 3],
  corto: [V, /Violin Section\/Spic\/.*_v2_rr1.wav$/, 0.5, 55, 90, 3],
  cortograve: [V, /Cello Section\/spic\/.*_v2_RR1.wav$/i, 0.6, 36, 66, 3],
  pizz: [V, /Cello Section\/pizzT\/.*_v2_RR1.wav$/, 1.0, 36, 72, 3],
  contrabajo: [V, /Solo Contrabass\/Pizz\/.*_v[23]_rr1.wav$/i, 1.3, 24, 55, 4],
  corno: [V, /F Horn\/sus\/.*_v2_1.wav$/, 2.6, 34, 76, 3],
  trombon: [V, /Tenor Trombone\/sus\/.*_v2_1.wav$/, 2.4, 34, 70, 3],
  trompeta: [V, /Trumpet\/sus\/.*_v1_rr1.wav$/, 2.2, 50, 88, 3],
  oboe: [V, /Oboe\/Vib\/.*_v1_Main.wav$/, 2.4, 55, 90, 3],
  campanitas: [C, /Tubular Glockenspiel\/.*medium1.wav$/, 1.2, 84, 110, 2, 72],
  campanas: [C, /Tubular Bells 1\/.*(_f_|_ff_|_fff_).*wav$/, 2.2, 60, 100, 2, 24],
  fagot: [V, /Bassoon\/vib\/.*_v1_1.wav$/, 2.2, 34, 70, 3],
};
/** Golpes y efectos: hasta cuatro variantes de cada uno, sin altura. */
const GOLPES = {
  timbal: [C, /Timpani 1\/Hit\/.*wav$/, 1.8, 4], marco: [C, /Frame Drum\/.*wav$/, 0.9, 4], tambor: [C, /Bass Drum 1\/.*wav$/, 1.2, 4],
  caja: [C, /Snare Drum, Rope Tension\/Low\/.*wav$/, 0.5, 4], pandero: [C, /Tambourine 1\/.*wav$/, 0.5, 4], yunque: [C, /Anvil\/.*wav$/, 0.9, 4],
  palmas: [C, /Struck Idiophones\/Claps\/.*wav$/, 0.4, 4], madera: [C, /Woodblock\/.*wav$/, 0.35, 4], darbuka: [C, /Darbuka\/.*wav$/, 0.6, 4],
  gong: [C, /Gong 1\/.*wav$/, 2.8, 2],
  platillo: [V, /Cymbals\/susp\/.*wav$/, 2.6, 2], cascabel: [C, /Sleigh Bells\/.*wav$/, 0.6, 2],
};

const listas = Object.fromEntries([V, C].map((r) => [r, execFileSync('git', ['-C', `${bib}/${r}`, 'ls-tree', '-r', '--name-only', '-z', 'HEAD'], { maxBuffer: 1e8 }).toString().split('\0')]));
function traer(repo, ruta) {
  const f = `${CACHE}/${(repo + '/' + ruta).replace(/[^\w.#-]+/g, '_')}`;
  if (!existsSync(f)) writeFileSync(f, execFileSync('git', ['-C', `${bib}/${repo}`, 'show', `HEAD:${ruta}`], { maxBuffer: 2e8 }));
  return f;
}
function pcm(f) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 2e8 });
  if (r.status) throw new Error(`${f}: ${r.stderr}`);
  return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.length & ~3)));
}
const pico = (d) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const rms = (d, a, b) => { let n = 0; for (let i = a; i < b; i++) n += d[i] * d[i]; return Math.sqrt(n / Math.max(1, b - a)); };
/** Desde que arranca la nota, con un fundido al final. */
function recortar(d, seg) {
  const p = pico(d); let a = 0; while (a < d.length && Math.abs(d[a]) < p * 0.06) a++;
  a = Math.max(0, a - 220); const r = d.slice(a, a + Math.round(seg * SR)), f = Math.min(r.length >> 1, Math.round(Math.min(0.35, seg * 0.35) * SR));
  for (let i = 0; i < 110 && i < r.length; i++) r[i] *= i / 110;
  for (let i = 0; i < f; i++) r[r.length - 1 - i] *= i / f;
  return r;
}
const NOMBRE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** La nota que dice el archivo; la octava se corrige midiendo, porque cada colección cuenta distinto. */
const dicha = (ruta) => { const m = ruta.split('/').pop().match(/(?:^|_)([A-G])(#?)(-?\d)(?=[_.])/); return m && NOMBRE[m[1]] + (m[2] ? 1 : 0) + 12 * (+m[3] + 1); };
function altura(d, cerca) {
  const n = Math.min(d.length, 16384), a = Math.min(Math.round(0.12 * SR), Math.max(0, d.length - n)), x = d.subarray(a, a + n), puntos = [];
  const punt = (f) => { const T = SR / f; let s = 0, e = 0, g = 0; for (let i = 0; i + T + 1 < x.length; i += 2) { const j = i + T, k = j | 0, v = x[k] + (x[k + 1] - x[k]) * (j - k); s += x[i] * v; e += x[i] * x[i]; g += v * v; } return s / Math.sqrt(e * g + 1e-12); };
  // Se prueba la nota dicha en varias octavas y se afina alrededor.
  for (const o of [-12, 0, 12, 24]) { const m = cerca + o; let mejor = [-1, 0]; for (let c = -60; c <= 60; c += 4) { const v = punt(440 * 2 ** ((m + c / 100 - 69) / 12)); if (v > mejor[0]) mejor = [v, m + c / 100]; } puntos.push(mejor); }
  // La octava más aguda que ya repite bien: las más graves también coinciden, por ser múltiplos.
  const tope = Math.max(...puntos.map((q) => q[0])); return puntos.filter((q) => q[0] > tope - 0.06).pop();
}
function codificar(trozos, nombre) {
  // Medio segundo de margen al principio y un hueco entre notas: al abrirlo se busca dónde empieza cada una.
  const hueco = Math.round(0.12 * SR); let t = hueco; const inicio = trozos.map((d) => { const a = t; t += d.length + hueco; return a; });
  const todo = new Float32Array(t); trozos.forEach((d, i) => todo.set(d, inicio[i]));
  const f = `${OUT}/${nombre}.mp3`, r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-ar', '32000', f], { input: Buffer.from(todo.buffer), maxBuffer: 1e8 });
  if (r.status) throw new Error(String(r.stderr));
  return [inicio.map((a) => +(a / SR).toFixed(4)), trozos.map((d) => +(d.length / SR).toFixed(3)), readFileSync(f).length];
}

const FI = `${OUT}/indice.json`, indice = existsSync(FI) ? JSON.parse(readFileSync(FI)) : {}; let total = 0;
for (const [k, [repo, re, seg, de, a, paso, fija]] of Object.entries(NOTAS)) {
  if (solo && !solo.split(',').includes(k)) continue;
  const v = []; let raras = 0;
  for (const ruta of listas[repo].filter((x) => re.test(x))) {
    const m = dicha(ruta); if (m === null) continue;
    const d = recortar(pcm(traer(repo, ruta)), seg); if (!d.length) continue;
    const [q, nota] = fija ? [1, m + fija] : altura(d, m); if (q < 0.55) { raras++; continue; }
    if (nota < de - 0.7 || nota > a + 0.7) continue;
    v.push([nota, d]);
  }
  v.sort((x, y) => x[0] - y[0]);
  const fin = v.filter((n, i) => { if (i && n[0] - v.ult < paso - 0.6) return false; v.ult = n[0]; return true; });
  for (const [, d] of fin) { const e = rms(d, 0, Math.min(d.length, SR * 0.8 | 0)), g = Math.min(0.13 / (e || 1), 0.9 / (pico(d) || 1)); for (let i = 0; i < d.length; i++) d[i] *= g; }
  if (!fin.length) { console.log(`${k}: ¡sin notas!`); continue; }
  const [en, dur, b] = codificar(fin.map((n) => n[1]), k); total += b;
  indice[k] = { notas: fin.map((n, i) => [+n[0].toFixed(2), en[i], dur[i]]) };
  console.log(`${k}: ${fin.length} notas (${fin.map((n) => n[0].toFixed(1)).join(' ')}), ${raras} descartadas, ${(b / 1000).toFixed(0)} kB`);
}
for (const [k, [repo, re, seg, max]] of Object.entries(GOLPES)) {
  if (solo && !solo.split(',').includes(k)) continue;
  const todas = listas[repo].filter((x) => re.test(x)), elegidas = todas.filter((_, i) => i % Math.max(1, Math.floor(todas.length / max)) === 0).slice(0, max);
  const v = elegidas.map((r) => recortar(pcm(traer(repo, r)), seg)); for (const d of v) { const g = 0.8 / (pico(d) || 1); for (let i = 0; i < d.length; i++) d[i] *= g; }
  if (!v.length) { console.log(`${k}: ¡sin golpes!`); continue; }
  const [en, dur, b] = codificar(v, k); total += b; indice[k] = { golpes: en.map((e, i) => [e, dur[i]]) };
  console.log(`${k}: ${v.length} golpes, ${(b / 1000).toFixed(0)} kB`);
}
writeFileSync(FI, JSON.stringify(indice)); console.log(`total ${(total / 1e6).toFixed(2)} MB`);

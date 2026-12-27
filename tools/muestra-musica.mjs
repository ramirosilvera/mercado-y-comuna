// Graba una muestra de la música orquestada: node tools/muestra-musica.mjs <tema> <salida.mp3> momento:compases[@desde] ...
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { chromium } from './navegador.mjs';
const [tema, salida, ...tramos] = process.argv.slice(2);
const { outputFiles } = await build({ stdin: { contents: "export * from './src/audio/orquesta'; export * from './src/audio/instrumentos'; export { TEMAS } from './src/audio/musica';", resolveDir: '.' }, bundle: true, format: 'iife', globalName: 'M', write: false });
const b = await chromium.launch(), p = await b.newPage(); await p.addScriptTag({ content: outputFiles[0].text });
const sonidos = Object.fromEntries(readdirSync('arte/sonido').filter((f) => f.endsWith('.mp3')).map((f) => [f.slice(0, -4), readFileSync(`arte/sonido/${f}`).toString('base64')]));
const r = await p.evaluate(async ({ sonidos, indice, tema, tramos, C }) => {
  const SR = 44100, T = M.TEMAS[tema], previa = new OfflineAudioContext(1, 1, 24000), mapa = new Map();
  for (const [k, v] of Object.entries(sonidos)) mapa.set(k, await previa.decodeAudioData(Uint8Array.from(atob(v), (c) => c.charCodeAt(0)).buffer));
  const lista = tramos.flatMap((t) => { const [mo, d] = t.split(':'), [n, de = 0] = d.split('@').map(Number); return Array.from({ length: n }, (_, i) => [mo, de + i]); });
  const armar = (c) => { const seco = c.createGain(), hu = c.createGain(), s = M.sala(c), limpio = c.createBiquadFilter(), g = c.createGain(), tope = c.createDynamicsCompressor(); g.gain.value = 0.75; tope.threshold.value = -12; const brillo = c.createBiquadFilter(); brillo.type = 'highshelf'; brillo.frequency.value = 2200; brillo.gain.value = 4; tope.ratio.value = 4; seco.connect(g); limpio.type = 'highpass'; limpio.frequency.value = 260; hu.connect(limpio).connect(s).connect(g); g.connect(brillo).connect(tope).connect(c.destination); return { ctx: c, indice, sonidos: mapa, seco, sala: hu }; };
  let c = new OfflineAudioContext(2, SR, SR), t = 0.1; const m0 = armar(c); for (const [mo, n] of lista) t += M.orquestar(m0, T, C, n, mo, t);
  c = new OfflineAudioContext(2, Math.ceil((t + 2.5) * SR), SR); const m = armar(c); t = 0.1; const marcas = []; let antes = '';
  for (const [mo, n] of lista) { if (mo !== antes) marcas.push([mo, +t.toFixed(1)]); antes = mo; t += M.orquestar(m, T, C, n, mo, t); }
  const t0 = performance.now(), out = await c.startRendering(), ms = performance.now() - t0, L = out.getChannelData(0), R = out.getChannelData(1), z = new Float32Array(L.length * 2); let pico = 0, e = 0;
  for (let i = 0; i < L.length; i++) { z[2 * i] = L[i]; z[2 * i + 1] = R[i]; pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i])); e += L[i] * L[i]; }
  const u = new Uint8Array(z.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return { b: btoa(s), marcas, pico, rms: Math.sqrt(e / L.length), dura: L.length / SR, ms, mem: [...mapa.values()].reduce((a, x) => a + x.length * 4, 0) / 1e6 };
}, { sonidos, indice: JSON.parse(readFileSync('arte/sonido/indice.json', 'utf8')), tema, tramos, C: JSON.parse(process.env.CONJUNTO ?? '{"canta":"oboe","responde":"flauta","contra":"corno","pulsa":"arpa","bajo":"contrabajo","percusion":"pandero"}') });
await b.close();
const f = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', '-', '-af', 'volume=5dB,alimiter=limit=0.89:level=false', '-ar', '44100', '-b:a', '160k', salida], { input: Buffer.from(r.b, 'base64'), maxBuffer: 1e9 });
if (f.status) throw new Error(String(f.stderr));
console.log(salida, `${r.dura.toFixed(0)} s, pico ${r.pico.toFixed(2)}, rms ${r.rms.toFixed(3)}, ${((r.ms / r.dura / 10)).toFixed(1)}% de procesador, instrumentos en memoria ${r.mem.toFixed(0)} MB`, JSON.stringify(r.marcas));

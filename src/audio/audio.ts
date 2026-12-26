/** Todo el sonido se genera en el momento con WebAudio: efectos, ambiente y música. No hay archivos. */
let ctx: AudioContext | null = null;
let efectos = 0.7, musica = 0.4;
let busE: GainNode, busM: GainNode, ruidoB: AudioBuffer, eco: DelayNode;

export function setVolumen(e: number, m: number) {
  efectos = e; musica = m;
  if (ctx) { busE.gain.setTargetAtTime(e, ctx.currentTime, 0.05); busM.gain.setTargetAtTime(m, ctx.currentTime, 0.2); }
}

/** El navegador solo deja arrancar el audio después de un toque. */
export function unlockAudio() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; lim.connect(ctx.destination);
      busE = ctx.createGain(); busE.gain.value = efectos; busE.connect(lim);
      busM = ctx.createGain(); busM.gain.value = musica; busM.connect(lim);
      // Un eco suave le da aire a la música.
      eco = ctx.createDelay(1); eco.delayTime.value = 0.31; const vuelta = ctx.createGain(); vuelta.gain.value = 0.28; const tapa = ctx.createBiquadFilter(); tapa.type = 'lowpass'; tapa.frequency.value = 1800;
      eco.connect(tapa).connect(vuelta).connect(eco); vuelta.connect(busM);
      ruidoB = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = ruidoB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ambiente(); compas = ctx.currentTime + 0.6; setInterval(tocar, 200);
    }
    if (ctx.state !== 'running') void ctx.resume();
  } catch { ctx = null; }
}
export const suspendAudio = () => { void ctx?.suspend(); };

// ---------- ladrillos ----------
function salida(vol: number, pan: number, bus: AudioNode) {
  const g = ctx!.createGain(); g.gain.value = vol;
  if (pan && 'createStereoPanner' in ctx!) { const p = ctx!.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); g.connect(p).connect(bus); } else g.connect(bus);
  return g;
}
function tono(f: number, en: number, dur: number, tipo: OscillatorType, vol: number, a: AudioNode, hasta = f, ataque = 0.004) {
  const t = ctx!.currentTime + en, o = ctx!.createOscillator(), g = ctx!.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, t); if (hasta !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, hasta), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a); o.start(t); o.stop(t + dur + 0.02);
}
function soplo(en: number, dur: number, vol: number, filtro: BiquadFilterType, f: number, q: number, a: AudioNode, hasta = f) {
  const t = ctx!.currentTime + en, s = ctx!.createBufferSource(), b = ctx!.createBiquadFilter(), g = ctx!.createGain();
  s.buffer = ruidoB; b.type = filtro; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (hasta !== f) b.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b).connect(g).connect(a); s.start(t, Math.random() * 1.5, dur + 0.02);
}
const vario = (n: number) => n * (0.92 + Math.random() * 0.16);

// ---------- sonidos de la interfaz ----------
const SOUNDS = {
  toque: (a: AudioNode) => { tono(vario(620), 0, 0.06, 'triangle', 0.16, a, 480); },
  orden: (a: AudioNode) => { soplo(0, 0.05, 0.12, 'bandpass', 1900, 2, a); tono(vario(330), 0, 0.09, 'triangle', 0.2, a, 262); },
  error: (a: AudioNode) => { tono(170, 0, 0.2, 'triangle', 0.3, a, 110); },
  obra: (a: AudioNode) => { for (const t of [0, 0.13]) { tono(vario(210), t, 0.09, 'triangle', 0.34, a, 130); soplo(t, 0.04, 0.2, 'bandpass', 1300, 1.2, a); } },
  listo: (a: AudioNode) => { campana(523, 0, a); campana(784, 0.13, a); },
  unidad: (a: AudioNode) => { tono(392, 0, 0.16, 'triangle', 0.18, a); tono(523, 0.08, 0.22, 'triangle', 0.18, a); },
  alerta: (a: AudioNode) => { for (let i = 0; i < 3; i++) cuerno(294, i * 0.26, 0.24, a); },
  era: (a: AudioNode) => { [294, 370, 440, 587].forEach((f, i) => { cuerno(f, i * 0.17, i === 3 ? 0.9 : 0.24, a); campana(f * 2, i * 0.17, a); }); },
  victoria: (a: AudioNode) => { [294, 294, 370, 440, 587, 440, 587].forEach((f, i) => cuerno(f, [0, 0.16, 0.32, 0.5, 0.68, 0.95, 1.12][i], i === 6 ? 1.4 : 0.22, a)); [0, 0.5, 1.12].forEach((t) => tambor(t, 0.8, a)); },
  derrota: (a: AudioNode) => { [294, 262, 220, 175].forEach((f, i) => cuerno(f, i * 0.34, i === 3 ? 1.5 : 0.4, a)); tambor(1.02, 0.7, a); },
};
function campana(f: number, en: number, a: AudioNode) { for (const [m, v, d] of [[1, 0.2, 0.7], [2.76, 0.07, 0.35], [5.4, 0.03, 0.18]]) tono(f * m, en, d, 'sine', v, a); }
function cuerno(f: number, en: number, dur: number, a: AudioNode) {
  const t = ctx!.currentTime + en, o = ctx!.createOscillator(), o2 = ctx!.createOscillator(), b = ctx!.createBiquadFilter(), g = ctx!.createGain();
  o.type = o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 1.006; b.type = 'lowpass'; b.frequency.setValueAtTime(400, t); b.frequency.linearRampToValueAtTime(f * 4, t + 0.07); b.frequency.linearRampToValueAtTime(f * 2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.04); g.gain.setValueAtTime(0.13, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(b); o2.connect(b); b.connect(g).connect(a); for (const x of [o, o2]) { x.start(t); x.stop(t + dur + 0.05); }
}
function tambor(en: number, v: number, a: AudioNode) { tono(vario(120), en, 0.32, 'sine', 0.55 * v, a, 48); soplo(en, 0.05, 0.12 * v, 'lowpass', 900, 0.5, a); }
export const play = (name: keyof typeof SOUNDS) => { if (ctx?.state === 'running' && efectos > 0) SOUNDS[name](busE); };

// ---------- sonidos del mapa ----------
const MAPA: Record<string, [cada: number, hacer: (a: AudioNode) => void]> = {
  golpe: [0.05, (a) => { const f = vario(2300); tono(f, 0, 0.1, 'square', 0.035, a, f * 0.94); tono(f * 1.51, 0, 0.16, 'sine', 0.06, a); soplo(0, 0.05, 0.22, 'bandpass', 3400, 1.5, a); }],
  golpeEdificio: [0.07, (a) => { tono(vario(130), 0, 0.16, 'triangle', 0.32, a, 70); soplo(0, 0.09, 0.26, 'lowpass', 900, 0.8, a); }],
  flecha: [0.05, (a) => { soplo(0, 0.16, 0.16, 'bandpass', vario(2600), 3, a, 900); tono(vario(190), 0, 0.05, 'triangle', 0.16, a, 120); }],
  bala: [0.08, (a) => { tono(95, 0, 0.6, 'sine', 0.8, a, 32); soplo(0, 0.55, 0.6, 'lowpass', 1300, 0.6, a, 160); }],
  caida: [0.09, (a) => { tono(vario(200), 0, 0.2, 'sawtooth', 0.07, a, 95); soplo(0.12, 0.12, 0.16, 'lowpass', 500, 0.8, a); }],
  derrumbe: [0.3, (a) => { soplo(0, 1.5, 0.6, 'lowpass', 900, 0.6, a, 110); tono(70, 0, 0.9, 'sine', 0.5, a, 30); for (let i = 0; i < 6; i++) soplo(0.1 + Math.random() * 0.8, 0.09, 0.26, 'bandpass', 400 + Math.random() * 900, 1.5, a); }],
  tala: [0.11, (a) => { tono(vario(310), 0, 0.06, 'triangle', 0.2, a, 180); soplo(0, 0.05, 0.16, 'bandpass', 1500, 1.4, a); }],
  mina: [0.12, (a) => { tono(vario(1750), 0, 0.09, 'sine', 0.09, a); soplo(0, 0.035, 0.16, 'highpass', 2800, 0.7, a); }],
  obra: [0.13, (a) => { tono(vario(240), 0, 0.07, 'triangle', 0.18, a, 160); soplo(0, 0.03, 0.12, 'bandpass', 1200, 1.2, a); }],
  cura: [0.4, (a) => { campana(vario(988), 0, a); }],
};
const previo: Record<string, number> = {}; let voces = 0;
/** Suena según la distancia y el costado de la pantalla en el que pasa. */
export function eventoSonoro(tipo: string, vol: number, pan: number) {
  const m = MAPA[tipo]; if (!m || !ctx || ctx.state !== 'running' || efectos <= 0) return;
  const t = ctx.currentTime; if (t - (previo[tipo] ?? 0) < m[0] || voces > 14) return;
  previo[tipo] = t; voces++; setTimeout(() => { voces--; }, 350); m[1](salida(vol * 0.8, pan, busE));
}

// ---------- ambiente ----------
function ambiente() {
  // Viento: ruido grave que va y viene.
  const s = ctx!.createBufferSource(), b = ctx!.createBiquadFilter(), g = ctx!.createGain(), l = ctx!.createOscillator(), lg = ctx!.createGain();
  s.buffer = ruidoB; s.loop = true; b.type = 'bandpass'; b.frequency.value = 420; b.Q.value = 0.6; g.gain.value = 0.035; l.frequency.value = 0.09; lg.gain.value = 0.02;
  l.connect(lg).connect(g.gain); s.connect(b).connect(g).connect(busM); s.start(); l.start();
}
function pajaro() {
  const a = salida(0.5, Math.random() * 1.4 - 0.7, busM), f = 2400 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) tono(f * (1 + Math.random() * 0.2), i * 0.13, 0.08, 'sine', 0.05, a, f * (0.8 + Math.random() * 0.5));
}

// ---------- música: improvisa sobre una escala y una rueda de acordes ----------
const RE = 146.83, MODO = [0, 2, 3, 5, 7, 9, 10], RUEDAS = [[0, 6, 3, 4], [0, 3, 6, 0], [0, 2, 6, 4], [3, 0, 6, 0]];
let compas = 0, n = 0, rueda = RUEDAS[0], grado = 7, tension = 0, silencio = 0;
const nota = (g: number) => RE * 2 ** (Math.floor(g / 7) + MODO[((g % 7) + 7) % 7] / 12);
export const musicaDeBatalla = () => { tension = 14; };
function pulsar(f: number, en: number, v: number, d = 1.1) {
  const a = ctx!.createGain(); a.gain.value = 1; a.connect(busM); a.connect(eco);
  tono(f, en, d, 'triangle', v, a, f, 0.006); tono(f * 2.003, en, d * 0.5, 'sine', v * 0.35, a, f * 2.003, 0.004); soplo(en, 0.02, v * 0.3, 'bandpass', 2600, 1, a);
}
function tocar() {
  if (!ctx || ctx.state !== 'running' || musica <= 0) { if (ctx) compas = ctx.currentTime + 0.3; return; }
  while (compas < ctx.currentTime + 0.5) {
    const batalla = tension > 0, p = batalla ? 0.2 : 0.29, en = compas - ctx.currentTime;
    if (n % 4 === 0 && Math.random() < 0.8) rueda = RUEDAS[Math.floor(Math.random() * RUEDAS.length)];
    // Cada tanto calla y deja el ambiente solo.
    if (!batalla && silencio > 0) { silencio--; if (Math.random() < 0.6) pajaro(); }
    else {
      const ac = rueda[n % 4];
      for (const [g, v] of [[ac - 7, 0.1], [ac - 3, 0.06]]) { const o = ctx.createGain(); o.connect(busM); tono(nota(g), en, p * 8.4, 'sawtooth', v * 0.16, o, nota(g), 0.5); tono(nota(g), en, p * 8.4, 'sine', v, o, nota(g), 0.4); }
      [0, 2, 4, 7, 4, 2, 4, 2].forEach((d, i) => { if (Math.random() < (batalla ? 0.95 : 0.7)) pulsar(nota(ac + d), en + i * p, 0.075); });
      if (Math.random() < 0.75) for (let i = 0; i < 8; i += Math.random() < 0.45 ? 1 : 2) {
        grado += Math.floor(Math.random() * 5) - 2; if (i === 0) grado = 7 + ac + [0, 2, 4][Math.floor(Math.random() * 3)]; grado = Math.max(6, Math.min(16, grado));
        if (Math.random() < 0.8) pulsar(nota(grado), en + i * p, 0.13, 1.5);
      }
      if (batalla) for (const [i, v] of [[0, 1], [2, 0.4], [3, 0.6], [4, 0.9], [6, 0.6], [7, 0.5]]) tambor(en + i * p, v * 0.5, busM);
      else if (n % 8 >= 4) for (const i of [0, 3, 6]) tambor(en + i * p, 0.22, busM);
      if (!batalla && n % 24 === 23) silencio = 7;
      if (!batalla && Math.random() < 0.12) pajaro();
    }
    tension--; n++; compas += p * 8;
  }
}

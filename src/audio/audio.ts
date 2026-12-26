/** Sonidos sintetizados con WebAudio; no hay archivos de audio. */
let ctx: AudioContext | null = null;
let volume = 0.6;

export const setVolume = (v: number) => { volume = v; };

/** El navegador solo deja arrancar el audio después de un toque. */
export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state !== 'running') void ctx.resume();
  } catch { ctx = null; }
}
export const suspendAudio = () => { void ctx?.suspend(); };

function tone(freq: number, at: number, dur: number, type: OscillatorType, gain: number, slide = 0) {
  if (!ctx || volume <= 0 || ctx.state !== 'running') return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain * volume, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur);
}

const SOUNDS = {
  toque: () => tone(520, 0, 0.05, 'triangle', 0.15),
  orden: () => { tone(330, 0, 0.06, 'square', 0.08); tone(440, 0.05, 0.08, 'square', 0.08); },
  error: () => tone(160, 0, 0.18, 'sawtooth', 0.15, -60),
  obra: () => { tone(180, 0, 0.08, 'square', 0.14); tone(180, 0.12, 0.08, 'square', 0.14); },
  listo: () => { tone(523, 0, 0.12, 'triangle', 0.22); tone(784, 0.1, 0.18, 'triangle', 0.22); },
  unidad: () => tone(660, 0, 0.1, 'triangle', 0.14, 220),
  alerta: () => { for (let i = 0; i < 3; i++) tone(740, i * 0.18, 0.12, 'sawtooth', 0.14, -200); },
  era: () => [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.14, 0.3, 'triangle', 0.25)),
  victoria: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.18, 0.4, 'square', 0.14)),
  derrota: () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.22, 0.45, 'sawtooth', 0.14)),
};
export const play = (name: keyof typeof SOUNDS) => SOUNDS[name]();

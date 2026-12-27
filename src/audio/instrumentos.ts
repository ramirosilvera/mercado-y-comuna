/**
 * Instrumentos grabados (dominio público, CC0: VSCO 2 Community Edition y VCSL; los arma tools/instrumentos.mjs).
 * Cada archivo trae varias notas; las que faltan salen de la más cercana, apenas más rápida o más lenta.
 */
export interface Indice { [nombre: string]: { notas?: [midi: number, en: number, dura: number][]; golpes?: [en: number, dura: number][] } }
export interface Mesa { ctx: BaseAudioContext; indice: Indice; sonidos: Map<string, AudioBuffer>; seco: AudioNode; sala: AudioNode; canales?: Map<string, AudioNode> }

/** Una sala mediana hecha de ruido que se apaga: le da aire a los instrumentos sin grabar ninguna. */
export function sala(c: BaseAudioContext, seg = 1.9): ConvolverNode {
  const n = Math.round(seg * c.sampleRate), b = c.createBuffer(2, n, c.sampleRate); let r = 12345;
  for (let k = 0; k < 2; k++) {
    const d = b.getChannelData(k); let y = 0;
    for (let i = 0; i < n; i++) { r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff; const t = i / n, tapa = 0.55 - 0.45 * t; y += ((r / 0x3fffffff - 1) - y) * tapa; d[i] = i < 0.012 * c.sampleRate ? 0 : y * (1 - t) ** 3.2; }
  }
  const v = c.createConvolver(); v.buffer = b; return v;
}

/** Volumen y cuánto se manda a la sala de cada instrumento, y dónde se sienta (izquierda a derecha). */
const LUGAR: Record<string, [vol: number, sala: number, pan: number]> = {
  flauta: [0.5, 0.5, 0.25], flautin: [0.35, 0.5, 0.3], tenor: [0.55, 0.5, 0.2], laud: [0.8, 0.25, -0.3], clave: [0.55, 0.25, -0.3], arpa: [0.85, 0.4, -0.4], salterio: [0.55, 0.45, 0.4], arcos: [0.5, 0.5, 0.35],
  organo: [0.4, 0.5, 0], violines: [0.5, 0.45, -0.45], violin: [0.6, 0.45, -0.15], violas: [0.5, 0.45, 0.2], chelos: [0.65, 0.4, 0.4], corto: [0.5, 0.35, -0.4], cortograve: [0.7, 0.35, 0.35], pizz: [0.8, 0.35, 0.3],
  contrabajo: [1, 0.25, 0.3], corno: [0.62, 0.6, -0.25], trombon: [0.6, 0.5, 0.35], trompeta: [0.5, 0.5, 0.3], oboe: [0.5, 0.45, 0.1], fagot: [0.6, 0.4, 0.2],
  timbal: [0.75, 0.5, 0.1], marco: [0.5, 0.35, 0], tambor: [0.75, 0.4, 0], caja: [0.32, 0.35, -0.1], pandero: [0.2, 0.35, 0.35], yunque: [0.16, 0.45, -0.35], palmas: [0.35, 0.4, 0.15], madera: [0.25, 0.35, 0.3], darbuka: [0.4, 0.3, -0.2], platillo: [0.28, 0.5, 0.2], cascabel: [0.16, 0.4, 0.3], campanitas: [0.4, 0.5, 0.35], campanas: [0.45, 0.6, -0.2], gong: [0.5, 0.5, 0],
};

/** Cada instrumento tiene su lugar fijo en la sala: así una nota cuesta dos nodos y no cinco. */
function canal(m: Mesa, quien: string): AudioNode {
  m.canales ??= new Map(); const ya = m.canales.get(quien); if (ya) return ya;
  const [v, s, p] = LUGAR[quien] ?? [0.5, 0.4, 0], c = m.ctx, g = c.createGain(), w = c.createGain(); g.gain.value = v; w.gain.value = s; let sale: AudioNode = g;
  if (p && 'createStereoPanner' in c) { const e = c.createStereoPanner(); e.pan.value = p; g.connect(e); sale = e; }
  sale.connect(m.seco); sale.connect(w).connect(m.sala); m.canales.set(quien, g); return g;
}
function voz(m: Mesa, quien: string, en: number, desde: number, ritmo: number, dur: number, vol: number, ataque: number, cola: number) {
  const b = m.sonidos.get(quien); if (!b) return;
  const c = m.ctx, f = c.createBufferSource(), g = c.createGain(), k = vol, fin = en + dur;
  f.buffer = b; f.playbackRate.value = ritmo;
  g.gain.setValueAtTime(ataque ? 0 : k, en); if (ataque) g.gain.linearRampToValueAtTime(k, en + ataque);
  g.gain.setValueAtTime(k, Math.max(en + ataque, fin - cola)); g.gain.linearRampToValueAtTime(0, fin);
  f.connect(g).connect(canal(m, quien));
  f.start(en, desde); f.stop(fin + 0.02);
}

/** Toca una nota. `en` es la hora del contexto; `fuerza`, de 0 a 1. */
export function nota(m: Mesa, quien: string, midi: number, en: number, dur: number, fuerza: number, ataque = 0) {
  const ns = m.indice[quien]?.notas; if (!ns) return;
  let n = ns[0]; for (const x of ns) if (Math.abs(x[0] - midi) < Math.abs(n[0] - midi)) n = x;
  const ritmo = 2 ** ((midi - n[0]) / 12), cabe = n[2] / ritmo - 0.02, largo = Math.min(cabe, dur + 0.18);
  voz(m, quien, en, n[1], ritmo, largo, fuerza, ataque, Math.min(0.22, largo * 0.4));
}
/** Un golpe; `cual` elige la variante, para que dos seguidos no suenen iguales. */
export function golpe(m: Mesa, quien: string, en: number, fuerza: number, cual: number) {
  const gs = m.indice[quien]?.golpes; if (!gs) return; const [e, d] = gs[Math.abs(Math.floor(cual)) % gs.length];
  voz(m, quien, en, e, 0.98 + ((cual * 7) % 5) * 0.01, d, fuerza, 0, 0.05);
}
/** Hasta dónde llega cada instrumento sin que suene forzado. */
export function alcance(m: Mesa, quien: string): [number, number] { const ns = m.indice[quien]?.notas; return ns ? [ns[0][0] - 3, ns[ns.length - 1][0] + 3] : [0, 127]; }

/** Conecta los instrumentos a una salida, con su sala: los graves van secos para que no se embarre, y un poco de brillo para el parlante del teléfono. */
export function armarMesa(c: BaseAudioContext, indice: Indice, sonidos: Map<string, AudioBuffer>, destino: AudioNode): Mesa {
  const seco = c.createGain(), humedo = c.createGain(), limpio = c.createBiquadFilter(), brillo = c.createBiquadFilter();
  limpio.type = 'highpass'; limpio.frequency.value = 260; brillo.type = 'highshelf'; brillo.frequency.value = 2200; brillo.gain.value = 4;
  seco.connect(brillo); humedo.connect(limpio).connect(sala(c)).connect(brillo); const nivel = c.createGain(); nivel.gain.value = 0.8; brillo.connect(nivel).connect(destino);
  return { ctx: c, indice, sonidos, seco, sala: humedo };
}

/** Un efecto suelto, sin sala: el sonido grabado más cercano, directo a `a`. Devuelve si pudo (si todavía no cargó, suena el sintetizado). */
export function suelta(c: BaseAudioContext, indice: Indice, sonidos: Map<string, AudioBuffer>, quien: string, midi: number | null, en: number, dur: number, vol: number, a: AudioNode, cual = 0): boolean {
  const b = sonidos.get(quien), i = indice[quien]; if (!b || !i) return false;
  let desde = 0, ritmo = 1, cabe = 0;
  if (i.notas && midi !== null) { let n = i.notas[0]; for (const x of i.notas) if (Math.abs(x[0] - midi) < Math.abs(n[0] - midi)) n = x; if (Math.abs(n[0] - midi) > 9) return false; ritmo = 2 ** ((midi - n[0]) / 12); [, desde, cabe] = n; }
  else if (i.golpes) { const g = i.golpes[cual % i.golpes.length]; [desde, cabe] = g; ritmo = midi ?? 1; } else return false;
  const f = c.createBufferSource(), g = c.createGain(), t = c.currentTime + en, largo = Math.min(dur, cabe / ritmo - 0.02), cola = Math.min(0.15, largo * 0.4);
  f.buffer = b; f.playbackRate.value = ritmo; g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + largo - cola); g.gain.linearRampToValueAtTime(0, t + largo);
  f.connect(g).connect(a); f.start(t, desde); f.stop(t + largo + 0.02); return true;
}

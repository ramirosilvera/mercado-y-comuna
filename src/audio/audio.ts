/**
 * El sonido del juego: efectos, ambiente y música, tocados en el momento con WebAudio.
 * La música y buena parte de los efectos usan instrumentos grabados (sonido.js). Mientras cargan, o si faltan, suenan los sintetizados.
 */
import { armarMesa, golpe, type Indice, type Mesa, nota as notaGrabada, suelta } from './instrumentos';
import { FRASES, type Nivel, Turnos } from './turnos';
import { TEMAS, tocarCompas } from './musica';
import { cerrar, CONJUNTOS, type Momento, orquestar, SIEMPRE } from './orquesta';

let ctx: AudioContext | null = null;
let efectos = 0.7, musica = 0.4, voces = 0.9;
let busE: GainNode, busM: GainNode, busV: GainNode, ruidoB: AudioBuffer, eco: DelayNode;

let mudo = false, oido: AnalyserNode | null = null, gesto = 0;

export function setVolumen(e: number, m: number, v: number, callado = false) {
  efectos = e; musica = m; voces = v; mudo = callado;
  // Lo agendado por una voz (la música que vuelve al terminar la frase) no puede ganarle al botón de sonido.
  if (ctx) busM.gain.cancelScheduledValues(ctx.currentTime);
  if (ctx) { busE.gain.setTargetAtTime(mudo ? 0 : e, ctx.currentTime, 0.03); busV.gain.setTargetAtTime(mudo ? 0 : v, ctx.currentTime, 0.03); busM.gain.setTargetAtTime(mudo ? 0 : m, ctx.currentTime, mudo ? 0.03 : 0.2); }
}

/** Arma la cadena de salida: efectos y música por separado, con un tope para que nunca sature. */
function cadena(c: BaseAudioContext) {
  const tope = c.createDynamicsCompressor(); tope.threshold.value = -14; tope.ratio.value = 6; tope.connect(c.destination);
  busE = c.createGain(); busE.gain.value = mudo ? 0 : efectos; busE.connect(tope);
  busM = c.createGain(); busM.gain.value = mudo ? 0 : musica; busM.connect(tope);
  busV = c.createGain(); busV.gain.value = mudo ? 0 : voces; busV.connect(tope);
  // Un eco suave le da aire a la música.
  eco = c.createDelay(1); eco.delayTime.value = 0.31; const vuelta = c.createGain(); vuelta.gain.value = 0.28; const tapa = c.createBiquadFilter(); tapa.type = 'lowpass'; tapa.frequency.value = 1800;
  eco.connect(tapa).connect(vuelta).connect(eco); vuelta.connect(busM);
  ruidoB = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = ruidoB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return tope;
}

/** El navegador solo deja arrancar el audio después de un toque. Se llama en cada gesto: si el sistema lo cortó, lo retoma. */
export function unlockAudio() {
  try {
    gesto = performance.now();
    if (!ctx) {
      // En iPhone, sin esto la web queda muda cuando el interruptor lateral está en silencio.
      const ses = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (ses) ses.type = 'playback';
      ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const tope = cadena(ctx); oido = ctx.createAnalyser(); oido.fftSize = 2048; tope.connect(oido);
      ambiente(); compas = ctx.currentTime + 0.6; setInterval(tocar, 200); void cargarGrabados(); traerVoces().catch(() => {});
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
export const suspendAudio = () => { void ctx?.suspend(); };
/** Al volver a la app; si el sistema pide un toque, lo retoma el próximo. */
export const resumeAudio = () => { if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {}); };
/** El primer toque también suena, aunque el audio todavía esté arrancando. */
const suena = () => !!ctx && !mudo && efectos > 0 && (ctx.state === 'running' || performance.now() - gesto < 400);
/** Para las pruebas: si el audio anda y cuánto está sonando ahora. */
export function estadoAudio() {
  const b = new Float32Array(2048); oido?.getFloatTimeDomainData(b);
  return { frases: [...frases], tema: sonando, momento: ahora, cierre, grabados: [...grabados.keys()].length, orquesta: !!mesa, memoria: +([...grabados.values()].reduce((a, x) => a + x.length * 4, 0) / 1e6).toFixed(1), batalla: tension > 0, estado: ctx?.state ?? 'sin arrancar', nivel: b.reduce((a, x) => Math.max(a, Math.abs(x)), 0) };
}

// ---------- instrumentos grabados ----------
let indice: Indice = {}, pistas: Record<string, string> = {}, cuento = 0; const grabados = new Map<string, AudioBuffer>(), pidiendo = new Map<string, Promise<void>>();
/** Los más usados en los efectos: quedan siempre cargados. */
const EFECTOS = ['corno', 'campanas', 'campanitas', 'timbal', 'tambor', 'marco', 'yunque', 'madera', 'platillo', 'caja', 'gong'];
function traerArchivo() {
  return new Promise<void>((bien, mal) => {
    const w = window as unknown as { SONIDO?: { indice: Indice; pistas: Record<string, string> } }, listo = () => { if (!w.SONIDO) return mal(new Error('sonido.js vacío')); ({ indice, pistas } = w.SONIDO); bien(); };
    if (w.SONIDO) return listo(); const e = document.createElement('script'); e.src = 'sonido.js'; e.onload = listo; e.onerror = () => mal(new Error('Falta sonido.js')); document.head.append(e);
  });
}
/** Abre un instrumento. Va a 24 kHz: ocupa la mitad de memoria y a esas notas no se les nota. */
function abrir(k: string): Promise<void> {
  if (grabados.has(k) || !pistas[k]) return Promise.resolve();
  let p = pidiendo.get(k);
  if (!p) {
    const b = atob(pistas[k]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    let c: BaseAudioContext; try { c = new OfflineAudioContext(1, 1, 24000); } catch { c = ctx!; }
    p = c.decodeAudioData(u.buffer).then((a) => { grabados.set(k, a); }).catch(() => {}).finally(() => pidiendo.delete(k)); pidiendo.set(k, p);
  }
  return p;
}
const quienes = (tema: string) => [...new Set([...SIEMPRE, ...(CONJUNTOS[tema] ? Object.values(CONJUNTOS[tema]) : [])])];
/** Abre lo que pide un tema, de a uno para no trabar la pantalla, y suelta lo que ya no se usa. */
async function preparar(tema: string) {
  if (!CONJUNTOS[tema]) return; const hacen = quienes(tema);
  for (const k of hacen) await abrir(k);
  if (tema === pedido.tema) for (const k of [...grabados.keys()]) if (!hacen.includes(k) && !EFECTOS.includes(k)) grabados.delete(k);
}
const afinado = (tema: string) => !!CONJUNTOS[tema] && quienes(tema).every((k) => grabados.has(k));
export async function cargarGrabados() { try { await traerArchivo(); for (const k of EFECTOS) await abrir(k); await preparar(pedido.tema); } catch { /* sigue con los sintetizados */ } }
/** Un efecto con instrumento grabado; cada vez toca otra variante. */
const real = (quien: string, midi: number | null, en: number, dur: number, vol: number, a: AudioNode) => suelta(ctx!, indice, grabados, quien, midi, en, dur, vol, a, cuento++);
const aMidi = (f: number) => 69 + 12 * Math.log2(f / 440);

// ---------- la voz del pregonero ----------
/** Las de los consejeros van aparte: solo se piden si hablan. */
const voces_: Record<string, Promise<Record<string, string>> | null> = {}; const dichos = new Map<string, AudioBuffer>(); let libre = 0; const frases: string[] = [];
/** Las frases grabadas van en su propio archivo, que se pide al primer anuncio. */
function traerVoces(que = 'voz') {
  return (voces_[que] ??= new Promise<Record<string, string>>((bien, mal) => {
    const w = window as unknown as { VOCES?: Record<string, Record<string, string>> }; if (w.VOCES?.[que]) return bien(w.VOCES[que]);
    const e = document.createElement('script'); e.src = `${que}.js`; e.onload = () => (w.VOCES?.[que] ? bien(w.VOCES[que]) : mal(new Error(`${que}.js vacío`))); e.onerror = () => mal(new Error(`Falta ${que}.js`)); document.head.append(e);
  }).catch((e) => { voces_[que] = null; throw e; }));
}
let turnos = new Turnos(); let hablando: { s: AudioBufferSourceNode; g: GainNode; nivel: Nivel } | null = null;
const reloj = () => performance.now() / 1000;
const archivoDe = (clave: string) => { if (clave.startsWith('c-')) return clave.startsWith('c-esc-') ? 'voz-escenas' : 'voz-campana'; if (/^(dicho|replica)-/.test(clave)) return 'voz-charla'; const [c, k] = clave.split('.'); return !k ? 'voz' : k.startsWith('rival-') ? `voz-rival-${c}` : `voz-${c}`; };
/** Partida nueva: nadie dijo nada todavía. Trae las voces de tu facción y los comentarios del rival, y suelta los de la anterior. */
export function nuevosTurnos(civ: string | null = null, rival: string | null = null) {
  const hacen = [civ && `voz-${civ}`, rival && `voz-rival-${rival}`].filter((x): x is string => !!x);
  silencio(); turnos = new Turnos(civ); const w = window as unknown as { VOCES?: Record<string, unknown> };
  for (const k of Object.keys(voces_)) if (/^voz-/.test(k) && k !== 'voz-campana' && k !== 'voz-escenas' && k !== 'voz-charla' && !hacen.includes(k)) { delete voces_[k]; delete w.VOCES?.[k]; }
  for (const k of hacen) traerVoces(k).catch(() => { /* sin voz: queda el subtítulo */ });
}
/** Hay voz grabada para esto y se va a oír. */
const seOye = () => !!ctx && !mudo && voces > 0 && (ctx.state === 'running' || performance.now() - gesto < 400);
function callar() { if (!hablando || !ctx) return; const { s, g } = hablando, t = ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.02); try { s.stop(t + 0.1); } catch { /* ya terminó */ } hablando = null; }
/** Pide una frase. Devuelve el texto para el subtítulo, o null si conviene no decir nada. Los avisos pisan a las unidades. */
export function decir(grupo: string, nivel: Nivel = 'aviso', en = 0): string | null {
  const q = turnos.pedir(grupo, nivel, reloj()); if (!q) return null;
  if (seOye()) { if (nivel === 'aviso' && (hablando?.nivel === 'unidad' || hablando?.nivel === 'consejo') || q.corta) { callar(); libre = 0; } void hablar(q.clave, nivel, en); }
  return FRASES[q.clave][1];
}
/** Nadie está hablando. */
export const callados = () => turnos.callados(reloj());
let pedido_ = 0;
/** Dice una frase por su nombre exacto; si otra todavía suena, espera su turno. La música baja mientras tanto. */
export async function hablar(clave: string, nivel: Nivel = 'aviso', en = 0) {
  if (!seOye()) return; const yo = ++pedido_, pedida = reloj();
  try {
    let a = dichos.get(clave);
    if (!a) {
      const t = (await traerVoces(archivoDe(clave)))[clave]; if (!t) return;
      const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      a = await ctx!.decodeAudioData(u.buffer); dichos.set(clave, a); if (dichos.size > 60) dichos.delete(dichos.keys().next().value!);
      // Mientras se abría llegó otra cosa: una unidad no contesta tarde.
      if (nivel !== 'aviso' && nivel !== 'consejo' && (yo !== pedido_ || reloj() - pedida > 1)) return;
    }
    const s = ctx!.createBufferSource(), g = salida(nivel === 'aviso' ? 1.1 : nivel === 'consejo' ? 1 : 0.85, 0, busV), t = Math.max(ctx!.currentTime + en, libre); libre = t + a.duration + 0.15; s.buffer = a; s.connect(g); s.start(t); hablando = { s, g, nivel };
    frases.push(clave); if (frases.length > 12) frases.shift();
    if ((nivel === 'aviso' || nivel === 'consejo') && !mudo) { busM.gain.setTargetAtTime(musica * 0.35, t, 0.15); busM.gain.setTargetAtTime(musica, t + a.duration, 0.4); }
  } catch { /* sin voz: el texto ya lo dice */ }
}
/** Corta lo que se esté diciendo (al cerrar una tarjeta o una pantalla). */
export const silencio = () => { callar(); libre = 0; if (ctx && !mudo) { busM.gain.cancelScheduledValues(ctx.currentTime); busM.gain.setTargetAtTime(musica, ctx.currentTime, 0.3); } };
/** Elvira o Anselmo dejan de hablar porque se cerró su tarjeta. */
export const callaConsejo = () => { turnos.calla(); if (hablando?.nivel === 'consejo') silencio(); };

// ---------- ladrillos ----------
function salida(vol: number, pan: number, bus: AudioNode) {
  const g = ctx!.createGain(); g.gain.value = vol;
  if (pan && 'createStereoPanner' in ctx!) { const p = ctx!.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); g.connect(p).connect(bus); } else g.connect(bus);
  return g;
}
export function tono(f: number, en: number, dur: number, tipo: OscillatorType, vol: number, a: AudioNode, hasta = f, ataque = 0.004) {
  const t = ctx!.currentTime + en, o = ctx!.createOscillator(), g = ctx!.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, t); if (hasta !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, hasta), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a); o.start(t); o.stop(t + dur + 0.02);
}
export function soplo(en: number, dur: number, vol: number, filtro: BiquadFilterType, f: number, q: number, a: AudioNode, hasta = f) {
  const t = ctx!.currentTime + en, s = ctx!.createBufferSource(), b = ctx!.createBiquadFilter(), g = ctx!.createGain();
  s.buffer = ruidoB; b.type = filtro; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (hasta !== f) b.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b).connect(g).connect(a); s.start(t, Math.random() * 1.5, dur + 0.02);
}
const vario = (n: number) => n * (0.92 + Math.random() * 0.16);

/** Cuánto se refuerza cada sonido para que todos se oigan parejo, también en el parlante de un teléfono (medido con tools/sonidos.mjs). */
const FUERZA: Record<string, number> = {
  toque: 5, orden: 5, error: 4, moneda: 2.6, unidad: 1.8, pierde: 1.5,
  'mapa golpe': 7, 'mapa golpeEdificio': 3.6, 'mapa flecha': 4.5, 'mapa caida': 5.5, 'mapa tala': 4.5, 'mapa mina': 4, 'mapa obra': 5, 'mapa paso': 6, 'mapa rueda': 9, 'mapa cura': 1.8, 'mapa habla': 1.8, 'mapa impacto': 4, 'mapa derrumbe': 1.4,
  trabajador: 1.9, milicia: 2, lancero: 1.4, sanitario: 1.6, maestro: 1.9, jinete: 1.8, explorador: 1.4,
  'edificio deposito': 4, 'edificio muralla': 4, 'edificio puerta': 4, 'edificio granja': 1.8, 'edificio mercado': 2.4, 'edificio comunal': 2.4, 'edificio torre': 1.6, 'edificio puesto': 2.6, 'edificio cuartel': 0.7,
  'lema propiedad': 3.4, 'lema hegemonia': 2.8, 'lema planificacion': 0.7,
  'toque talleres': 1.1, 'toque liga': 0.6, 'toque destruccion': 2.4, 'toque comuna': 1.2, 'toque vanguardia': 0.68, 'toque planificacion': 1.5, 'toque hegemonia': 1.4, 'toque huelga': 1.6, abanderada: 1.7,
};
const nivelado = (nombre: string, a: AudioNode) => { const k = FUERZA[nombre] ?? 1; if (k === 1) return a; const g = ctx!.createGain(); g.gain.value = k; g.connect(a); return g; };

// ---------- sonidos de la interfaz ----------
const SOUNDS = {
  toque: (a: AudioNode) => { tono(vario(620), 0, 0.06, 'triangle', 0.16, a, 480); },
  orden: (a: AudioNode) => { soplo(0, 0.05, 0.12, 'bandpass', 1900, 2, a); tono(vario(330), 0, 0.09, 'triangle', 0.2, a, 262); },
  error: (a: AudioNode) => { tono(170, 0, 0.2, 'triangle', 0.3, a, 110); },
  obra: (a: AudioNode) => { for (const t of [0, 0.13]) { tono(vario(210), t, 0.09, 'triangle', 0.34, a, 130); soplo(t, 0.04, 0.2, 'bandpass', 1300, 1.2, a); } },
  listo: (a: AudioNode) => { campana(523, 0, a); campana(784, 0.13, a); },
  unidad: (a: AudioNode) => { tono(392, 0, 0.16, 'triangle', 0.18, a); tono(523, 0.08, 0.22, 'triangle', 0.18, a); },
  era: (a: AudioNode) => { [294, 370, 440, 587].forEach((f, i) => { cuerno(f, i * 0.17, i === 3 ? 0.9 : 0.24, a); campana(f * 2, i * 0.17, a); }); },
  victoria: (a: AudioNode) => { [294, 294, 370, 440, 587, 440, 587].forEach((f, i) => cuerno(f, [0, 0.16, 0.32, 0.5, 0.68, 0.95, 1.12][i], i === 6 ? 1.4 : 0.22, a)); [0, 0.5, 1.12].forEach((t) => tambor(t, 0.8, a)); },
  mejora: (a: AudioNode) => { yunque(0, a); yunque(0.16, a); [523, 659, 784, 1047].forEach((f, i) => campana(f, 0.3 + i * 0.08, a)); },
  // pantallas
  volver: (a: AudioNode) => { madera(0, a, 260); madera(0.07, a, 200); },
  pantalla: (a: AudioNode) => { papel(0, a); campana(587, 0.08, a, 0.5); },
  inicio: (a: AudioNode) => { [0, 0.18, 0.3].forEach((t, i) => tambor(t, 0.6 + i * 0.2, a)); cuerno(220, 0.34, 0.22, a); cuerno(294, 0.56, 0.7, a); },
  // acciones
  'juntar-comida': (a: AudioNode) => { for (const t of [0, 0.12]) soplo(t, 0.14, 0.2, 'bandpass', 3000, 0.8, a, 1500); contesta(150, true, 0.14, a); },
  'juntar-materiales': (a: AudioNode) => { madera(0, a, 300); madera(0.15, a, 260); contesta(145, true, 0.2, a); },
  'juntar-metal': (a: AudioNode) => { yunque(0, a); contesta(150, true, 0.16, a); },
  'juntar-piedra': (a: AudioNode) => { PIEDRA(a); contesta(132, true, 0.16, a); },
  ataque: (a: AudioNode) => { acero(0, a); for (const [f, t] of [[140, 0.05], [165, 0.08], [118, 0.1]]) vocal(f, 'a', t, 0.35, 0.22, a, f * 1.3); },
  fila: (a: AudioNode) => { madera(0, a, 420); campana(784, 0.06, a, 0.6); },
  investiga: (a: AudioNode) => { papel(0, a); yunque(0.18, a); },
  subirEra: (a: AudioNode) => { [147, 196, 220].forEach((f, i) => cuerno(f, i * 0.16, 0.5, a, 0.8)); tambor(0, 0.7, a); },
  cancelar: (a: AudioNode) => { tono(330, 0, 0.1, 'triangle', 0.22, a, 262); tono(247, 0.09, 0.16, 'triangle', 0.22, a, 175); },
  rebato: (a: AudioNode) => { for (let i = 0; i < 5; i++) campana(i % 2 ? 660 : 880, i * 0.17, a); },
  porton: (a: AudioNode) => { tono(90, 0, 0.3, 'sawtooth', 0.09, a, 130); madera(0.28, a, 120); },
  bandera: (a: AudioNode) => { soplo(0, 0.25, 0.2, 'bandpass', 900, 1, a, 2200); madera(0.22, a, 180); },
  marcar: (a: AudioNode) => { madera(0, a, 240); madera(0.09, a, 300); madera(0.18, a, 360); },
  actitud: (a: AudioNode) => { acero(0, a); tambor(0.1, 0.4, a); },
  comercio: (a: AudioNode) => { monedas(0, 4, a); madera(0.26, a, 200); },
  huelga: (a: AudioNode) => { tono(1900, 0, 0.5, 'sine', 0.13, a, 2300); for (let i = 0; i < 9; i++) cacerola(0.45 + i * 0.13 + Math.random() * 0.03, i % 3 ? 0.6 : 1, a); for (let i = 0; i < 7; i++) vocal(110 + Math.random() * 130, 'aeo'[i % 3], 0.5 + Math.random() * 0.5, 0.5, 0.12, a); tambor(0.45, 0.6, a); tambor(0.97, 0.6, a); },
  credito: (a: AudioNode) => { for (let i = 0; i < 5; i++) madera(i * 0.07, a, 180 + i * 40); monedas(0.3, 7, a); campana(784, 0.42, a, 0.8); campana(1175, 0.56, a, 0.7); },
  silbato: (a: AudioNode) => { tono(2100, 0, 0.14, 'sine', 0.14, a, 2500); tono(2100, 0.2, 0.3, 'sine', 0.14, a, 2600); },
  asamblea: (a: AudioNode) => { for (let i = 0; i < 6; i++) vocal(115 + Math.random() * 120, 'aoe'[i % 3], Math.random() * 0.2, 0.22, 0.12, a); madera(0.34, a, 200); },
  meta: (a: AudioNode) => { papel(0, a); campana(523, 0.1, a, 0.7); campana(659, 0.22, a, 0.7); },
  // momentos
  llamado: (a: AudioNode) => { cuerno(196, 0, 0.18, a); cuerno(262, 0.2, 0.55, a); tambor(0, 0.9, a); tambor(0.2, 0.9, a); },
  avistado: (a: AudioNode) => { cuerno(330, 0, 0.14, a, 0.8); cuerno(330, 0.18, 0.14, a, 0.8); cuerno(440, 0.36, 0.4, a, 0.8); },
  lleno: (a: AudioNode) => { campana(440, 0, a, 0.8); campana(330, 0.2, a, 0.8); },
  peligro: (a: AudioNode) => { for (const t of [0, 0.18, 0.75, 0.93]) tambor(t, 0.8, a); },
  quedaPoco: (a: AudioNode) => { for (let i = 0; i < 4; i++) campana(392, i * 0.45, a); },
  moneda: (a: AudioNode) => { monedas(0, 3, a); },
  /** Un golpe de ideas: trueno lejano, coro que sube y campana. */
  golpeIdea: (a: AudioNode) => { if (!real('gong', 0.9, 0, 2.2, 0.5, a)) tono(82, 0, 1.6, 'sine', 0.4, a, 41); soplo(0, 1.3, 0.35, 'lowpass', 320, 0.7, a, 90); [220, 277, 330, 440].forEach((f, i) => coro(f, 0.12 + i * 0.09, 1.3, 0.07, a, f * 1.02)); [880, 1109, 1319, 1760].forEach((f, i) => campana(f, 0.35 + i * 0.09, a)); },
  /** Palabras mágicas: arpegio de campanitas que sube y se deshace. */
  magia: (a: AudioNode) => { [659, 784, 988, 1175, 1319, 1568, 1976].forEach((f, i) => campana(f, i * 0.055, a)); soplo(0.1, 0.7, 0.08, 'highpass', 5200, 0.7, a, 9000); },
  /** Un logro: tres notas de corno y platillo chico. */
  logro: (a: AudioNode) => { [392, 494, 587].forEach((f, i) => cuerno(f, i * 0.13, i === 2 ? 0.7 : 0.16, a)); [1175, 1480, 1760].forEach((f, i) => campana(f, 0.4 + i * 0.07, a)); },
  suma: (a: AudioNode) => { [294, 370, 440].forEach((f) => coro(f, 0, 1.1, 0.09, a)); campana(880, 0.25, a); campana(1175, 0.42, a); },
  pierde: (a: AudioNode) => { coro(330, 0, 0.35, 0.12, a, 247); coro(247, 0.3, 0.7, 0.12, a, 185); },
  derrota: (a: AudioNode) => { [294, 262, 220, 175].forEach((f, i) => cuerno(f, i * 0.34, i === 3 ? 1.5 : 0.4, a)); tambor(1.02, 0.7, a); },
};
export function campana(f: number, en: number, a: AudioNode, k = 1) { if (real(f > 900 ? 'campanitas' : 'campanas', aMidi(f) + (f > 900 ? 12 : f < 420 ? 12 : 0), en, 1.6, 0.5 * k, a)) return; for (const [m, v, d] of [[1, 0.2, 0.7], [2.76, 0.07, 0.35], [5.4, 0.03, 0.18]]) tono(f * m, en, d, 'sine', v * k, a); }
export function cuerno(f: number, en: number, dur: number, a: AudioNode, k = 1) {
  const m = aMidi(f); if (real('corno', m > 66 ? m - 12 : m, en, dur + 0.12, 1.1 * k, a)) return;
  const t = ctx!.currentTime + en, o = ctx!.createOscillator(), o2 = ctx!.createOscillator(), b = ctx!.createBiquadFilter(), g = ctx!.createGain();
  o.type = o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 1.006; b.type = 'lowpass'; b.frequency.setValueAtTime(400, t); b.frequency.linearRampToValueAtTime(f * 4, t + 0.07); b.frequency.linearRampToValueAtTime(f * 2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13 * k, t + 0.04); g.gain.setValueAtTime(0.13 * k, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(b); o2.connect(b); b.connect(g).connect(a); for (const x of [o, o2]) { x.start(t); x.stop(t + dur + 0.05); }
}
function tambor(en: number, v: number, a: AudioNode) { if (real('tambor', vario(1), en, 0.9, 0.75 * v, a)) return; tono(vario(120), en, 0.32, 'sine', 0.55 * v, a, 48); soplo(en, 0.05, 0.12 * v, 'lowpass', 900, 0.5, a); }
export const play = (name: keyof typeof SOUNDS) => { if (suena()) SOUNDS[name](nivelado(name, busE)); };

// ---------- sonidos del mapa ----------
const MAPA: Record<string, [cada: number, hacer: (a: AudioNode) => void]> = {
  golpe: [0.05, (a) => { real('yunque', 1.5 + Math.random() * 0.7, 0, 0.16, 0.16, a); const f = vario(2300); tono(f, 0, 0.1, 'square', 0.035, a, f * 0.94); tono(f * 1.51, 0, 0.16, 'sine', 0.06, a); soplo(0, 0.05, 0.22, 'bandpass', 3400, 1.5, a); }],
  impacto: [0.06, (a) => { tono(vario(150), 0, 0.07, 'triangle', 0.2, a, 80); soplo(0, 0.05, 0.14, 'lowpass', 1500, 0.9, a); }],
  carga: [0.2, (a) => { real('yunque', 0.9, 0, 0.3, 0.3, a); tono(vario(90), 0, 0.22, 'triangle', 0.5, a, 45); soplo(0, 0.2, 0.3, 'lowpass', 700, 0.8, a); }],
  golpeEdificio: [0.07, (a) => { tono(vario(130), 0, 0.16, 'triangle', 0.32, a, 70); soplo(0, 0.09, 0.26, 'lowpass', 900, 0.8, a); }],
  flecha: [0.05, (a) => { soplo(0, 0.16, 0.16, 'bandpass', vario(2600), 3, a, 900); tono(vario(190), 0, 0.05, 'triangle', 0.16, a, 120); }],
  bala: [0.08, (a) => { tono(95, 0, 0.6, 'sine', 0.8, a, 32); soplo(0, 0.55, 0.6, 'lowpass', 1300, 0.6, a, 160); }],
  caida: [0.09, (a) => { tono(vario(200), 0, 0.2, 'sawtooth', 0.07, a, 95); soplo(0.12, 0.12, 0.16, 'lowpass', 500, 0.8, a); }],
  derrumbe: [0.3, (a) => { real('tambor', 0.6, 0, 1.2, 0.8, a); soplo(0, 1.5, 0.6, 'lowpass', 900, 0.6, a, 110); tono(70, 0, 0.9, 'sine', 0.5, a, 30); for (let i = 0; i < 6; i++) soplo(0.1 + Math.random() * 0.8, 0.09, 0.26, 'bandpass', 400 + Math.random() * 900, 1.5, a); }],
  tala: [0.11, (a) => { real('madera', 0.45 + Math.random() * 0.15, 0, 0.2, 0.3, a); tono(vario(310), 0, 0.06, 'triangle', 0.2, a, 180); soplo(0, 0.05, 0.16, 'bandpass', 1500, 1.4, a); }],
  mina: [0.12, (a) => { real('yunque', 1.25 + Math.random() * 0.4, 0, 0.2, 0.12, a); tono(vario(1750), 0, 0.09, 'sine', 0.09, a); soplo(0, 0.035, 0.16, 'highpass', 2800, 0.7, a); }],
  obra: [0.13, (a) => { real('madera', 0.7 + Math.random() * 0.3, 0, 0.2, 0.25, a); tono(vario(240), 0, 0.07, 'triangle', 0.18, a, 160); soplo(0, 0.03, 0.12, 'bandpass', 1200, 1.2, a); }],
  habla: [0.5, (a) => { const f = vario(125); for (let i = 0; i < 4; i++) vocal(f * (1 + Math.random() * 0.25), 'aeiou'[Math.floor(Math.random() * 5)], i * 0.15, 0.13, 0.3, a); }],
  suma: [0.2, (a) => SOUNDS.suma(a)],
  paso: [0.24, (a) => { for (const t of [0, 0.05, 0.09]) soplo(t + Math.random() * 0.02, 0.07, 0.13, 'lowpass', 420, 0.8, a); }],
  galope: [0.3, (a) => { for (const t of [0, 0.08, 0.16]) casco(t, a); }],
  rueda: [0.5, (a) => { tono(vario(95), 0, 0.3, 'sawtooth', 0.05, a, 120); soplo(0, 0.3, 0.1, 'bandpass', 700, 3, a); }],
  bocina: [0.5, (a) => { for (const [t, d] of [[0, 0.16], [0.24, 0.55]]) for (const f of [349, 440, 523]) { tono(f, t, d, 'sawtooth', 0.09, a, f * 0.99, 0.015); tono(f * 0.5, t, d, 'square', 0.03, a); } }],
  motor: [0.45, (a) => { for (let i = 0; i < 6; i++) { soplo(i * 0.075, 0.06, 0.22, 'lowpass', 260, 1.2, a); tono(vario(58), i * 0.075, 0.07, 'sawtooth', 0.17, a, 46); } }],
  cura: [0.4, (a) => { campana(vario(988), 0, a); }],
};

// ---------- voces, oficios y edificios ----------
const VOCAL: Record<string, [number, number]> = { a: [800, 1250], e: [480, 1900], i: [310, 2250], o: [500, 880], u: [340, 680] };
/** Una vocal cantada o dicha: un zumbido que pasa por las dos resonancias de la boca. Nadie dice palabras. */
export function vocal(f: number, v: string, en: number, dur: number, vol: number, a: AudioNode, hasta = f * 0.92) {
  const t = ctx!.currentTime + en, o = ctx!.createOscillator(), g = ctx!.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, dur * 0.3)); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const [i, F] of VOCAL[v].entries()) { const b = ctx!.createBiquadFilter(), n = ctx!.createGain(); b.type = 'bandpass'; b.frequency.value = F; b.Q.value = 7; n.gain.value = i ? 0.6 : 1.3; o.connect(b).connect(n).connect(g); }
  g.connect(a); o.start(t); o.stop(t + dur + 0.02);
}
export const coro = (f: number, en: number, dur: number, vol: number, a: AudioNode, hasta = f) => { for (const d of [0.994, 1, 1.007]) vocal(f * d, 'o', en, dur, vol * 1.6, a, hasta * d); };
const casco = (en: number, a: AudioNode) => { tono(vario(210), en, 0.05, 'triangle', 0.2, a, 110); soplo(en, 0.04, 0.12, 'bandpass', 900, 1.5, a); };
const yunque = (en: number, a: AudioNode) => { if (real('yunque', vario(1.05), en, 0.8, 0.4, a)) return; const f = vario(1650); tono(f, en, 0.5, 'sine', 0.13, a); tono(f * 1.48, en, 0.35, 'sine', 0.08, a); tono(f * 2.61, en, 0.2, 'sine', 0.05, a); soplo(en, 0.03, 0.2, 'highpass', 3000, 0.7, a); };
const acero = (en: number, a: AudioNode) => { const f = vario(2100); tono(f, en, 0.45, 'sine', 0.07, a, f * 1.02); tono(f * 1.53, en, 0.3, 'sine', 0.05, a); soplo(en, 0.18, 0.12, 'bandpass', 4200, 4, a, 6500); };
const madera = (en: number, a: AudioNode, f = 300) => { if (real('madera', vario(Math.min(1.3, Math.max(0.55, f / 320))), en, 0.3, 0.5, a)) return; tono(vario(f), en, 0.08, 'triangle', 0.3, a, f * 0.6); soplo(en, 0.03, 0.14, 'bandpass', 1300, 1.4, a); };
/** Una olla golpeada con una cuchara. */
const cacerola = (en: number, k: number, a: AudioNode) => { const f = vario(980); tono(f, en, 0.16, 'square', 0.05 * k, a, f * 0.97); tono(f * 2.43, en, 0.22, 'sine', 0.09 * k, a); tono(f * 3.9, en, 0.1, 'sine', 0.05 * k, a); soplo(en, 0.04, 0.2 * k, 'bandpass', 3200, 2, a, 2400); };
const monedas = (en: number, n: number, a: AudioNode) => { for (let i = 0; i < n; i++) { const f = 2900 + Math.random() * 1700; tono(f, en + i * 0.055, 0.16, 'sine', 0.07, a); tono(f * 1.62, en + i * 0.055, 0.09, 'sine', 0.03, a); } };
const papel = (en: number, a: AudioNode) => soplo(en, 0.2, 0.16, 'highpass', 2600, 0.6, a, 5200);
/** Contesta: al elegirla pregunta (sube) y con una orden asiente (baja). */
/** Si la unidad ya dice una frase, el murmullo sobra. */
let conPalabras = false;
function contesta(f: number, orden: boolean, en: number, a: AudioNode) {
  if (conPalabras) return;
  const p = vario(f);
  if (orden) { vocal(p * 1.12, 'a', en, 0.1, 0.3, a); vocal(p, 'a', en + 0.13, 0.17, 0.34, a, p * 0.8); } else vocal(p, Math.random() < 0.5 ? 'i' : 'e', en, 0.2, 0.32, a, p * 1.35);
}
const OFICIO: Record<string, (a: AudioNode, orden: boolean) => void> = {
  trabajador: (a, o) => { madera(0, a, 340); contesta(150, o, 0.07, a); },
  milicia: (a, o) => { acero(0, a); contesta(118, o, 0.08, a); },
  lancero: (a, o) => { madera(0, a, 170); madera(0.09, a, 150); contesta(108, o, 0.14, a); },
  tirador: (a, o) => { tono(vario(150), 0, 0.22, 'sawtooth', 0.06, a, 260); madera(0.18, a, 420); contesta(138, o, 0.22, a); },
  sanitario: (a, o) => { campana(1175, 0, a); contesta(205, o, 0.1, a); },
  maestro: (a, o) => { papel(0, a); contesta(132, o, 0.12, a); if (o) vocal(vario(120), 'o', 0.46, 0.2, 0.3, a); },
  jinete: (a, o) => { for (const t of [0, 0.08, 0.16]) casco(t, a); if (!o) relincho(0.2, a); },
  explorador: (a, o) => { for (const t of [0, 0.07, 0.14, 0.24, 0.31]) casco(t, a); if (o) return; contesta(165, o, 0.36, a); },
  ariete: (a) => { tono(80, 0, 0.45, 'sawtooth', 0.1, a, 115); madera(0.3, a, 120); },
  artilleria: (a) => { yunque(0, a); tono(70, 0.06, 0.3, 'sine', 0.4, a, 45); },
  caravana: (a) => { monedas(0, 3, a); casco(0.12, a); casco(0.24, a); },
  mercenario: (a, o) => { monedas(0, 2, a); acero(0.08, a); contesta(102, o, 0.18, a); },
  escolta: (a, o) => { for (const t of [0, 0.09, 0.18]) casco(t, a); acero(0.12, a); contesta(142, o, 0.28, a); },
  guardian: (a, o) => { yunque(0, a); contesta(88, o, 0.12, a); },
  prototipo: (a) => { soplo(0, 0.35, 0.22, 'highpass', 2200, 0.7, a, 900); for (let i = 0; i < 5; i++) madera(0.1 + i * 0.05, a, 380); },
  piquete: (a, o) => { madera(0, a, 210); for (const f of [112, 140, 171]) contesta(f, o, 0.08 + Math.random() * 0.05, a); },
  avanzada: (a, o) => { tambor(0, 0.6, a); tambor(0.09, 0.7, a); contesta(158, o, 0.16, a); },
  brigada: (a, o) => { madera(0, a, 120); yunque(0.1, a); contesta(114, o, 0.2, a); },
  zapador: (a, o) => { soplo(0, 0.16, 0.3, 'bandpass', 2600, 1.4, a, 900); madera(0.14, a, 130); contesta(118, o, 0.22, a); },
  abanderada: (a, o) => { soplo(0, 0.22, 0.3, 'bandpass', 700, 1, a, 2400); soplo(0.18, 0.18, 0.22, 'bandpass', 900, 1, a, 2200); contesta(208, o, 0.3, a); },
  agitador: (a, o) => { cuerno(233, 0, 0.14, a); contesta(176, o, 0.14, a); },
};
function relincho(en: number, a: AudioNode) { const t = ctx!.currentTime + en, o = ctx!.createOscillator(), l = ctx!.createOscillator(), lg = ctx!.createGain(), g = ctx!.createGain(), b = ctx!.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(700, t); o.frequency.linearRampToValueAtTime(980, t + 0.1); o.frequency.exponentialRampToValueAtTime(380, t + 0.55); l.frequency.value = 17; lg.gain.value = 70; l.connect(lg).connect(o.frequency); b.type = 'bandpass'; b.frequency.value = 1500; b.Q.value = 1; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55); o.connect(b).connect(g).connect(a); for (const x of [o, l]) { x.start(t); x.stop(t + 0.6); } }
const PIEDRA = (a: AudioNode) => { soplo(0, 0.14, 0.32, 'lowpass', 700, 0.8, a); tono(95, 0, 0.14, 'triangle', 0.3, a, 60); };
const EDIFICIO: Record<string, (a: AudioNode) => void> = {
  sede: (a) => { for (const [m, v, d] of [[1, 0.3, 1.6], [2.02, 0.14, 1.1], [2.98, 0.08, 0.7], [4.1, 0.04, 0.4]]) tono(196 * m, 0, d, 'sine', v, a); },
  vivienda: (a) => { madera(0, a, 230); madera(0.12, a, 230); },
  granja: (a) => { for (const t of [0, 0.16]) soplo(t, 0.15, 0.2, 'bandpass', 3200, 0.8, a, 1700); },
  deposito: (a) => { madera(0, a, 140); soplo(0.03, 0.15, 0.2, 'lowpass', 600, 0.7, a); },
  cuartel: (a) => { for (const [t, v] of [[0, 0.9], [0.14, 0.5], [0.21, 0.5], [0.3, 1]]) tambor(t, v, a); },
  torre: (a) => { cuerno(220, 0, 0.35, a); },
  taller: (a) => { yunque(0, a); yunque(0.2, a); },
  mercado: (a) => { monedas(0, 5, a); },
  hospital: (a) => { campana(1175, 0, a); campana(1480, 0.18, a); papel(0.3, a); },
  fundicion: (a) => { soplo(0, 0.6, 0.3, 'lowpass', 500, 0.8, a, 1100); yunque(0.22, a); yunque(0.42, a); },
  muralla: PIEDRA, puerta: (a) => { tono(90, 0, 0.35, 'sawtooth', 0.09, a, 130); PIEDRA(a); },
  manufactura: (a) => { soplo(0, 0.4, 0.22, 'highpass', 2200, 0.7, a, 900); yunque(0.18, a); },
  lonja: (a) => { cuerno(147, 0, 0.4, a); monedas(0.3, 3, a); },
  registro: (a) => { monedas(0, 2, a); papel(0.1, a); madera(0.32, a, 150); },
  laboratorio: (a) => { for (let i = 0; i < 6; i++) tono(300 + Math.random() * 500, i * 0.07, 0.09, 'sine', 0.2, a, 900 + Math.random() * 600); },
  comunal: (a) => { for (let i = 0; i < 5; i++) vocal(110 + Math.random() * 130, 'aeo'[i % 3], Math.random() * 0.25, 0.25, 0.14, a); },
  consejo: (a) => { madera(0, a, 200); madera(0.16, a, 200); madera(0.32, a, 170); },
  puesto: (a) => { tambor(0, 0.8, a); soplo(0.05, 0.5, 0.18, 'bandpass', 500, 0.8, a, 1200); },
  oficina: (a) => { papel(0, a); madera(0.22, a, 130); campana(1568, 0.34, a); },
  ateneo: (a) => { papel(0, a); papel(0.2, a); campana(659, 0.36, a); },
  tesoro: (a) => { monedas(0, 5, a); soplo(0.05, 0.5, 0.16, 'bandpass', 1100, 1.2, a, 500); madera(0.3, a, 150); madera(0.46, a, 130); },
  sindicato: (a) => { campana(392, 0, a); for (let i = 0; i < 5; i++) vocal(120 + Math.random() * 110, 'aoe'[i % 3], 0.12 + Math.random() * 0.25, 0.22, 0.1, a); },
  obrafinal: (a) => { tambor(0, 0.9, a); cuerno(196, 0.05, 0.3, a); cuerno(294, 0.3, 0.7, a); campana(587, 0.3, a, 0.7); },
};
const previoVoz = { t: 0 };
const espaciado = () => { const t = performance.now(); if (t - previoVoz.t < 130) return false; previoVoz.t = t; return true; };
/** La unidad contesta con el sonido de su oficio. */
export const voz = (tipo: string, orden: boolean, palabras = false) => { if (suena() && espaciado()) { conPalabras = palabras; try { (OFICIO[tipo] ?? SOUNDS.toque)(nivelado(tipo, busE), orden); } finally { conPalabras = false; } } };
/** Un efecto que acompaña a una frase, sin su murmullo. */
export const conVoz = (hacer: () => void, palabras: boolean) => { conPalabras = palabras; try { hacer(); } finally { conPalabras = false; } };
export const hayVoz = seOye;
export const edificioSuena = (tipo: string) => { if (suena() && espaciado()) (EDIFICIO[tipo] ?? SOUNDS.toque)(nivelado(`edificio ${tipo}`, busE)); };

const DORICA = [0, 2, 3, 5, 7, 9, 10];
const nota = (g: number) => 146.83 * 2 ** (Math.floor(g / 7) + DORICA[((g % 7) + 7) % 7] / 12);

// ---------- la melodía de cada facción (todas propias): [grado de la escala, cuánto dura] ----------
type Timbre = (f: number, en: number, dur: number, a: AudioNode) => void;
const clave_: Timbre = (f, en, _d, a) => { tono(f, en, 0.5, 'sawtooth', 0.07, a); tono(f * 2, en, 0.3, 'square', 0.025, a); };
const caja_: Timbre = (f, en, _d, a) => campana(f * 2, en, a);
const LEMA: Record<string, { paso: number; notas: [number, number][]; con: Timbre; ritmo?: number[] }> = {
  talleres: { paso: 0.17, con: caja_, notas: [[7, 1], [9, 1], [11, 1], [9, 1], [12, 1], [11, 1], [14, 3]] },
  liga: { paso: 0.2, con: (f, en, d, a) => cuerno(f, en, d, a), notas: [[4, 1.5], [7, 0.5], [7, 1], [9, 1.5], [8, 0.5], [7, 1], [11, 3]] },
  propiedad: { paso: 0.15, con: clave_, notas: [[11, 1], [10, 1], [11, 1], [9, 1], [7, 1], [8, 1], [9, 1], [7, 3]] },
  destruccion: { paso: 0.1, con: (f, en, d, a) => { tono(f, en, d + 0.1, 'square', 0.05, a); tono(f * 1.005, en, d + 0.1, 'sawtooth', 0.04, a); }, notas: [[4, 1], [7, 1], [9, 1], [11, 1], [8, 1], [11, 1], [13, 1], [15, 1], [14, 4]], ritmo: [0, 4, 8] },
  comuna: { paso: 0.26, con: (f, en, d, a) => coro(f, en, d, 0.13, a), notas: [[4, 1], [4, 1], [6, 1], [7, 2], [6, 1], [8, 1], [7, 3]] },
  vanguardia: { paso: 0.16, con: (f, en, d, a) => cuerno(f, en, d, a), notas: [[7, 1], [7, 1], [10, 2], [9, 1], [10, 1], [11, 4]], ritmo: [0, 1, 2, 4, 5, 6] },
  planificacion: { paso: 0.2, con: (f, en, d, a) => { tono(f, en, d * 0.9, 'triangle', 0.17, a); tono(f / 2, en, d * 0.9, 'sine', 0.14, a); }, notas: [[4, 1], [5, 1], [6, 1], [7, 1], [6, 1], [7, 1], [8, 1], [9, 1], [11, 3]], ritmo: [0, 2, 4, 6, 8] },
  demanda: { paso: 0.16, con: (f, en, d, a) => { tono(f, en, d + 0.1, 'triangle', 0.16, a); madera(en, a, 300); }, notas: [[4, 1], [6, 1], [8, 1], [9, 1], [8, 1], [6, 1], [8, 1], [11, 4]] },
  huelga: { paso: 0.14, con: (f, en, d, a) => coro(f, en, d, 0.14, a), notas: [[4, 3], [5, 1], [7, 2], [7, 2], [9, 3], [8, 1], [7, 5]], ritmo: [0, 4, 8] },
  hegemonia: { paso: 0.24, con: (f, en, d, a) => { vocal(f / 2, 'a', en, d * 1.05, 0.16, a, f / 2); tono(f, en, 0.7, 'triangle', 0.1, a); }, notas: [[7, 1], [8, 0.5], [9, 1.5], [6, 1], [7, 1], [4, 1], [7, 3]] },
};
function lemaEn(civ: string, a: AudioNode, en: number) {
  const L = LEMA[civ]; if (!L) return; let t = en;
  for (const [g, d] of L.notas) { L.con(nota(g) * (L.con === caja_ ? 1 : 2), t, d * L.paso, a); t += d * L.paso; }
  for (const i of L.ritmo ?? []) tambor(en + i * L.paso, 0.45, a);
}
/** Suena al empezar la partida, al cambiar de era y al ganar. */
export const lema = (civ: string, en = 0) => { if (suena()) lemaEn(civ, nivelado(`lema ${civ}`, busE), en); };

// ---------- el toque de cada facción ----------
/** Un golpe del toque: nota, momento, cuánto dura y qué tan fuerte. Cada facción tiene su instrumento. */
type Golpe = (f: number, en: number, dur: number, k: number, a: AudioNode) => void;
const TOQUE: Record<string, Golpe> = {
  // La campana del taller, con el yunque.
  talleres: (f, en, _d, k, a) => { yunque(en, a); campana(f * 2, en, a, 1.1 * k); },
  // El corno del barco, con su quinta.
  liga: (f, en, d, k, a) => { cuerno(f / 2, en, d * 1.1, a, 0.9 * k); cuerno(f * 0.75, en, d * 1.1, a, 0.6 * k); },
  // El llamador de la puerta y la campana de la tranquera.
  propiedad: (f, en, _d, k, a) => { madera(en, a, 190); madera(en + 0.07, a, 150); campana(f, en + 0.04, a, 1.2 * k); },
  // El silbato del vapor.
  destruccion: (f, en, d, k, a) => { for (const m of [2, 2.52]) tono(f * m * 0.94, en, d, 'triangle', 0.13 * k, a, f * m); soplo(en, d, 0.16 * k, 'bandpass', 3200, 1.2, a, 4200); },
  // La gente que llama, con el tambor.
  comuna: (f, en, d, k, a) => { coro(f / 2, en, d * 1.2, 0.24 * k, a); tambor(en, 0.6 * k, a); },
  // El clarín y la caja, apurados.
  vanguardia: (f, en, d, k, a) => { cuerno(f, en, d * 0.7, a, k); for (const t of [0, 0.06, 0.12]) if (!real('caja', 1, en + t, 0.2, 0.4 * k, a)) soplo(en + t, 0.05, 0.2 * k, 'bandpass', 1800, 1, a); },
  // La sirena del turno.
  planificacion: (f, en, d, k, a) => { tono(f * 0.75, en, d, 'triangle', 0.26 * k, a, f); tono(f * 0.375, en, d, 'sawtooth', 0.07 * k, a, f / 2); tambor(en, 0.5 * k, a); },
  // La campanilla de la escuela, y alguien que canta.
  demanda: (f, en, d, k, a) => { for (let i = 0; i < 4; i++) madera(en + i * 0.045, a, 260 + i * 60); campana(f * 1.5, en + 0.02, a, 0.9 * k); soplo(en, d, 0.12 * k, 'bandpass', 900, 1.4, a, 1500); },
  // Cacerolas y voces: así se avisa una huelga en la calle.
  huelga: (f, en, d, k, a) => { cacerola(en, k, a); cacerola(en + 0.09, 0.7 * k, a); coro(f / 2, en, d, 0.2 * k, a); },
  hegemonia: (f, en, d, k, a) => { for (const t of [0, 0.07]) campana(f * 3, en + t, a, 0.9 * k); vocal(f / 2, 'a', en, d, 0.2 * k, a, f / 2); },
};
/** El dibujo es el mismo para todas, así se entiende qué pasa; el instrumento dice de quién es. */
const DIBUJO: Record<'alarma' | 'era' | 'rival', [f: number, en: number, dur: number, k: number][]> = {
  alarma: [[330, 0, 0.2, 1], [330, 0.26, 0.2, 1], [440, 0.52, 0.42, 1]],
  era: [[294, 0, 0.26, 0.9], [370, 0.26, 0.26, 0.95], [440, 0.52, 0.26, 1], [587, 0.78, 0.9, 1]],
  rival: [[294, 0, 0.4, 0.6], [247, 0.42, 0.7, 0.6]],
};
const toqueEn = (civ: string, que: keyof typeof DIBUJO, a: AudioNode) => { for (const [f, en, d, k] of DIBUJO[que]) TOQUE[civ]?.(f, en, d, k, a); };
/** El toque de una facción: te atacan (la tuya), pasás de era (la tuya) o pasó el rival (la del rival, más lejos). */
export const toque = (civ: string, que: keyof typeof DIBUJO) => { if (suena()) toqueEn(civ, que, nivelado(`toque ${civ}`, busE)); };

const previo: Record<string, number> = {}; let juntas = 0;
/** Suena según la distancia y el costado de la pantalla en el que pasa. */
export function eventoSonoro(tipo: string, vol: number, pan: number) {
  const m = MAPA[tipo]; if (!m || !ctx || ctx.state !== 'running' || mudo || efectos <= 0) return;
  const t = ctx.currentTime; if (t - (previo[tipo] ?? 0) < m[0] || juntas > 14) return;
  previo[tipo] = t; juntas++; setTimeout(() => { juntas--; }, 350); let a: AudioNode = salida(vol * 0.8, pan, busE);
  // Lo que pasa lejos llega más opaco.
  if (vol < 0.6) { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 900 + vol * 7000; b.connect(a); a = b; }
  m[1](nivelado(`mapa ${tipo}`, a));
}

// ---------- ambiente ----------
let agua: GainNode | null = null, fuego: GainNode | null = null;
/** Cuánta agua hay a la vista, de 0 a 1. */
let alrededor = { agua: 0, monte: 0, granja: 0, fuego: 0, gente: 0 };
/** Lo que hay a la vista, de 0 a 1: se oye el río, el monte, el gallinero, el fuego, el pueblo. */
export function paisaje(que: typeof alrededor) {
  if (!ctx || !agua || !fuego) return; alrededor = que; const t = ctx.currentTime;
  agua.gain.setTargetAtTime(Math.min(1, que.agua) * 0.08, t, 0.6); fuego.gain.setTargetAtTime(Math.min(1, que.fuego) * 0.16, t, 0.5);
  if (!suena() || tension > 0) return;
  // Cada tanto, algo del lugar. Se llama cada 1,2 segundos.
  const pan = Math.random() * 1.4 - 0.7;
  if (Math.random() < que.granja * 0.12) gallina(pan);
  if (Math.random() < que.monte * 0.1) pajaro();
  if (Math.random() < que.gente * 0.07) { const a = salida(0.18, pan, busE); real('yunque', 0.6 + Math.random() * 0.4, 0, 0.3, 0.12, a); real('yunque', 0.6 + Math.random() * 0.4, 0.42, 0.3, 0.1, a); }
  if (que.fuego > 0) for (let i = 0; i < 3; i++) soplo(Math.random() * 1.1, 0.03, 0.1 * que.fuego, 'highpass', 1800, 0.8, salida(0.6, pan, busE));
}
function gallina(pan: number) { const a = salida(0.3, pan, busE), n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) vocal(vario(i === n - 1 ? 520 : 400), 'o', i * 0.17, i === n - 1 ? 0.22 : 0.08, 0.16, a, i === n - 1 ? 640 : 380); }
function ambiente() {
  // Viento: ruido grave que va y viene.
  const s = ctx!.createBufferSource(), b = ctx!.createBiquadFilter(), g = ctx!.createGain(), l = ctx!.createOscillator(), lg = ctx!.createGain();
  s.buffer = ruidoB; s.loop = true; b.type = 'bandpass'; b.frequency.value = 420; b.Q.value = 0.6; g.gain.value = 0.035; l.frequency.value = 0.09; lg.gain.value = 0.02;
  l.connect(lg).connect(g.gain); s.connect(b).connect(g).connect(busM); s.start(); l.start();
  // Agua: se oye cuando hay río o laguna a la vista.
  const w = ctx!.createBufferSource(), wb = ctx!.createBiquadFilter(), wl = ctx!.createOscillator(), wg = ctx!.createGain();
  w.buffer = ruidoB; w.loop = true; w.playbackRate.value = 0.7; wb.type = 'bandpass'; wb.frequency.value = 950; wb.Q.value = 0.9; wl.frequency.value = 0.31; wg.gain.value = 320; wl.connect(wg).connect(wb.frequency);
  agua = ctx!.createGain(); agua.gain.value = 0; w.connect(wb).connect(agua).connect(busE); w.start(); wl.start();
  // Fuego: un rumor grave cuando algo se quema a la vista.
  const q = ctx!.createBufferSource(), qb = ctx!.createBiquadFilter(); q.buffer = ruidoB; q.loop = true; q.playbackRate.value = 0.45; qb.type = 'lowpass'; qb.frequency.value = 480;
  fuego = ctx!.createGain(); fuego.gain.value = 0; q.connect(qb).connect(fuego).connect(busE); q.start();
}
/** Una oveja: vocal nasal que tiembla. */
export function balido(pan = 0, vol = 1) {
  if (!suena()) return; const a = salida(0.5 * vol, pan, busE), f = vario(430), n = 7;
  for (let i = 0; i < n; i++) vocal(f * (i % 2 ? 0.93 : 1.03) * (1 - i * 0.012), 'e', i * 0.075, 0.095, 0.3 * (1 - i / (n + 3)), a, f * 0.97);
}
function pajaro() {
  const a = salida(0.22, Math.random() * 1.4 - 0.7, busE), f = 2400 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) tono(f * (1 + Math.random() * 0.2), i * 0.13, 0.08, 'sine', 0.05, a, f * (0.8 + Math.random() * 0.5));
}

// ---------- la banda sonora ----------
export interface Escena_ {
  tema: string; era?: number; /** Volumen de la música en esta pantalla. */ suave?: number;
  /** Cómo viene la partida: cambia el arreglo sin cambiar el tema. */ momento?: Momento;
  /** Fin de la partida: el tema cierra con una marcha o con un lamento, y después queda en calma. */ cierre?: 'victoria' | 'derrota';
}
let pedido: Escena_ = { tema: 'menu', era: 2 }, sonando = '', pista: GainNode | null = null, mesa: Mesa | null = null, compas = 0, n = 0, tension = 0, habia = false, ahora: Momento = 'calma', cierre = '';
/** Cada pantalla o momento dice qué quiere oír; si cambia el tema, uno se funde en el otro. */
export function ambientar(e: Escena_) { if (e.tema !== pedido.tema) { pedido = e; void preparar(e.tema); } pedido = e; if (pista && ctx && e.tema === sonando) pista.gain.setTargetAtTime(e.suave ?? 1, ctx.currentTime, 0.4); }
/** Hay pelea: entran los tambores por un rato. */
export const musicaDeBatalla = () => { tension = 5; };
export const hayBatalla = () => tension > 0;
const URGENTE: Momento[] = ['batalla', 'final'];
function tocar() {
  if (!ctx || ctx.state !== 'running' || mudo || musica <= 0) { if (ctx) compas = ctx.currentTime + 0.25; return; }
  const t = ctx.currentTime, cierra = pedido.cierre ?? '';
  if (pedido.tema !== sonando || (cierra && cierra !== cierre)) {
    // Un instante para que se abran los instrumentos; si tardan, arranca con los sintetizados.
    if (CONJUNTOS[pedido.tema] && pistas.chelos && !afinado(pedido.tema) && t < espera + 1.5) { if (!espera) espera = t; } else {
      const vieja = pista; if (vieja) { vieja.gain.setTargetAtTime(0, t, 0.35); setTimeout(() => vieja.disconnect(), 2500); }
      sonando = pedido.tema; cierre = cierra; espera = 0; pista = ctx.createGain(); pista.gain.value = 0.0001; pista.gain.setTargetAtTime(pedido.suave ?? 1, t, 0.3);
      pista.connect(busM); const lejos = ctx.createGain(); lejos.gain.value = 0.35; pista.connect(lejos).connect(eco); mesa = null; ecoPista = lejos;
      n = 0; compas = t + 0.15; tension = 0; habia = false; ahora = pedido.momento ?? 'calma';
    }
  }
  const T = TEMAS[sonando]; if (!T || !pista) return;
  while (compas < t + 0.6) {
    const batalla = tension > 0; compas = Math.max(compas, t);
    if (afinado(sonando)) {
      if (!mesa) { mesa = armarMesa(ctx, indice, grabados, pista); if (ecoPista) ecoPista.gain.value = 0; }
      if (cierre && n < 5) { compas += cerrar(mesa, T, CONJUNTOS[sonando], n, cierre === 'victoria', compas); n++; continue; }
      if (cierre && n === 5) n = 8;
      const quiere: Momento = cierre ? 'calma' : pedido.momento === 'final' ? 'final' : batalla ? 'batalla' : pedido.momento ?? 'calma';
      // La pelea entra en el compás que viene; los demás cambios esperan a que termine la frase.
      if (quiere !== ahora && (URGENTE.includes(quiere) || n % 4 === 0)) {
        if (URGENTE.includes(quiere)) { golpe(mesa, 'timbal', compas, 1, n); golpe(mesa, 'gong', compas, 0.6, n); for (const g of [0, 7]) notaGrabada(mesa, 'corno', 45 + g, compas, 1.6, 0.8); n -= n % 4; }
        else golpe(mesa, 'platillo', compas, 0.5, n);
        ahora = quiere;
      }
      compas += orquestar(mesa, T, CONJUNTOS[sonando], n, ahora, compas);
      if (ahora === 'calma' && Math.random() < 0.16) pajaro();
    } else {
      // Al empezar la pelea, un llamado; al terminar, se vuelve a la calma desde el principio de la frase.
      if (batalla !== habia) { habia = batalla; if (batalla) SOUNDS.llamado(busE); n -= n % 4; }
      compas += tocarCompas(T, n, { era: pedido.era ?? 1, batalla }, compas - t, pista);
      if (!batalla && Math.random() < 0.16) pajaro();
    }
    tension--; n++;
  }
}
let espera = 0, ecoPista: GainNode | null = null;

// ---------- prueba: cada sonido se genera fuera de línea y se mide ----------
export async function medirSonidos() {
  const vivo = { ctx, busE, busM, ruidoB, eco, efectos, musica, mudo }, sale: { nombre: string; pico: number; rms: number; dura: number }[] = [];
  const todos: [string, (a: AudioNode) => void][] = [
    ...Object.entries(SOUNDS).map(([k, f]) => [k, f] as [string, (a: AudioNode) => void]), ...Object.entries(MAPA).map(([k, m]) => [`mapa ${k}`, m[1]] as [string, (a: AudioNode) => void]),
    ...Object.entries(OFICIO).flatMap(([k, f]) => [false, true].map((o) => [`${k} ${o ? 'ordena' : 'elige'}`, (a: AudioNode) => f(a, o)] as [string, (a: AudioNode) => void])),
    ...Object.entries(EDIFICIO).map(([k, f]) => [`edificio ${k}`, f] as [string, (a: AudioNode) => void]), ...Object.keys(LEMA).map((k) => [`lema ${k}`, (a: AudioNode) => lemaEn(k, a, 0)] as [string, (a: AudioNode) => void]),
    ...Object.keys(TOQUE).flatMap((k) => (Object.keys(DIBUJO) as (keyof typeof DIBUJO)[]).map((q) => [`toque ${k} ${q}`, (a: AudioNode) => toqueEn(k, q, a)] as [string, (a: AudioNode) => void]))];
  for (const [nombre, hacer] of todos) {
    const c = new OfflineAudioContext(1, 22050 * 3.5, 22050);
    ctx = c as unknown as AudioContext; efectos = 1; musica = 1; mudo = false;
    try { cadena(c); hacer(nivelado(nombre.replace(/ (elige|ordena|alarma|era|rival)$/, ''), busE)); } finally { ({ ctx, busE, busM, ruidoB, eco, efectos, musica, mudo } = vivo); }
    const d = (await c.startRendering()).getChannelData(0); let pico = 0, suma = 0, fin = 0;
    for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > pico) pico = x; suma += x * x; if (x > 0.004) fin = i; }
    sale.push({ nombre, pico: +pico.toFixed(3), rms: +Math.sqrt(suma / Math.max(1, fin)).toFixed(4), dura: +(fin / 22050).toFixed(2) });
  }
  return sale;
}
export const TIENEN_SONIDO = { unidades: Object.keys(OFICIO), edificios: Object.keys(EDIFICIO), facciones: Object.keys(LEMA), get temas() { return Object.keys(TEMAS); }, get acciones() { return Object.keys(SOUNDS); } };

/** Genera fuera de línea unos compases de un tema y los mide. */
export async function medirTema(nombre: string, compases = 8, batalla = false, era = 3, momento?: Momento) {
  const vivo = { ctx, busE, busM, ruidoB, eco, efectos, musica, mudo }, T = TEMAS[nombre], seg = (compases * T.compas * 30) / T.pulso + 2;
  if (momento) for (const k of quienes(nombre)) await abrir(k);
  const c = new OfflineAudioContext(1, Math.ceil(22050 * seg), 22050);
  ctx = c as unknown as AudioContext; efectos = 1; musica = 1; mudo = false;
  try { cadena(c); let t = 0; if (momento) { const m = armarMesa(c, indice, grabados, busM); for (let i = 0; i < compases; i++) t += orquestar(m, T, CONJUNTOS[nombre], i + 4, momento, t); } else for (let i = 0; i < compases; i++) t += tocarCompas(T, i + 4, { era, batalla }, t, busM); } finally { ({ ctx, busE, busM, ruidoB, eco, efectos, musica, mudo } = vivo); }
  const d = (await c.startRendering()).getChannelData(0); let pico = 0, suma = 0;
  for (const x of d) { const a = Math.abs(x); if (a > pico) pico = a; suma += a * a; }
  return { nombre, pico: +pico.toFixed(3), rms: +Math.sqrt(suma / d.length).toFixed(4), dura: +seg.toFixed(1) };
}

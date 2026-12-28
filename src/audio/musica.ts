/**
 * La banda sonora. Todas las melodías son propias y se tocan en el momento con instrumentos sintetizados.
 * Cada tema tiene dos frases de cuatro compases (A y B); la forma las alterna y va sumando instrumentos con las eras y la batalla.
 * Notación: "grado:corcheas" separados por espacios (sin ":" dura 2); "-" es silencio; 7 es la octava.
 */
import { campana, coro, cuerno, soplo, tono, vocal } from './audio';

export type Instrumento = 'laud' | 'flauta' | 'cuerdas' | 'cuerno' | 'coro' | 'campanas' | 'clave' | 'marimba' | 'organo' | 'sintetizador' | 'voz';
type Golpe = 'bombo' | 'redoblante' | 'pandero' | 'yunque' | 'palmas' | 'madera' | 'timbal';
export interface Tema {
  nombre: string;
  /** Nota base en Hz y escala. */
  base: number; escala: number[];
  /** Negras por minuto y corcheas por compás (8 = 4/4, 6 = 3/4 o 6/8). */
  pulso: number; compas: 6 | 8;
  canta: Instrumento; responde: Instrumento; acompaña: Instrumento;
  /** Acordes (grado de la fundamental), uno por compás. */
  acordesA: number[]; acordesB: number[];
  A: string[]; B: string[];
  /** Golpes: instrumento y en qué corcheas. */
  ritmo: [Golpe, number[]][];
  /** Suena a relato antiguo: pandero grande desde el principio y corno que dobla la segunda frase. */
  epico?: true;
}

const MAYOR = [0, 2, 4, 5, 7, 9, 11], MENOR = [0, 2, 3, 5, 7, 8, 10], DORICO = [0, 2, 3, 5, 7, 9, 10], MIXO = [0, 2, 4, 5, 7, 9, 10], LIDIO = [0, 2, 4, 6, 7, 9, 11];
const SOL = 196, LA = 220, DO = 261.63, RE = 146.83 * 2, MI = 164.81, FA = 174.61;

export const TEMAS: Record<string, Tema> = {
  // ---------- pantallas ----------
  menu: { nombre: 'El Valle sin rey', base: RE / 2, escala: DORICO, pulso: 84, compas: 8, canta: 'cuerno', responde: 'flauta', acompaña: 'laud',
    acordesA: [0, 6, 3, 0], acordesB: [2, 6, 3, 4],
    A: ['7:3 8:1 9:4', '8:2 6:2 8:4', '10:3 9:1 7:2 5:2', '7:6 -:2'],
    B: ['9:2 11:2 13:3 11:1', '13:2 12:2 10:4', '10:2 9:2 7:2 9:2', '11:4 8:4'],
    ritmo: [['timbal', [0]], ['bombo', [4]]], epico: true },
  historia: { nombre: 'Lo que se contaba de noche', base: LA / 2, escala: MENOR, pulso: 72, compas: 6, canta: 'flauta', responde: 'voz', acompaña: 'laud',
    acordesA: [0, 5, 3, 0], acordesB: [2, 6, 3, 4],
    A: ['7:3 9:3', '12:2 11:1 9:3', '10:2 9:1 7:3', '7:6'],
    B: ['9:3 11:3', '13:4 11:2', '12:2 10:1 9:3', '11:6'],
    ritmo: [] },
  armar: { nombre: 'Antes de salir', base: SOL / 2, escala: MIXO, pulso: 96, compas: 8, canta: 'laud', responde: 'flauta', acompaña: 'cuerdas',
    acordesA: [0, 3, 6, 0], acordesB: [3, 0, 6, 4],
    A: ['7 9 11:3 9:1', '10:3 9:1 7:4', '8 10 13:3 10:1', '11:4 9 7'],
    B: ['10 12 14 12', '11:3 9:1 7:4', '13 10 8 10', '11:6 -'],
    ritmo: [['pandero', [2, 6]], ['madera', [0, 4]]] },
  // ---------- facciones ----------
  talleres: { nombre: 'Turno de mañana', base: SOL, escala: MAYOR, pulso: 112, compas: 8, canta: 'marimba', responde: 'campanas', acompaña: 'laud',
    acordesA: [0, 3, 4, 0], acordesB: [5, 3, 1, 4],
    A: ['4:1 7:1 9:1 7:1 11 9', '10:1 9:1 7:1 9:1 10 12', '11:1 8:1 11:1 13:1 11 8', '9:1 7:1 4:1 7:1 7:4'],
    B: ['12 9:1 12:1 14 12', '10:3 12:1 10 7', '8:1 10:1 12:1 10:1 8 12', '11:2 13:2 11:4'],
    ritmo: [['bombo', [0, 4]], ['yunque', [2, 6]], ['madera', [1, 3, 5, 7]]] },
  liga: { nombre: 'Velas al puerto', base: RE / 2, escala: MIXO, pulso: 100, compas: 6, canta: 'flauta', responde: 'organo', acompaña: 'laud',
    acordesA: [0, 6, 0, 4], acordesB: [3, 0, 6, 0],
    A: ['4:1 7:2 7:1 9:2', '8:1 10:2 8:1 6:2', '7:1 9:2 11:1 9:2', '8:3 11:3'],
    B: ['10:2 10:1 12:2 10:1', '11:2 9:1 7:3', '8:2 10:1 8:1 6:2', '7:4 -:2'],
    ritmo: [['bombo', [0]], ['pandero', [2, 3, 5]]] },
  propiedad: { nombre: 'El jardín cercado', base: DO / 2, escala: MAYOR, pulso: 96, compas: 6, canta: 'clave', responde: 'cuerdas', acompaña: 'clave',
    acordesA: [0, 4, 5, 0], acordesB: [3, 0, 1, 4],
    A: ['11 9:1 10:1 11:2', '13:2 11:2 8:2', '12 11:1 10:1 9:2', '11:2 9:2 7:2'],
    B: ['10 12:1 10:1 14:2', '11 9:1 11:1 7:2', '8 10:1 12:1 10:2', '11:6'],
    ritmo: [['timbal', [0]], ['madera', [2, 4]]] },
  destruccion: { nombre: 'Todo lo nuevo', base: MI, escala: LIDIO, pulso: 126, compas: 8, canta: 'sintetizador', responde: 'marimba', acompaña: 'marimba',
    acordesA: [0, 1, 0, 4], acordesB: [2, 1, 3, 4],
    A: ['7:1 11:1 10:1 11:1 14:3 11:1', '8:1 12:1 10:1 12:1 15:3 12:1', '7:1 9:1 11:1 14:1 16 14', '15:2 13:1 11:1 11:4'],
    B: ['9:1 11:1 13:1 16:1 13:2 11:2', '12:1 10:1 8:1 10:1 12:4', '10:2 12:2 14:2 17:2', '15:3 11:1 -:4'],
    ritmo: [['bombo', [0, 3, 4]], ['redoblante', [2, 6]], ['madera', [1, 5, 7]]] },
  comuna: { nombre: 'Canto de cuadrilla', base: LA / 2, escala: MENOR, pulso: 84, compas: 8, canta: 'coro', responde: 'cuerno', acompaña: 'cuerdas',
    acordesA: [0, 3, 6, 0], acordesB: [2, 3, 4, 0],
    A: ['7:3 7:1 9:4', '10:3 10:1 9 7', '8:3 8:1 10:4', '9:2 8:2 7:4'],
    B: ['9 11 11:4', '10 12 12:2 10:2', '11:3 10:1 8 11', '7:6 -'],
    ritmo: [['bombo', [0, 4]], ['palmas', [6]], ['yunque', [2]]] },
  vanguardia: { nombre: 'Antorchas en el camino', base: MI, escala: MENOR, pulso: 118, compas: 8, canta: 'cuerno', responde: 'coro', acompaña: 'cuerdas',
    acordesA: [0, 0, 5, 6], acordesB: [3, 0, 5, 4],
    A: ['7:3 7:1 11:4', '11:1 11:1 12:2 11:2 9:2', '12:3 11:1 9 12', '13:4 10 13'],
    B: ['10:3 12:1 14:4', '11:2 9:2 7:2 11:2', '12:1 12:1 12:2 14:2 12:2', '11:6 -'],
    ritmo: [['bombo', [0, 4]], ['redoblante', [2, 3, 6, 7]], ['timbal', [0]]] },
  planificacion: { nombre: 'El plan de cuatro minutos', base: FA, escala: DORICO, pulso: 104, compas: 8, canta: 'organo', responde: 'cuerno', acompaña: 'marimba',
    acordesA: [0, 1, 2, 3], acordesB: [3, 4, 5, 4],
    A: ['7 8 9:4', '8 9 10:4', '9 10 11:4', '10:2 11:2 12:2 10:2'],
    B: ['12:3 10:1 12 14', '13:3 11:1 13 11', '14 12 9 12', '11:4 8:4'],
    ritmo: [['madera', [0, 2, 4, 6]], ['bombo', [0, 4]], ['redoblante', [7]]] },
  demanda: { nombre: 'La rueda gira', base: LA / 2, escala: MAYOR, pulso: 108, compas: 6, canta: 'organo', responde: 'marimba', acompaña: 'laud',
    acordesA: [0, 3, 1, 4], acordesB: [5, 3, 4, 0],
    A: ['4:1 6:1 8:1 9:1 8:1 6:1', '5:1 7:1 9:1 11:1 9:1 7:1', '6:1 8:1 10:1 11:2 10:1', '9:3 8:3'],
    B: ['11:2 9:1 11:2 13:1', '12:2 10:1 8:3', '9:1 10:1 11:1 8:2 6:1', '7:4 -:2'],
    ritmo: [['bombo', [0, 3]], ['madera', [1, 2, 4, 5]]] },
  huelga: { nombre: 'Brazos caídos', base: DO, escala: DORICO, pulso: 88, compas: 8, canta: 'coro', responde: 'voz', acompaña: 'cuerdas',
    acordesA: [0, 0, 3, 4], acordesB: [5, 3, 6, 4],
    A: ['4:3 5:1 7 7', '9:3 8:1 7:4', '6 7:1 8:1 9 6', '7:6 -'],
    B: ['11:3 11:1 10 9', '9:1 10:1 9 7:4', '8:3 9:1 8 6', '7:4 4:4'],
    ritmo: [['bombo', [0, 3, 4]], ['pandero', [2, 6]]] },
  hegemonia: { nombre: 'La escuela nocturna', base: RE / 2, escala: MENOR, pulso: 76, compas: 8, canta: 'voz', responde: 'flauta', acompaña: 'laud',
    acordesA: [0, 5, 2, 6], acordesB: [3, 0, 5, 4],
    A: ['11:3 9:1 7:4', '12:2 11:2 9:4', '9:3 11:1 13 11', '13:2 12:1 10:1 8:4'],
    B: ['10 12 14:3 12:1', '11:3 9:1 11:4', '12 14 12 9', '11:4 -:4'],
    ritmo: [['pandero', [4]], ['timbal', [0]]] },
};

/** Las notas de un compás: [corchea en la que entra, grado (null: silencio), cuántas corcheas dura]. */
export function leer(compas: string): [number, number | null, number][] {
  let t = 0;
  return compas.split(' ').map((s) => { const [g, d = '2'] = s.split(':'), en = t; t += +d; return [en, g === '-' ? null : +g, +d]; });
}

export const hz = (T: Tema, grado: number) => T.base * 2 ** (Math.floor(grado / 7) + T.escala[((grado % 7) + 7) % 7] / 12);

function tocarNota(i: Instrumento, f: number, en: number, dur: number, v: number, a: AudioNode) {
  switch (i) {
    case 'laud': tono(f, en, Math.min(1.4, dur + 0.5), 'triangle', 0.16 * v, a, f, 0.005); tono(f * 2.003, en, dur * 0.6 + 0.1, 'sine', 0.05 * v, a); soplo(en, 0.02, 0.05 * v, 'bandpass', 2600, 1, a); break;
    case 'clave': tono(f, en, 0.55, 'sawtooth', 0.055 * v, a, f, 0.003); tono(f * 2, en, 0.35, 'square', 0.022 * v, a); tono(f * 3, en, 0.15, 'sine', 0.02 * v, a); break;
    case 'flauta': tono(f * 2, en, dur + 0.08, 'sine', 0.13 * v, a, f * 2.004, 0.05); tono(f * 4, en, dur * 0.7, 'sine', 0.014 * v, a, f * 4, 0.07); soplo(en, Math.min(0.12, dur), 0.035 * v, 'bandpass', f * 4, 3, a); break;
    case 'cuerdas': for (const k of [0.996, 1, 1.005]) tono(f * k, en, dur * 1.15, 'sawtooth', 0.022 * v, a, f * k, Math.min(0.35, dur * 0.35)); break;
    case 'cuerno': cuerno(f, en, Math.max(0.18, dur * 0.95), a, v * 0.85); break;
    case 'coro': coro(f, en, dur * 1.05, 0.075 * v, a); tono(f / 2, en, dur, 'sine', 0.06 * v, a, f / 2, 0.08); break;
    case 'voz': vocal(f, 'a', en, dur * 1.05, 0.17 * v, a, f); tono(f * 2, en, Math.min(0.9, dur), 'triangle', 0.045 * v, a); break;
    case 'campanas': campana(f * 2, en, a, v * 0.7); break;
    case 'marimba': tono(f * 2, en, 0.32, 'sine', 0.19 * v, a, f * 2, 0.003); tono(f * 8, en, 0.06, 'sine', 0.04 * v, a); break;
    case 'organo': for (const [m, k] of [[1, 0.09], [2, 0.05], [3, 0.025], [4, 0.015]]) tono(f * m, en, dur * 0.98, 'sine', k * v, a, f * m, 0.03); break;
    case 'sintetizador': tono(f * 2, en, dur + 0.06, 'square', 0.035 * v, a); tono(f * 2.008, en, dur + 0.06, 'sawtooth', 0.03 * v, a); break;
  }
}

function golpe(g: Golpe, en: number, v: number, a: AudioNode) {
  switch (g) {
    case 'bombo': tono(110, en, 0.24, 'sine', 0.34 * v, a, 46); break;
    case 'timbal': tono(98, en, 0.7, 'sine', 0.26 * v, a, 82); soplo(en, 0.08, 0.06 * v, 'lowpass', 600, 0.7, a); break;
    case 'redoblante': soplo(en, 0.11, 0.13 * v, 'highpass', 1800, 0.7, a); tono(190, en, 0.07, 'triangle', 0.08 * v, a, 130); break;
    case 'pandero': soplo(en, 0.07, 0.085 * v, 'highpass', 5200, 1, a); tono(5200, en, 0.09, 'square', 0.006 * v, a); break;
    case 'yunque': tono(1660, en, 0.3, 'sine', 0.035 * v, a); tono(2460, en, 0.2, 'sine', 0.022 * v, a); break;
    case 'palmas': for (const d of [0, 0.014]) soplo(en + d, 0.05, 0.12 * v, 'bandpass', 1500, 1.2, a); break;
    case 'madera': tono(620, en, 0.05, 'triangle', 0.075 * v, a, 420); break;
  }
}

/** La forma del tema: cuatro compases por parte; vuelve a empezar al terminar. */
export const FORMA = ['intro', 'A', 'A2', 'B', 'A', 'puente', 'B2', 'A2'] as const;

export interface Capas { /** 1 a 4: cuántos instrumentos suenan. */ era: number; batalla: boolean }

/** Agenda un compás del tema a `en` segundos de ahora y devuelve cuánto dura. */
export function tocarCompas(T: Tema, n: number, c: Capas, en: number, a: AudioNode): number {
  const parte = FORMA[Math.floor(n / 4) % FORMA.length], q = n % 4, corchea = 30 / (T.pulso * (c.batalla ? 1.16 : 1)), largo = T.compas * corchea;
  const enB = parte === 'B' || parte === 'B2' || parte === 'puente', acorde = (enB ? T.acordesB : T.acordesA)[q], frase = (enB ? T.B : T.A)[q];
  const calma = !c.batalla && (parte === 'intro' || parte === 'puente');

  // La melodía. La segunda vuelta la toma otro instrumento, o suena doblada.
  if (parte !== 'intro' && (parte !== 'puente' || c.batalla)) {
    const quien = c.batalla ? 'cuerno' : parte === 'A2' || parte === 'B2' ? T.responde : T.canta;
    for (const [e, g, d] of leer(frase)) if (g !== null) {
      tocarNota(quien, hz(T, g), en + e * corchea, d * corchea, 1, a);
      if (c.era >= 4 && (parte === 'B' || parte === 'B2')) tocarNota(T.canta, hz(T, g - 2), en + e * corchea, d * corchea, 0.45, a);
    }
  }

  // El acompañamiento: arpegio del acorde.
  const paso = T.compas === 6 ? [0, 2, 4, 7, 4, 2] : parte === 'B' || parte === 'B2' ? [0, 4, 7, 4, 2, 4, 7, 4] : [0, 2, 4, 7, 4, 2, 4, 2];
  const flojo = T.acompaña === 'cuerdas';
  if (flojo) for (const d of [0, 2, 4]) tocarNota('cuerdas', hz(T, acorde + d), en, largo, 0.9, a);
  else paso.forEach((d, i) => { if (!calma || i % 2 === 0) tocarNota(T.acompaña, hz(T, acorde + d), en + i * corchea, corchea * 1.6, 0.55, a); });

  // Desde la segunda era, bajo y percusión; en la tercera, cuerdas por detrás; en la cuarta, la melodía va doblada.
  if (c.era >= 2 || c.batalla) {
    for (const [e, g] of T.compas === 6 ? [[0, 0]] : [[0, 0], [4, 4]]) { const f = hz(T, acorde + g - 7); tono(f, en + e * corchea, corchea * 3.4, 'triangle', 0.14, a, f, 0.02); }
    if (!calma) for (const [g, cuando] of T.ritmo) for (const e of cuando) golpe(g, en + e * corchea, 0.8, a);
  }
  if (c.era >= 3 && !flojo && !calma) for (const d of [0, 4]) tocarNota('cuerdas', hz(T, acorde + d), en, largo, 0.7, a);

  // En batalla: tambores de guerra, ostinato grave y redoble al final de cada frase.
  if (c.batalla) {
    for (const e of T.compas === 6 ? [0, 1, 3, 4] : [0, 1, 3, 4, 6]) golpe('bombo', en + e * corchea, e % 4 === 0 ? 1.1 : 0.6, a);
    for (let i = 0; i < T.compas; i++) tono(hz(T, acorde - 7 + (i % 3 === 2 ? 4 : 0)), en + i * corchea, corchea * 0.7, 'sawtooth', 0.045, a);
    if (q === 3) for (let i = 0; i < 6; i++) golpe('redoblante', en + (T.compas - 3 + i * 0.5) * corchea, 0.5 + i * 0.12, a);
  }
  return largo;
}

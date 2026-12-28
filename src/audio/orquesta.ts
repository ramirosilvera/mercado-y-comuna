/** El arreglo: toma un tema (melodía, acordes, ritmo) y lo orquesta compás por compás según el momento de la partida. */
import { type Mesa, alcance, golpe, nota } from './instrumentos';
import { type Tema, leer } from './musica';

export type Momento = 'calma' | 'prospera' | 'acecho' | 'batalla' | 'ganando' | 'perdiendo' | 'final';
export interface Conjunto { canta: string; responde: string; contra: string; pulsa: string; bajo: string; percusion: string }

/** Quién toca cada tema. */
const C = (canta: string, responde: string, contra: string, pulsa: string, bajo: string, percusion: string): Conjunto => ({ canta, responde, contra, pulsa, bajo, percusion });
export const CONJUNTOS: Record<string, Conjunto> = {
  menu: C('oboe', 'flauta', 'corno', 'arpa', 'contrabajo', 'pandero'), historia: C('tenor', 'violin', 'chelos', 'laud', 'contrabajo', 'pandero'), armar: C('salterio', 'flauta', 'fagot', 'laud', 'pizz', 'pandero'),
  talleres: C('salterio', 'oboe', 'fagot', 'clave', 'pizz', 'yunque'), liga: C('flauta', 'violin', 'corno', 'arpa', 'contrabajo', 'pandero'), propiedad: C('clave', 'violin', 'chelos', 'arpa', 'pizz', 'madera'),
  destruccion: C('violin', 'salterio', 'trombon', 'clave', 'cortograve', 'darbuka'), comuna: C('corno', 'violas', 'chelos', 'laud', 'contrabajo', 'palmas'), vanguardia: C('trompeta', 'corno', 'trombon', 'laud', 'cortograve', 'caja'),
  planificacion: C('organo', 'fagot', 'corno', 'clave', 'pizz', 'madera'), hegemonia: C('violin', 'tenor', 'chelos', 'laud', 'contrabajo', 'cascabel'),
  demanda: C('oboe', 'flautin', 'fagot', 'arpa', 'pizz', 'madera'), huelga: C('violas', 'tenor', 'corno', 'laud', 'cortograve', 'palmas'),
};
/** Lo que puede entrar en cualquier tema cuando cambia el momento. */
export const SIEMPRE = ['chelos', 'violas', 'violines', 'cortograve', 'corto', 'corno', 'trombon', 'trompeta', 'timbal', 'tambor', 'marco', 'caja', 'platillo', 'gong'];

/** Qué cambia en cada momento: velocidad, cuánto se llena y qué familias entran. */
const MOMENTO: Record<Momento, { pulso: number; percusion: number; metales: number; nervio: number; oscuro: boolean; pulsa: boolean }> = {
  calma: { pulso: 1, percusion: 0, metales: 0, nervio: 0, oscuro: false, pulsa: true },
  prospera: { pulso: 1.05, percusion: 0.65, metales: 0.35, nervio: 0, oscuro: false, pulsa: true },
  acecho: { pulso: 0.94, percusion: 0.3, metales: 0, nervio: 0.5, oscuro: true, pulsa: false },
  batalla: { pulso: 1.22, percusion: 1, metales: 0.8, nervio: 1, oscuro: true, pulsa: false },
  ganando: { pulso: 1.1, percusion: 0.9, metales: 1, nervio: 0.4, oscuro: false, pulsa: true },
  perdiendo: { pulso: 0.88, percusion: 0.25, metales: 0.2, nervio: 0.2, oscuro: true, pulsa: true },
  final: { pulso: 1.3, percusion: 0.92, metales: 0.66, nervio: 1, oscuro: true, pulsa: true },
};

/** Doce partes de cuatro compases. En cada una cantan otros y la textura cambia, para que no se note la vuelta. */
const PARTES = [
  { frase: 'A', canta: 'nadie', textura: 'arpegio', contra: false },
  { frase: 'A', canta: 'canta', textura: 'arpegio', contra: false },
  { frase: 'A', canta: 'responde', textura: 'arpegio', contra: true },
  { frase: 'B', canta: 'canta', textura: 'rasgueo', contra: true },
  { frase: 'A', canta: 'juntos', textura: 'arpegio', contra: true },
  { frase: 'B', canta: 'nadie', textura: 'solo', contra: true },
  { frase: 'A', canta: 'contra', textura: 'solo', contra: false },
  { frase: 'B', canta: 'responde', textura: 'ola', contra: true },
  { frase: 'A', canta: 'canta', textura: 'rasgueo', contra: true },
  { frase: 'B', canta: 'juntos', textura: 'ola', contra: true },
  { frase: 'A', canta: 'juntos', textura: 'rasgueo', contra: true },
  { frase: 'A', canta: 'responde', textura: 'solo', contra: false },
] as const;
export const COMPASES = PARTES.length * 4;

const azar = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Agenda el compás `n` a la hora `en` y devuelve cuánto dura. */
export function orquestar(m: Mesa, T: Tema, C: Conjunto, n: number, momento: Momento, en: number): number {
  const M = MOMENTO[momento], parte = PARTES[Math.floor(n / 4) % PARTES.length], q = n % 4, c = 30 / (T.pulso * M.pulso), largo = T.compas * c, enB = parte.frase === 'B';
  const acordes = enB ? T.acordesB : T.acordesA, acorde = acordes[q], sigue = q < 3 ? acordes[q + 1] : (PARTES[(Math.floor(n / 4) + 1) % PARTES.length].frase === 'B' ? T.acordesB : T.acordesA)[0];
  const base = 69 + 12 * Math.log2(T.base / 440), midi = (g: number) => {
    let s = T.escala[((g % 7) + 7) % 7]; if (M.oscuro && T.escala[2] === 4) s -= [2, 5, 6].includes(((g % 7) + 7) % 7) && s > 3 ? 1 : 0; // en los momentos oscuros un tema mayor se vuelve menor
    return base + 12 * Math.floor(g / 7) + s;
  };
  /** Corre la nota por octavas hasta que quede cómoda para quien la toca. */
  const acomodar = (quien: string, p: number, centro?: number) => { const [a, b] = alcance(m, quien), z = centro ?? (a + b) / 2; let x = p; while (x < a || z - x > 6.5) x += 12; while (x > b || x - z > 6.5) x -= 12; return x < a ? x + 12 : x; };
  const cuando = (e: number, k = 1) => en + e * c + (azar(n * 31 + e * 7 + k) - 0.5) * 0.014 + 0.01, arco = [0.82, 0.92, 1, 0.86][q];
  const melodia = leer((enB ? T.B : T.A)[q]), guerra = momento === 'batalla' || momento === 'final';

  // ---- la melodía: entera, en su octava, con ligado; al repetir se adorna ----
  const cantar = (quien: string, fuerza: number, corre = 0, adorno = false) => {
    const gs = melodia.filter((x) => x[1] !== null).map((x) => midi(x[1]!)), medio = gs.length ? gs.reduce((a, b) => a + b, 0) / gs.length : 0, salto = acomodar(quien, Math.round(medio)) - Math.round(medio);
    for (const [i, [e, g, d]] of melodia.entries()) {
      if (g === null) continue; const p = midi(g + corre) + salto, f = fuerza * arco * (e === 0 ? 1.05 : 0.94) * (d >= 3 ? 1.04 : 1);
      if (adorno && d >= 3 && azar(n * 13 + i) > 0.35) { nota(m, quien, midi(g + corre + 1) + salto, cuando(e, 2) - 0.05, 0.07, f * 0.6); }
      nota(m, quien, p, cuando(e, 2), d * c * 1.02, f, d >= 3 ? 0.04 : 0.012);
    }
  };
  if (guerra) { cantar(C.contra === 'corno' ? 'corno' : 'trombon', 0.95); if (enB || momento === 'final') cantar('trompeta', 0.75); if (q % 2 === 1) cantar('violines', 0.6, 2); }
  else if (momento === 'acecho') { if (parte.canta !== 'nadie' && q !== 1) cantar(C.contra, 0.55); }
  else if (parte.canta === 'canta') cantar(C.canta, 0.9, 0, n >= 16);
  else if (parte.canta === 'responde') cantar(C.responde, 0.85, 0, true);
  else if (parte.canta === 'contra') cantar(C.contra, 0.85);
  else if (parte.canta === 'juntos') { cantar(C.canta, 0.85, 0, true); cantar('violines', 0.5); cantar(C.responde, 0.4, 2); }
  if (momento === 'ganando' && parte.canta !== 'nadie') { cantar('corno', 0.6); if (enB) cantar('trompeta', 0.5); }

  // ---- aire de relato antiguo: el pandero marca como un paso y el corno llama desde lejos ----
  if (T.epico && momento === 'calma') {
    const v = n < 4 ? 0.5 : 0.7; for (const [e, f] of n % 2 ? [[0, 1], [3, 0.5], [4, 0.8], [6, 0.55], [7, 0.4]] : [[0, 1], [3, 0.55], [4, 0.8]]) golpe(m, 'marco', cuando(e, 20), f * v, n * 5 + e * 3);
    if (q === 0) golpe(m, 'timbal', cuando(0, 21), 0.5 * v, n); if (enB) cantar('corno', 0.5); if (q === 3 && parte.canta === 'juntos') golpe(m, 'platillo', cuando(4, 22), 0.3, n);
  }

  // ---- contracanto: se mueve cuando la melodía descansa y va para el lado contrario ----
  if (parte.contra && !guerra && momento !== 'acecho') {
    const sube = (melodia.find((x) => x[1] !== null)?.[1] ?? 0) <= ([...melodia].reverse().find((x) => x[1] !== null)?.[1] ?? 0), pasos = sube ? [4, 2, 1] : [0, 2, 4], mitad = T.compas / 2, quien = C.contra;
    nota(m, quien, acomodar(quien, midi(acorde + pasos[0])), cuando(mitad / 2, 3), mitad * c, 0.5 * arco, 0.08);
    nota(m, quien, acomodar(quien, midi(acorde + pasos[1])), cuando(mitad * 1.5, 3), mitad * 0.5 * c, 0.5 * arco, 0.05);
    if (azar(n * 5) > 0.5) nota(m, quien, acomodar(quien, midi(acorde + pasos[2])), cuando(T.compas - 1, 3), c, 0.42, 0.03);
  }

  // ---- cuerdas largas: cada voz va a la nota del acorde que le queda más cerca ----
  const lleno = momento === 'calma' ? (parte.textura === 'solo' ? 0.32 : 0.5) : momento === 'perdiendo' ? 0.6 : 0.62;
  if (!(momento === 'calma' && Math.floor(n / 4) % PARTES.length === 0 && q < 2)) for (const [quien, centro, v] of [['chelos', 50, 0.6], ['violas', 60, 0.7], ['violines', 69, parte.canta === 'juntos' ? 0 : 0.65]] as const) {
    if (!v) continue; let mejor = 0, dist = 99; for (const g of [0, 2, 4]) { const p = acomodar(quien, midi(acorde + g), centro), w = Math.abs(p - centro) + (quien === 'chelos' && g ? 3 : 0) + (quien === 'violas' && g !== 2 ? 1.5 : 0); if (w < dist) { dist = w; mejor = p; } }
    nota(m, quien, mejor, en, largo * 1.04, lleno * v * arco, momento === 'acecho' ? 0.5 : 0.22);
  }

  // ---- cuerda pulsada: tres dibujos distintos que se alternan ----
  if (M.pulsa) {
    const f = 0.62 * (parte.textura === 'solo' ? 1.1 : 1), t = T.compas, toca = (g: number, e: number, k: number, d = 2.5) => nota(m, C.pulsa, acomodar(C.pulsa, midi(acorde + g), 57 + g * 1.6), cuando(e, 5 + g), d * c, f * k);
    if (parte.textura === 'arpegio') (t === 6 ? [0, 2, 4, 7, 4, 2] : n % 2 ? [0, 4, 7, 9, 7, 4, 2, 4] : [0, 2, 4, 7, 9, 7, 4, 2]).forEach((g, e) => toca(g, e, e === 0 ? 1.1 : e % 2 ? 0.62 : 0.8));
    else if (parte.textura === 'rasgueo') for (const e of t === 6 ? [0, 2, 3, 5] : [0, 3, 4, 6, 7]) [0, 2, 4, 7].forEach((g, i) => nota(m, C.pulsa, acomodar(C.pulsa, midi(acorde + g), 55 + i * 4), cuando(e, 6) + i * 0.014, 1.6 * c, f * (e === 0 ? 0.75 : 0.5)));
    else if (parte.textura === 'ola') { const ida = [0, 2, 4, 7, 9, 11, 9, 7, 4, 2, 4, 7, 9, 7, 4, 2]; for (let i = 0; i < t * 2; i++) toca(ida[i % 16], i / 2, 0.42 + 0.22 * Math.sin((i / t / 2) * Math.PI), 1.6); }
    else for (const [g, e] of t === 6 ? [[0, 0], [4, 2], [7, 4]] : [[0, 0], [4, 2], [7, 4], [9, 6]]) toca(g, e, 0.8, 3.5);
  }

  // ---- bajo: camina hacia el acorde que viene ----
  const grave = (g: number, e: number, d: number, k: number) => { const q2 = guerra ? 'cortograve' : C.bajo; nota(m, q2, acomodar(q2, midi(acorde + g), 41), cuando(e, 9), d * c, k); };
  if (parte.textura !== 'solo' || momento !== 'calma') {
    grave(0, 0, T.compas / 2, 0.85); if (momento !== 'acecho') { grave(4, T.compas / 2, T.compas / 4, 0.62); if (momento !== 'calma' || q === 3) grave(sigue - acorde + (sigue > acorde ? -1 : 1), T.compas - 1, 1, 0.6); }
  }

  // ---- los nervios: cuerdas cortas que empujan ----
  if (M.nervio) for (let e = 0; e < T.compas; e += guerra ? 0.5 : 1) {
    const fuerte = T.compas === 6 ? e % 3 === 0 : e === 0 || e === 3 || e === 6, k = M.nervio * (fuerte ? 0.85 : 0.42);
    nota(m, 'cortograve', acomodar('cortograve', midi(acorde + (e % 3 === 2 ? 4 : 0)), 45), cuando(e, 11), c * 0.6, k * 0.8);
    if (guerra && (enB || q > 1)) nota(m, 'corto', acomodar('corto', midi(acorde + [0, 2, 4, 2][Math.floor(e * 2) % 4]), 69), cuando(e, 12), c * 0.5, k * 0.7);
  }
  if (M.metales && !guerra && q === 0 && enB) for (const g of [0, 4]) nota(m, 'trombon', acomodar('trombon', midi(acorde + g), 50), en, largo * 1.5, 0.45 * M.metales, 0.15);
  if (guerra && q === 0) for (const g of [0, 4]) nota(m, 'trombon', acomodar('trombon', midi(acorde + g), 46), en, c * 2.4, 0.75, 0.02);

  // ---- percusión: matices, variantes y un remate al cerrar la frase ----
  if (M.percusion) {
    const k = M.percusion, P = (quien: string, e: number, f: number) => golpe(m, quien, cuando(e, 20), f * k * (0.9 + azar(n * 3 + e) * 0.2), n * 5 + e * 3);
    if (momento === 'acecho' || momento === 'perdiendo') { P('timbal', 0, 0.8); if (q % 2) { P('marco', T.compas - 2, 0.6); P('marco', T.compas - 1, 0.8); } }
    else {
      for (const e of T.compas === 6 ? [0, 3] : [0, 4]) P('tambor', e, e ? 0.7 : 0.95);
      for (const e of T.compas === 6 ? [0, 2, 3, 5] : [0, 1.5, 3, 4, 6, 7]) P('marco', e, e % 4 === 0 ? 0.9 : 0.5);
      for (const e of T.compas === 6 ? [1, 2, 4, 5] : [1, 2, 3, 5, 6, 7]) P(C.percusion, e, e % 2 ? 0.45 : 0.75);
      if (guerra) { for (let e = 0; e < T.compas; e += 0.5) P('caja', e, e % 2 === 0 ? 0.65 : 0.3); P('timbal', 0, 1); P('timbal', T.compas - 2, 0.7); }
      if (q === 3) { for (let i = 0; i < 4; i++) P(guerra ? 'timbal' : 'marco', T.compas - 2 + i * 0.5, 0.45 + i * 0.16); if (enB) P('platillo', T.compas - 4, 0.55); }
    }
  }
  return largo;
}

/** El final de la partida: cuatro compases del tema, en marcha o en lamento, y un acorde largo que lo cierra. */
export function cerrar(m: Mesa, T: Tema, C: Conjunto, n: number, gano: boolean, en: number): number {
  if (n < 4) return orquestar(m, T, C, 16 + n, gano ? 'ganando' : 'perdiendo', en);
  const base = 69 + 12 * Math.log2(T.base / 440), tercera = gano ? 4 : 3, en8 = (p: number, z: number) => { let x = p; while (z - x > 6) x += 12; while (x - z > 6) x -= 12; return x; };
  for (const [quien, g, z, f] of [['chelos', 0, 43, 0.8], ['violas', tercera, 58, 0.7], ['violines', 7, 67, 0.7], ['corno', 0, 53, 0.8], ...(gano ? [['trombon', 7, 48, 0.7], ['trompeta', tercera, 70, 0.6], ['violines', 0, 76, 0.6]] : [])] as [string, number, number, number][]) nota(m, quien, en8(base + g, z), en, 3, f, gano ? 0.02 : 0.25);
  golpe(m, 'timbal', en, gano ? 1 : 0.6, 1); if (gano) { golpe(m, 'platillo', en, 0.8, 0); golpe(m, 'gong', en, 0.5, 1); }
  return 4.2;
}

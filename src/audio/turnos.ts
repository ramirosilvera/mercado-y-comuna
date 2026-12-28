/** Quién habla y cuándo: una voz a la vez, sin repetirse ni cansar. Solo decide; el sonido lo pone audio.ts. */
import datos from '../../data/voces.json';
import facciones from '../../data/voces-facciones.json';
import tropas from '../../data/voces-tropas.json';
import { DICHOS } from '../campana';

/** `fondo`: solo si nadie está hablando (una unidad nueva que saluda). `consejo`: Elvira o Anselmo; un aviso los corta. */
export type Nivel = 'aviso' | 'unidad' | 'fondo' | 'consejo';
type Frases = Record<string, [quien: string, texto: string]>;
/** `comuna.trabajador-elige-1`: lo que dice cada facción, con su voz. Las del trabajador que no son propias usan el texto común.
 *  `comuna.lancero-elige-1`: lo que dice cada tropa básica de esa facción; el asterisco es a coro. */
export const PROPIAS = Object.fromEntries(Object.entries(facciones.frases as unknown as Record<string, Frases>).flatMap(([c, l]) => {
  const comunes = Object.entries(datos.frases as unknown as Frases).filter(([k]) => k.startsWith('trabajador-') && facciones.tambien.includes(k.split('-')[1]));
  const rival = Object.entries((facciones.rival as Record<string, Record<string, string>>)[c]).map(([k, t]) => [`rival-${k}`, ['tropa', t]] as const);
  const suyas = Object.entries((tropas.frases as Record<string, Record<string, Record<string, string>>>)[c]).flatMap(([u, m]) => Object.entries(m).map(([k, t]) => [`${u}-${k}`, [t[0] === '*' ? 'coro' : u, t.replace('*', '')]] as const));
  return [...Object.entries(l), ...comunes, ...suyas, ...rival].map(([k, [q, t]]) => [`${c}.${k}`, [`${c}.${q}`, t]]);
})) as unknown as Frases;
/** Los avisos y las unidades salen de voces.json; lo de cada facción, de voces-facciones.json; lo de los consejeros, de campana.json. */
export const FRASES = { ...datos.frases, ...PROPIAS, ...Object.fromEntries(Object.entries(DICHOS).map(([k, [b, t]]) => [k, [b === 'mercado' ? 'elvira' : 'anselmo', t]])) } as unknown as Frases;
/** `trabajador-elige` → trabajador-elige-1, trabajador-elige-2… */
const variantes = (() => {
  const v = new Map<string, string[]>();
  for (const k of Object.keys(FRASES)) { const g = k.replace(/-\d+$/, ''); v.set(g, [...(v.get(g) ?? []), k]); v.set(k, [k]); }
  return v;
})();
const JUNTAR = ['comida', 'madera', 'metal', 'piedra'];
/** Entre qué frases se elige: las de la facción y, si no tiene propias, las del oficio (la tropa única, las máquinas y los oficios raros). */
function deDonde(grupo: string, civ: string | null) {
  const de = (g: string) => (civ && variantes.get(`${civ}.${g}`)) || [], [quien, que] = grupo.split('-');
  const l = [...de(grupo), ...(quien === 'trabajador' && JUNTAR.includes(que) ? de('trabajador-junta') : [])];
  return l.length ? l : variantes.get(grupo);
}
export const dura = (texto: string) => 0.45 + texto.length * 0.062;

/** El mismo aviso no se repite antes de esto (segundos). */
export const DESCANSO = 15;

export class Turnos {
  /** `civ`: la facción de quien juega. */
  constructor(private civ: string | null = null) {}
  private ultima = new Map<string, string>(); private cuando = new Map<string, number>();
  private hasta = 0; private avisoHasta = 0; private consejoHasta = 0; private seguidas = { de: '', n: 0, t: -99 };
  /** Devuelve qué frase va, o null si conviene callarse. `corta`: hay que cortar lo que se estaba diciendo. */
  pedir(grupo: string, nivel: Nivel, t: number, azar = Math.random): { clave: string; corta: boolean; espera: number } | null {
    const l = deDonde(grupo, this.civ); if (!l) return null;
    let espera = 0;
    if (nivel === 'aviso') {
      if (t - (this.cuando.get(grupo) ?? -99) < DESCANSO) return null;
      // Como mucho uno esperando: si se junta más, ya es ruido.
      espera = Math.max(0, this.avisoHasta - t); if (espera > 5) return null;
    } else if (nivel === 'consejo') espera = Math.max(0, this.avisoHasta - t);
    else {
      if (t < Math.max(this.avisoHasta, this.consejoHasta) || (nivel === 'fondo' && (t < this.hasta + 1 || t - (this.cuando.get(grupo) ?? -99) < DESCANSO))) return null;
      // Si alguien toca y toca lo mismo, contesta un par de veces y después solo suena.
      const S = this.seguidas; if (S.de === grupo && t - S.t < 4) S.n++; else this.seguidas = { de: grupo, n: 0, t };
      this.seguidas.t = t; if (this.seguidas.n >= 3) return null;
    }
    const otras = l.filter((k) => k !== this.ultima.get(grupo)), de = otras.length ? otras : l, clave = de[Math.min(de.length - 1, Math.floor(azar() * de.length))];
    const corta = t < this.hasta && this.avisoHasta <= t;
    this.ultima.set(grupo, clave); this.cuando.set(grupo, t); this.hasta = t + espera + dura(FRASES[clave][1]); if (nivel === 'aviso') { this.avisoHasta = this.hasta + 0.15; this.consejoHasta = 0; } if (nivel === 'consejo') this.consejoHasta = this.hasta;
    return { clave, corta, espera };
  }
  /** Nadie habla ni está por hablar. */
  callados(t: number) { return t >= Math.max(this.hasta, this.avisoHasta, this.consejoHasta) + 0.5; }
  /** Se cerró la tarjeta o la pantalla: el consejero deja de hablar y los demás pueden seguir. */
  calla() { if (this.consejoHasta) { this.hasta = this.avisoHasta; this.consejoHasta = 0; } }
}

export type Motivo = 'saluda' | 'ataca' | 'era' | 'gana' | 'pierde';
/** Lo que comenta el rival: poco, nunca encima de otra voz y sin repetirse en toda la partida. Los tiempos son segundos de juego. */
export class Comentarios {
  static readonly CADA = 120; static readonly VALE = 12;
  private dichas = new Set<string>(); private ultimo = -999; private quiere: { m: Motivo; hasta: number } | null = null;
  constructor(private civ: string) {}
  /** Pasó algo que da para comentar. Si está descansando, se pierde: un comentario tarde no se entiende. */
  pasa(m: Motivo, t: number) { if (t - this.ultimo >= Comentarios.CADA) this.quiere = { m, hasta: t + Comentarios.VALE }; }
  /** La frase que toca decir ahora, o null. `callados`: nadie más está hablando. */
  toca(t: number, callados: boolean, azar = Math.random): string | null {
    const q = this.quiere; if (!q) return null;
    if (t > q.hasta) { this.quiere = null; return null; }
    if (!callados) return null;
    this.quiere = null; const l = (variantes.get(`${this.civ}.rival-${q.m}`) ?? []).filter((k) => !this.dichas.has(k)); if (!l.length) return null;
    const k = l[Math.min(l.length - 1, Math.floor(azar() * l.length))]; this.dichas.add(k); this.ultimo = t; return k;
  }
}

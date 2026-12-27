/** Quién habla y cuándo: una voz a la vez, sin repetirse ni cansar. Solo decide; el sonido lo pone audio.ts. */
import datos from '../../data/voces.json';
import { DICHOS } from '../campana';

/** `fondo`: solo si nadie está hablando (una unidad nueva que saluda). `consejo`: Elvira o Anselmo; un aviso los corta. */
export type Nivel = 'aviso' | 'unidad' | 'fondo' | 'consejo';
/** Los avisos y las unidades salen de voces.json; lo de los consejeros, de campana.json. */
export const FRASES = { ...datos.frases, ...Object.fromEntries(Object.entries(DICHOS).map(([k, [b, t]]) => [k, [b === 'mercado' ? 'elvira' : 'anselmo', t]])) } as unknown as Record<string, [quien: string, texto: string]>;
/** `trabajador-elige` → trabajador-elige-1, trabajador-elige-2… */
const variantes = (() => {
  const v = new Map<string, string[]>();
  for (const k of Object.keys(FRASES)) { const g = k.replace(/-\d+$/, ''); v.set(g, [...(v.get(g) ?? []), k]); v.set(k, [k]); }
  return v;
})();
export const dura = (texto: string) => 0.45 + texto.length * 0.062;

/** El mismo aviso no se repite antes de esto (segundos). */
export const DESCANSO = 15;

export class Turnos {
  private ultima = new Map<string, string>(); private cuando = new Map<string, number>();
  private hasta = 0; private avisoHasta = 0; private consejoHasta = 0; private seguidas = { de: '', n: 0, t: -99 };
  /** Devuelve qué frase va, o null si conviene callarse. `corta`: hay que cortar lo que se estaba diciendo. */
  pedir(grupo: string, nivel: Nivel, t: number, azar = Math.random): { clave: string; corta: boolean; espera: number } | null {
    const l = variantes.get(grupo); if (!l) return null;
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
  /** Se cerró la tarjeta o la pantalla: el consejero deja de hablar y los demás pueden seguir. */
  calla() { if (this.consejoHasta) { this.hasta = this.avisoHasta; this.consejoHasta = 0; } }
}

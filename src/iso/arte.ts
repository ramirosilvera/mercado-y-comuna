/** Carga de los dibujos. Viajan dentro de arte.js como texto: así andan igual en la web y dentro de las apps. */
export type Cuadro = [pagina: number, x: number, y: number, w: number, h: number, ox: number, oy: number];
export interface Indice {
  /** Ancho de una casilla en píxeles del atlas: edificios y naturaleza, y unidades. */
  tw: number; twU: number;
  fijos: Record<string, number>;
  unidades: Record<string, Record<string, [inicio: number, cuadros: number]>>;
  cuadros: Cuadro[];
}
export interface Arte { indice: Indice; atlas: HTMLImageElement[]; terreno: HTMLImageElement }

declare global { interface Window { ARTE?: { indice: Indice; atlas: string[]; terreno: string } } }

let carga: Promise<Arte> | null = null;

const imagen = (src: string) => new Promise<HTMLImageElement>((ok, mal) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => mal(new Error('No se pudo leer un dibujo'));
  i.src = src;
});

export function cargarArte(): Promise<Arte> {
  carga ??= (async () => {
    await new Promise<void>((ok, mal) => {
      const s = document.createElement('script');
      s.src = 'arte.js';
      s.onload = () => ok();
      s.onerror = () => mal(new Error('Falta arte.js'));
      document.head.append(s);
    });
    const a = window.ARTE!;
    const [terreno, ...atlas] = await Promise.all([a.terreno, ...a.atlas].map(imagen));
    window.ARTE = undefined; // libera el texto, que ya no hace falta
    return { indice: a.indice, atlas, terreno };
  })();
  carga.catch(() => { carga = null; });
  return carga;
}

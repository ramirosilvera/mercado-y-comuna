/** Carga de los dibujos. Viajan dentro de arte.js como texto: así andan igual en la web y dentro de las apps. */
/** Un recorte: página de la placa de video (−1 si su hoja no está cargada), lugar, tamaño y dónde cae su base. */
export type Cuadro = [pagina: number, x: number, y: number, w: number, h: number, ox: number, oy: number];
export type Recorte = [x: number, y: number, w: number, h: number, ox: number, oy: number];
interface IndiceArchivo {
  /** Ancho de una casilla en píxeles de la hoja: edificios y naturaleza, y unidades. */
  tw: number; twU: number;
  hojas: Record<string, { w: number; h: number; cuadros?: Recorte[] }>;
  fijos: Record<string, [hoja: string, i: number]>;
  unidades: Record<string, Record<string, [inicio: number, cuadros: number]>>;
  retratos: Record<string, Recorte>;
}
export interface Hoja { w: number; h: number; /** su primer recorte dentro de `cuadros` */ base: number; recortes: Recorte[]; url: string }
export interface Arte {
  tw: number; twU: number;
  /** Todos los recortes; el motor les pone la página cuando sube su hoja. */
  cuadros: Cuadro[];
  fijos: Record<string, number>;
  unidades: Record<string, Record<string, [inicio: number, cuadros: number]>>;
  hojas: Record<string, Hoja>;
  /** Imágenes que usa la interfaz: las cosas fijas y un cuadro de cada unidad. */
  foto(nombre: string): { im: HTMLImageElement; r: Recorte } | null;
  terreno: HTMLImageElement;
}

declare global { interface Window { ARTE?: { indice: IndiceArchivo; hojas: Record<string, string>; terreno: string } } }

let carga: Promise<Arte> | null = null;

export const imagen = (src: string) => new Promise<HTMLImageElement>((ok, mal) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => mal(new Error('No se pudo leer un dibujo'));
  i.src = src;
});
/** De texto a archivo en memoria: pesa un cuarto menos y no se vuelve a interpretar en cada uso. */
const archivo = (uri: string) => {
  const t = atob(uri.slice(uri.indexOf(',') + 1)), b = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
  return URL.createObjectURL(new Blob([b], { type: 'image/webp' }));
};

export function cargarArte(): Promise<Arte> {
  carga ??= (async () => {
    await new Promise<void>((ok, mal) => {
      const s = document.createElement('script');
      s.src = 'arte.js';
      s.onload = () => ok();
      s.onerror = () => mal(new Error('Falta arte.js'));
      document.head.append(s);
    });
    const a = window.ARTE!, I = a.indice, cuadros: Cuadro[] = [], hojas: Record<string, Hoja> = {};
    for (const [k, H] of Object.entries(I.hojas)) {
      const recortes = H.cuadros ?? [];
      hojas[k] = { w: H.w, h: H.h, base: cuadros.length, recortes, url: archivo(a.hojas[k]) };
      for (const [x, y, w, h, ox, oy] of recortes) cuadros.push([-1, x, y, w, h, ox, oy]);
    }
    window.ARTE = undefined; // libera el texto, que ya no hace falta
    const unidades: Arte['unidades'] = {};
    for (const [k, anims] of Object.entries(I.unidades)) unidades[k] = Object.fromEntries(Object.entries(anims).map(([n, [i, c]]) => [n, [i + hojas[k].base, c]]));
    const fijas = Object.keys(hojas).filter((k) => k.startsWith('fijos'));
    const [terreno, retratos, ...ims] = await Promise.all([imagen(a.terreno), imagen(hojas.retratos.url), ...fijas.map((k) => imagen(hojas[k].url))]);
    return {
      tw: I.tw, twU: I.twU, cuadros, unidades, hojas, terreno,
      fijos: Object.fromEntries(Object.entries(I.fijos).map(([k, [h, i]]) => [k, hojas[h].base + i])),
      foto: (n) => {
        if (I.retratos[n]) return { im: retratos, r: I.retratos[n] };
        const f = I.fijos[n]; return f ? { im: ims[fijas.indexOf(f[0])], r: hojas[f[0]].recortes[f[1]] } : null;
      },
    };
  })();
  carga.catch(() => { carga = null; });
  return carga;
}

/**
 * Carga de los dibujos. Viajan como texto dentro de archivos .js: así andan igual en la web y dentro de las apps.
 * arte.js trae el índice, el terreno y los retratos; cada hoja va en su arte-<hoja>.js y se pide recién cuando hace falta.
 */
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
export interface Hoja { w: number; h: number; /** su primer recorte dentro de `cuadros` */ base: number; recortes: Recorte[]; abrir(): Promise<HTMLImageElement> }
export interface Arte {
  tw: number; twU: number;
  /** Todos los recortes; el motor les pone la página cuando sube su hoja. */
  cuadros: Cuadro[];
  fijos: Record<string, number>;
  unidades: Record<string, Record<string, [inicio: number, cuadros: number]>>;
  hojas: Record<string, Hoja>;
  /** Imágenes que usa la interfaz: un retrato de cada unidad y edificio. */
  foto(nombre: string): { im: HTMLImageElement; r: Recorte } | null;
  terreno: HTMLImageElement;
}

declare global { interface Window { ARTE?: { indice: IndiceArchivo; retratos: string; terreno: string }; HOJAS?: Record<string, string> } }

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

const guion = (src: string) => new Promise<void>((ok, mal) => {
  const s = document.createElement('script');
  s.src = src;
  s.onload = () => { s.remove(); ok(); };
  s.onerror = () => { s.remove(); mal(new Error(`Falta ${src}`)); };
  document.head.append(s);
});

export function cargarArte(): Promise<Arte> {
  carga ??= (async () => {
    await guion('arte.js');
    const a = window.ARTE!, I = a.indice, cuadros: Cuadro[] = [], hojas: Record<string, Hoja> = {};
    for (const [k, H] of Object.entries(I.hojas)) {
      if (!H.cuadros) continue;
      const recortes = H.cuadros;
      let url: Promise<string> | null = null;
      const pedir = () => (url ??= guion(`arte-${k}.js`).then(() => { const t = window.HOJAS![k]; delete window.HOJAS![k]; return archivo(t); }));
      hojas[k] = { w: H.w, h: H.h, base: cuadros.length, recortes, abrir: () => pedir().then(imagen).catch((e) => { url = null; throw e; }) };
      for (const [x, y, w, h, ox, oy] of recortes) cuadros.push([-1, x, y, w, h, ox, oy]);
    }
    window.ARTE = undefined; // libera el texto, que ya no hace falta
    const unidades: Arte['unidades'] = {};
    for (const [k, anims] of Object.entries(I.unidades)) unidades[k] = Object.fromEntries(Object.entries(anims).map(([n, [i, c]]) => [n, [i + hojas[k].base, c]]));
    const [terreno, retratos] = await Promise.all([imagen(a.terreno), imagen(archivo(a.retratos))]);
    return {
      tw: I.tw, twU: I.twU, cuadros, unidades, hojas, terreno,
      fijos: Object.fromEntries(Object.entries(I.fijos).map(([k, [h, i]]) => [k, hojas[h].base + i])),
      foto: (n) => (I.retratos[n] ? { im: retratos, r: I.retratos[n] } : null),
    };
  })();
  carga.catch(() => { carga = null; });
  return carga;
}

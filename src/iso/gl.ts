/**
 * Renderizador isométrico en WebGL. Todo lo que se mueve sale en uno o pocos
 * lotes, ordenado de atrás hacia adelante; el terreno es un solo rectángulo.
 */
import { SIZE } from '../sim/data';
import type { Arte, Cuadro } from './arte';
import { BAJA, RAZON } from './camara';
import { POR_CASILLA } from './terreno';

export interface Camara { x: number; y: number; /** ancho de una casilla en px de pantalla */ tw: number }
export type Calidad = 'automatica' | 'nitida' | 'fluida';
export type RGB = readonly [number, number, number];

const PREC = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';

const VS_PISO = `attribute vec2 p; uniform vec4 cam; uniform vec2 pant; varying vec2 w; void main(){ vec2 s = p * 0.5 * pant; float a = s.x / cam.z * 2.0, b = -s.y / cam.z / ${BAJA.toFixed(6)}; w = cam.xy + vec2(a + b, b - a) * 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
const FS_PISO = PREC + `
varying vec2 w; uniform sampler2D det, pes; uniform float t, lado;
void main(){
  vec2 iso = vec2(w.x - w.y, (w.x + w.y) * ${RAZON.toFixed(6)}) * 0.125;
  vec3 d = texture2D(det, iso).rgb;
  float g1 = texture2D(det, iso * 0.17 + 0.3).g, g2 = texture2D(det, iso * 0.07).b;
  vec4 p = texture2D(pes, w / lado);
  float alto = (d.r - 0.5) * 0.7, grano = d.g;
  float campo = g1 * 0.6 + g2 * 0.4;
  vec3 pasto = mix(vec3(0.33, 0.40, 0.17), vec3(0.60, 0.60, 0.31), clamp(campo * 1.7 - 0.35, 0.0, 1.0));
  pasto *= 0.72 + 0.56 * d.r;
  vec3 tierra = mix(vec3(0.40, 0.31, 0.19), vec3(0.67, 0.55, 0.37), clamp(grano * 1.5 - 0.3 + (campo - 0.5) * 0.4, 0.0, 1.0));
  vec3 arena = mix(vec3(0.66, 0.55, 0.36), vec3(0.88, 0.79, 0.58), clamp(grano * 1.3 - 0.15, 0.0, 1.0));
  vec3 suelo = pasto * mix(vec3(1.0), vec3(0.74, 0.78, 0.66), p.a);
  suelo = mix(suelo, mix(tierra * 0.85, suelo, 0.45), smoothstep(0.3, 0.9, p.a + alto * 0.5));
  suelo = mix(suelo, tierra, smoothstep(0.28, 0.72, p.b - alto * 0.8));
  suelo = mix(suelo, arena, smoothstep(0.32, 0.68, p.g - alto * 0.5));
  // Agua: dos capas de ondas que se cruzan, más clara en la orilla y con espuma.
  float o1 = texture2D(det, iso * 1.1 + vec2(t * 0.011, t * 0.007)).b, o2 = texture2D(det, iso * 1.7 - vec2(t * 0.013, -t * 0.006)).b;
  float ola = o1 + o2 - 1.0, prof = smoothstep(0.42, 1.0, p.r);
  vec3 agua = mix(vec3(0.40, 0.58, 0.53), vec3(0.13, 0.33, 0.42), prof);
  agua += ola * 0.16 + pow(max(0.0, ola * 1.7), 3.0) * vec3(0.55, 0.6, 0.55);
  float borde = p.r + ola * 0.05 + sin(t * 0.8 + w.x * 0.7 + w.y * 0.5) * 0.012;
  suelo = mix(suelo, suelo * vec3(0.62, 0.60, 0.56), smoothstep(0.30, 0.42, borde));
  vec3 c = mix(suelo, agua, smoothstep(0.42, 0.50, borde) * (0.72 + 0.28 * prof));
  c = mix(c, vec3(0.90, 0.93, 0.87), smoothstep(0.035, 0.0, abs(borde - 0.455)) * 0.6);
  vec2 q = min(w, lado - w); float fuera = smoothstep(0.0, 0.7, min(q.x, q.y));
  gl_FragColor = vec4(mix(vec3(0.055, 0.05, 0.04), c, fuera), 1.0);
}`;
const FS_NIEBLA = PREC + `
varying vec2 w; uniform sampler2D det, nie; uniform float t, lado;
void main(){
  vec2 iso = vec2(w.x - w.y, (w.x + w.y) * ${RAZON.toFixed(6)}) * 0.03;
  float n = texture2D(det, iso + t * 0.0012).b - 0.5;
  float v = texture2D(nie, (w + n * 1.6) / lado).r;
  float a = v < 0.5 ? mix(1.0, 0.46, smoothstep(0.05, 0.45, v)) : mix(0.46, 0.0, smoothstep(0.55, 0.95, v));
  gl_FragColor = vec4(vec3(0.055, 0.05, 0.04) * a, a);
}`;
const VS_SPR = 'attribute vec2 p; attribute vec2 uv; attribute vec4 col; attribute vec4 ext; uniform vec2 pant; varying vec2 u; varying vec4 c; varying vec4 e; void main(){ u = uv; c = col; e = ext; gl_Position = vec4(p.x / pant.x * 2.0 - 1.0, 1.0 - p.y / pant.y * 2.0, 0.0, 1.0); }';
// Lo que en el atlas es magenta se tiñe con el color del bando.
const FS_SPR = 'precision mediump float; varying vec2 u; varying vec4 c; varying vec4 e; uniform sampler2D t0, t1, t2, t3, t4, t5; void main(){ float k = e.x * 255.0; vec4 s; if (k < 0.5) s = texture2D(t0, u, -0.45); else if (k < 1.5) s = texture2D(t1, u, -0.45); else if (k < 2.5) s = texture2D(t2, u, -0.45); else if (k < 3.5) s = texture2D(t3, u, -0.45); else if (k < 4.5) s = texture2D(t4, u, -0.45); else s = texture2D(t5, u, -0.45); float m = max(0.0, min(s.r, s.b) - s.g); s.rgb = vec3(s.r - m, s.g, s.b - m) + m * c.rgb * 1.25; if (e.z > 0.99) { s.a *= smoothstep(0.6, 0.95, s.a); s.rgb = c.rgb * s.a; } else s.rgb = mix(s.rgb, vec3(s.a), e.z); s *= e.y; s.a *= 1.0 - e.w; gl_FragColor = s; }';

const MAX = 4096, PASO = 24;
/** Hasta cinco páginas de dibujos; la sexta textura es la de las marcas. */
const MARCA = 5;
/** Lado de una página de dibujos, y a cuánto se achican en aparatos con poca memoria. */
const PAG = 4096, LIVIANA = 5 / 8;
/** Si la vez pasada el juego se cerró mientras cargaba los dibujos, fue por memoria: esta vez van livianos. */
const CARGA = 'myc.carga';
const marca = (v: string) => { try { localStorage.setItem(CARGA, v); } catch { /* sin guardado */ } };
let seCayo = false; try { seCayo = localStorage.getItem(CARGA) === 'cargando'; } catch { /* sin guardado */ }
if (seCayo) marca('liviana'); else try { seCayo = localStorage.getItem(CARGA) === 'liviana'; } catch { /* sin guardado */ }
const enPasos = (usado: number) => Math.min(PAG, Math.ceil(usado / 512) * 512);
export const pocaMemoria = (c: Calidad) => c === 'fluida' || (c === 'automatica' && (seCayo || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 3));
/** Página con marcas simples: se dibuja al arrancar. */
const MARCAS = { aro: [0, 0, 128, 64], rombo: [128, 0, 128, 64], punto: [0, 64, 64, 64], lleno: [72, 72, 8, 8], suave: [128, 64, 64, 64], losa: [192, 64, 64, 32] } as const;
export type Marca = keyof typeof MARCAS;

export class Iso {
  w = 1; h = 1; escala = 1;
  cuadros = 0; lotes = 0;
  private gl!: WebGLRenderingContext;
  private piso!: WebGLProgram; private niebla!: WebGLProgram; private spr!: WebGLProgram;
  private quad!: WebGLBuffer; private vb!: WebGLBuffer; private ib!: WebGLBuffer;
  private det!: WebGLTexture; private pes!: WebGLTexture; private nie!: WebGLTexture;
  private datos = new ArrayBuffer(MAX * 4 * PASO); private f = new Float32Array(this.datos); private b = new Uint8Array(this.datos);
  private n = 0;
  private pesosData: Uint8Array | null = null; private nieblaData: Uint8Array | null = null;
  private u = new Map<string, WebGLUniformLocation | null>();
  perdido = false;

  constructor(readonly canvas: HTMLCanvasElement, readonly arte: Arte, private calidad: Calidad = 'automatica') {
    const o: WebGLContextAttributes = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' };
    const gl = (canvas.getContext('webgl2', o) ?? canvas.getContext('webgl', o)) as WebGLRenderingContext | null;
    if (!gl) throw new Error('Este dispositivo no tiene WebGL');
    this.gl = gl;
    // Cerrar a propósito avisa (pagehide); quedarse sin memoria, no.
    if (!seCayo) { marca('cargando'); setTimeout(() => marca('bien'), 6000); window.addEventListener('pagehide', () => marca('bien')); }
    // Al volver de segundo plano, o mientras abre, el sistema puede haber borrado la placa: se arma todo de nuevo.
    // Se escucha antes de preparar: en iPhone puede pasar justo en el medio.
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.sacaron(); });
    canvas.addEventListener('webglcontextrestored', () => this.preparar());
    this.preparar();
    this.medir();
  }

  /** Lo que se hace si el sistema saca la placa de video y no la devuelve. */
  sinPlaca: () => void = () => {};
  private reloj = 0;
  private sacaron() {
    this.perdido = true; clearTimeout(this.reloj);
    // En segundo plano es normal que no vuelva: se cuenta solo con el juego a la vista.
    const mirar = () => { if (!this.perdido) return; if (document.hidden) this.reloj = window.setTimeout(mirar, 2000); else this.sinPlaca(); };
    this.reloj = window.setTimeout(mirar, 8000);
  }
  private preparar() {
    const gl = this.gl;
    if (gl.isContextLost()) return this.sacaron();
    this.armar();
    if (gl.isContextLost()) this.sacaron(); else { this.perdido = false; clearTimeout(this.reloj); }
  }
  private armar() {
    const gl = this.gl;
    this.u.clear();
    this.piso = this.programa(VS_PISO, FS_PISO); this.niebla = this.programa(VS_PISO, FS_NIEBLA); this.spr = this.programa(VS_SPR, FS_SPR);
    this.quad = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.vb = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.datos.byteLength, gl.DYNAMIC_DRAW);
    const ind = new Uint16Array(MAX * 6);
    for (let i = 0; i < MAX; i++) ind.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    this.ib = gl.createBuffer()!; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ind, gl.STATIC_DRAW);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
    this.hueco = this.textura(this.nada(), false); this.marcasT = this.textura(this.marcas(), false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    this.paginas = []; this.puestas.clear(); this.lista = false; if (this.pedidas.length) void this.usar(this.pedidas);
    this.det = this.textura(this.arte.terreno, true);
    this.pes = gl.createTexture()!; this.nie = gl.createTexture()!;
    if (this.pesosData) this.terreno(this.pesosData);
    if (this.nieblaData) this.verNiebla(this.nieblaData);
  }

  private programa(vs: string, fs: string) {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(t); if (!s) return p; // sin placa: se arma cuando vuelva
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    }
    ['p', 'uv', 'col', 'ext'].forEach((a, i) => gl.bindAttribLocation(p, i, a));
    gl.linkProgram(p);
    return p;
  }

  private nada() { const c = document.createElement('canvas'); c.width = c.height = 1; return c; }
  /**
   * Hojas de dibujos en la placa de video, en páginas de 4096 con dos columnas: las hojas miden media página de ancho.
   * Al abrir una partida se ordena todo; si después aparece una era o una tropa nueva, su hoja se suma sin tocar lo que se ve.
   */
  private paginas: { t: WebGLTexture; alto: number; /** a cuánto se achicaron sus dibujos */ k: number }[] = []; private pedidas: string[] = []; private tanda = 0;
  private puestas = new Map<string, { p: number; x: number; y: number }>(); private sumando = false; private fallo = 0;
  private hueco!: WebGLTexture; private marcasT!: WebGLTexture;
  lista = false;
  /** Memoria de video de los dibujos, en megas (con sus reducciones). */
  get megas() { return Math.round(this.paginas.reduce((a, p) => a + PAG * p.alto * 4 * p.k * p.k, 0) * 4 / 3 / 1e6); }
  private get achique() { return pocaMemoria(this.calidad) ? LIVIANA : 1; }
  /** Todas las hojas de una partida, acomodadas de cero. */
  async usar(nombres: string[]) {
    this.pedidas = nombres;
    if (this.lista && nombres.every((n) => this.puestas.has(n))) return;
    this.lista = false; const yo = ++this.tanda, gl = this.gl, { hojas, cuadros } = this.arte;
    for (const c of cuadros) c[0] = -1;
    this.puestas.clear();
    // De la más alta a la más baja.
    const col: number[] = [], lugar = new Map<string, [p: number, x: number, y: number]>();
    for (const n of [...nombres].sort((a, b) => hojas[b].h - hojas[a].h)) {
      const H = hojas[n].h; let i = col.findIndex((u) => u + H <= PAG); if (i < 0) i = col.push(0) - 1;
      lugar.set(n, [i >> 1, (i & 1) * (PAG / 2), col[i]]); col[i] += H;
    }
    // Las páginas que ya hay se vuelven a usar: borrarlas y crearlas en cada partida pide el doble de memoria de video por un rato.
    const antes = this.paginas; this.paginas = []; const alturas: number[] = [];
    for (let p = 0; p * 2 < col.length; p++) alturas.push(enPasos(Math.max(col[p * 2], col[p * 2 + 1] ?? 0)));
    const sirven = alturas.map((a) => { const i = antes.map((q, j) => [q.alto, j]).filter(([h, j]) => h >= a && antes[j].k === this.achique).sort((x, y) => x[0] - y[0])[0]?.[1]; return i === undefined ? null : antes.splice(i, 1)[0]; });
    for (const q of antes) gl.deleteTexture(q.t);
    alturas.forEach((a, p) => { const q = sirven[p]; if (!q) { this.pagina(a); return; } this.paginas.push(q);
      gl.bindTexture(gl.TEXTURE_2D, q.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); }); // las reducciones viejas ya no valen
    // De a una, para no tener dos hojas descomprimidas a la vez.
    for (const [n, [p, x, y]] of lugar) {
      const im = await this.arte.hojas[n].abrir().catch(() => null); if (yo !== this.tanda) return;
      if (im) { this.subir(n, im, p, x, y); this.mostrar(n); }
    }
    this.paginas.forEach((_, p) => this.reducir(p));
    this.lista = true;
  }
  /** Lo que hace falta de acá en más: suma las hojas que falten y usa el lugar de las que ya no sirven. */
  async sumar(nombres: string[]) {
    if (!this.lista || this.sumando || performance.now() < this.fallo) return;
    this.pedidas = nombres;
    const { hojas } = this.arte, faltan = nombres.filter((n) => !this.puestas.has(n)).sort((a, b) => hojas[b].h - hojas[a].h);
    if (!faltan.length) return;
    this.sumando = true; const yo = this.tanda, tocadas = new Map<number, string[]>(), quedan: string[] = [];
    try {
      for (const n of faltan) {
        const im = await hojas[n].abrir(); if (yo !== this.tanda) return;
        let q = this.lugar(hojas[n].h);
        for (const [v] of [...this.puestas]) { if (q) break; if (!nombres.includes(v)) { this.sacar(v); q = this.lugar(hojas[n].h); } }
        if (!q) { quedan.push(n); continue; }
        this.subir(n, im, q.p, q.x, q.y); tocadas.set(q.p, [...(tocadas.get(q.p) ?? []), n]);
      }
      for (const [p, l] of tocadas) { this.reducir(p); l.forEach((n) => this.mostrar(n)); }
      if (quedan.length && !(await this.rehacer(quedan, yo))) this.fallo = performance.now() + 10000;
    } catch { this.fallo = performance.now() + 10000; } finally { this.sumando = false; }
  }
  /** Entran por alto, pero no hay un hueco seguido: rearma la página más vacía con lo suyo y lo nuevo, o suma otra. */
  private async rehacer(nuevas: string[], yo: number) {
    const { hojas } = this.arte, gl = this.gl;
    const acomodar = (ya: string[]) => {
      const col = [0, 0], van: [string, number, number][] = [];
      for (const l of [ya, nuevas]) for (const n of [...l].sort((a, b) => hojas[b].h - hojas[a].h)) {
        const c = [0, 1].sort((a, b) => col[a] - col[b]).find((k) => col[k] + hojas[n].h <= PAG); if (c === undefined) { if (l === ya) return null; continue; }
        van.push([n, c * (PAG / 2), col[c]]); col[c] += hojas[n].h;
      }
      return { van, alto: Math.max(...col), entran: van.length - ya.length };
    };
    const ops = this.paginas.map((_, p) => ({ p, r: acomodar([...this.puestas].filter(([, q]) => q.p === p).map(([n]) => n)) })).filter((o) => o.r && o.r.entran);
    if (this.paginas.length < MARCA) ops.push({ p: -1, r: acomodar([]) });
    const mejor = ops.sort((a, b) => b.r!.entran - a.r!.entran || b.p - a.p)[0]; if (!mejor) return false;
    // Se arma aparte y se cambia de una vez: mientras tanto se sigue viendo la anterior.
    const ims: HTMLImageElement[] = []; for (const [n] of mejor.r!.van) ims.push(await hojas[n].abrir());
    if (yo !== this.tanda) return false;
    const p = this.pagina(mejor.r!.alto) - 1, final = mejor.p < 0 ? p : mejor.p;
    mejor.r!.van.forEach(([n, x, y], i) => this.subir(n, ims[i], p, x, y)); this.reducir(p);
    if (final !== p) { gl.deleteTexture(this.paginas[final].t); this.paginas[final] = this.paginas.pop()!; }
    for (const [n] of mejor.r!.van) { this.puestas.get(n)!.p = final; this.mostrar(n); }
    return true;
  }
  private pagina(usado: number) {
    const gl = this.gl, k = this.achique, alto = enPasos(usado), t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, PAG * k, alto * k, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, v);
    return this.paginas.push({ t, alto, k });
  }
  private subir(n: string, im: HTMLImageElement | HTMLCanvasElement, p: number, x: number, y: number) {
    const H = this.arte.hojas[n], gl = this.gl, k = this.paginas[p].k;
    if (k < 1) { const c = document.createElement('canvas'); c.width = H.w * k; c.height = H.h * k; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); im = c; }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1); gl.bindTexture(gl.TEXTURE_2D, this.paginas[p].t);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x * k, y * k, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    this.puestas.set(n, { p, x, y });
  }
  private mostrar(n: string) {
    const { p, x, y } = this.puestas.get(n)!, H = this.arte.hojas[n];
    H.recortes.forEach((r, i) => { const c = this.arte.cuadros[H.base + i]; c[0] = p; c[1] = x + r[0]; c[2] = y + r[1]; });
  }
  private sacar(n: string) { const H = this.arte.hojas[n]; for (let i = 0; i < H.recortes.length; i++) this.arte.cuadros[H.base + i][0] = -1; this.puestas.delete(n); }
  /** Las versiones reducidas que se usan al alejar. */
  private reducir(p: number) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.paginas[p].t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); }
  /** El hueco más justo donde entra una hoja de ese alto. */
  private lugar(alto: number) {
    let mejor: { p: number; x: number; y: number } | null = null, sobra = Infinity;
    this.paginas.forEach((pg, p) => { for (const x of [0, PAG / 2]) {
      const usados = [...this.puestas].filter(([, q]) => q.p === p && q.x === x).map(([n, q]) => [q.y, q.y + this.arte.hojas[n].h]).sort((a, b) => a[0] - b[0]);
      let y = 0; for (const [a, b] of [...usados, [pg.alto, pg.alto]]) { const libre = a - y - alto; if (libre >= 0 && libre < sobra) { sobra = libre; mejor = { p, x, y }; } y = b; }
    } });
    return mejor as { p: number; x: number; y: number } | null;
  }

  private textura(src: TexImageSource, repetir: boolean) {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, repetir ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR_MIPMAP_NEAREST);
    const w = repetir ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    return t;
  }

  private mapa(t: WebGLTexture, n: number, formato: number, data: Uint8Array) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, formato, n, n, 0, formato, gl.UNSIGNED_BYTE, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  terreno(p: Uint8Array) { this.pesosData = p; this.mapa(this.pes, SIZE * POR_CASILLA, this.gl.RGBA, p); }
  /** Vuelve a subir un pedazo del terreno que cambió. Medidas en puntos del mapa de pesos. */
  terrenoParcial(x: number, y: number, w: number, h: number) {
    const n = SIZE * POR_CASILLA, gl = this.gl, parte = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) parte.set(this.pesosData!.subarray(((y + j) * n + x) * 4, ((y + j) * n + x + w) * 4), j * w * 4);
    gl.bindTexture(gl.TEXTURE_2D, this.pes); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, parte);
  }
  /** Un byte por casilla: 0 sin explorar, 128 explorado, 255 a la vista. */
  verNiebla(p: Uint8Array) { this.nieblaData = p; this.mapa(this.nie, SIZE, this.gl.LUMINANCE, p); }

  private marcas() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d')!;
    const doble = (dibujar: () => void) => { g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 9; dibujar(); g.stroke(); g.strokeStyle = '#f0f'; g.lineWidth = 5; dibujar(); g.stroke(); };
    doble(() => { g.beginPath(); g.ellipse(64, 32, 57, 26, 0, 0, 7); });
    doble(() => { g.beginPath(); g.moveTo(192, 5); g.lineTo(249, 32); g.lineTo(192, 59); g.lineTo(135, 32); g.closePath(); });
    g.fillStyle = '#f0f'; g.beginPath(); g.arc(32, 96, 26, 0, 7); g.fill(); g.fillRect(66, 66, 20, 20);
    g.beginPath(); g.moveTo(224, 65); g.lineTo(255, 80); g.lineTo(224, 95); g.lineTo(193, 80); g.closePath(); g.fill();
    const s = g.createRadialGradient(160, 96, 0, 160, 96, 30); s.addColorStop(0, 'rgba(255,0,255,.9)'); s.addColorStop(1, 'rgba(255,0,255,0)');
    g.fillStyle = s; g.fillRect(128, 64, 64, 64);
    return c;
  }

  /** Píxeles por punto: hasta 3, que es lo que tienen los teléfonos más nítidos. */
  private get maximo() { return Math.min(this.calidad === 'fluida' ? 1.5 : 3, window.devicePixelRatio || 1); }
  private get minimo() { return Math.min(this.calidad === 'automatica' ? 2 : 3, this.maximo); }
  private tope = 3; private lentos = 0; private rapidos = 0; private caidas = 0;
  ponerCalidad(c: Calidad) { if (c === this.calidad) return; this.calidad = c; this.tope = 3; this.lentos = this.rapidos = this.caidas = 0; this.medir(); }
  /**
   * En automática, si no se llega a dibujar fluido baja la nitidez de a poco, y la recupera cuando mejora.
   * El límite es 27 porque con el modo de bajo consumo los iPhone van fijo a 30: eso no es lentitud.
   */
  aliviar(fps: number) {
    if (this.calidad !== 'automatica') return false;
    this.lentos = fps < 27 ? this.lentos + 1 : 0; this.rapidos = fps > 50 ? this.rapidos + 1 : 0;
    const antes = this.escala;
    if (this.lentos >= 4 && antes > this.minimo) { this.lentos = 0; this.caidas++; this.tope = Math.max(this.minimo, antes - 0.5); }
    // Si ya cayó tres veces, este aparato no da para más: se queda donde está.
    else if (this.rapidos >= 8 && antes < this.maximo && this.caidas < 3) { this.rapidos = 0; this.tope = Math.min(this.maximo, antes + 0.5); }
    else return false;
    this.medir();
    return true;
  }

  /** Pide medir de nuevo. Se hace al empezar el próximo cuadro: cambiar el lienzo ya dibujado deja un cuadro vacío. */
  remedir() { this.sucio = true; }
  alDia() { if (this.sucio) this.medir(); }
  private sucio = false;
  medir() {
    this.sucio = false; this.w = this.canvas.clientWidth || window.innerWidth; this.h = this.canvas.clientHeight || window.innerHeight;
    this.escala = Math.min(this.tope, this.maximo);
    const w = Math.round(this.w * this.escala), h = Math.round(this.h * this.escala);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  aPantalla(c: Camara, x: number, y: number) { const a = x - c.x, b = y - c.y; return { x: this.w / 2 + ((a - b) * c.tw) / 2, y: this.h / 2 + (a + b) * c.tw * BAJA }; }
  aMundo(c: Camara, sx: number, sy: number) { const a = ((sx - this.w / 2) / c.tw) * 2, b = (sy - this.h / 2) / c.tw / BAJA; return { x: c.x + (a + b) / 2, y: c.y + (b - a) / 2 }; }

  private uni(p: WebGLProgram, k: string) {
    const id = (p === this.piso ? 'p' : p === this.niebla ? 'n' : 's') + k;
    if (!this.u.has(id)) this.u.set(id, this.gl.getUniformLocation(p, k));
    return this.u.get(id)!;
  }

  private pantallaCompleta(p: WebGLProgram, segunda: WebGLTexture, nombre: string, c: Camara, t: number) {
    const gl = this.gl;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (const i of [1, 2, 3]) gl.disableVertexAttribArray(i);
    gl.uniform4f(this.uni(p, 'cam'), c.x, c.y, c.tw, 0); gl.uniform2f(this.uni(p, 'pant'), this.w, this.h);
    gl.uniform1f(this.uni(p, 't'), t); gl.uniform1f(this.uni(p, 'lado'), SIZE);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.det); gl.uniform1i(this.uni(p, 'det'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, segunda); gl.uniform1i(this.uni(p, nombre), 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.lotes++;
  }

  /** Empieza el cuadro y pinta el terreno. `t` en segundos. */
  empezar(c: Camara, t: number) {
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.lotes = 0; this.cuadros = 0; this.n = 0;
    gl.disable(gl.BLEND);
    this.pantallaCompleta(this.piso, this.pes, 'pes', c, t % 3600);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  /** Tapa con niebla lo que no se ve. Va después de los sprites. */
  taparConNiebla(c: Camara, t: number) { this.vaciar(); this.pantallaCompleta(this.niebla, this.nie, 'nie', c, t % 3600); }

  /** Dibuja un cuadro del atlas con su base en (x, y) de pantalla. */
  sprite(q: Cuadro, x: number, y: number, k: number, color: RGB, alfa = 1, brillo = 0, /** qué parte se ve, desde abajo */ corte = 1) {
    const x0 = x - q[5] * k, x1 = x0 + q[3] * k, y1 = y - q[6] * k + q[4] * k, falta = q[4] * (1 - corte), y0 = y - q[6] * k + falta * k;
    if (x1 < 0 || y1 < 0 || x0 > this.w || y0 > this.h) return;
    if (q[0] < 0) return;
    const P = PAG, A = this.paginas[q[0]].alto;
    this.cuatro(x0, y0, x1, y0, x0, y1, x1, y1, q[1] / P, (q[2] + falta) / A, (q[1] + q[3]) / P, (q[2] + q[4]) / A, q[0], color, alfa, brillo);
  }
  /** Igual que `sprite`, pero inclinado alrededor de su base: un árbol que cae. */
  girado(q: Cuadro, x: number, y: number, k: number, ang: number, color: RGB, alfa = 1) {
    if (q[0] < 0) return;
    const c = Math.cos(ang), s = Math.sin(ang), P = PAG, A = this.paginas[q[0]].alto, l = -q[5] * k, r = l + q[3] * k, t = -q[6] * k, b = t + q[4] * k;
    if (x + r - t < 0 || y + b < 0 || x + l + t > this.w || y + t > this.h) return;
    const X = (a: number, d: number) => x + a * c - d * s, Y = (a: number, d: number) => y + a * s + d * c;
    this.cuatro(X(l, t), Y(l, t), X(r, t), Y(r, t), X(l, b), Y(l, b), X(r, b), Y(r, b), q[1] / P, q[2] / A, (q[1] + q[3]) / P, (q[2] + q[4]) / A, q[0], color, alfa, 0);
  }
  /** La calidad «Fluida» saca los adornos que se mueven. */
  get fluida() { return this.calidad === 'fluida'; }
  marca(m: Marca, x: number, y: number, w: number, h: number, color: RGB, alfa = 1, /** 1: suma luz, como el fuego */ luz = 0) {
    if (x + w < 0 || y + h < 0 || x - w > this.w || y - h > this.h) return;
    const [a, b, c, d] = MARCAS[m];
    this.cuatro(x - w / 2, y - h / 2, x + w / 2, y - h / 2, x - w / 2, y + h / 2, x + w / 2, y + h / 2, a / 256, b / 128, (a + c) / 256, (b + d) / 128, MARCA, color, alfa, 0, luz);
  }
  linea(x0: number, y0: number, x1: number, y1: number, g: number, color: RGB, alfa = 1) {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / l) * g / 2, ny = ((x1 - x0) / l) * g / 2, [a, b, c, d] = MARCAS.lleno;
    this.cuatro(x0 + nx, y0 + ny, x1 + nx, y1 + ny, x0 - nx, y0 - ny, x1 - nx, y1 - ny, a / 256, b / 128, (a + c) / 256, (b + d) / 128, MARCA, color, alfa, 0);
  }

  private cuatro(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number, u0: number, v0: number, u1: number, v1: number, tex: number, col: RGB, alfa: number, brillo: number, luz = 0) {
    if (this.n === MAX) this.vaciar();
    const f = this.f, b = this.b;
    let i = this.n * PASO, j = this.n * PASO * 4 + 16;
    f[i] = ax; f[i + 1] = ay; f[i + 2] = u0; f[i + 3] = v0; i += 6;
    f[i] = bx; f[i + 1] = by; f[i + 2] = u1; f[i + 3] = v0; i += 6;
    f[i] = cx; f[i + 1] = cy; f[i + 2] = u0; f[i + 3] = v1; i += 6;
    f[i] = dx; f[i + 1] = dy; f[i + 2] = u1; f[i + 3] = v1;
    for (let k = 0; k < 4; k++, j += PASO) { b[j] = col[0]; b[j + 1] = col[1]; b[j + 2] = col[2]; b[j + 3] = 255; b[j + 4] = tex; b[j + 5] = alfa * 255; b[j + 6] = brillo * 255; b[j + 7] = luz * 255; }
    this.n++; this.cuadros++;
  }

  vaciar() {
    if (!this.n) return;
    const gl = this.gl, p = this.spr;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, this.b.subarray(0, this.n * 4 * PASO), gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib);
    for (const i of [0, 1, 2, 3]) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, PASO, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, PASO, 8);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, PASO, 16); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, PASO, 20);
    gl.uniform2f(this.uni(p, 'pant'), this.w, this.h);
    [0, 1, 2, 3, 4, 5].map((i) => (i === MARCA ? this.marcasT : this.paginas[i]?.t ?? this.hueco)).forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(this.uni(p, 't' + i), i); });
    gl.drawElements(gl.TRIANGLES, this.n * 6, gl.UNSIGNED_SHORT, 0);
    this.lotes++; this.n = 0;
  }
}

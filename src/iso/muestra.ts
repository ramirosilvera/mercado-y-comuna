/** Muestra gráfica: una escena con 120 unidades para juzgar el estilo y la fluidez en el teléfono. */
import { bindInput } from '../input/input';
import { SIZE } from '../sim/data';
import { h } from '../ui/dom';
import { cargarArte, type Arte } from './arte';
import { Iso, type Camara, type RGB } from './gl';
import { pesos, ruido } from './terreno';

const EQUIPO: RGB[] = [[52, 120, 246], [226, 62, 48]];
const BLANCO: RGB = [255, 255, 255];
const TAM = 0.86; // las personas, un poco más chicas que el modelo, para que las puertas les queden bien

interface Cosa { x: number; y: number; q: number; equipo: number; humo?: [number, number, number] }
interface Uni {
  tipo: string; eq: number; x: number; y: number; dir: number; anim: string; fase: number;
  vida: number; muere: number; hacer(u: Uni, dt: number): void;
  ruta?: [number, number][]; i?: number; rival?: Uni; golpe?: number; casa?: [number, number];
}
interface Bala { x0: number; y0: number; x1: number; y1: number; t: number; d: number }

const semilla = (n: number) => () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };

function escena(arte: Arte) {
  const az = semilla(12), T = new Uint8Array(SIZE * SIZE), F = arte.indice.fijos, cosas: Cosa[] = [];
  const en = (x: number, y: number) => y * SIZE + x;
  // Un río que baja en diagonal y un bosque a cada lado.
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const rio = x - y - 9 - Math.sin((x + y) * 0.13) * 2.5;
    if (Math.abs(rio) < 2.4 && Math.abs(x + y - 62) > 3.6) T[en(x, y)] = 1;
  }
  const arbol = (x: number, y: number) => F['arbol' + (ruido(x * 0.13, y * 0.13) > az() - 0.5 ? 3 + Math.floor(az() * 2) : Math.floor(az() * 3))];
  const edificios: [string, number, number, number, number][] = [['sede', 22, 28, 3, 0], ['cuartel', 21, 34, 3, 0], ['vivienda', 27, 27, 2, 0], ['vivienda', 18, 29, 2, 0], ['vivienda', 26, 24, 2, 0], ['cuartel', 41, 20, 3, 1], ['vivienda', 45, 18, 2, 1]];
  const libre = (x: number, y: number, m: number) => edificios.every(([, a, b, n]) => x < a - m || y < b - m || x >= a + n + m || y >= b + n + m);
  for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) {
    if (T[en(x, y)] || T[en(x + 1, y)] || T[en(x, y + 1)] || T[en(x - 1, y)] || T[en(x, y - 1)] || !libre(x, y, 1.5)) continue;
    const campo = Math.hypot(x - 30, y - 35) < 7.5 || Math.abs(x + y - 62) < 4;
    if (ruido(x * 0.16 + 3, y * 0.16 + 7) > 0.24 && !campo) { T[en(x, y)] = 4; cosas.push({ x: x + 0.5 + (az() - 0.5) * 0.9, y: y + 0.5 + (az() - 0.5) * 0.9, q: arbol(x, y), equipo: 0 }); if (az() < 0.45) cosas.push({ x: x + az(), y: y + az(), q: arbol(x, y), equipo: 0 }); }
  }
  const grupo = (x: number, y: number, t: number, ks: string[], d: [number, number][]) => { for (const [i, j] of d) { T[en(x + i, y + j)] = t; cosas.push({ x: x + i + 0.5, y: y + j + 0.5, q: F[ks[Math.floor(az() * ks.length)]], equipo: 0 }); } };
  cosasFuera(27, 31); cosasFuera(20, 25); cosasFuera(31, 28);
  function cosasFuera(x: number, y: number) { for (let i = cosas.length - 1; i >= 0; i--) if (Math.hypot(cosas[i].x - x, cosas[i].y - y) < 2.4) { T[en(cosas[i].x | 0, cosas[i].y | 0)] = 0; cosas.splice(i, 1); } }
  grupo(27, 31, 5, ['metal0', 'metal1'], [[0, 0], [1, 0], [0, 1], [1, 1]]);
  grupo(20, 25, 3, ['arbusto0'], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1]]);
  grupo(31, 28, 2, ['roca0', 'roca1'], [[0, 0], [1, 0]]);
  for (const [k, x, y, n, e] of edificios) cosas.push({ x: x + n / 2, y: y + n / 2, q: F[k], equipo: e, humo: k === 'vivienda' ? [-0.45, 1.5, -0.42] : k === 'sede' ? [0.62, 2.0, -0.42] : undefined });
  const tierra = (x: number, y: number) => {
    let v = 0;
    for (const [, a, b, n] of edificios) v = Math.max(v, 1.12 - Math.max(0, Math.hypot(x - a - n / 2, y - b - n / 2) - n * 0.46) * 0.72);
    return Math.max(v, 0.95 - Math.abs(x + y - 62 + ruido(x * 0.3, 5) * 1.4) * 0.42 * (x > 25 && x < 44 ? 1 : 9));
  };
  return { T, cosas, tierra };
}

function tropas(): Uni[] {
  const az = semilla(77), us: Uni[] = [];
  const base = (tipo: string, eq: number, x: number, y: number, hacer: Uni['hacer']): Uni => { const u: Uni = { tipo, eq, x, y, dir: 0, anim: 'quieto', fase: az(), vida: 1, muere: 0, hacer, casa: [x, y] }; us.push(u); return u; };
  const mirar = (u: Uni, x: number, y: number) => { u.dir = Math.round(Math.atan2(y - u.y, x - u.x) / (Math.PI / 4)) & 7; };
  const andar = (u: Uni, x: number, y: number, v: number, dt: number) => {
    const d = Math.hypot(x - u.x, y - u.y), paso = v * dt;
    if (d <= paso) { u.x = x; u.y = y; return true; }
    u.x += ((x - u.x) / d) * paso; u.y += ((y - u.y) / d) * paso; mirar(u, x, y);
    u.anim = 'caminar'; u.fase = (u.fase + paso / (u.tipo === 'jinete' ? 1.5 : 0.78)) % 1;
    return false;
  };
  const ronda = (v: number) => (u: Uni, dt: number) => { const r = u.ruta!, p = r[u.i!]; if (andar(u, p[0], p[1], v, dt)) u.i = (u.i! + 1) % r.length; };
  const pelear = (alcance: number, daño: number) => (u: Uni, dt: number) => {
    const r = u.rival!;
    if (r.muere) { if (Math.hypot(u.casa![0] - u.x, u.casa![1] - u.y) < 0.05 || andar(u, u.casa![0], u.casa![1], 1.1, dt)) { u.anim = 'quieto'; u.fase = (u.fase + dt * 0.4) % 1; } return; }
    if (Math.hypot(r.x - u.x, r.y - u.y) > alcance) { andar(u, r.x, r.y, 1.1, dt); return; }
    if (u.anim !== 'atacar') { u.anim = 'atacar'; u.fase = az() * 0.3; }
    mirar(u, r.x, r.y);
    const antes = u.fase; u.fase += dt / (alcance > 2 ? 1.7 : 1.05);
    if (antes < 0.45 && u.fase >= 0.45) { u.golpe = 1; r.vida -= daño * (0.6 + az()); }
    if (u.fase >= 1) u.fase -= 1;
  };
  const trabajar = (u: Uni, dt: number) => { u.anim = 'talar'; u.fase = (u.fase + dt / 1.25) % 1; };

  // 12 trabajando, 8 llevando y trayendo.
  for (const [x, y, d] of [[26.6, 31.4, 0], [26.6, 32.5, 0], [27.5, 30.6, 2], [28.6, 30.7, 2], [29.4, 31.5, 4], [29.3, 32.6, 4], [27.4, 33.4, 6], [28.6, 33.3, 6], [19.6, 25.6, 0], [20.6, 24.6, 2], [21.7, 24.6, 2], [22.6, 26.6, 5]]) { const u = base('trabajador', 0, x, y, trabajar); u.dir = d; }
  for (let i = 0; i < 8; i++) { const u = base('trabajador', 0, i % 2 ? 24.4 : 20.6, i % 2 ? 31.6 : 27.2, ronda(0.95)); u.ruta = i % 2 ? [[26.0, 32.2], [24.4, 31.7]] : [[21.4, 27.2], [20.6, 28.6]]; u.i = i % 3 ? 0 : 1; u.x += az(); u.y += az(); u.ruta = u.ruta.map(([a, b]) => [a + az() * 0.7, b + az() * 0.5]); }
  // Dos líneas que chocan: 20 contra 20 cuerpo a cuerpo, 14 contra 14 tiradores.
  const lado = (tipo: string, n: number, filas: number, fondo: number, alc: number, d: number) => {
    const A: Uni[] = [], B: Uni[] = [], col = Math.ceil(n / filas);
    for (let i = 0; i < n; i++) {
      const f = i % filas, c = Math.floor(i / filas) - (col - 1) / 2, a = fondo + f * 0.85, r = () => (az() - 0.5) * 0.5;
      // El frente va de arriba a abajo en la pantalla: cada bando avanza en diagonal hacia el otro.
      A.push(base(tipo, 0, 30.5 - a * 0.6 + c * 0.52 + r(), 37.5 + a * 0.6 + c * 0.52 + r(), pelear(alc, d)));
      B.push(base(tipo, 1, 30.5 + a * 0.6 + c * 0.52 + r(), 37.5 - a * 0.6 + c * 0.52 + r(), pelear(alc, d)));
    }
    A.forEach((u, i) => { u.rival = B[i]; B[i].rival = u; });
  };
  lado('milicia', 20, 2, 1.6, 0.5, 0.085); lado('tirador', 14, 2, 4.2, 6.4, 0.05);
  // 32 jinetes en dos columnas que cruzan el vado.
  for (let i = 0; i < 32; i++) {
    const e = i < 18 ? 0 : 1, k = e ? i - 18 : i, u = base('jinete', e, 0, 0, ronda(2.6)), dx = (k % 3) * 1.0 + az() * 0.3, dy = Math.floor(k / 3) * 1.15 + az() * 0.3;
    const r: [number, number][] = e ? [[41, 21.5], [36.5, 25.5], [34, 28.5], [37, 25.5]] : [[25.5, 34.5], [29.5, 32], [33.5, 28.5], [36.8, 25], [35, 27.5], [31, 32]];
    u.ruta = r.map(([a, b]) => [a + (dx - 1.1) * 0.6, b + (dx - 1.1) * 0.6]); u.i = 1; u.x = r[0][0] + (dx - 1.1) * 0.6 + (e ? 1 : -1) * dy * 0.7; u.y = r[0][1] + (dx - 1.1) * 0.6 - (e ? 1 : -1) * dy * 0.7;
  }
  return us;
}

const VEL: Record<string, number> = { quieto: 0.5 };

export async function abrirMuestra(padre: HTMLElement, cerrar: () => void) {
  const lienzo = h('canvas', { class: 'muestra' }), info = h('div', { class: 'muestra-info' }, 'Cargando dibujos…');
  const raiz = h('div', { class: 'muestra-caja' }, lienzo, info, h('button', { class: 'muestra-volver', onclick: () => salir() }, 'Volver'));
  padre.append(raiz);
  let vivo = true;
  const salir = () => { if (!vivo) return; vivo = false; removeEventListener('resize', medir); raiz.remove(); cerrar(); };
  const medir = () => iso?.medir();
  let iso: Iso | null = null;
  try {
    const arte = await cargarArte();
    if (!vivo) return salir;
    iso = new Iso(lienzo, arte);
  } catch (e) { info.textContent = `No se pudo abrir la muestra: ${(e as Error).message}`; return salir; }
  const I = iso, idx = I.arte.indice, Q = idx.cuadros, { T, cosas, tierra } = escena(I.arte);
  I.terreno(pesos(T, tierra));
  const nieb = new Uint8Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const d = Math.hypot(x - 29, y - 30); nieb[y * SIZE + x] = d < 17 ? 255 : d < 22 ? 128 : 0; }
  I.verNiebla(nieb);
  addEventListener('resize', medir);

  const cam: Camara = { x: 27.5, y: 32, tw: Math.max(52, Math.min(78, I.h / 6)) };
  const limite = () => { cam.x = Math.max(12, Math.min(46, cam.x)); cam.y = Math.max(14, Math.min(48, cam.y)); };
  const mover = (dx: number, dy: number) => { const a = (-dx / cam.tw) * 2, b = (-dy / cam.tw) * 4; cam.x += (a + b) / 2; cam.y += (b - a) / 2; limite(); };
  const elegidas = new Set<Uni>();
  bindInput(lienzo, {
    pan: mover,
    zoom(f, x, y) { const a = I.aMundo(cam, x, y); cam.tw = Math.max(30, Math.min(150, cam.tw * f)); const b = I.aMundo(cam, x, y); cam.x += a.x - b.x; cam.y += a.y - b.y; limite(); },
    tap(x, y) {
      elegidas.clear();
      let mejor: Uni | null = null, md = 34;
      for (const u of us) { const p = I.aPantalla(cam, u.x, u.y), d = Math.hypot(p.x - x, p.y - cam.tw * 0.2 - y); if (d < md && !u.muere) { md = d; mejor = u; } }
      if (mejor) elegidas.add(mejor);
    },
    box(b, listo) { caja = listo ? null : b; if (b && listo) { elegidas.clear(); for (const u of us) { const p = I.aPantalla(cam, u.x, u.y); if (u.eq === 0 && p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1) elegidas.add(u); } } },
  });
  let caja: { x0: number; y0: number; x1: number; y1: number } | null = null;

  let us = tropas(), balas: Bala[] = [], reloj = 0, ultimo = 0, n = 0, desde = 0, cpu = 0, peor = 0;
  const estad = { fps: 0, cpu: 0, peor: 0, cuadros: 0, lotes: 0 };
  (window as unknown as { muestra: unknown }).muestra = { estad, cam, iso: I, get unidades() { return us; }, get elegidas() { return elegidas; }, mojadas: () => us.filter((u) => T[Math.floor(u.y) * SIZE + Math.floor(u.x)] === 1).length };
  type Item = { k: number; c?: Cosa; u?: Uni };
  let orden: Item[] = [];
  const fijos: Item[] = cosas.map((c) => ({ k: c.x + c.y, c }));

  function cuadro(ahora: number) {
    if (!vivo) return;
    requestAnimationFrame(cuadro);
    const real = ahora - ultimo, dt = Math.min(0.1, real / 1000 || 0);
    ultimo = ahora;
    if (I.perdido || document.hidden) return;
    const t0 = performance.now();
    reloj += dt;
    // --- movimiento ---
    let quedan = 0;
    for (const u of us) {
      if (u.muere) { u.muere += dt; continue; }
      u.hacer(u, dt);
      if (u.anim === 'quieto') u.fase = (u.fase + dt * VEL.quieto) % 1;
      if (u.golpe) { u.golpe = 0; if (u.tipo === 'tirador') { const r = u.rival!, d = Math.hypot(r.x - u.x, r.y - u.y); balas.push({ x0: u.x, y0: u.y, x1: r.x, y1: r.y, t: 0, d: d / 9 }); } }
      if (u.vida <= 0) { u.muere = 0.001; u.anim = 'morir'; u.fase = 0; elegidas.delete(u); }
      else if (u.rival && !u.rival.muere) quedan++;
    }
    balas = balas.filter((b) => (b.t += dt) < b.d);
    if (!quedan) { espera += dt; if (espera > 4) { us = tropas(); elegidas.clear(); espera = 0; } }
    // --- dibujo ---
    const k = cam.tw / idx.tw, ku = k * TAM;
    I.empezar(cam, reloj);
    orden = fijos.slice();
    for (const u of us) if (u.muere < 6) orden.push({ k: u.muere > 0.7 ? u.x + u.y - 0.6 : u.x + u.y, u });
    orden.sort((a, b) => a.k - b.k);
    for (const u of us) if (!u.muere) {
      const p = I.aPantalla(cam, u.x, u.y), w = cam.tw * (u.tipo === 'jinete' ? 0.62 : 0.42), el = elegidas.has(u);
      I.marca(u.eq ? 'rombo' : 'aro', p.x, p.y, w, w / 2, el ? BLANCO : EQUIPO[u.eq], el ? 1 : 0.6);
    }
    for (const { c, u } of orden) {
      if (c) { const p = I.aPantalla(cam, c.x, c.y); I.sprite(Q[c.q], p.x, p.y, k, EQUIPO[c.equipo]); continue; }
      const p = I.aPantalla(cam, u!.x, u!.y), [ini, cant] = idx.unidades[u!.tipo][u!.anim];
      const f = u!.muere ? Math.min(cant - 1, Math.floor(u!.muere * 9)) : Math.floor(u!.fase * cant) % cant;
      I.sprite(Q[ini + u!.dir * cant + f], p.x, p.y, ku, EQUIPO[u!.eq], u!.muere > 4.5 ? Math.max(0, (6 - u!.muere) / 1.5) : 1);
    }
    for (const b of balas) {
      const f = b.t / b.d, alto = (z: number) => cam.tw * (0.3 + Math.sin(z * Math.PI) * 0.12), g = Math.min(1, f + 0.055);
      const p = I.aPantalla(cam, b.x0 + (b.x1 - b.x0) * f, b.y0 + (b.y1 - b.y0) * f), q = I.aPantalla(cam, b.x0 + (b.x1 - b.x0) * g, b.y0 + (b.y1 - b.y0) * g);
      I.linea(p.x, p.y - alto(f), q.x, q.y - alto(g), Math.max(1.2, cam.tw * 0.016), [150, 118, 76]);
    }
    for (const c of cosas) if (c.humo) {
      const p = I.aPantalla(cam, c.x + c.humo[0], c.y + c.humo[2]);
      for (let i = 0; i < 6; i++) { const f = (reloj * 0.16 + i / 6 + c.x * 0.37) % 1, r = cam.tw * (0.12 + f * 0.42); I.marca('suave', p.x + (f * f * 0.75 + Math.sin(f * 6 + i) * 0.05) * cam.tw, p.y - (c.humo[1] * 0.612 + f * 1.1) * cam.tw, r, r, [205, 200, 192], Math.sin(f * Math.PI) * 0.4); }
    }
    I.taparConNiebla(cam, reloj);
    for (const u of elegidas) { const p = I.aPantalla(cam, u.x, u.y), w = cam.tw * 0.42, y = p.y - cam.tw * (u.tipo === 'jinete' ? 0.92 : 0.66); I.linea(p.x - w / 2 - 1, y, p.x + w / 2 + 1, y, 5, [20, 16, 10], 0.8); I.linea(p.x - w / 2, y, p.x - w / 2 + w * Math.max(0, u.vida), y, 3, [96, 210, 80]); }
    if (caja) { const { x0, y0, x1, y1 } = caja; for (const [a, b, c, d] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]) I.linea(a, b, c, d, 1.5, BLANCO, 0.9); }
    I.vaciar();
    // --- medición ---
    cpu += performance.now() - t0; n++; if (n > 3) peor = Math.max(peor, real);
    if (ahora - desde > 1000) {
      Object.assign(estad, { fps: desde ? (n * 1000) / (ahora - desde) : 0, cpu: cpu / n, peor, cuadros: I.cuadros, lotes: I.lotes });
      if (estad.fps) I.aliviar(estad.fps);
      if (location.hash === '#muestra') console.log(`MUESTRA ${estad.fps.toFixed(1)} fps, ${estad.cpu.toFixed(2)} ms de procesador, nitidez ${I.escala}`);
      info.textContent = `${estad.fps.toFixed(0)} cuadros por segundo · ${us.filter((u) => !u.muere).length} unidades`;
      desde = ahora; n = 0; cpu = 0; peor = 0;
    }
  }
  let espera = 0;
  requestAnimationFrame(cuadro);
  return salir;
}

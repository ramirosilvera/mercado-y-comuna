import { MAPAS, RULES, SIZE, type MapKind } from './data';
import { random, randInt } from './rng';

export const FREE = 0, WATER = 1, ROCK = 2, FOOD = 3, WOOD = 4, ORE = 5, STONE = 6;
export const idx = (x: number, y: number) => y * SIZE + x;
export const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
const mirror = (i: number) => SIZE * SIZE - 1 - i;

/** En Los Tres Pasos las bases están más cerca una de la otra. */
export const starts = (kind: MapKind = 'llanura') => { const n = kind === 'pasos' ? Math.round((SIZE / 64) * 11) : 9; return [{ x: n, y: n }, { x: SIZE - 1 - n, y: SIZE - 1 - n }]; };

/** Mapa con simetría central: lo que hay en una punta está también, girado, en la otra. */
export function generateMap(seed: number, kind: MapKind = 'llanura') {
  const START = starts(kind), area = (SIZE / 64) ** 2;
  const r = { rng: seed | 0 };
  const tiles = new Array<number>(SIZE * SIZE).fill(FREE);
  const set = (x: number, y: number, t: number) => {
    if (!inMap(x, y)) return;
    tiles[idx(x, y)] = t;
    tiles[mirror(idx(x, y))] = t;
  };
  const nearStart = (x: number, y: number, d: number) =>
    START.some((s) => Math.max(Math.abs(s.x - x), Math.abs(s.y - y)) < d);
  const blob = (cx: number, cy: number, n: number, t: number, minStart: number) => {
    let x = cx, y = cy, placed = 0;
    for (let i = 0; i < n * 6 && placed < n; i++) {
      if (inMap(x, y) && tiles[idx(x, y)] === FREE && !nearStart(x, y, minStart)) { set(x, y, t); placed++; }
      x += randInt(r, 3) - 1;
      y += randInt(r, 3) - 1;
      if (Math.abs(x - cx) > 4 || Math.abs(y - cy) > 4) { x = cx; y = cy; }
    }
  };
  // Un río cruza el medio, con vados.
  if (kind === 'rios') {
    const amp = 1.5 + random(r) * 2, f = 0.1 + random(r) * 0.06, vado = Math.round(SIZE * (0.2 + random(r) * 0.12));
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const largo = x - y, ancho = x + y - (SIZE - 1) + amp * Math.sin(largo * f);
      if (Math.abs(ancho) > 2.6 || Math.abs(largo) > SIZE - 26) continue;
      if (Math.abs(Math.abs(largo) - vado) < 3) continue;
      set(x, y, WATER);
    }
  }
  const s = START[0], e = SIZE / 64;
  const near = (dx: number, dy: number, n: number, t: number) => {
    const cx = s.x + dx + randInt(r, 2), cy = s.y + dy + randInt(r, 2);
    blob(cx, cy, n, t, 4);
  };
  const lejos = (x: number, y: number, n: number, t: number) => blob(Math.round(x * e) + randInt(r, 4), Math.round(y * e) + randInt(r, 4), n, t, 12);
  const DIBUJOS: Partial<Record<MapKind, () => void>> = { cuenca, mosaico, camino, quintas, veta, pasos, llano, plaza, seca, cordon };
  (DIBUJOS[kind] ?? parejo)();
  if (kind === 'camino' || kind === 'veta' || kind === 'pasos' || kind === 'plaza' || kind === 'seca' || kind === 'cordon') masGrande();

  /** Pocos yacimientos, juntos y enormes; el mayor, al medio. */
  function cuenca() {
    const m = SIZE / 2, R = 11 * e, abre = random(r) * 0.5 - 0.25;
    // El borde de la cuenca: piedra a los costados, abierta de frente a las dos bases y a las ferias.
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const d = Math.hypot(x + 0.5 - m, y + 0.5 - m), a = Math.atan2(y + 0.5 - m, x + 0.5 - m);
      if (Math.abs(d - R) < 0.9 && Math.abs(Math.cos(2 * a + abre)) > 0.62) set(x, y, ROCK);
    }
    blob(Math.round(m - 3), Math.round(m - 2), 14, ORE, 12);
    blob(Math.round(m + 3), Math.round(m - 5), 10, FOOD, 12);
    // Cerca de cada base hay lo mismo que en la llanura, en menos lugares: la abundancia se disputa.
    near(7, -3, 5, FOOD); near(-6, 3, 9, WOOD); near(2, 8, 10, WOOD); near(8, 5, 4, ORE); near(-5, -5, 3, STONE);
    for (const [x, y] of [[12, 34], [34, 12]]) lejos(x, y, 20, WOOD);
    lejos(24, 40, 6, STONE);
  }
  /** Manchones chicos de todo, desparramados y sin repetir vecino. */
  function mosaico() {
    near(6, -3, 6, FOOD); near(-5, 3, 9, WOOD); near(2, 7, 9, WOOD); near(7, 5, 6, ORE); near(-5, -4, 4, STONE);
    const paso = 7, tipos = [FOOD, WOOD, ORE, WOOD, STONE, FOOD, WOOD, ORE];
    let k = randInt(r, tipos.length);
    for (let y = 3; y < SIZE / 2; y += paso) for (let x = 3; x < SIZE - 3; x += paso, k += 3) {
      const t = tipos[k % tipos.length];
      blob(x + randInt(r, 4), y + randInt(r, 4), t === WOOD ? 8 : t === ORE ? 5 : 4, t, 9);
    }
    // Una huella limpia hacia cada feria: entre tanto manchón, las caravanas se la pasaban esquivando.
    for (let i = 10; i < SIZE - 8; i++) for (let j = -1; j <= 1; j++) { set(s.x + i, s.y - 1 + j, FREE); set(s.x - 1 + j, s.y + i, FREE); }
  }
  /** Dos rutas a cada feria, separadas por una loma con monte; el metal queda del lado de la feria. */
  function camino() {
    near(7, -3, 8, FOOD); near(-6, 3, 16, WOOD); near(2, 8, 16, WOOD); near(8, 6, 5, ORE); near(-5, -5, 5, STONE);
    const hueco = 34 + randInt(r, 5);
    // La loma, a lo largo de las dos rutas: corta entre la de afuera y la del centro, con un paso.
    for (let i = Math.round(20 * e); i < 50 * e; i++) if (Math.abs(i - hueco * e) > 2 * e) for (let a = 0; a < 2 * e; a++) {
      const o = Math.round((15 + Math.sin(i / e / 4) * 1.5) * e + a), t = i % 5 < 2 ? ROCK : WOOD;
      set(i, o, t); set(o, i, t);
    }
    lejos(46, 11, 8, ORE); lejos(11, 46, 8, ORE); lejos(28, 22, 7, FOOD); lejos(22, 28, 6, STONE); lejos(27, 27, 7, ORE);
  }
  /** Parcelas separadas por setos con pasos; lo bueno de cada una queda junto, al medio. */
  function quintas() {
    near(6, -3, 8, FOOD); near(-5, 3, 14, WOOD); near(2, 6, 12, WOOD); near(6, 5, 6, ORE); near(-5, -4, 5, STONE);
    const P = 13, abre = randInt(r, 3), tipos = [ORE, FOOD, STONE, WOOD, FOOD, ORE];
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (nearStart(x, y, 9) || x + y >= SIZE) continue;
      // El camino real va de una base a la otra y ningún seto lo corta.
      if (Math.abs(x - y) < 4) continue;
      const a = (x + 5) % P, b = (y + 5) % P;
      if ((a === 0 && Math.abs(b - 6 - abre) > 3) || (b === 0 && Math.abs(a - 6 - abre) > 3)) set(x, y, WOOD);
    }
    let k = randInt(r, tipos.length);
    for (let y = 14; y < SIZE; y += P) for (let x = 1; x < SIZE; x += P, k++) if (x + y < SIZE) { blob(x, y, 5, tipos[k % 6], 10); blob(x + 2, y + 1, 3, tipos[(k + 1) % 6], 10); }
    for (let x = 27; x < SIZE - 12; x += P, k++) { blob(x, 3, 5, tipos[k % 6], 10); blob(x + 2, 4, 3, tipos[(k + 1) % 6], 10); }
  }
  /** Un cerro de metal al medio, y poca madera cerca de casa. */
  function veta() {
    const m = SIZE / 2;
    near(7, -3, 8, FOOD); near(-6, 3, 13, WOOD); near(2, 8, 12, WOOD); near(8, 5, 6, ORE); near(-5, -5, 5, STONE);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI + random(r) * 0.4; blob(Math.round(m + Math.cos(a) * 4 * e), Math.round(m + Math.sin(a) * 4 * e), 6, i % 2 ? ROCK : ORE, 12); }
    blob(Math.round(m - 1), Math.round(m - 1), 16, ORE, 12);
    lejos(21, 25, 9, ORE); lejos(26, 14, 7, FOOD); lejos(14, 27, 7, STONE); lejos(38, 13, 18, WOOD); lejos(13, 39, 18, WOOD); lejos(43, 20, 7, FOOD);
  }
  /** Una sierra cruza el Valle y deja tres pasos; las bases quedan más cerca. */
  function pasos() {
    const lado = Math.round(SIZE * 0.42);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const largo = x - y, ancho = x + y - (SIZE - 1);
      if (Math.abs(ancho) > 2 || Math.abs(largo) > SIZE - 24) continue;
      if (Math.abs(largo) < 5 || Math.abs(Math.abs(largo) - lado) < 4) continue;
      set(x, y, ROCK);
    }
    near(7, -4, 8, FOOD); near(-7, 3, 18, WOOD); near(1, 8, 16, WOOD); near(8, 2, 6, ORE); near(-5, -6, 5, STONE);
    lejos(5, 8, 8, FOOD); lejos(8, 28, 8, ORE); lejos(31, 10, 8, ORE); lejos(36, 16, 7, FOOD); lejos(16, 36, 6, STONE); lejos(4, 24, 20, WOOD); lejos(27, 4, 20, WOOD);
  }
  /** Sin obstáculos y todo repartido a distancias parejas. */
  function llano() {
    near(7, -3, 9, FOOD); near(-6, 3, 18, WOOD); near(2, 8, 18, WOOD); near(8, 6, 7, ORE); near(-5, -5, 5, STONE);
    const orden = [ORE, FOOD, WOOD, ORE, STONE, WOOD, FOOD]; let k = 0;
    for (let y = 8; y < SIZE; y += 12) for (let x = 8; x < SIZE; x += 12, k++) if (x + y < SIZE && !nearStart(x, y, 13)) blob(x, y, orden[k % 7] === WOOD ? 18 : 7, orden[k % 7], 12);
  }
  /** Una plaza vieja y despejada al medio; lo mejor la rodea y las calles llevan ahí. */
  function plaza() {
    near(7, -3, 7, FOOD); near(-6, 3, 16, WOOD); near(2, 8, 16, WOOD); near(8, 6, 5, ORE); near(-5, -5, 4, STONE);
    const m = SIZE / 2, que = [FOOD, ORE, STONE, ORE, FOOD];
    for (let i = 0; i < 5; i++) { const a = Math.PI * (0.58 + i * 0.21); blob(Math.round(m + Math.cos(a) * 12), Math.round(m - Math.sin(a) * 12), 8, que[i], 12); }
    for (const [x, y] of [[36, 9], [9, 36], [46, 18], [18, 46]]) lejos(x, y, 22, WOOD);
    for (const [x, y] of [[29, 6], [6, 29]]) lejos(x, y, 8, ROCK);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (Math.hypot(x + 0.5 - m, y + 0.5 - m) < 8) set(x, y, FREE);
  }
  /** Poco cerca de casa; del otro lado del río seco, yacimientos enteros. */
  function seca() {
    near(6, -3, 6, FOOD); near(-6, 3, 11, WOOD); near(2, 7, 11, WOOD); near(8, 5, 4, ORE); near(-5, -5, 4, STONE);
    // El río seco: una hilera de piedras con pasos anchos, entre la base y lo bueno.
    const R = 19 * e, f = random(r) * 3;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const d = Math.hypot(x - s.x, y - s.y), a = Math.atan2(y - s.y, x - s.x);
      if (Math.abs(d - R - Math.sin(a * 5 + f) * 1.2) < 0.6 && Math.sin(a * 9 + f) > 0.35) set(x, y, ROCK);
    }
    lejos(30, 14, 12, FOOD); lejos(14, 30, 12, FOOD); lejos(24, 25, 12, ORE); lejos(38, 9, 24, WOOD); lejos(9, 38, 24, WOOD); lejos(33, 24, 9, STONE); lejos(44, 20, 10, ORE);
  }
  /** Lo mejor en una franja que une las dos bases: todos trabajan sobre la misma línea. */
  function cordon() {
    near(7, -4, 6, FOOD); near(-6, 3, 13, WOOD); near(1, 8, 12, WOOD); near(-5, -5, 4, STONE); near(8, 1, 4, ORE);
    const que = [ORE, FOOD, WOOD, ORE, FOOD, STONE, WOOD];
    for (let i = 0, k = randInt(r, 3); i < 6; i++, k++) {
      const c = (17 + i * 3.1) * e, lado = i % 2 ? 4.5 : -4.5, t = que[k % que.length];
      blob(Math.round(c + lado), Math.round(c - lado), t === WOOD ? 13 : 7, t, 9);
    }
    for (const [x, y] of [[42, 8], [8, 42]]) { lejos(x, y, 16, WOOD); lejos(x - 12, y > x ? y - 12 : y, 6, ROCK); }
  }
  /** El mapa grande tiene más lugar: lleva más para juntar lejos de casa. */
  function masGrande() { if (SIZE > 64) { lejos(28, 26, 8, ORE); lejos(20, 14, 8, FOOD); lejos(12, 22, 8, FOOD); lejos(40, 10, 7, ORE); } }
  function parejo() {
  // Obstáculos y bosques del resto del mapa.
  const veces = (n: number) => Math.round(n * area);
  const [aguas, rocas, bosques, hojas] = kind === 'bosque' ? [1, 2, 20, 18] : kind === 'rios' ? [0, 4, 9, 10] : [3, 4, 9, 10];
  for (let i = 0; i < veces(aguas); i++) blob(randInt(r, SIZE), randInt(r, SIZE / 2), 8 + randInt(r, 10), WATER, 13);
  for (let i = 0; i < veces(rocas); i++) blob(randInt(r, SIZE), randInt(r, SIZE / 2), 5 + randInt(r, 6), ROCK, 13);
  for (let i = 0; i < veces(bosques); i++) blob(randInt(r, SIZE), randInt(r, SIZE / 2), hojas + randInt(r, 12), WOOD, 12);
  // Recursos propios, a distancia fija de la base (el espejo da los del rival).
  near(7, -3, 8, FOOD);
  near(-6, 3, 18, WOOD);
  near(2, 8, 18, WOOD);
  near(8, 6, 6, ORE);
  near(-5, -5, 5, STONE);
  // Recursos disputados hacia el centro. En el mapa grande se reparten más lejos.
  lejos(22, 30, 8, ORE);
  lejos(36, 18, 8, FOOD);
  lejos(14, 34, 8, ORE);
  lejos(26, 14, 6, STONE);
  lejos(18, 24, 5, STONE);
  masGrande();
  }

  // Claro alrededor de las bases.
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) set(s.x + dx, s.y + dy, FREE);

  // Ferias neutrales en las otras dos esquinas (una espejo de la otra).
  const ferias = [{ x: SIZE - 8, y: 7 }, { x: 7, y: SIZE - 8 }];
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ferias[0].x + dx, ferias[0].y + dy, FREE);

  // Caminos garantizados: entre las bases y de la base a cada feria.
  const carve = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    if (reachable(tiles, a, b)) return;
    let { x, y } = a;
    while (x !== b.x || y !== b.y) {
      if (x !== b.x && (y === b.y || random(r) < 0.5)) x += Math.sign(b.x - x);
      else y += Math.sign(b.y - y);
      for (const [ox, oy] of [[0, 0], [1, 0], [0, 1]]) if (inMap(x + ox, y + oy) && tiles[idx(x + ox, y + oy)] !== FREE) set(x + ox, y + oy, FREE);
    }
  };
  carve(START[0], START[1]);
  carve(START[0], ferias[0]);
  carve(START[0], ferias[1]);

  const rinde = MAPAS[kind].rinde ?? 1;
  const amounts = tiles.map((t) => rinde * (
    t === FOOD ? RULES.node.comida : t === WOOD ? RULES.node.materiales : t === ORE ? RULES.node.metal : t === STONE ? RULES.node.piedra : 0));
  return { tiles, amounts, ferias, starts: START.map((p) => ({ ...p })) };
}

export function reachable(tiles: number[], a: { x: number; y: number }, b: { x: number; y: number }): boolean {
  const seen = new Uint8Array(SIZE * SIZE);
  const stack = [idx(a.x, a.y)];
  seen[stack[0]] = 1;
  const goal = idx(b.x, b.y);
  while (stack.length) {
    const c = stack.pop()!;
    if (c === goal) return true;
    const x = c % SIZE, y = (c / SIZE) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inMap(nx, ny)) continue;
      const n = idx(nx, ny);
      if (!seen[n] && tiles[n] === FREE) { seen[n] = 1; stack.push(n); }
    }
  }
  return false;
}

import { MAPAS, RULES, SIZE, type MapKind } from './data';
import { random, randInt } from './rng';

export const FREE = 0, WATER = 1, ROCK = 2, FOOD = 3, WOOD = 4, ORE = 5, STONE = 6;
export const idx = (x: number, y: number) => y * SIZE + x;
export const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
const mirror = (i: number) => SIZE * SIZE - 1 - i;

export const starts = () => [{ x: 9, y: 9 }, { x: SIZE - 10, y: SIZE - 10 }];

/** Mapa con simetría central: lo que hay en una punta está también, girado, en la otra. */
export function generateMap(seed: number, kind: MapKind = 'llanura') {
  const START = starts(), area = (SIZE / 64) ** 2;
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
  if (kind === 'cuenca') cuenca(); else if (kind === 'mosaico') mosaico(); else parejo();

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
  if (SIZE > 64) { lejos(28, 26, 8, ORE); lejos(20, 14, 8, FOOD); lejos(12, 22, 8, FOOD); lejos(40, 10, 7, ORE); }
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

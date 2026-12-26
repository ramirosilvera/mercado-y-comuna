import { RULES, SIZE } from './data';
import { random, randInt } from './rng';

export const FREE = 0, WATER = 1, ROCK = 2, FOOD = 3, WOOD = 4, ORE = 5;
export const idx = (x: number, y: number) => y * SIZE + x;
export const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
const mirror = (i: number) => SIZE * SIZE - 1 - i;

export const START = [{ x: 9, y: 9 }, { x: SIZE - 10, y: SIZE - 10 }];

/** Mapa con simetría central: lo que hay en (x,y) está también en (63-x,63-y). */
export function generateMap(seed: number) {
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
  // Obstáculos y bosques del resto del mapa.
  for (let i = 0; i < 4; i++) blob(randInt(r, SIZE), randInt(r, SIZE / 2), 8 + randInt(r, 10), WATER, 13);
  for (let i = 0; i < 4; i++) blob(randInt(r, SIZE), randInt(r, SIZE / 2), 5 + randInt(r, 8), ROCK, 13);
  for (let i = 0; i < 9; i++) blob(randInt(r, SIZE), randInt(r, SIZE / 2), 10 + randInt(r, 12), WOOD, 12);
  // Recursos propios, a distancia fija de la base (el espejo da los del rival).
  const s = START[0];
  const near = (dx: number, dy: number, n: number, t: number) => {
    const cx = s.x + dx + randInt(r, 2), cy = s.y + dy + randInt(r, 2);
    blob(cx, cy, n, t, 4);
  };
  near(7, -3, 8, FOOD);
  near(-6, 3, 18, WOOD);
  near(2, 8, 18, WOOD);
  near(8, 6, 6, ORE);
  // Recursos disputados hacia el centro.
  blob(22 + randInt(r, 4), 30 + randInt(r, 4), 8, ORE, 12);
  blob(36 + randInt(r, 4), 18 + randInt(r, 4), 8, FOOD, 12);
  blob(14 + randInt(r, 4), 34 + randInt(r, 4), 8, ORE, 12);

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

  const amounts = tiles.map((t) =>
    t === FOOD ? RULES.node.comida : t === WOOD ? RULES.node.materiales : t === ORE ? RULES.node.metal : 0);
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

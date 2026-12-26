import { MAX_SIZE, SIZE } from './data';
import type { Rect } from './types';

// Memoria de trabajo reutilizada; no forma parte del estado de la partida.
const N = MAX_SIZE * MAX_SIZE;
const g = new Float64Array(N);
const parent = new Int32Array(N);
const mark = new Int32Array(N);
const closed = new Int32Array(N);
const heap: number[] = [];
const prio: number[] = [];
let run = 0;

function push(node: number, p: number) {
  let i = heap.length;
  heap.push(node); prio.push(p);
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (prio[up] <= p) break;
    heap[i] = heap[up]; prio[i] = prio[up]; i = up;
  }
  heap[i] = node; prio[i] = p;
}
function pop(): number {
  const top = heap[0];
  const node = heap.pop()!, p = prio.pop()!;
  const n = heap.length;
  if (n) {
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && prio[c + 1] < prio[c]) c++;
      if (prio[c] >= p) break;
      heap[i] = heap[c]; prio[i] = prio[c]; i = c;
    }
    heap[i] = node; prio[i] = p;
  }
  return top;
}

const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];

export const inRect = (x: number, y: number, r: Rect) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

/**
 * A* hasta cualquier casilla libre dentro de `goal`. Si no llega, devuelve el camino
 * a la casilla explorada más cercana. No corta esquinas.
 */
export function findPath(blocked: Uint8Array, sx: number, sy: number, goal: Rect, maxNodes = 5000): number[] {
  run++;
  heap.length = 0; prio.length = 0;
  const h = (x: number, y: number) => {
    const dx = x < goal.x0 ? goal.x0 - x : x > goal.x1 ? x - goal.x1 : 0;
    const dy = y < goal.y0 ? goal.y0 - y : y > goal.y1 ? y - goal.y1 : 0;
    return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy);
  };
  const start = sy * SIZE + sx;
  g[start] = 0; parent[start] = -1; mark[start] = run;
  push(start, h(sx, sy));
  let best = start, bestH = h(sx, sy), expanded = 0;
  while (heap.length && expanded < maxNodes) {
    const c = pop();
    if (closed[c] === run) continue;
    closed[c] = run; expanded++;
    const x = c % SIZE, y = (c / SIZE) | 0;
    const hc = h(x, y);
    if (hc < bestH) { bestH = hc; best = c; }
    if (hc === 0) { best = c; break; }
    for (const [dx, dy, cost] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
      const n = ny * SIZE + nx;
      if (blocked[n] || closed[n] === run) continue;
      if (dx && dy && (blocked[y * SIZE + nx] || blocked[ny * SIZE + x])) continue;
      const ng = g[c] + cost;
      if (mark[n] !== run || ng < g[n]) {
        g[n] = ng; parent[n] = c; mark[n] = run;
        push(n, ng + h(nx, ny) * 1.001);
      }
    }
  }
  const path: number[] = [];
  for (let c = best; c !== start && c !== -1; c = parent[c]) path.push(c);
  return path.reverse();
}

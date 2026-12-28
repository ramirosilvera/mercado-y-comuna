/** Gráfico de la partida: una línea por bando a lo largo del tiempo. */
import { h } from './dom';
import type { State } from '../sim/types';
import { COLOR_CSS } from '../iso/escena';

const SERIES = [['Población', 0], ['Ejército', 1], ['Recolectado', 2], ['Puntaje', 3]] as const;

export function grafico(s: State, nombres: [string, string]) {
  // Las partidas guardadas de versiones viejas no tienen el puntaje anotado.
  const P = s.puntaje ?? [], hay = P.length > 0 && P.length === s.history.length;
  let cual: number = hay ? 3 : 1;
  const lienzo = h('canvas', { class: 'grafico', role: 'img' }), lectura = h('div', { class: 'lectura' });
  const botones = h('div', { class: 'fila chica' });
  const datos = (p: number) => [0, ...(cual === 3 ? P.map((r) => r[p]) : s.history.map((r) => r[p * 3 + cual]))];
  let marca = -1;
  const pintar = () => {
    botones.replaceChildren(...SERIES.filter(([, i]) => i < 3 || hay).reverse().map(([t, i]) => h('button', { class: i === cual ? 'elegido' : '', onclick: () => { cual = i; marca = -1; pintar(); } }, t)));
    const w = lienzo.clientWidth || 520, a = lienzo.clientHeight || 170, e = Math.min(2, devicePixelRatio || 1);
    lienzo.width = w * e; lienzo.height = a * e;
    const g = lienzo.getContext('2d')!; g.scale(e, e);
    const D = [datos(0), datos(1)], n = D[0].length, crudo = Math.max(4, ...D[0], ...D[1]);
    const base = 10 ** Math.floor(Math.log10(crudo / 3)), paso = [1, 2, 5, 10].map((k) => k * base).find((k) => crudo / k <= 4)!, tope = Math.ceil(crudo / paso) * paso;
    const x0 = 40, x1 = w - 12, y0 = 10, y1 = a - 22, X = (i: number) => x0 + ((x1 - x0) * i) / Math.max(1, n - 1), Y = (v: number) => y1 - ((y1 - y0) * v) / tope;
    g.font = '11px system-ui, sans-serif'; g.fillStyle = '#c9bd9d'; g.strokeStyle = 'rgba(240,225,190,.16)'; g.lineWidth = 1;
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let v = 0; v <= tope; v += paso) { g.beginPath(); g.moveTo(x0, Y(v)); g.lineTo(x1, Y(v)); g.stroke(); g.fillText(v >= 1000 ? `${v / 1000} mil` : String(v), x0 - 5, Y(v)); }
    g.textAlign = 'center'; g.textBaseline = 'top';
    const min = (n - 1) / 6, cada = [1, 2, 5, 10].find((k) => min / k <= 7) ?? 10;
    for (let m = 0; m <= min; m += cada) g.fillText(m ? `${m} min` : '0', Math.max(x0 + 4, Math.min(x1 - 14, X(m * 6))), y1 + 6);
    g.lineJoin = 'round'; g.lineWidth = 2.4;
    for (const p of [1, 0]) { g.strokeStyle = COLOR_CSS[p]; g.beginPath(); D[p].forEach((v, i) => (i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)))); g.stroke(); }
    // Quién pasó de era, el primer ataque y las obras finales: dónde se dio vuelta la partida.
    g.font = 'bold 11px system-ui, sans-serif'; g.textBaseline = 'middle';
    const usado: number[][] = [[], []];
    for (const k of s.hitos ?? []) {
      const x = X(Math.min(n - 1, k.t / 100)); let y = y0 + 6 + k.p * 15; while (usado[k.p].some((q) => Math.abs(q - (x + y * 1000)) < 16)) y += 30; usado[k.p].push(x + y * 1000);
      g.strokeStyle = COLOR_CSS[k.p]; g.globalAlpha = 0.45; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y1); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      g.fillStyle = COLOR_CSS[k.p]; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.strokeStyle = '#1d160d'; g.stroke();
      if (k.q === 'era') { g.fillStyle = '#1d160d'; g.fillText(['I', 'II', 'III', 'IV'][(k.n ?? 1) - 1], x, y + 0.5); }
      else { g.strokeStyle = '#1d160d'; g.lineWidth = 1.8; g.beginPath(); if (k.q === 'ataque') { g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); g.moveTo(x + 3, y - 3); g.lineTo(x - 3, y + 3); } else { g.moveTo(x, y - 4); g.lineTo(x + 4, y); g.lineTo(x, y + 4); g.lineTo(x - 4, y); g.closePath(); } g.stroke(); }
    }
    const i = marca < 0 ? n - 1 : Math.max(0, Math.min(n - 1, Math.round(((marca - x0) / (x1 - x0)) * (n - 1))));
    if (marca >= 0) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(i), y0); g.lineTo(X(i), y1); g.stroke(); }
    for (const p of [0, 1]) { g.fillStyle = COLOR_CSS[p]; g.strokeStyle = '#1d160d'; g.lineWidth = 2; g.beginPath(); g.arc(X(i), Y(D[p][i]), 4, 0, 7); g.fill(); g.stroke(); }
    lectura.replaceChildren(...[0, 1].map((p) => h('span', {}, h('i', { style: `background:${COLOR_CSS[p]}` }), `${nombres[p]}: `, h('b', {}, Math.round(D[p][i])))), h('span', {}, `minuto ${Math.floor(i / 6)}`));
    lienzo.setAttribute('aria-label', `${SERIES[cual][0]}: ${nombres[0]} ${Math.round(D[0][n - 1])}, ${nombres[1]} ${Math.round(D[1][n - 1])}`);
  };
  const mover = (e: PointerEvent) => { if (e.pointerType === 'mouse' || e.buttons) { marca = e.clientX - lienzo.getBoundingClientRect().left; pintar(); } };
  lienzo.addEventListener('pointermove', mover); lienzo.addEventListener('pointerdown', mover);
  lienzo.addEventListener('pointerleave', () => { marca = -1; pintar(); });
  requestAnimationFrame(pintar);
  const Q = new Set((s.hitos ?? []).map((k) => k.q));
  const clave = [Q.has('era') && 'II a IV: pasó de era', Q.has('ataque') && '✕: primer ataque', Q.has('obra') && '◇: obra final'].filter(Boolean).join(' · ');
  return h('div', { class: 'grafico-caja' }, botones, lienzo, lectura, clave && h('small', { class: 'clave' }, clave));
}

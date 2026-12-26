/** Todo el arte del juego: dibujos vectoriales generados por código. */
import type { BuildingType, UnitType } from '../sim/data';

type G = CanvasRenderingContext2D;
export const TEAM = ['#3d8bd4', '#d8503c'];
const INK = '#1d1b16', PAPER = '#efe6cc';

const poly = (g: G, pts: number[], fill: string, stroke = true) => {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fillStyle = fill; g.fill();
  if (stroke) g.stroke();
};
const rect = (g: G, x: number, y: number, w: number, h: number, fill: string) => poly(g, [x, y, x + w, y, x + w, y + h, x, y + h], fill);
const dot = (g: G, x: number, y: number, r: number, fill: string) => {
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); g.stroke();
};

/** Ficha de la unidad en un cuadro de lado 1 centrado. Vos: círculo. Rival: rombo. */
export function drawUnit(g: G, type: UnitType, owner: number) {
  g.lineWidth = 0.06; g.strokeStyle = INK; g.lineJoin = 'round';
  if (owner === 0) dot(g, 0, 0, 0.42, TEAM[0]);
  else poly(g, [0, -0.52, 0.52, 0, 0, 0.52, -0.52, 0], TEAM[1]);
  switch (type) {
    case 'trabajador': // martillo
      rect(g, -0.04, -0.12, 0.09, 0.38, PAPER);
      rect(g, -0.2, -0.24, 0.4, 0.13, PAPER);
      break;
    case 'milicia': // escudo
      poly(g, [-0.22, -0.24, 0.22, -0.24, 0.18, 0.1, 0, 0.28, -0.18, 0.1], PAPER);
      rect(g, -0.03, -0.18, 0.06, 0.36, INK);
      break;
    case 'tirador': // mira
      g.strokeStyle = PAPER; g.lineWidth = 0.08;
      g.beginPath(); g.arc(0, 0, 0.18, 0, 7); g.moveTo(-0.3, 0); g.lineTo(0.3, 0); g.moveTo(0, -0.3); g.lineTo(0, 0.3); g.stroke();
      break;
    case 'jinete': // cabeza de caballo
      poly(g, [-0.2, 0.28, -0.14, -0.04, 0.04, -0.3, 0.1, -0.18, 0.28, 0.02, 0.2, 0.12, 0.04, 0.04, 0.14, 0.28], PAPER);
      break;
    case 'artilleria': // cañón
      poly(g, [-0.28, -0.02, 0.24, -0.26, 0.32, -0.12, -0.18, 0.12], PAPER);
      dot(g, -0.08, 0.14, 0.14, INK);
      break;
    case 'caravana': // carro
      rect(g, -0.26, -0.16, 0.52, 0.26, PAPER);
      dot(g, -0.15, 0.16, 0.09, INK); dot(g, 0.15, 0.16, 0.09, INK);
      break;
  }
}

/** Edificio en un cuadro de 0..n casillas. */
export function drawBuilding(g: G, type: BuildingType, owner: number, n: number) {
  g.lineWidth = 0.07; g.strokeStyle = INK; g.lineJoin = 'round';
  const team = TEAM[owner];
  const m = 0.12, w = n - 2 * m;
  const base = (wall = '#cbb88e', roofH = 0.42) => {
    rect(g, m, n * roofH, w, n * (1 - roofH) - m, wall);
    poly(g, [m, n * roofH, n / 2, m, n - m, n * roofH], team);
    rect(g, n / 2 - 0.2, n - m - 0.5, 0.4, 0.5, INK);
  };
  const flag = (x: number, y: number) => {
    g.beginPath(); g.moveTo(x, y + 0.7); g.lineTo(x, y); g.stroke();
    if (owner === 0) dot(g, x + 0.24, y + 0.18, 0.18, team);
    else poly(g, [x, y, x + 0.45, y + 0.2, x, y + 0.4], team);
  };
  switch (type) {
    case 'sede':
      base('#dccb9d', 0.45);
      rect(g, n / 2 - 0.35, n * 0.22, 0.7, n * 0.3, '#dccb9d');
      flag(n / 2, -0.35);
      return;
    case 'vivienda': base(); break;
    case 'deposito':
      rect(g, m, n * 0.3, w, n * 0.7 - m, '#a88d63');
      rect(g, m, n * 0.16, w, n * 0.18, team);
      for (const x of [0.3, 0.9]) rect(g, x, n - m - 0.55, 0.5, 0.5, '#d4b47c');
      break;
    case 'granja':
      rect(g, m, m, w, w, '#8a6a3c');
      g.strokeStyle = '#e1c35a'; g.lineWidth = 0.14;
      for (let y = 0.45; y < n - 0.2; y += 0.38) { g.beginPath(); g.moveTo(0.3, y); g.lineTo(n - 0.3, y); g.stroke(); }
      g.strokeStyle = INK; g.lineWidth = 0.07;
      break;
    case 'cuartel':
      rect(g, m, n * 0.32, w, n * 0.68 - m, '#b7a179');
      for (let i = 0; i < 5; i += 2) rect(g, m + (w / 5) * i, n * 0.16, w / 5, n * 0.18, team);
      g.beginPath(); g.moveTo(0.8, 1.4); g.lineTo(2.2, 2.6); g.moveTo(2.2, 1.4); g.lineTo(0.8, 2.6); g.lineWidth = 0.18; g.stroke(); g.lineWidth = 0.07;
      break;
    case 'taller':
      base('#8f8a7d', 0.4);
      rect(g, n - 0.85, 0.15, 0.35, 0.9, '#5d5850');
      dot(g, 0.85, n * 0.68, 0.38, PAPER); dot(g, 0.85, n * 0.68, 0.14, INK);
      break;
    case 'torre':
      poly(g, [0.55, n - m, 0.7, 0.5, n - 0.7, 0.5, n - 0.55, n - m], '#b3ad9c');
      rect(g, 0.45, 0.2, n - 0.9, 0.45, team);
      break;
    case 'manufactura':
      rect(g, m, n * 0.42, w, n * 0.58 - m, '#c8a86a');
      poly(g, [m, n * 0.42, m, n * 0.2, n * 0.36, n * 0.42, n * 0.36, n * 0.2, n * 0.66, n * 0.42, n * 0.66, n * 0.2, n - m, n * 0.42], team);
      for (const x of [0.45, 1.25, 2.05]) rect(g, x, n * 0.62, 0.5, 0.4, PAPER);
      break;
    case 'lonja':
      base('#a9c6bd', 0.38);
      for (const x of [0.4, 1.1, 1.8]) rect(g, x, n * 0.5, 0.35, 0.8, '#3f9c8f');
      break;
    case 'comunal':
      rect(g, m, n * 0.4, w, n * 0.6 - m, '#d2a48c');
      g.beginPath(); g.arc(n / 2, n * 0.42, n / 2 - m, Math.PI, 0); g.fillStyle = team; g.fill(); g.stroke();
      for (const x of [0.5, 1.3, 2.1]) rect(g, x, n * 0.6, 0.4, 0.55, PAPER);
      break;
    case 'consejo':
      base('#b9a8cf', 0.45);
      dot(g, n / 2, n * 0.62, 0.42, PAPER);
      poly(g, [n / 2, n * 0.5, n / 2 + 0.3, n * 0.68, n / 2 - 0.3, n * 0.68], '#8a6bbf');
      break;
    case 'puesto':
      rect(g, 0.44, 0.2, 0.12, 0.75, INK);
      poly(g, [0.55, 0.12, 0.98, 0.34, 0.55, 0.56], team);
      dot(g, 0.5, 0.9, 0.14, '#8a6bbf');
      return;
  }
  flag(n - 0.55, -0.1);
}

export function drawFeria(g: G) {
  g.lineWidth = 0.07; g.strokeStyle = INK;
  rect(g, -0.9, -0.2, 1.8, 0.9, '#caa66a');
  for (let i = 0; i < 4; i++) poly(g, [-1.1 + i * 0.55, -0.2, -0.55 + i * 0.55, -0.2, -0.825 + i * 0.55, -0.9], i % 2 ? PAPER : '#3f9c8f');
}

/** Dibuja una casilla de terreno; `s` es el lado en píxeles. */
export function drawTile(g: G, tile: number, i: number, x: number, y: number, s: number) {
  // Variación fija por casilla para que el terreno no se vea plano.
  const h = ((i * 2654435761) >>> 0) / 4294967296;
  g.fillStyle = h < 0.33 ? '#6f8a4a' : h < 0.66 ? '#718d4c' : '#6c8747';
  g.fillRect(x, y, s, s);
  g.save();
  g.translate(x, y); g.scale(s, s);
  g.lineWidth = 0.05; g.strokeStyle = 'rgba(29,27,22,.6)';
  if (tile === 1) {
    g.fillStyle = '#3f6f8c'; g.fillRect(0, 0, 1, 1);
    g.strokeStyle = '#7fb0c4';
    g.beginPath(); g.moveTo(0.15, 0.3 + h * 0.4); g.quadraticCurveTo(0.3, 0.2 + h * 0.4, 0.45, 0.3 + h * 0.4); g.stroke();
  } else if (tile === 2) {
    poly(g, [0.08, 0.9, 0.2, 0.3 + h * 0.2, 0.55, 0.08, 0.86, 0.35, 0.95, 0.92], '#8b867a');
    poly(g, [0.55, 0.08, 0.86, 0.35, 0.95, 0.92, 0.6, 0.6], '#6f6b61', false);
  } else if (tile === 3) {
    for (const [px, py] of [[0.3, 0.62], [0.68, 0.66], [0.5, 0.34]]) {
      dot(g, px, py, 0.24, '#3f6b34');
      g.fillStyle = '#d9455f'; g.fillRect(px - 0.09, py - 0.05, 0.09, 0.09); g.fillRect(px + 0.05, py + 0.04, 0.09, 0.09);
    }
  } else if (tile === 4) {
    rect(g, 0.45, 0.6, 0.12, 0.36, '#6a4a2a');
    poly(g, [0.5, 0.02, 0.9, 0.7, 0.1, 0.7], h < 0.5 ? '#2f5a34' : '#38663a');
  } else if (tile === 5) {
    poly(g, [0.1, 0.85, 0.3, 0.4, 0.55, 0.55, 0.75, 0.25, 0.92, 0.85], '#5f6670');
    for (const [px, py] of [[0.32, 0.65], [0.7, 0.55], [0.55, 0.75]]) poly(g, [px, py - 0.1, px + 0.09, py, px, py + 0.1, px - 0.09, py], '#cfe0ee', false);
  }
  g.restore();
}

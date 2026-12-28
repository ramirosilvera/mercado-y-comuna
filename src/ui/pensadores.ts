/** Elegir pensador al pasar de era: dos medallones, su idea y el golpe que deja. */
import { GOLPES, opciones, pensador } from '../sim/pensadores';
import { bloqueDe, RULES } from '../sim/data';
import type { GolpeId, State } from '../sim/types';
import { h } from './dom';
import { icono } from './iconos';

interface Cara { pelo: string; barba?: 'larga' | 'corta' | 'patillas'; bigote?: boolean; lentes?: boolean; peinado: 'corto' | 'calvo' | 'rodete' | 'melena' | 'raya' | 'gorro'; saco: string; piel?: string }
/** Medallones propios, dibujados con formas simples: cada uno se reconoce por el pelo, la barba y la ropa. */
const CARAS: Record<GolpeId, { mercado: Cara; comuna: Cara }> = {
  vista: { mercado: { pelo: '#3a2a1c', peinado: 'raya', saco: '#2d3a55' }, comuna: { pelo: '#2a1c14', peinado: 'rodete', saco: '#7a2f3a', piel: '#e6b48c' } },
  faena: { mercado: { pelo: '#a39a8a', peinado: 'melena', lentes: true, saco: '#6a4a2c' }, comuna: { pelo: '#8a7a64', peinado: 'corto', barba: 'patillas', saco: '#2f3d2f' } },
  obra: { mercado: { pelo: '#6a5a48', peinado: 'corto', saco: '#27303f' }, comuna: { pelo: '#5a4a3a', peinado: 'melena', barba: 'larga', saco: '#35506a' } },
  corte: { mercado: { pelo: '#3c2c1e', peinado: 'raya', barba: 'larga', saco: '#1f242c' }, comuna: { pelo: '#cfc8ba', peinado: 'corto', bigote: true, saco: '#4a3a2c', piel: '#d9a07a' } },
  refuerzo: { mercado: { pelo: '#d8d2c4', peinado: 'calvo', lentes: true, saco: '#3a3f4a' }, comuna: { pelo: '#4a3626', peinado: 'raya', barba: 'larga', saco: '#2a2a2e' } },
  animo: { mercado: { pelo: '#c9c3b6', peinado: 'raya', bigote: true, lentes: true, saco: '#4a4a52' }, comuna: { pelo: '#17120e', peinado: 'raya', saco: '#5a2a2a', piel: '#dba67e' } },
};
export function medallon(id: GolpeId, b: 'mercado' | 'comuna') {
  const c = CARAS[id][b], T = 'stroke="#2a1c0c" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"', piel = c.piel ?? '#ecc39c', p = `fill="${c.pelo}" ${T}`;
  const s = document.createElement('span'); s.className = 'medallon';
  s.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#c79a3c" stroke="#5b3b1c" stroke-width="2"/><circle cx="32" cy="32" r="25.500" fill="${b === 'mercado' ? '#2f4a6a' : '#7a2c2a'}" stroke="#5b3b1c" stroke-width="1.400"/><clipPath id="m-${id}-${b}"><circle cx="32" cy="32" r="25"/></clipPath><g clip-path="url(#m-${id}-${b})">
${c.peinado === 'melena' ? `<path d="M19 26c0-14 26-14 26 0l2 18H17z" ${p}/>` : ''}${c.peinado === 'rodete' ? `<circle cx="32" cy="12" r="5.500" ${p}/><path d="M20 28c-1-16 25-16 24 0l-1 9H21z" ${p}/>` : ''}
<path d="M9 62c1-12 11-16 23-16s22 4 23 16z" fill="${c.saco}" ${T}/><path d="M27 45l5 9 5-9z" fill="#f3ead2" ${T}/>
<path d="M22 27c0-14 20-14 20 0v7c0 7-5 12-10 12s-10-5-10-12z" fill="${piel}" ${T}/>
${c.barba === 'larga' ? `<path d="M22 32c1 5 4 5 5 4 2-2 8-2 10 0 1 1 4 1 5-4 1 12-3 21-10 21s-11-9-10-21z" ${p}/>` : c.barba === 'patillas' ? `<path d="M21.500 25c-1 7 0 13 4 16l-1-14zM42.500 25c1 7 0 13-4 16l1-14z" ${p}/>` : ''}
${c.peinado === 'calvo' ? `<path d="M21 31c-2-4-1-9 2-11l1 9zM43 31c2-4 1-9-2-11l-1 9z" ${p}/>` : c.peinado === 'raya' ? `<path d="M21 27c-1-14 9-14 13-13 7 0 10 6 9 13l-3-6c-6 0-10-1-13-4-1 5-4 6-6 10z" ${p}/>` : c.peinado === 'rodete' ? `<path d="M21 28c1-9 6-12 11-13 5 1 10 4 11 13-2-6-6-9-11-9s-9 3-11 9z" ${p}/>` : `<path d="M21 27c-1-15 23-15 22 0-1-4-3-7-6-8-4 1-9 0-11-1-3 2-4 5-5 9z" ${p}/>`}
<circle cx="28" cy="29.500" r="1.300" fill="#2a1c0c"/><circle cx="36" cy="29.500" r="1.300" fill="#2a1c0c"/><path d="M32 30l-1 5h2" fill="none" ${T}/>
${c.lentes ? '<circle cx="28" cy="29.500" r="3.600" fill="none" stroke="#2a1c0c" stroke-width="1.300"/><circle cx="36" cy="29.500" r="3.600" fill="none" stroke="#2a1c0c" stroke-width="1.300"/><path d="M31.500 29h1" stroke="#2a1c0c" stroke-width="1.300"/>' : ''}
${c.bigote || c.barba === 'larga' ? `<path d="M26.500 38c2-2.500 4-2 5.500-1 1.500-1 3.500-1.500 5.500 1-2 1-4 1-5.500 0-1.500 1-3.500 1-5.500 0z" ${p}/>` : '<path d="M29 39.500c2 1.300 4 1.300 6 0" fill="none" stroke="#2a1c0c" stroke-width="1.500" stroke-linecap="round"/>'}</g></svg>`;
  return s;
}
export function pensadorScreen(s: State, era: number, elegir: (id: GolpeId) => void, despues: () => void) {
  const b = bloqueDe(s.players[0].civ);
  return h('div', { class: 'pantalla' }, h('div', { class: 'caja elige-p' },
    h('small', { class: 'sobre' }, `Era ${RULES.eras[era - 1].nombre}`), h('h2', {}, '¿A quién vas a leer?'),
    h('div', { class: 'dos' }, ...opciones(era).map((id) => { const P = pensador(s, 0, id); return h('button', { class: 'pensador', 'aria-label': P.quien, onclick: () => elegir(id) },
      medallon(id, b), h('span', {}, h('b', {}, P.quien), h('small', {}, P.idea), h('strong', {}, icono('golpe'), P.golpe), h('em', {}, GOLPES[id].efecto))); })),
    h('p', { class: 'nota' }, 'Te deja un golpe que se usa una sola vez, cuando quieras.'),
    h('div', { class: 'fila pie' }, h('button', { onclick: despues }, 'Lo elijo después'))));
}

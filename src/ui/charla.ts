/** «Decir algo»: provocaciones por número, como en los viejos tiempos, y palabras mágicas. */
import { FRASES } from '../audio/turnos';
import { h } from './dom';

export const DICHOS = 14;
export const dicho = (n: number) => FRASES[`dicho-${n}`]?.[1] ?? '';
export function charlaScreen(decir: (texto: string) => void, volver: () => void) {
  const caja = h('input', { type: 'text', maxlength: 40, placeholder: 'Un número o unas palabras', 'aria-label': 'Qué decir', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'send' });
  const va = () => { const t = caja.value.trim(); if (t) decir(t); else volver(); };
  caja.addEventListener('keydown', (e) => { if (e.key === 'Enter') { va(); e.preventDefault(); } else if (e.key === 'Escape') { volver(); e.preventDefault(); } e.stopPropagation(); });
  const p = h('div', { class: 'pantalla' }, h('div', { class: 'caja charla' }, h('h2', {}, 'Decir algo'),
    h('div', { class: 'fila' }, caja, h('button', { class: 'principal', onclick: va }, 'Decir')),
    h('div', { class: 'dichos' }, ...Array.from({ length: DICHOS }, (_, i) => h('button', { onclick: () => decir(String(i + 1)) }, h('b', {}, i + 1), h('span', {}, i === 10 ? '(risa)' : dicho(i + 1))))),
    h('p', { class: 'nota' }, 'Dicen que en el Valle todavía hay palabras mágicas.'),
    h('div', { class: 'fila pie' }, h('button', { onclick: volver }, 'Volver'))));
  // Con teclado de verdad se escribe directo; en el teléfono, primero la lista: el teclado la taparía.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) setTimeout(() => caja.focus(), 30);
  return p;
}

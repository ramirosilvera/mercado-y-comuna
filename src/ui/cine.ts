/** Lo que se ve encima de una escena: franjas de cine, subtítulo, rótulo, la rueda y los botones. */
import { medidorDe, type Funcion } from '../escenas';
import { CAMPANA } from '../campana';
import { h } from './dom';
import { icono } from './iconos';

export interface Cine { el: HTMLElement; toma(): void; cuadro(): void }
export function cine(f: Funcion, seguir: () => void, saltar: () => void): Cine {
  const tinte = h('div', { class: 'cine-tinte' }), quien = h('b', {}), dice = h('span', {}), rotulo = h('div', { class: 'cine-rotulo' });
  const cuanto = h('span', {}), lleno = h('i', {}), debe = h('small', {}), medidor = h('div', { class: 'cine-rueda' }, h('div', {}, icono(f.s.players[0].civ), cuanto), h('div', { class: 'vida obra' }, lleno), debe);
  const titulo = h('div', { class: 'cine-titulo' }, h('small', {}, f.g.titulo));
  const el = h('div', { class: 'cine' }, tinte, h('div', { class: 'cine-arriba' }, titulo, h('button', { onclick: saltar }, 'Saltar')), medidor, rotulo,
    h('div', { class: 'cine-abajo' }, h('p', { 'aria-live': 'polite' }, quien, dice), h('button', { onclick: seguir }, 'Seguir')));
  let visto = '';
  const c: Cine = {
    el,
    toma() { const t = f.actual, q = CAMPANA.consejeros[t.dice]; el.dataset.dice = t.dice; quien.textContent = `${q.nombre}: `; dice.textContent = t.texto; tinte.style.opacity = String(t.tinte); medidor.classList.toggle('se-ve', !!t.dato); rotulo.classList.remove('se-ve'); rotulo.textContent = t.rotulo ?? ''; },
    cuadro() {
      if (f.actual.rotulo && f.va() > 0.5) rotulo.classList.add('se-ve');
      if (!f.actual.dato) return;
      const d = medidorDe(f.s), k = `${d.texto}|${d.nota}`; if (k === visto) return; visto = k;
      cuanto.textContent = d.texto; lleno.style.width = `${Math.round(Math.min(1, d.lleno) * 100)}%`; debe.textContent = d.nota;
    },
  };
  c.toma(); return c;
}

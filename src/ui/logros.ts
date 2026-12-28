/** Pantalla de logros y el cartel que sale al conseguir uno. */
import { LOGRO_IDS, LOGROS, type LogroId } from '../logros';
import { h } from './dom';
import { icono } from './iconos';

export function logrosScreen(tiene: LogroId[], volver: () => void) {
  const fila = (k: LogroId) => { const [t, d, secreto] = LOGROS[k] as readonly [string, string, string?], si = tiene.includes(k); return h('div', { class: `logro ${si ? 'si' : ''}` }, icono(si ? 'trofeo' : 'candado'), h('span', {}, h('b', {}, si || !secreto ? t : '???'), h('small', {}, d))); };
  return h('div', { class: 'pantalla' }, h('div', { class: 'caja' }, h('h2', {}, 'Logros'), h('p', { class: 'nota' }, `${tiene.filter((k) => k in LOGROS).length} de ${LOGRO_IDS.length}. Se guardan en este aparato.`),
    h('div', { class: 'logros' }, ...LOGRO_IDS.map(fila)), h('div', { class: 'fila pie' }, h('button', { class: 'principal', onclick: volver }, 'Volver'))));
}
export const tarjetaLogro = (l: LogroId[]) => h('div', { class: 'logro-nuevo', role: 'status' }, icono('trofeo'), h('span', {}, h('small', {}, l.length > 1 ? `${l.length} logros nuevos` : 'Logro nuevo'), h('b', {}, l.map((k) => LOGROS[k][0]).join(' · '))));

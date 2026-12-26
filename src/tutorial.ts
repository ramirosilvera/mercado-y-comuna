/** Tutorial interactivo: cada paso avanza cuando se cumple lo pedido. */
import { addUnit, createGame, updateFog } from './sim/state';
import type { State } from './sim/types';

export interface Step { text: string; enter?(s: State): void; done(s: State, ctx: Ctx): boolean }
export interface Ctx { panned: number; selection: Set<number> }

export const createTutorial = () => createGame(3, [{ civ: 'talleres', bot: null }, { civ: 'liga', bot: null }]);

const mine = (s: State, type: string) => s.ents.filter((e) => e.owner === 0 && e.type === type);
let marks = 0;

export const STEPS: Step[] = [
  { text: 'Arrastrá con un dedo para mover la cámara. Con dos dedos, pellizcá para acercar o alejar.', done: (_s, c) => c.panned > 120 },
  { text: 'Tocá un Trabajador para seleccionarlo. Si dejás apretado y arrastrás, seleccionás varios.',
    done: (s, c) => mine(s, 'trabajador').some((u) => c.selection.has(u.id)) },
  { text: 'Con trabajadores seleccionados, tocá un arbusto, un árbol o una veta para que recolecten.',
    done: (s) => mine(s, 'trabajador').some((u) => u.kind === 'unit' && u.order.t === 'gather') },
  { text: 'Falta lugar para más gente. Seleccioná un trabajador, tocá Construir y levantá una Vivienda.',
    done: (s) => mine(s, 'vivienda').some((b) => b.kind === 'building' && b.done) },
  { text: 'Ahora construí un Cuartel. Te dimos recursos de regalo.',
    enter: (s) => { s.players[0].res.materiales += 200; s.players[0].res.comida += 200; },
    done: (s) => mine(s, 'cuartel').some((b) => b.kind === 'building' && b.done) },
  { text: 'Tocá el Cuartel y entrená dos Milicias.', done: (s) => mine(s, 'milicia').length >= 2 },
  { text: 'Apareció un Jinete rival cerca de tu base. Tocá ⚔️ para elegir a tu ejército y después tocá al enemigo.',
    enter: (s) => {
      const st = s.starts[0];
      addUnit(s, 1, 'jinete', st.x + 4.5, st.y + 4.5);
      updateFog(s);
      marks = s.players[0].stats.killed;
    },
    done: (s) => s.players[0].stats.killed > marks },
  { text: '¡Listo! La Milicia le gana al Jinete, el Jinete al Tirador y el Tirador a la Milicia. Para ganar, destruí la Sede rival.', done: () => false },
];

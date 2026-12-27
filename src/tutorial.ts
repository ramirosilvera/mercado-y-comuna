/** Tutorial interactivo: cada paso avanza cuando se cumple lo pedido. */
import { addUnit, createGame, updateFog } from './sim/state';
import { isTroop } from './sim/data';
import type { State } from './sim/types';

export interface Step { text: string; /** Texto para mouse, si cambia. */ pc?: string; enter?(s: State): { x: number; y: number } | void; done(s: State, ctx: Ctx): boolean }
export interface Ctx { panned: number; selection: Set<number>; grupos: Map<number, number[]> }

export const createTutorial = () => createGame(3, [{ civ: 'talleres', bot: null }, { civ: 'liga', bot: null }]);

const mine = (s: State, type: string) => s.ents.filter((e) => e.owner === 0 && e.type === type);
const listo = (s: State, type: string) => mine(s, type).some((b) => b.kind === 'building' && b.done);
let marks = 0;
/** Lo que ya estaba haciendo la tropa al empezar el paso del Jinete: cualquier orden distinta la dio el jugador. */
let previas = new Set<object>();

export const STEPS: Step[] = [
  { text: 'Arrastrá con un dedo para mover la cámara. Con dos dedos, pellizcá para acercar o alejar.', pc: 'Mové la cámara con las flechas o arrastrando con el botón del medio. La rueda acerca y aleja.', done: (_s, c) => c.panned > 120 },
  { enter: (s) => s.starts[0], text: 'Tocá un Trabajador para elegirlo. Si dejás apretado y arrastrás, elegís a varios.', pc: 'Hacé clic en un Trabajador para elegirlo. Arrastrando con el botón izquierdo elegís a varios.',
    done: (s, c) => mine(s, 'trabajador').some((u) => c.selection.has(u.id)) },
  { text: 'Con trabajadores elegidos, tocá un arbusto, un árbol, una veta de metal o de piedra para que junten.', pc: 'Con trabajadores elegidos, hacé clic derecho en un arbusto, un árbol o una veta para que junten.',
    done: (s) => mine(s, 'trabajador').some((u) => u.kind === 'unit' && u.order.t === 'gather') },
  { text: 'Falta lugar para más gente. Elegí un trabajador, tocá Construir y levantá una Vivienda. Con más trabajadores va más rápido.',
    done: (s) => listo(s, 'vivienda') },
  { text: 'Ahora construí un Cuartel. Te dimos recursos de regalo.',
    enter: (s) => { s.players[0].res.materiales += 200; s.players[0].res.comida += 250; s.players[0].res.piedra += 60; },
    done: (s) => listo(s, 'cuartel') },
  { enter: (s) => { const c = mine(s, 'cuartel')[0]; return c && { x: c.x + 1.5, y: c.y + 1.5 }; }, text: 'Tocá el Cuartel y entrená dos Lanceros. Si mantenés apretado un botón, ves qué hace.', pc: 'Elegí el Cuartel y entrená dos Lanceros. Dejando el mouse sobre un botón ves qué hace.', done: (s) => mine(s, 'lancero').length >= 2 },
  { text: 'Hay un Jinete rival merodeando: ahí lo tenés. Tocá las espadas cruzadas para elegir a tu ejército y después tocá al enemigo.', pc: 'Hay un Jinete rival merodeando: ahí lo tenés. Hacé clic en las espadas cruzadas para elegir a tu ejército y clic derecho en el enemigo.',
    enter: (s) => {
      const st = s.starts[0];
      // Todos quietos (los propios y el rival): si no, lo matan antes de que se llegue a leer.
      for (const e of s.ents) if (e.owner === 0 && e.kind === 'unit') e.stance = 'quieta';
      previas = new Set(s.ents.flatMap((e) => (e.owner === 0 && e.kind === 'unit' ? [e.order] : [])));
      // Fuera del alcance de las flechas de la Sede (6) y dentro de su vista (9).
      const j = addUnit(s, 1, 'jinete', st.x + 8.5, st.y + 0.5);
      j.stance = 'quieta';
      updateFog(s);
      marks = s.players[0].stats.killed;
      // El rival queda cerca del centro (en un teléfono chico, más al costado lo tapan los botones) y el ejército se sigue viendo.
      return { x: st.x + 6.5, y: st.y + 0.5 };
    },
    done: (s) => {
      // Con la primera orden vuelven a pelear solos: quien toca apenas al costado del Jinete no se queda mirándolo.
      const tropa = s.ents.flatMap((e) => (e.owner === 0 && e.kind === 'unit' && isTroop(e.type) ? [e] : []));
      if (tropa.some((u) => u.stance === 'quieta' && (u.order.t === 'move' || u.order.t === 'amove' || u.order.t === 'attack') && !previas.has(u.order))) for (const u of tropa) u.stance = 'agresiva';
      return s.players[0].stats.killed > marks;
    } },
  { text: 'Con los trabajadores elegidos, tocá Construir, después Muralla, y arrastrá sobre el mapa para trazarla.', pc: 'Con trabajadores elegidos, hacé clic en Construir, después en Muralla, y arrastrá sobre el mapa para trazarla.', done: (s) => mine(s, 'muralla').length >= 3 },
  { text: '¡Listo! El Lancero le gana al Jinete, el Jinete al Tirador y el Tirador a la infantería. El Ariete tira abajo edificios. Se gana destruyendo la Sede rival o cumpliendo la idea de tu facción: tocá el tablero de arriba a la derecha para ver cómo vas.', done: () => false },
];

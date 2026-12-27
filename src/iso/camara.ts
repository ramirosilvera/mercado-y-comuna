/**
 * Inclinación de la cámara: el único lugar donde se decide. La usan el motor y el estudio que retrata
 * los modelos (tools/arte/estudio.js), así que cambiarla obliga a volver a generar el arte.
 */
export const ANGULO = 40;
const r = (ANGULO * Math.PI) / 180;
/** Alto de una casilla en pantalla, por cada punto de ancho. */
export const RAZON = Math.sin(r);
/** Cuánto baja en pantalla avanzar una casilla en x o en y, en anchos de casilla. */
export const BAJA = RAZON / 2;
/** Cuánto sube en pantalla una casilla de altura, en anchos de casilla. */
export const SUBE = Math.cos(r) / Math.SQRT2;

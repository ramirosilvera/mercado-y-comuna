/** Gestos con el dedo, mouse y teclado. */
export interface Caja { x0: number; y0: number; x1: number; y1: number }
export interface Gestures {
  /** El dedo se apoyó: acá se decide qué tocó, antes de que algo se mueva. */
  apoya(x: number, y: number): void;
  /** El toque terminó o pasó a ser otra cosa (arrastrar, pellizcar). */
  suelta(): void;
  /** Toque con el dedo: elige u ordena según el caso. */
  tap(x: number, y: number, double: boolean): void;
  /** Clic izquierdo: elige. */
  click(x: number, y: number, double: boolean, mas: boolean, todos: boolean): void;
  /** El dedo quedó apoyado sin moverse, y se soltó ahí mismo. Devuelve si hizo algo. */
  mantiene(x: number, y: number): void; largo(x: number, y: number): boolean;
  /** Clic derecho: ordena. */
  orden(x: number, y: number, mas: boolean): void;
  /** El mouse pasó por acá sin apretar nada. */
  sobre(x: number, y: number): void;
  pan(dx: number, dy: number): void;
  zoom(factor: number, x: number, y: number): void;
  /** Arrastre propio (trazar una muralla). Si devuelve true, no mueve la cámara. */
  trazo(x: number, y: number, fase: 'empieza' | 'sigue' | 'termina' | 'corta'): boolean;
  box(b: Caja | null, done: boolean, mas: boolean): void;
}

/**
 * Mantener apretado; desde cuánto el mapa sigue al dedo; hasta cuánto se corre un toque que sigue siendo toque
 * (más si fue rápido); y el recuadro más chico que se toma en serio. En puntos y milisegundos.
 */
const HOLD_MS = 360, SLOP = 12, TEMBLOR = 18, APURO = 26, APURO_MS = 280, RECUADRO = 30;

export function bindInput(el: HTMLElement, h: Gestures) {
  const points = new Map<number, { x: number; y: number }>();
  let start = { x: 0, y: 0 }, moved = false, boxing = false, multi = false, trazando = false;
  let hold = 0, pinch = 0, lastTap = { t: 0, x: 0, y: 0 };
  let boton = -1, antes = { x: 0, y: 0 }, desde = 0, lejos = 0, corrido = { x: 0, y: 0 };

  const cancelHold = () => { clearTimeout(hold); hold = 0; };
  /** Olvida todo: el sistema a veces se queda con un dedo y nunca avisa que se levantó. */
  const olvidar = () => {
    cancelHold(); points.clear(); h.suelta();
    if (trazando) { trazando = false; h.trazo(start.x, start.y, 'corta'); }
    if (boxing) { boxing = false; h.box(null, true, false); }
    moved = multi = false;
  };
  const dist = () => { const [a, b] = [...points.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const caja = (e: PointerEvent): Caja => ({ x0: Math.min(start.x, e.clientX), y0: Math.min(start.y, e.clientY), x1: Math.max(start.x, e.clientX), y1: Math.max(start.y, e.clientY) });
  const doble = (x: number, y: number, now: number) => {
    const d = now - lastTap.t < 360 && Math.hypot(x - lastTap.x, y - lastTap.y) < 40;
    lastTap = { t: d ? 0 : now, x, y };
    return d;
  };

  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch { /* punteros sintéticos */ }
    if (e.pointerType === 'mouse') {
      if (boton >= 0) return;
      boton = e.button; moved = false; start = antes = { x: e.clientX, y: e.clientY };
      if (boton === 0) trazando = h.trazo(e.clientX, e.clientY, 'empieza');
      if (boton === 2) h.orden(e.clientX, e.clientY, e.shiftKey);
      return;
    }
    // El primer dedo de un gesto: si quedaba otro anotado, es uno que se perdió.
    if (e.isPrimary && points.size) olvidar();
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (points.size === 1) {
      start = { x: e.clientX, y: e.clientY };
      moved = false; boxing = false; multi = false; desde = e.timeStamp; lejos = 0; corrido = { x: 0, y: 0 };
      trazando = h.trazo(e.clientX, e.clientY, 'empieza');
      if (!trazando) h.apoya(start.x, start.y);
      if (!trazando) hold = window.setTimeout(() => {
        boxing = true;
        navigator.vibrate?.(20);
        h.mantiene(start.x, start.y);
        h.box({ x0: start.x, y0: start.y, x1: start.x, y1: start.y }, false, false);
      }, HOLD_MS);
    } else {
      cancelHold(); h.suelta();
      multi = true;
      if (trazando) { trazando = false; h.trazo(e.clientX, e.clientY, 'corta'); }
      if (boxing) { boxing = false; h.box(null, true, false); }
      pinch = dist();
    }
  });

  el.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      if (boton < 0) return h.sobre(e.clientX, e.clientY);
      if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5) moved = true;
      if (boton === 0) { if (trazando) h.trazo(e.clientX, e.clientY, 'sigue'); else if (moved) h.box(caja(e), false, e.shiftKey); }
      if (boton === 1) h.pan(e.clientX - antes.x, e.clientY - antes.y);
      antes = { x: e.clientX, y: e.clientY };
      return;
    }
    const p = points.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (points.size >= 2) {
      const d = dist();
      const [a, b] = [...points.values()];
      if (pinch > 0 && d > 0) h.zoom(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinch = d;
      h.pan(dx / 2, dy / 2);
      return;
    }
    if (trazando) { moved = true; h.trazo(e.clientX, e.clientY, 'sigue'); return; }
    const d = Math.hypot(e.clientX - start.x, e.clientY - start.y); lejos = Math.max(lejos, d);
    if (!moved && d > (boxing ? RECUADRO : SLOP)) {
      moved = true;
      if (!boxing) cancelHold();
    }
    if (lejos > APURO) h.suelta();
    if (boxing) h.box(caja(e), false, false);
    else if (moved && !multi) { corrido.x += dx; corrido.y += dy; h.pan(dx, dy); }
  });

  const up = (e: PointerEvent, cancelled: boolean) => {
    if (e.pointerType === 'mouse') {
      // El navegador avisa "soltó" recién cuando no queda ningún botón apretado.
      const b = boton; boton = -1;
      if (b !== 0) return;
      if (trazando) { trazando = false; h.trazo(e.clientX, e.clientY, cancelled ? 'corta' : 'termina'); return; }
      if (moved) return h.box(cancelled ? null : caja(e), true, e.shiftKey);
      if (!cancelled) h.click(e.clientX, e.clientY, doble(e.clientX, e.clientY, e.timeStamp), e.shiftKey, e.ctrlKey || e.metaKey);
      return;
    }
    if (!points.delete(e.pointerId)) return;
    if (points.size) return;
    cancelHold();
    try {
    if (trazando) { trazando = false; h.trazo(e.clientX, e.clientY, cancelled ? 'corta' : 'termina'); return; }
    if (boxing) {
      boxing = false;
      h.box(cancelled || !moved ? null : caja(e), true, false);
      if (moved || (!cancelled && h.largo(start.x, start.y))) return;
    }
    if (multi || cancelled) return;
    // Un toque rápido que se corrió unos puntos sigue siendo un toque: deshace lo que movió el mapa.
    if (moved) { if (lejos > (e.timeStamp - desde < APURO_MS ? APURO : TEMBLOR)) return; h.pan(-corrido.x, -corrido.y); }
    // Vale donde se apoyó: al levantarse, el dedo gira y se corre.
    h.tap(start.x, start.y, doble(start.x, start.y, e.timeStamp));
    } finally { h.suelta(); }
  };
  el.addEventListener('pointerup', (e) => up(e, false));
  el.addEventListener('pointercancel', (e) => up(e, true));
  window.addEventListener('blur', olvidar); document.addEventListener('visibilitychange', () => { if (document.hidden) olvidar(); });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
  el.addEventListener('wheel', (e) => { e.preventDefault(); h.zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.0025), e.clientX, e.clientY); }, { passive: false });
}

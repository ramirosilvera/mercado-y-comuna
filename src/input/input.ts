/** Gestos con el dedo, mouse y teclado. */
export interface Caja { x0: number; y0: number; x1: number; y1: number }
export interface Gestures {
  /** Toque con el dedo: elige u ordena según el caso. */
  tap(x: number, y: number, double: boolean): void;
  /** Clic izquierdo: elige. */
  click(x: number, y: number, double: boolean, mas: boolean): void;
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

const HOLD_MS = 320, SLOP = 10;

export function bindInput(el: HTMLElement, h: Gestures) {
  const points = new Map<number, { x: number; y: number }>();
  let start = { x: 0, y: 0 }, moved = false, boxing = false, multi = false, trazando = false;
  let hold = 0, pinch = 0, lastTap = { t: 0, x: 0, y: 0 };
  let boton = -1, antes = { x: 0, y: 0 };

  const cancelHold = () => { clearTimeout(hold); hold = 0; };
  const dist = () => { const [a, b] = [...points.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const caja = (e: PointerEvent): Caja => ({ x0: Math.min(start.x, e.clientX), y0: Math.min(start.y, e.clientY), x1: Math.max(start.x, e.clientX), y1: Math.max(start.y, e.clientY) });
  const doble = (x: number, y: number) => {
    const now = performance.now(), d = now - lastTap.t < 320 && Math.hypot(x - lastTap.x, y - lastTap.y) < 30;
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
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (points.size === 1) {
      start = { x: e.clientX, y: e.clientY };
      moved = false; boxing = false; multi = false;
      trazando = h.trazo(e.clientX, e.clientY, 'empieza');
      if (!trazando) hold = window.setTimeout(() => {
        boxing = true;
        navigator.vibrate?.(20);
        h.box({ x0: start.x, y0: start.y, x1: start.x, y1: start.y }, false, false);
      }, HOLD_MS);
    } else {
      cancelHold();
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
    if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > SLOP) {
      moved = true;
      if (!boxing) cancelHold();
    }
    if (boxing) h.box(caja(e), false, false);
    else if (moved && !multi) h.pan(dx, dy);
  });

  const up = (e: PointerEvent, cancelled: boolean) => {
    if (e.pointerType === 'mouse') {
      // El navegador avisa "soltó" recién cuando no queda ningún botón apretado.
      const b = boton; boton = -1;
      if (b !== 0) return;
      if (trazando) { trazando = false; h.trazo(e.clientX, e.clientY, cancelled ? 'corta' : 'termina'); return; }
      if (moved) return h.box(cancelled ? null : caja(e), true, e.shiftKey);
      if (!cancelled) h.click(e.clientX, e.clientY, doble(e.clientX, e.clientY), e.shiftKey);
      return;
    }
    if (!points.delete(e.pointerId)) return;
    if (points.size) return;
    cancelHold();
    if (trazando) { trazando = false; h.trazo(e.clientX, e.clientY, cancelled ? 'corta' : 'termina'); return; }
    if (boxing) {
      boxing = false;
      h.box(cancelled || !moved ? null : caja(e), true, false);
      if (moved) return;
    }
    if (moved || multi || cancelled) return;
    h.tap(e.clientX, e.clientY, doble(e.clientX, e.clientY));
  };
  el.addEventListener('pointerup', (e) => up(e, false));
  el.addEventListener('pointercancel', (e) => up(e, true));
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
  el.addEventListener('wheel', (e) => { e.preventDefault(); h.zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.0025), e.clientX, e.clientY); }, { passive: false });
}

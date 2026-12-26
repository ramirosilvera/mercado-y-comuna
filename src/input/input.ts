/** Gestos: arrastrar (cámara), pellizcar (zoom), tocar, y mantener + arrastrar (selección de grupo). */
export interface Gestures {
  tap(x: number, y: number, double: boolean): void;
  pan(dx: number, dy: number): void;
  zoom(factor: number, x: number, y: number): void;
  box(b: { x0: number; y0: number; x1: number; y1: number } | null, done: boolean): void;
}

const HOLD_MS = 320, SLOP = 10;

export function bindInput(el: HTMLElement, h: Gestures) {
  const points = new Map<number, { x: number; y: number }>();
  let start = { x: 0, y: 0 }, moved = false, boxing = false, multi = false;
  let hold = 0, pinch = 0, lastTap = { t: 0, x: 0, y: 0 };

  const cancelHold = () => { clearTimeout(hold); hold = 0; };
  const dist = () => { const [a, b] = [...points.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };

  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch { /* punteros sintéticos */ }
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (points.size === 1) {
      start = { x: e.clientX, y: e.clientY };
      moved = false; boxing = false; multi = false;
      hold = window.setTimeout(() => {
        boxing = true;
        navigator.vibrate?.(20);
        h.box({ x0: start.x, y0: start.y, x1: start.x, y1: start.y }, false);
      }, HOLD_MS);
    } else {
      cancelHold();
      multi = true;
      if (boxing) { boxing = false; h.box(null, true); }
      pinch = dist();
    }
  });

  el.addEventListener('pointermove', (e) => {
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
    if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > SLOP) {
      moved = true;
      if (!boxing) cancelHold();
    }
    if (boxing) h.box({ x0: Math.min(start.x, e.clientX), y0: Math.min(start.y, e.clientY), x1: Math.max(start.x, e.clientX), y1: Math.max(start.y, e.clientY) }, false);
    else if (moved && !multi) h.pan(dx, dy);
  });

  const up = (e: PointerEvent, cancelled: boolean) => {
    if (!points.delete(e.pointerId)) return;
    if (points.size) return;
    cancelHold();
    if (boxing) {
      boxing = false;
      h.box(cancelled || !moved ? null : { x0: Math.min(start.x, e.clientX), y0: Math.min(start.y, e.clientY), x1: Math.max(start.x, e.clientX), y1: Math.max(start.y, e.clientY) }, true);
      if (moved) return;
    }
    if (moved || multi || cancelled) return;
    const now = performance.now();
    const double = now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30;
    lastTap = { t: now, x: e.clientX, y: e.clientY };
    h.tap(e.clientX, e.clientY, double);
  };
  el.addEventListener('pointerup', (e) => up(e, false));
  el.addEventListener('pointercancel', (e) => up(e, true));
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('wheel', (e) => { e.preventDefault(); h.zoom(e.deltaY < 0 ? 1.1 : 0.9, e.clientX, e.clientY); }, { passive: false });
}

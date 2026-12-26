import { abrirMuestra } from './iso/muestra';
import { play, setVolume, suspendAudio, unlockAudio } from './audio/audio';
import { bindInput } from './input/input';
import { Renderer, type View } from './render/render';
import { command, resOfTile, type Command } from './sim/commands';
import { BUILDINGS, DT, SIZE, UNITS, type BuildingType, type CivId } from './sim/data';
import { idx, inMap } from './sim/map';
import { canPlace, centerOf, createGame, deserialize, entityVisible, serialize, sizeOf } from './sim/state';
import { step } from './sim/step';
import type { Entity, State, Unit } from './sim/types';
import { createTutorial, STEPS } from './tutorial';
import { h } from './ui/dom';
import { Hud, type Mode } from './ui/hud';
import { button, civsScreen, endScreen, installScreen, menu, optionsScreen, screen, setupScreen, type Options, type Setup } from './ui/screens';

declare global {
  interface Window {
    Android?: { pantallaEncendida(on: boolean): void };
    webkit?: { messageHandlers?: { pantalla?: { postMessage(on: boolean): void } } };
    juegoAtras?: () => boolean;
    juegoFondo?: () => void;
    juego?: unknown;
  }
}

const SAVE = 'myc.partida', PREFS = 'myc.opciones';
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* sin espacio o en modo privado */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* idem */ } },
};

const options: Options = { volume: 0.6, speed: 1, ...JSON.parse(store.get(PREFS) ?? '{}') };
const setup: Setup = { civ: 'talleres', rival: 'liga', level: 'facil', favorite: 'comida' };
setVolume(options.volume);

const canvas = document.getElementById('mundo') as HTMLCanvasElement;
const ui = document.getElementById('ui')!;
const renderer = new Renderer(canvas);

let state: State | null = null;
let view: View = freshView();
let mode: Mode = { t: 'normal' };
let paused = false;
let overlay: HTMLElement | null = null;
let back: (() => void) | null = null;
let tutorial: { i: number; panned: number } | null = null;
const prev = new Map<number, { x: number; y: number }>();
let acc = 0, last = 0, hudAt = 0, saveAt = 0;
let toastTimer = 0;
let seen = { units: new Set<number>(), done: new Set<number>(), era: 1, alert: -999 };

const toastBox = h('div', { class: 'brindis oculto' });
const tutorialBox = h('div', { class: 'tutorial oculto' });
const hud = new Hud({
  state: () => state!,
  selection: () => view.selection,
  mode: () => mode,
  setMode(m) { mode = m; if (m.t !== 'place') view.ghost = null; },
  order,
  startPlacing,
  confirmPlacing,
  idleWorker,
  army() { selectWhere((u) => u.type !== 'trabajador' && u.type !== 'caravana', true); },
  base() {
    const sede = state!.ents.find((e) => e.owner === 0 && e.type === 'sede');
    if (!sede) return;
    const c = centerOf(sede);
    focus(c.x, c.y);
    select([sede.id]);
  },
  pause: showPause,
  deselect() { select([]); },
  focus,
  toast,
});

function freshView(): View {
  return { x: 10, y: 10, zoom: Math.max(22, Math.min(40, window.innerHeight / 13)), selection: new Set(), ghost: null, box: null, marker: null };
}

function toast(text: string) {
  toastBox.textContent = text;
  toastBox.classList.remove('oculto');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastBox.classList.add('oculto'), 2600);
}

function order(c: Command): boolean {
  const ok = !!state && command(state, 0, c);
  play(ok ? 'orden' : 'error');
  return ok;
}

function focus(x: number, y: number) {
  // La cámara no se va más allá del borde del mapa, salvo el margen que tapan los botones.
  const clamp = (v: number, half: number) => {
    const min = half - 5, max = SIZE - half + 5;
    return min > max ? SIZE / 2 : Math.max(min, Math.min(max, v));
  };
  view.x = clamp(x, renderer.w / 2 / view.zoom);
  view.y = clamp(y, renderer.h / 2 / view.zoom);
}

function select(ids: number[]) {
  view.selection = new Set(ids);
  mode = { t: 'normal' };
  view.ghost = null;
}

function selectWhere(pred: (u: Unit) => boolean, move = false) {
  const list = state!.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === 0 && pred(e));
  if (!list.length) return toast('No tenés unidades de ese tipo');
  select(list.map((u) => u.id));
  play('toque');
  if (move && !list.some((u) => onScreen(u.x, u.y))) focus(list[0].x, list[0].y);
}

let idleTurn = 0;
function idleWorker() {
  const list = state!.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === 0 && e.type === 'trabajador' && e.order.t === 'idle');
  if (!list.length) return toast('Nadie está inactivo');
  const u = list[idleTurn++ % list.length];
  select([u.id]);
  focus(u.x, u.y);
  play('toque');
}

const onScreen = (x: number, y: number) => {
  const p = renderer.toScreen(view, x, y);
  return p.x > 0 && p.y > 0 && p.x < renderer.w && p.y < renderer.h;
};

// ---------- construcción ----------

function moveGhost(x: number, y: number) {
  if (!view.ghost || !state) return;
  const n = BUILDINGS[view.ghost.type].size;
  view.ghost.x = Math.round(x - n / 2);
  view.ghost.y = Math.round(y - n / 2);
  view.ghost.ok = canPlace(state, 0, view.ghost.type, view.ghost.x, view.ghost.y);
}

function startPlacing(type: BuildingType) {
  mode = { t: 'place' };
  view.ghost = { type, x: 0, y: 0, ok: false };
  // Arranca en el primer lugar libre cerca del centro de la pantalla.
  const n = BUILDINGS[type].size;
  const cx = Math.round(view.x - n / 2), cy = Math.round(view.y - n / 2);
  for (let r = 0; r < 8; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (state && canPlace(state, 0, type, cx + dx, cy + dy)) { view.ghost = { type, x: cx + dx, y: cy + dy, ok: true }; return; }
    }
  }
  moveGhost(view.x, view.y);
}

function confirmPlacing() {
  const g = view.ghost;
  if (!g || !state) return;
  const workers = [...view.selection].filter((id) => state!.ents.some((e) => e.id === id && e.type === 'trabajador'));
  if (!g.ok) { play('error'); return toast('Ahí no entra'); }
  if (!command(state, 0, { t: 'build', ids: workers, type: g.type, x: g.x, y: g.y })) { play('error'); return toast('No se pudo construir'); }
  play('obra');
  mode = { t: 'normal' };
  view.ghost = null;
}

// ---------- toques ----------

function entityAt(wx: number, wy: number): Entity | null {
  if (!state) return null;
  const pl = state.players[0];
  const reach = Math.max(0.7, 22 / view.zoom);
  let best: Entity | null = null, bestD = reach;
  for (const e of state.ents) {
    if (e.kind !== 'unit' || (e.owner !== 0 && !entityVisible(pl, e))) continue;
    const d = Math.hypot(e.x - wx, e.y - wy);
    if (d < bestD) { best = e; bestD = d; }
  }
  if (best) return best;
  return state.ents.find((e) => e.kind === 'building' && (e.owner === 0 || entityVisible(pl, e))
    && wx >= e.x && wx <= e.x + sizeOf(e) && wy >= e.y && wy <= e.y + sizeOf(e)) ?? null;
}

function mark(x: number, y: number, color: string) { view.marker = { x, y, color, t: performance.now() }; }

function tap(sx: number, sy: number, double: boolean) {
  if (!state || paused) return;
  const w = renderer.toWorld(view, sx, sy);
  if (mode.t === 'place') return moveGhost(w.x, w.y);
  if (mode.t === 'rally') {
    order({ t: 'rally', building: mode.building, x: w.x, y: w.y });
    mark(w.x, w.y, '#fff');
    mode = { t: 'normal' };
    return;
  }
  if (mode.t === 'buildMenu') mode = { t: 'normal' };
  const hit = entityAt(w.x, w.y);
  const mine = state.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === 0 && view.selection.has(e.id));
  const workers = mine.filter((u) => u.type === 'trabajador');
  const ids = mine.map((u) => u.id);

  if (hit && hit.owner === 0) {
    if (hit.kind === 'unit') {
      if (double) return selectWhere((u) => u.type === hit.type && onScreen(u.x, u.y));
      select([hit.id]);
      return play('toque');
    }
    const def = BUILDINGS[hit.type];
    if (workers.length && (!hit.done || hit.hp < def.hp || (def.farm && workers.length === 1))) {
      if (order({ t: 'work', ids: workers.map((u) => u.id), target: hit.id })) return mark(w.x, w.y, '#7fd06a');
    }
    select([hit.id]);
    return play('toque');
  }
  if (hit && mine.length) {
    order({ t: 'attack', ids, target: hit.id });
    return mark(w.x, w.y, '#ff6a50');
  }
  if (mine.length) {
    const tx = Math.floor(w.x), ty = Math.floor(w.y);
    if (!inMap(tx, ty)) return;
    if (workers.length && state.players[0].explored[idx(tx, ty)] && resOfTile(state.tiles[idx(tx, ty)])) {
      order({ t: 'gather', ids: workers.map((u) => u.id), x: tx, y: ty });
      return mark(tx + 0.5, ty + 0.5, '#ffd35a');
    }
    // Las tropas avanzan atacando lo que encuentran; los trabajadores solo caminan.
    order({ t: 'amove', ids, x: w.x, y: w.y });
    return mark(w.x, w.y, '#fff');
  }
  if (hit) return toast(hit.kind === 'unit' ? `${UNITS[hit.type].nombre} rival` : `${BUILDINGS[hit.type].nombre} rival`);
  select([]);
}

bindInput(canvas, {
  tap,
  pan(dx, dy) {
    if (!state || paused) return;
    if (tutorial) tutorial.panned += Math.abs(dx) + Math.abs(dy);
    if (mode.t === 'place' && view.ghost) {
      // En modo construcción el dedo arrastra el edificio; dos dedos o el borde mueven la cámara.
      const g = view.ghost, n = BUILDINGS[g.type].size;
      ghostDrag.x += dx / view.zoom; ghostDrag.y += dy / view.zoom;
      const mx = Math.trunc(ghostDrag.x), my = Math.trunc(ghostDrag.y);
      if (mx || my) {
        ghostDrag.x -= mx; ghostDrag.y -= my;
        moveGhost(g.x + mx + n / 2, g.y + my + n / 2);
        if (!onScreen(view.ghost.x + n / 2, view.ghost.y + n / 2)) focus(view.ghost.x, view.ghost.y);
      }
      return;
    }
    focus(view.x - dx / view.zoom, view.y - dy / view.zoom);
  },
  zoom(f, sx, sy) {
    if (!state || paused) return;
    const before = renderer.toWorld(view, sx, sy);
    view.zoom = Math.max(12, Math.min(64, view.zoom * f));
    const after = renderer.toWorld(view, sx, sy);
    focus(view.x + before.x - after.x, view.y + before.y - after.y);
  },
  box(b, done) {
    if (!state || paused || mode.t === 'place') { view.box = null; return; }
    view.box = done ? null : b;
    if (!done || !b) return;
    const a = renderer.toWorld(view, b.x0, b.y0), z = renderer.toWorld(view, b.x1, b.y1);
    const inside = state.ents.filter((e): e is Unit => e.kind === 'unit' && e.owner === 0 && e.x >= a.x - 0.3 && e.x <= z.x + 0.3 && e.y >= a.y - 0.3 && e.y <= z.y + 0.3);
    // Si hay tropas en el recuadro, se eligen solo ellas.
    const troops = inside.filter((u) => u.type !== 'trabajador' && u.type !== 'caravana');
    select((troops.length ? troops : inside).map((u) => u.id));
    if (inside.length) play('toque');
  },
});
const ghostDrag = { x: 0, y: 0 };

// Minimapa: tocar o arrastrar mueve la cámara.
const onMini = (e: PointerEvent) => {
  e.preventDefault();
  if (!e.buttons && e.type === 'pointermove') return;
  const r = hud.minimap.getBoundingClientRect();
  focus(((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE);
};
hud.minimap.addEventListener('pointerdown', onMini);
hud.minimap.addEventListener('pointermove', onMini);

// ---------- pantallas y partida ----------

function show(el: HTMLElement | null, goBack: (() => void) | null = null) {
  overlay?.remove();
  overlay = el;
  back = goBack;
  if (el) ui.append(el);
}

function awake(on: boolean) {
  window.Android?.pantallaEncendida(on);
  window.webkit?.messageHandlers?.pantalla?.postMessage(on);
  const nav = navigator as Navigator & { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } };
  if (on) nav.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
  else { lock?.release().catch(() => {}); lock = null; }
}
let lock: { release(): Promise<void> } | null = null;

function savedGame(): State | null {
  const text = store.get(SAVE);
  if (!text) return null;
  try { return deserialize(text); } catch { store.del(SAVE); return null; }
}

function save() {
  if (state && !tutorial && state.winner === null) store.set(SAVE, serialize(state));
}

function begin(s: State, asTutorial = false) {
  state = s;
  tutorial = asTutorial ? { i: 0, panned: 0 } : null;
  view = freshView();
  mode = { t: 'normal' };
  paused = false;
  acc = 0; hudAt = 0; saveAt = 0;
  prev.clear();
  renderer.reset();
  clearTimeout(toastTimer);
  toastBox.classList.add('oculto');
  const sede = s.ents.find((e) => e.owner === 0 && e.type === 'sede');
  if (sede) { const c = centerOf(sede); focus(c.x, c.y); }
  seen = { units: new Set(s.ents.map((e) => e.id)), done: new Set(s.ents.filter((e) => e.kind === 'building' && e.done).map((e) => e.id)), era: s.players[0].era, alert: -999 };
  show(null);
  ui.append(hud.root, toastBox, tutorialBox);
  tutorialBox.classList.add('oculto');
  if (tutorial) showStep();
  hud.update();
  awake(true);
}

function leaveGame() {
  state = null;
  tutorial = null;
  hud.root.remove(); toastBox.remove(); tutorialBox.remove();
  awake(false);
}

function showMenu() {
  leaveGame();
  const ios = location.protocol.startsWith('http') && /iPhone|iPad/.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone;
  show(menu({
    canContinue: !!savedGame(), ios,
    play: () => show(setupScreen(setup, (s) => {
      Object.assign(setup, s);
      const seed = (Math.random() * 2 ** 31) | 0;
      store.del(SAVE);
      begin(createGame(seed, [{ civ: s.civ as CivId, bot: null, favorite: s.favorite }, { civ: s.rival, bot: s.level, favorite: s.favorite }]));
      save();
    }, showMenu), showMenu),
    resume: () => { const s = savedGame(); if (s) begin(s); else showMenu(); },
    tutorial: () => begin(createTutorial(), true),
    civs: () => show(civsScreen(showMenu), showMenu),
    options: () => show(optionsScreen(options, applyOptions, showMenu), showMenu),
    sample: showSample,
    install: () => show(installScreen(showMenu), showMenu),
  }));
}

function showSample() {
  let cerrar: (() => void) | undefined, cancelada = false;
  show(h('div', {}), () => { cancelada = true; cerrar?.(); });
  awake(true);
  void abrirMuestra(ui, showMenu).then((f) => { cerrar = f; if (cancelada) f(); });
}

function applyOptions() {
  setVolume(options.volume);
  store.set(PREFS, JSON.stringify(options));
  play('toque');
}

function resume() { paused = false; show(null); awake(true); }

function showPause() {
  if (!state || state.winner !== null) return;
  paused = true;
  save();
  awake(false);
  show(screen(
    h('h2', {}, 'Pausa'),
    h('div', { class: 'columna' },
      button('Seguir', resume, 'principal'),
      button('Opciones', () => show(optionsScreen(options, applyOptions, showPause), showPause)),
      tutorial ? null : button('Rendirme', () => show(screen(
        h('h2', {}, '¿Te rendís?'),
        h('div', { class: 'fila' }, button('No', showPause, 'principal'), button('Sí, me rindo', () => { command(state!, 0, { t: 'surrender' }); finish(); }, 'no'))), showPause)),
      button(tutorial ? 'Salir del tutorial' : 'Guardar y salir', () => { save(); showMenu(); }))), resume);
}

function finish() {
  const s = state!;
  store.del(SAVE);
  play(s.winner === 0 ? 'victoria' : 'derrota');
  leaveGame();
  show(endScreen(s, () => { showMenu(); overlay!.querySelector<HTMLButtonElement>('button.principal')?.click(); }, showMenu), showMenu);
}

function showStep() {
  const t = tutorial!;
  STEPS[t.i].enter?.(state!);
  t.panned = 0;
  tutorialBox.classList.remove('oculto');
  const lastStep = t.i === STEPS.length - 1;
  tutorialBox.replaceChildren(h('span', {}, `${t.i + 1}/${STEPS.length} · ${STEPS[t.i].text}`),
    button(lastStep ? 'Terminar' : 'Saltar', () => {
      if (lastStep) return showMenu();
      t.i++; showStep();
    }));
}

/** Sonidos y avisos según lo que cambió en la partida. */
function feedback(s: State) {
  for (const e of s.ents) {
    if (e.owner !== 0) continue;
    if (e.kind === 'unit') { if (!seen.units.has(e.id)) { seen.units.add(e.id); play('unidad'); } }
    else if (e.done && !seen.done.has(e.id)) { seen.done.add(e.id); play('listo'); }
  }
  const pl = s.players[0];
  if (pl.era !== seen.era) { seen.era = pl.era; play('era'); toast('¡Avanzaste de era!'); }
  if (pl.alert && s.tick - pl.alert.tick < 5 && s.tick - seen.alert > 150) {
    if (!onScreen(pl.alert.x, pl.alert.y)) play('alerta');
    seen.alert = s.tick;
  }
}

const portrait = window.matchMedia('(orientation: portrait)');

function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.25, (now - last) / 1000 || 0);
  last = now;
  if (!state) return;
  if (!paused && !(portrait.matches && window.innerWidth < 900)) {
    acc += dt * options.speed;
    let n = 0;
    while (acc >= DT && n++ < 5) {
      prev.clear();
      for (const e of state.ents) if (e.kind === 'unit') prev.set(e.id, { x: e.x, y: e.y });
      step(state);
      acc -= DT;
      feedback(state);
      if (state.winner !== null) return finish();
    }
    if (n >= 5) acc = 0;
  }
  // Selección sin unidades ya caídas.
  for (const id of view.selection) if (!state.ents.some((e) => e.id === id)) view.selection.delete(id);
  renderer.draw(state, view, prev, Math.min(1, acc / DT), now);
  if (now - hudAt > 200) {
    hudAt = now;
    hud.update();
    renderer.drawMinimap(hud.minimap, state, view, now);
    if (tutorial && STEPS[tutorial.i].done(state, { panned: tutorial.panned, selection: view.selection })) {
      tutorial.i++; play('listo'); showStep();
    }
  }
  if (now - saveAt > 10000) { if (saveAt) save(); saveAt = now; }
}

window.juegoAtras = () => {
  if (state && !overlay) {
    if (mode.t !== 'normal') { mode = { t: 'normal' }; view.ghost = null; } else showPause();
    return true;
  }
  if (back) { back(); return true; }
  return false;
};
window.juegoFondo = () => {
  if (state && !overlay) showPause(); else save();
  suspendAudio();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) window.juegoFondo!(); });
window.addEventListener('pagehide', () => save());
window.addEventListener('resize', () => renderer.resize());
window.addEventListener('pointerdown', unlockAudio, { capture: true });
// iOS: nada de zoom de página ni rebote.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (!(e.target as Element).closest('.caja, .acciones, input')) e.preventDefault(); }, { passive: false });

// Actualizaciones de la versión web.
function actualizaciones() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  let reloading = false;
  const offer = (w: ServiceWorker) => {
    const bar = h('div', { class: 'version' }, 'Hay una versión nueva. ',
      button('Actualizar', () => { save(); reloading = true; w.postMessage('actualizar'); }));
    document.body.append(bar);
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) location.reload(); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing!;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
  }).catch(() => {});
}

// Dentro de un marco aislado el navegador lo prohíbe con un error: el juego sigue igual.
try { actualizaciones(); } catch { /* sin modo sin conexión */ }

// Para las pruebas automáticas en el navegador.
window.juego = { get state() { return state; }, get view() { return view; }, renderer, begin, createGame, command, step };

showMenu();
if (location.hash === '#muestra') showSample();
requestAnimationFrame(frame);

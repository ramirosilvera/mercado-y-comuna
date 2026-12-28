type Child = Node | string | number | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (tag === 'img') (el as HTMLImageElement).decoding = 'sync'; // sin un cuadro vacío al rearmar un panel
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'onclick') el.addEventListener('click', v as EventListener);
    else if (k === 'class') el.className = v as string;
    else if (v !== false && v !== undefined && v !== null) el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c || c === '' || c === 0) el.append(c as Node | string);
  return el;
}
/** Cambia el contenido solo si es distinto: evita rearmar la pantalla varias veces por segundo. */
export function poner(el: HTMLElement, clave: string, armar: () => Child[]) {
  if (el.dataset.k === clave) return false;
  el.dataset.k = clave;
  el.replaceChildren(...armar().filter((c): c is Node | string => !!c || c === '').map((c) => c as Node | string));
  return true;
}
export const reloj = (tick: number) => { const s = Math.floor(tick / 10); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

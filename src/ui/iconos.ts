/** Íconos propios (SVG) y retratos recortados de los mismos dibujos del juego. */
import type { Arte } from '../iso/arte';
import { aspecto, deSuBando, EQUIPO } from '../iso/escena';
import { aCaballo, CIVS, rgbDe, UNITS, type BuildingType, type CivId, type Res, type UnitType } from '../sim/data';

const T = 'stroke="#2a1c0c" stroke-width="1" stroke-linejoin="round" stroke-linecap="round"';
const L = (d: string, c = '#f3e6c4', w = 2) => `<path d="${d}" fill="none" stroke="#2a1c0c" stroke-width="${w + 1.8}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const R = (d: string, c: string) => `<path d="${d}" fill="${c}" ${T}/>`;
const persona = (x: number, c = '#f3e6c4') => R(`M${x - 4} 20v-5a4 4 0 0 1 8 0v5z`, c) + `<circle cx="${x}" cy="8" r="2.8" fill="${c}" ${T}/>`;
const espada = R('M18.5 3l2.5.5.3 2.4-9.6 9.7-2.7-2.7z', '#dfe5ea') + L('M7 12l5 5', '#c79a3c') + L('M8.6 15.6L4.5 19.7', '#a5713c', 2.4);

const DIBUJOS = {
  comida: R('M12 21c-5 0-7.5-4-7.5-7.6C4.500 9.700 7 8 9.200 8c1.300 0 2 .600 2.800.600S13.500 8 14.800 8c2.200 0 4.700 1.700 4.700 5.400C19.500 17 17 21 12 21z', '#d8493c') + L('M12 8.500c0-2 .600-3.800 2.400-5', '#6b4526', 1.6) + R('M13 5.500c1.500-2.200 4-2.400 5.600-1.900-.500 2-2.600 3.300-5.600 1.900z', '#7fae3e'),
  materiales: R('M4 14.500L15.500 7l4 5.500L8 20z', '#9a6433') + `<ellipse cx="6" cy="17.200" rx="2.700" ry="3.600" transform="rotate(-34 6 17.200)" fill="#e0b57c" ${T}/><path d="M9 13l8-5M10.500 15.500l8-5" stroke="#6d431f" stroke-width=".9"/>`,
  metal: R('M3 18l3-6h8l3 6z', '#e0a83c') + R('M8.500 12l2.500-5h7l3 5.500-4 5.300-3-5.800z', '#f2c963'),
  piedra: R('M3.500 18.500l2-8 6-4.500 6.500 2 2.500 6-2 4.500z', '#b9b4a8') + R('M5.500 10.500l6-4.500 2 6-6.500 2.500z', '#dcd8cc'),
  poblacion: persona(7.5, '#c9bd9d') + persona(15.5),
  reloj: `<circle cx="12" cy="12" r="8.500" fill="#f3e6c4" ${T}/>` + '<path d="M12 7v5l3.500 2" stroke="#2a1c0c" stroke-width="1.800" fill="none" stroke-linecap="round"/>',
  ...Object.fromEntries([2, 3, 4].map((n) => [`tropa${n}`, R('M12 2.500l8 2.500V12c0 4.500-3.500 7.500-8 9.500C7.500 19.500 4 16.500 4 12V5z', n === 2 ? '#b98a4a' : n === 3 ? '#b9c2cb' : '#eabf4e') + Array.from({ length: n - 1 }, (_, i) => L(`M8 ${15.5 - i * 3.6}l4-2.600 4 2.600`, '#fff4d8', 1.8)).join('')])) as Record<'tropa2' | 'tropa3' | 'tropa4', string>,
  era: R('M5 21V9l7-5.500L19 9v12z', '#d9c59a') + R('M10 21v-5a2 2 0 0 1 4 0v5z', '#5b3b1c') + '<path d="M7.500 11.500h2M14.500 11.500h2" stroke="#5b3b1c" stroke-width="2"/>',
  ejercito: `<g transform="translate(24 0) scale(-1 1)">${espada}</g>${espada}`,
  atacar: espada, ocioso: L('M5 6h7l-7 8h7', '#ffd977') + L('M14 12h5l-5 6h5', '#ffd977'),
  base: R('M3 12l9-8 9 8-2 .500V20H5v-7.500z', '#d9c59a') + R('M10 20v-5h4v5z', '#5b3b1c'),
  campana: R('M12 3.500c-4 0-5.500 3-5.500 6.500 0 4-2.500 5-2.500 7h16c0-2-2.500-3-2.500-7 0-3.500-1.500-6.500-5.500-6.500z', '#e6b13d') + R('M10 18.500h4a2 2 0 0 1-4 0z', '#8c6420'),
  construir: L('M13.500 10.500L5 19', '#a5713c', 3) + R('M10 6.500l4.500-3 6 6-3 4.500-2.500-2.500-1.500.500-2.500-2.500.500-1.500z', '#c3c9ce'),
  frenar: R('M7 21c-2-2-3.500-5.500-3.500-7.500 0-1.200 1.800-1.400 2.500 0L7 15V6.500c0-1.500 2.300-1.500 2.300 0V4.700c0-1.600 2.400-1.600 2.400 0V6c0-1.500 2.400-1.500 2.400 0v2c0-1.400 2.300-1.400 2.300 0v7c0 3-1.500 5-2.400 6z', '#eabf92'),
  mover: L('M4 12h14M13 6l6 6-6 6'), patrulla: L('M5 9.500h13M14.500 6L18 9.500 14.500 13M19 15.500H6M9.500 12L6 15.500 9.500 19', '#9fd0ff', 1.8),
  agresiva: R('M12 2.5c1 3.500 5.500 5.500 5.500 11A5.600 5.600 0 0 1 12 21a5.600 5.600 0 0 1-5.500-7.500c.300-2 1.500-3 2-4.500 1 .500 1.500 1.500 1.700 2.500C11.500 9 12.500 6 12 2.500z', '#f08a2c') + R('M12 12.500c.700 1.500 2.500 2.300 2.500 4.500a2.500 2.500 0 0 1-5 0c0-1.800 1.800-2.500 2.500-4.500z', '#ffe08a'),
  defensiva: R('M12 3l7.500 2.500V12c0 4.500-3.500 7.500-7.500 9.500C8 19.500 4.500 16.500 4.500 12V5.500z', '#4c8dff') + '<path d="M12 6v12" stroke="#cfe0ff" stroke-width="1.600"/>',
  paz: R('M12 3l7.500 2.500V12c0 4.500-3.500 7.500-7.500 9.500C8 19.500 4.500 16.500 4.500 12V5.500z', '#e8e1cf') + L('M7 7.500l10 10', '#c0392b', 2.4),
  quieta: R('M8.500 10V7.500a3.500 3.500 0 0 1 7 0V10h2v10h-11V10z', '#c9bd9d') + '<path d="M10.300 10V7.500a1.700 1.700 0 0 1 3.400 0V10z" fill="#2a1c0c"/>',
  linea: [4, 9.300, 14.700, 20].map((x) => `<circle cx="${x}" cy="12" r="2.200" fill="#f3e6c4" ${T}/>`).join(''),
  cuadro: [6, 12, 18].flatMap((x) => [6, 12, 18].map((y) => `<circle cx="${x}" cy="${y}" r="2.200" fill="#f3e6c4" ${T}/>`)).join(''),
  suelta: [[5, 6], [13, 4.5], [19.5, 9], [9, 12.5], [16, 16], [5, 18.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.200" fill="#f3e6c4" ${T}/>`).join(''),
  guarnecer: R('M4 21V8h3v2.500h3V8h4v2.500h3V8h3v13z', '#b9b4a8') + L('M12 3v9M8.700 9L12 12.300 15.300 9', '#9be37f'),
  salir: R('M4 21V10h3v2.500h3V10h4v2.500h3V10h3v11z', '#b9b4a8') + L('M12 13V4M8.700 7L12 3.700 15.300 7', '#ffd977'),
  reunion: L('M6.500 21V3.500', '#a5713c', 2.2) + R('M7.500 4c4-2 6 2 11 0v8c-5 2-7-2-11 0z', '#4c8dff'),
  mercado: L('M12 4v15M7 20h10M5 7h14', '#c79a3c') + R('M2 13l3-6 3 6a3 3 0 0 1-6 0z', '#e6b13d') + R('M16 13l3-6 3 6a3 3 0 0 1-6 0z', '#e6b13d'),
  prioridad: L('M6 20V10M12 20V4M18 20v-7', '#e5523d', 3.4), rotar: L('M19 8a8 8 0 1 0 .800 6M19.500 3.500V8.500H14.500', '#ffd977'),
  volver: L('M10 5l-6 7 6 7M4.500 12H20'), cancelar: L('M6 6l12 12M18 6L6 18', '#ff8a70', 2.6), aceptar: L('M4.500 13l5 5L20 6.500', '#9be37f', 3),
  lupa: L('M4 10V4h6M20 14v6h-6M4 4l6.500 6.500M20 20l-6.500-6.500', '#f3e6c4', 2.4),
  mas: L('M9 5l7 7-7 7', '#f3e6c4', 2.6), sonido: R('M3 9.500v5h4l5.500 4.500v-14L7 9.500z', '#f3e6c4') + L('M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', '#ffd977', 2), mudo: R('M3 9.500v5h4l5.500 4.500v-14L7 9.500z', '#c9bd9d') + L('M16 9.500l5 5M21 9.500l-5 5', '#ff8a70', 2.2), pausa: R('M6 4.500h4v15H6zM14 4.500h4v15h-4z', '#f3e6c4'), seguir: R('M7 4l13 8-13 8z', '#f3e6c4'),
  arbol: L('M12 6v6M5.500 18v-6h13v6M12 12v6', '#c9bd9d', 1.6) + [[12, 5], [5.5, 18.5], [12, 18.5], [18.5, 18.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.600" fill="#e6b13d" ${T}/>`).join(''),
  camara: R('M3 7h4l2-2.500h6L17 7h4v12H3z', '#c9bd9d') + `<circle cx="12" cy="13" r="3.600" fill="#4c8dff" ${T}/>`,
  grafico: L('M4 4v16h16', '#c9bd9d', 1.6) + L('M6.500 15l4-5 3.500 3 5-7', '#4c8dff'), ojo: R('M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7z', '#f3e6c4') + `<circle cx="12" cy="12" r="3.600" fill="#4c8dff" ${T}/>`,
  libro: R('M12 7C9.500 5 6 4.500 2.500 5v13.500c3.500-.500 7 0 9.500 2 2.500-2 6-2.500 9.500-2V5C18 4.500 14.500 5 12 7z', '#f3e6c4') + L('M12 7v13', '#9a6433', 1.4) + L('M5 9.500c1.500-.200 3 0 4.500.700M5 13c1.500-.200 3 0 4.500.700M14.500 10.200c1.500-.700 3-.900 4.500-.700', '#9a6433', 1.1),
  golpe: R('M13.500 2L5 13.500h5.500L9 22l9.500-12.500H13z', '#ffd35a'),
  hablar: R('M3 4.500h18v11.500h-9l-5 4.500v-4.500H3z', '#f3e6c4') + `<circle cx="8" cy="10.300" r="1.300" fill="#5b3b1c"/><circle cx="12" cy="10.300" r="1.300" fill="#5b3b1c"/><circle cx="16" cy="10.300" r="1.300" fill="#5b3b1c"/>`,
  trofeo: R('M7 3h10v6c0 3.500-2 6-5 6s-5-2.500-5-6z', '#f4cc52') + L('M7 5H3.500c0 3.500 1.500 5.500 4 6M17 5h3.500c0 3.500-1.500 5.500-4 6', '#c79a3c', 1.8) + R('M10.500 15h3l.500 3.500h2V21H8v-2.500h2z', '#c79a3c'),
  candado: R('M5.500 10.500h13V21h-13z', '#b9b4a8') + L('M8.500 10.500V7.500a3.500 3.500 0 0 1 7 0v3', '#c9bd9d', 2),
  // qué va a pasar: van en el puntero y en el cartelito del dedo
  curar: R('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', '#9be37f'),
  hacha: L('M8 21L15 4', '#a5713c', 2.6) + R('M13 4.500c3-2 7-1.500 8.500 1-.300 3-2.500 5.500-6 5.500-1.300-1-2.800-1.700-4-1.800z', '#c3c9ce'),
  pico: L('M6 21L14 6', '#a5713c', 2.6) + R('M3.500 8C8 2.500 16 2 21.500 8.500 17 6.500 9.500 5.500 3.500 8z', '#c3c9ce'),
  canasta: L('M6 11c0-9 12-9 12 0', '#a5713c', 2) + R('M3 11h18l-2.500 9.500h-13z', '#e0b57c') + `<circle cx="9" cy="9.800" r="2.300" fill="#d8493c" ${T}/><circle cx="14.500" cy="9.800" r="2.300" fill="#d8493c" ${T}/>`,
  cadena: L('M4 17l5-6 5 4 5-8', '#9fd0ff', 1.8) + [[4, 17], [9, 11], [14, 15], [19, 7]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.300" fill="#f3e6c4" ${T}/>`).join(''),
  explorar: `<circle cx="12" cy="12" r="8.800" fill="#f3e6c4" ${T}/>` + R('M12 5l2.600 7-2.600 7-2.600-7z', '#c9bd9d') + R('M12 5l2.600 7h-5.200z', '#d8493c'),
  despedir: persona(8, '#c9bd9d') + L('M14 12h7M18 8.500l3.500 3.500-3.500 3.500', '#ff8a70', 2),
  demoler: R('M3 20l2-7 4 2 1-6 5 4 2-4 4 11z', '#b9b4a8') + L('M14 3l-2 4 4 1-3 4', '#ff8a70', 1.8),
  menu: L('M4 6.500h16M4 12h16M4 17.500h16'), oficio: L('M4 20L15 9', '#a5713c', 2.4) + R('M10 4c5-2 9 1 10.500 6-2-2.500-4-3.500-6-3.500l-2 2-3-3z', '#c3c9ce'),
  // emblemas de las facciones y de los bloques
  talleres: `<circle cx="12" cy="7" r="4.600" fill="#f4cc52" ${T}/>` + '<path d="M12 4.800v4.400" stroke="#9a6a14" stroke-width="1.800"/>' + R('M4.500 12.500c1.400-.800 2.700.400 3.500 2l1.500 1.200V13.200c0-1.300 1.900-1.300 1.900 0v-.600c0-1.300 1.900-1.300 1.900 0v.600c0-1.200 1.900-1.200 1.900 0v2.300l1.400-1.300c1.200-1 2.900.200 2 1.500L15.500 20v2h-7v-2z', '#f3e6c4'),
  liga: L('M12 7v13.500M8 9.800h8M4.500 14c.300 4 3.500 6.500 7.500 6.500s7.200-2.500 7.500-6.500', '#f3e6c4', 2.2) + `<circle cx="12" cy="4.800" r="2.100" fill="none" stroke="#2a1c0c" stroke-width="3.600"/><circle cx="12" cy="4.800" r="2.100" fill="none" stroke="#f3e6c4" stroke-width="1.800"/>`,
  propiedad: L('M12 11v9.500M12 19.500h4M12 16h3', '#f4cc52', 2.6) + `<circle cx="12" cy="7" r="4" fill="none" stroke="#2a1c0c" stroke-width="4.600"/><circle cx="12" cy="7" r="4" fill="none" stroke="#f4cc52" stroke-width="2.600"/>`,
  destruccion: R('M10.500 2h3l.500 2.600 2 .900 2.300-1.500 2 2-1.500 2.300.900 2 2.600.500v3l-2.600.500-.900 2 1.500 2.300-2 2-2.300-1.500-2 .900-.500 2.600h-3l-.500-2.600-2-.900-2.300 1.500-2-2 1.500-2.300-.900-2-2.600-.500v-3l2.600-.500.900-2-1.500-2.300 2-2L8 5.500l2-.900z', '#f3e6c4') + R('M13 6.500l-4.500 6.500h3l-.700 4.500 4.700-6.700h-3z', '#f4cc52'),
  hegemonia: R('M12 7.500C9.500 5.500 6 5 2.500 5.500v12.500c3.500-.500 7 0 9.500 2 2.500-2 6-2.500 9.500-2V5.500C18 5 14.500 5.500 12 7.500z', '#f3e6c4') + '<path d="M12 7.500V20M5 9c1.700 0 3.300.300 4.700 1M5 12.300c1.700 0 3.300.300 4.700 1M19 9c-1.700 0-3.300.300-4.700 1M19 12.300c-1.700 0-3.300.300-4.700 1" stroke="#7a2f24" stroke-width="1.300" fill="none"/>',
  planificacion: R('M3.500 21v-4h3.600v4zM8.600 21v-7h3.600v7zM13.700 21V10.500h3.600V21z', '#f3e6c4') + L('M3.500 12.500l6-5 3 1.500L19 3.500M14.500 3h5v5', '#f4cc52', 1.8),
  comuna: R('M8 21v-5.500C6.300 14.500 5.800 12.500 6 10.500V6.200c0-1.500 2.500-1.500 2.500 0V5c0-1.600 2.600-1.600 2.600 0v-.600c0-1.600 2.600-1.600 2.600 0V5c0-1.500 2.500-1.500 2.500 0v5.500c0 2-.400 3.500-1.700 5V21z', '#f3e6c4') + '<path d="M8.500 6v4M11.100 5v5M13.700 5v5M6 11.500h6.500" stroke="#2a1c0c" stroke-width="1" fill="none" stroke-linecap="round"/>' + L('M7 18.500H4.800a1.900 1.900 0 0 1 0-3.800M15.500 18.500h3.200a1.900 1.900 0 0 0 0-3.800', '#c3c9ce', 1.6),
  vanguardia: R('M12.500 2c.500 4 5.500 6 5.500 11.500A6 6 0 0 1 12 20a6 6 0 0 1-6-6.500c0-2.600 1.500-4 2.300-6 1.200.700 1.900 1.700 2.200 3C12 8.500 12.800 5.500 12.500 2z', '#f3e6c4') + R('M12 11.500c.500 1.600 2.500 2.300 2.500 4.500a2.500 2.500 0 0 1-5 0c0-1.700 1.800-2.500 2.500-4.500z', '#f0641c') + L('M8 22h8', '#c3c9ce', 1.6),
  demanda: L('M7.500 21.500L12 12l4.500 9.500', '#a5713c', 2) + `<circle cx="12" cy="11" r="6.600" fill="none" stroke="#2a1c0c" stroke-width="4"/><circle cx="12" cy="11" r="6.600" fill="none" stroke="#f3e6c4" stroke-width="2.200"/>` + '<path d="M12 4.500v13M5.500 11h13M7.400 6.400l9.200 9.200M16.600 6.400l-9.200 9.200" stroke="#f3e6c4" stroke-width="1.300"/>' + [0, 1, 2, 3, 4, 5].map((i) => { const a = i * Math.PI / 3 + 0.5; return `<circle cx="${(12 + Math.cos(a) * 8).toFixed(1)}" cy="${(11 + Math.sin(a) * 8).toFixed(1)}" r="2.100" fill="#f4cc52" ${T}/>`; }).join('') + `<circle cx="12" cy="11" r="1.900" fill="#f4cc52" ${T}/>`,
  huelga: L('M12 13v9M12 18.500c-2.500.300-4.500-.800-5.500-3M12 20c2.200 0 4-1 5-3', '#7fae3e', 2) + R('M12 2c2 0 3.200 1 3.800 2.200 1.700 0 3 1.500 2.700 3.300C20 9 19.600 11.300 17.800 12 17 14 14.500 15 12 15s-5-1-5.800-3C4.400 11.300 4 9 5.500 7.500 5.200 5.700 6.500 4.200 8.200 4.200 8.800 3 10 2 12 2z', '#f3e6c4') + '<path d="M12 5.200c-2.200 0-3.200 1.500-2.800 3 .400 1.600 2 2 3.200 1.800 1.400-.200 1.900-1.500 1.300-2.400M6.500 8.500c.500 2.800 2.800 4.300 5.500 4.300s5-1.500 5.500-4.300" stroke="#a81f3b" stroke-width="1.400" fill="none" stroke-linecap="round"/>',
  capital: `<circle cx="12" cy="12" r="8.500" fill="#f4cc52" ${T}/><circle cx="12" cy="12" r="6" fill="none" stroke="#b98320" stroke-width="1.300"/>` + '<path d="M12 7.500v9M14.500 9.300c-1-1-4.800-1.200-4.800 1 0 2.300 4.900 1.200 4.900 3.500 0 2.200-4.200 2-5.200.800" stroke="#7a5310" stroke-width="1.500" fill="none" stroke-linecap="round"/>',
  comun: persona(6, '#e9a08f') + persona(18, '#e9a08f') + persona(12, '#f3e6c4'),
  // mejoras
  herramientas: L('M4 20L15 9', '#a5713c', 2.4) + R('M10 4c5-2 9 1 10.500 6-2-2.500-4-3.500-6-3.500l-2 2-3-3z', '#c3c9ce'),
  carros: R('M4 7h14l-3 8H8z', '#9a6433') + L('M18 7l3-2', '#a5713c') + `<circle cx="11" cy="18" r="3" fill="#e0b57c" ${T}/>`,
  armas: espada, punteria: `<circle cx="12" cy="12" r="8.500" fill="#f3e6c4" ${T}/><circle cx="12" cy="12" r="5.500" fill="#d8493c"/><circle cx="12" cy="12" r="2.300" fill="#f3e6c4"/>` + L('M12 12l8-8', '#a5713c', 1.6),
  mamposteria: R('M3 5h18v14H3z', '#b9b4a8') + '<path d="M3 9.700h18M3 14.300h18M9 5v4.700M16 5v4.700M6 9.700v4.600M12.500 9.700v4.600M19 9.700v4.600M9 14.300V19M16 14.300V19" stroke="#5c574c" stroke-width="1.200"/>',
  blindaje: R('M12 3l7.500 2.500V12c0 4.500-3.500 7.500-7.500 9.500C8 19.500 4.500 16.500 4.500 12V5.500z', '#c3c9ce') + '<path d="M12 6v12M7 10h10" stroke="#5c6166" stroke-width="1.600"/>',
  herraduras: L('M7 20.500c-3-4-3.500-9.500-1.500-13C7 5 9.500 4 12 4s5 1 6.500 3.500c2 3.500 1.500 9-1.500 13', '#c3c9ce', 3.4),
};
export type Icono = keyof typeof DIBUJOS;
export const svg = (n: Icono) => `<svg viewBox="0 0 24 24" aria-hidden="true">${DIBUJOS[n]}</svg>`;
// ---------- punteros del mouse ----------
/** Los que señalan solos, con su punta en el punto activo; los demás van al lado de la flecha. */
const SOLOS: Partial<Record<Icono, [string, number, number]>> = { atacar: ['translate(35 -2) scale(-1.5 1.5)', 3, 3], reunion: ['translate(0 0) scale(1.5)', 10, 32] };
const FLECHA = R('M2 2v18l4.600-4 3 7 4-1.700-3-6.800 6.400-.300z', '#f4cc52');
const punteros = new Map<string, string>();
/** Los dibuja una sola vez, como imagen: no todos los navegadores aceptan un dibujo vectorial de puntero. */
export async function prepararPunteros() {
  const lista: (Icono | '')[] = ['', 'atacar', 'reunion', 'hablar', 'curar', 'defensiva', 'hacha', 'pico', 'canasta', 'comida', 'construir', 'carros', 'guarnecer', 'patrulla', 'mover', 'golpe'];
  const doble = CSS.supports('cursor', 'image-set(url("data:,") 1x) 2 2, auto');
  await Promise.all(lista.map(async (n) => {
    const [t, x, y] = (n && SOLOS[n]) || ['', 2, 2], caja = document.createElement('span');
    caja.innerHTML = `<svg viewBox="0 0 40 40" width="80" height="80">${t ? `<g transform="${t}">${DIBUJOS[n as Icono]}</g>` : FLECHA + (n ? `<g transform="translate(14 13) scale(1.05)">${DIBUJOS[n]}</g>` : '')}</svg>`;
    const im = new Image(); im.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(caja.firstElementChild!))}`; await im.decode();
    const [a, b] = [40, 80].map((m) => { const c = document.createElement('canvas'); c.width = c.height = m; c.getContext('2d')!.drawImage(im, 0, 0, m, m); return c.toDataURL(); });
    punteros.set(n, `${doble ? `image-set(url("${a}") 1x, url("${b}") 2x)` : `url("${a}")`} ${x} ${y}, ${n ? 'pointer' : 'auto'}`);
  }));
  document.documentElement.style.setProperty('--puntero', punteros.get('')!);
}
export const puntero = (n: Icono | '') => (n && punteros.get(n)) || '';
export function icono(n: Icono, cls = 'ico') { const s = document.createElement('span'); s.className = cls; s.innerHTML = svg(n); return s; }
export const RES_ICONO: Record<Res, Icono> = { comida: 'comida', materiales: 'materiales', metal: 'metal', piedra: 'piedra' };

// ---------- retratos ----------
let arte: Arte | null = null;
const cache = new Map<string, string>();
let vivas: HTMLImageElement[] = [];
/** Emblema de una facción sobre su color. */
export function emblema(c: CivId, cls = '', color = CIVS[c].color) { const e = icono(c, `emblema ${cls}`); e.style.setProperty('--c', color); return e; }
export const usarArte = (a: Arte) => { arte = a; cache.clear(); vivas = []; };
/** La obra final es distinta en cada facción: la partida dice quién juega con cada color. */
let civDeEquipo: (p: number) => CivId = () => 'talleres';
export const usarFacciones = (f: (p: number) => CivId) => { civDeEquipo = f; };
const EDIF: Partial<Record<BuildingType, string>> = { muralla: 'muroC', puerta: 'puertaX' };

/** Imagen de una unidad o edificio con el color de su bando, lista para usar en la interfaz. */
export function retrato(tipo: UnitType | BuildingType | 'bondi', equipo: number | CivId = 0, /** la era de un edificio o el escalón de una tropa */ nivel?: number): string {
  if (!arte) return '';
  const q = typeof equipo === 'string' ? rgbDe(equipo) : EQUIPO[equipo];
  let nombre = EDIF[tipo as BuildingType] ?? tipo;
  if (tipo === 'obrafinal') nombre = `o_${typeof equipo === 'string' ? equipo : civDeEquipo(equipo)}`;
  const unidad = UNITS[tipo as UnitType];
  if (unidad) nombre = aspecto(tipo as UnitType, nivel ?? 1);
  else { if (!EDIF[tipo as BuildingType]) nombre = deSuBando(tipo, typeof equipo === 'string' ? equipo : civDeEquipo(equipo)); const e = nivel ?? 2, q2 = [e, e + 1, e + 2, e - 1].find((n) => arte!.foto(`${nombre}_${n}`)); if (q2) nombre = `${nombre}_${q2}`; }
  const k = `${nombre}.${q}`, ya = cache.get(k);
  if (ya) return ya;
  const u = arte.unidades[nombre], F = arte.foto(nombre); if (!F) return '';
  const [x, y, w, h, ox, oy] = F.r, c = document.createElement('canvas'), n = c.width = c.height = 168;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  if (u) {
    // El punto (ox, oy) son los pies: se encuadra de ahí para arriba.
    const E = arte.twU / 128, maquina = tipo === 'bondi' || !!unidad.maquina, jinete = tipo !== 'bondi' && aCaballo(tipo as UnitType), lado = maquina ? 134 : jinete ? 112 : 62, alto = maquina ? 88 : jinete ? 118 : 86;
    const esc = n / (lado * E); g.drawImage(F.im, x, y, w, h, n / 2 - ox * esc, (alto * E - oy) * esc, w * esc, h * esc);
  } else {
    // Las sombras caen a la derecha: se centra por el pie y no por el recorte.
    const lado = Math.max(h, ox * 2) * 1.02, esc = n / lado;
    g.drawImage(F.im, x, y, w, h, n / 2 - ox * esc, (n - h * esc) / 2, w * esc, h * esc);
  }
  const im = g.getImageData(0, 0, n, n), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const m = Math.max(0, Math.min(d[i], d[i + 2]) - d[i + 1]);
    if (m > 6) for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, d[i + j] - (j === 1 ? 0 : m) + (m * q[j]) / 200);
  }
  g.putImageData(im, 0, 0);
  const url = c.toDataURL('image/png'); cache.set(k, url);
  // Abierta de antemano y guardada: en iPhone, si no, la primera vez se ve un cuadro vacío.
  const v = new Image(); v.src = url; v.decode?.().catch(() => {}); vivas.push(v);
  return url;
}

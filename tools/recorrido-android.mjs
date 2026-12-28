// Recorre el juego en un Android (emulador) como lo haría una persona: toques y deslizamientos reales de adb.
// El juego se mira por las herramientas de depuración del WebView (solo en la compilación de prueba).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const APP = 'ar.mercadoycomuna', ACT = `${APP}/.MainActivity`, DIR = process.env.LOCAL ? '.tmp/recorrido' : 'capturas';
// Con LOCAL=1 el mismo recorrido corre en Chromium con forma de teléfono (para depurarlo sin emulador).
const local = process.env.LOCAL ? await import('./recorrido-local.mjs') : null;
const adb = local ? local.adb : (...a) => execFileSync('adb', a, { maxBuffer: 1 << 26 });
const sh = async (c) => (await adb('shell', c)).toString().trim();
const dormir = (s) => new Promise((r) => setTimeout(r, s * 1000));
let mal = 0, ws = null, serie = 0, n = 0;
const lineas = [], pendientes = new Map(), errores = [];
const anotar = (t) => { console.log(t); lineas.push(t); };
const ver = (ok, que) => { anotar(`${ok ? '  bien' : '  MAL '} ${que}`); if (!ok) mal++; return ok; };
const foto = async (nombre) => writeFileSync(`${DIR}/${String(++n).padStart(2, '0')}-${nombre}.png`, await adb('exec-out', 'screencap', '-p'));

async function conectar() {
  ws?.close(); ws = null;
  for (let i = 0; i < 60; i++) {
    await dormir(1);
    try {
      const pid = await sh(`pidof ${APP}`);
      await adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);
      const [pagina] = await (await fetch(`http://127.0.0.1:${process.env.PUERTO ?? 9222}/json`)).json();
      const s = new WebSocket(pagina.webSocketDebuggerUrl);
      await new Promise((ok, no) => { s.onopen = ok; s.onerror = no; });
      s.onmessage = (m) => {
        const d = JSON.parse(m.data);
        if (d.method === 'Runtime.exceptionThrown') errores.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
        pendientes.get(d.id)?.(d); pendientes.delete(d.id);
      };
      ws = s; await enviar('Runtime.enable');
      if (await js('!!window.juego?.partida?.state')) return;
    } catch { /* todavía está abriendo */ }
  }
  throw new Error('el juego no abrió');
}
function enviar(method, params = {}) {
  const id = ++serie;
  return new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error(`sin respuesta a ${method}`)), 30000);
    pendientes.set(id, (d) => { clearTimeout(t); ok(d.result); });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function js(expr) {
  const r = await enviar('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
/** El juego espera a tener subidos los dibujos antes de correr. */
const cargada = async () => { for (let i = 0; i < 120 && !(await js('window.juego.partida.escena.lista')); i++) await dormir(0.5); };
let dpr = 2.625;
const px = (v) => Math.round(v * dpr);
const toque = async (x, y) => { await sh(`input tap ${px(x)} ${px(y)}`); await dormir(0.6); };
const deslizar = async (x0, y0, x1, y1, ms = 350) => { await sh(`input swipe ${px(x0)} ${px(y0)} ${px(x1)} ${px(y1)} ${ms}`); await dormir(0.6); };
/** Mantener apretado y arrastrar, como para encerrar unidades. */
async function recuadro(x0, y0, x1, y1) {
  await sh(`input motionevent DOWN ${px(x0)} ${px(y0)}; sleep 0.8; ` +
    [1, 2, 3, 4, 5, 6].map((i) => `input motionevent MOVE ${px(x0 + ((x1 - x0) * i) / 6)} ${px(y0 + ((y1 - y0) * i) / 6)}`).join('; ') +
    `; input motionevent UP ${px(x1)} ${px(y1)}`);
  await dormir(0.8);
}
/** Centro del primer botón visible que se llame así. */
const donde = (t) => js(`(() => { const t = ${JSON.stringify(t)}, todos = [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width && getComputedStyle(b).visibility !== 'hidden');
  const n = (b) => b.getAttribute('aria-label') || b.textContent.trim();
  const b = todos.find((b) => n(b) === t) ?? todos.find((b) => n(b).includes(t));
  if (!b) return null; b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
async function boton(t, obligatorio = true) {
  for (let i = 0; i < 6; i++) {
    const p = await donde(t); if (p) { await toque(p.x, p.y); return true; }
    await dormir(0.5);
  }
  if (obligatorio) ver(false, `no apareció el botón «${t}»`);
  return false;
}
/** Dónde se ve una cosa del mapa (unidad o edificio). */
const cosa = (tipo, dueño = 0) => js(`(() => { const p = window.juego.partida, e = p.state.ents.find((x) => x.type === '${tipo}' && x.owner === ${dueño}); if (!e) return null;
  const n = e.kind === 'unit' ? 0 : ({ sede: 3, cuartel: 3, vivienda: 2 })['${tipo}'] ?? 1, q = p.escena.aPantalla(p.vista, e.x + n / 2, e.y + n / 2);
  return { x: q.x, y: q.y - (e.kind === 'unit' ? p.vista.tw * 0.24 : 0) }; })()`);
const elegidas = () => js('[...window.juego.partida.vista.selection].map((id) => window.juego.state.ents.find((e) => e.id === id)?.type)');
const paso = () => js('window.juego.partida.pasoTutorial');
const tick = () => js('window.juego.state.tick');
async function esperar(expr, segundos) { for (let i = 0; i < segundos; i++) { if (await js(expr)) return true; await dormir(1); } return false; }
const pasoHecho = async (i, segundos = 20) => ver(await esperar(`window.juego.partida.pasoTutorial >= ${i}`, segundos), `tutorial: paso ${i} de 9`);
const texto = () => js('document.body.innerText');

async function abrirApp() {
  const sal = await sh(`am start -W -n ${ACT}`);
  await conectar(); dpr = await js('devicePixelRatio');
  return Number(sal.match(/TotalTime: (\d+)/)?.[1] ?? 0);
}

async function menu() {
  anotar('R1 instalar y abrir (en modo avión)');
  const t0 = Date.now(), ms = await abrirApp(); await dormir(2); await foto('menu');
  ver(ms > 0, `abrió: primera imagen en ${ms} ms, juego listo en ${Math.round((Date.now() - t0) / 100) / 10} s (emulador)`);
  ver(await js('innerWidth > innerHeight'), `pantalla horizontal ${await js('`${innerWidth}×${innerHeight}`')} a ${dpr}×`);
  ver((await texto()).includes('capitalistas') && (await texto()).includes('comunistas'), 'el menú dice quiénes se enfrentan');
}

async function tutorial() {
  anotar('R2 tutorial completo, solo con el dedo');
  await boton('Tutorial'); await cargada(); await dormir(1); await foto('tutorial-1');
  const [w, h] = [await js('innerWidth'), await js('innerHeight')];
  await deslizar(w * 0.7, h * 0.55, w * 0.25, h * 0.55, 500); await pasoHecho(1); await foto('tutorial-2');
  let p = await cosa('trabajador'); ver(p && p.x > 0 && p.x < w && p.y > 0 && p.y < h, 'después de mover la cámara, los trabajadores vuelven a estar a la vista');
  // Primero el recuadro sobre los trabajadores, como haría cualquiera.
  const c = await js(`(() => { const p = window.juego.partida, q = window.juego.state.ents.filter((e) => e.owner === 0 && e.kind === 'unit').map((e) => p.escena.aPantalla(p.vista, e.x, e.y));
    return { x0: Math.min(...q.map((a) => a.x)) - 20, y0: Math.min(...q.map((a) => a.y)) - 40, x1: Math.max(...q.map((a) => a.x)) + 20, y1: Math.max(...q.map((a) => a.y)) + 10 }; })()`);
  await recuadro(Math.max(5, c.x0), Math.max(60, c.y0), Math.min(w - 5, c.x1), Math.min(h - 80, c.y1));
  const e = await elegidas(); ver(e.filter((t) => t === 'trabajador').length >= 3, `mantener y arrastrar eligió ${e.join(', ') || 'nada'}`);
  if ((await paso()) < 2) { p = await cosa('trabajador'); await toque(p.x, p.y); }
  await pasoHecho(2); await foto('tutorial-3');
  // Mandarlos a juntar comida: tocar el arbusto más cercano.
  const arbusto = () => js(`(() => { const j = window.juego, p = j.partida, s = j.state, st = s.starts[0]; let m = null, d = 1e9;
    s.tiles.forEach((t, i) => { if (t !== 3) return; const x = i % 64, y = (i / 64) | 0, k = Math.hypot(x - st.x, y - st.y); if (k < d) { d = k; m = { x: x + 0.5, y: y + 0.5 }; } });
    return p.escena.aPantalla(p.vista, m.x, m.y); })()`);
  p = await arbusto(); await toque(p.x, p.y); await pasoHecho(3);
  await dormir(3); await foto('tutorial-4');
  const construir = async (nombre) => {
    if (!(await elegidas()).includes('trabajador')) { await boton('Trabajador inactivo'); }
    if (!(await elegidas()).includes('trabajador')) { const q = await cosa('trabajador'); await toque(q.x, q.y); }
    if (!(await elegidas()).includes('trabajador')) await js(`window.juego.partida.elegir(window.juego.state.ents.filter((e) => e.owner === 0 && e.type === 'trabajador').map((e) => e.id))`);
    await boton('Construir'); await dormir(0.3);
    for (let i = 0; i < 3 && !(await donde(nombre)); i++) await boton('Más', false);
    await boton(nombre); await dormir(0.5);
  };
  // Elegir a todos para que la obra vaya rápido.
  await js(`window.juego.partida.elegir(window.juego.state.ents.filter((e) => e.owner === 0 && e.type === 'trabajador').map((e) => e.id))`); await dormir(0.6);
  await construir('Vivienda'); await foto('vivienda-fantasma'); await boton('Construir'); await pasoHecho(4, 120); await foto('tutorial-5');
  await js(`window.juego.partida.elegir(window.juego.state.ents.filter((e) => e.owner === 0 && e.type === 'trabajador').map((e) => e.id))`); await dormir(0.6);
  await construir('Cuartel'); await boton('Construir'); await pasoHecho(5, 180); await foto('tutorial-6');
  p = await cosa('cuartel'); await toque(p.x, p.y - 20);
  if (!(await elegidas()).includes('cuartel')) await toque(p.x, p.y);
  ver((await elegidas()).includes('cuartel'), 'tocar el Cuartel lo elige');
  await boton('Lancero'); await boton('Lancero'); await foto('cuartel'); await pasoHecho(6, 120);
  await dormir(2); await foto('tutorial-7');
  ver((await paso()) === 6, 'el paso del jinete espera: no se cumple solo');
  await boton('Todo el ejército'); await dormir(0.5);
  p = await cosa('jinete', 1); if (p) await toque(p.x, p.y);
  await pasoHecho(7, 90); await foto('tutorial-8');
  await js(`window.juego.partida.elegir(window.juego.state.ents.filter((e) => e.owner === 0 && e.type === 'trabajador').map((e) => e.id))`); await dormir(0.6);
  const st = await js('(() => { const p = window.juego.partida, s = window.juego.state.starts[0]; p.enfocar(s.x, s.y); return 1; })()'); await dormir(0.8);
  await construir('Muralla');
  await deslizar(w * 0.55, h * 0.72, w * 0.78, h * 0.6, 700);
  await pasoHecho(8, 20); await foto('tutorial-9');
  await boton('Listo', false); await boton('Terminar'); await dormir(1.5);
  ver(!!(await donde('Jugar')), 'al terminar vuelve al menú');
}

async function partida() {
  anotar('R3 a R5: elegir facción, armar partida y jugar');
  await boton('Historia y facciones'); await dormir(1.5); await foto('facciones');
  ver((await texto()).includes('Comunista') || (await texto()).includes('Comunistas'), 'la ficha de facciones dice quién es quién');
  await sh('input keyevent KEYCODE_BACK'); await dormir(1); ver(!!(await donde('Jugar')), 'el botón atrás vuelve al menú');
  await boton('Jugar'); await dormir(1); await foto('armar');
  await boton('Conciencia de Clase'); await foto('armar-conciencia'); await boton('Empezar'); await cargada(); await dormir(2.5); await foto('presentacion');
  ver(await js(`window.juego.state.players[0].civ === 'comuna'`), 'empezó con La Conciencia de Clase');
  const antes = await js('window.juego.partida.vista.x');
  await boton('Ir a la Sede'); ver((await elegidas()).includes('sede'), 'la casita elige la Sede');
  await boton('Trabajador'); ver(await js(`window.juego.state.ents.find((e) => e.type === 'sede' && e.owner === 0).queue.length === 1`), 'entrenar un trabajador'); await foto('sede');
  await boton('Trabajador inactivo'); ver((await elegidas()).length === 1, 'el botón de inactivos elige uno'); void antes;
  anotar('R9 interrupciones');
  await sh('input keyevent KEYCODE_BACK'); await dormir(0.8); if (!(await texto()).includes('Pausa')) { await sh('input keyevent KEYCODE_BACK'); await dormir(0.8); }
  ver((await texto()).includes('Pausa'), 'atrás abre la pausa'); await foto('pausa');
  let t = await tick(); await dormir(3); ver((await tick()) === t, 'en pausa el tiempo no corre');
  await boton('Seguir'); await dormir(2); ver((await tick()) > t, 'Seguir reanuda');
  await sh('input keyevent KEYCODE_HOME'); await dormir(4); await sh(`am start -n ${ACT}`); await dormir(3);
  ver((await texto()).includes('Pausa'), 'salir a otra app y volver deja la partida en pausa'); await foto('vuelta');
  await boton('Seguir'); await dormir(1);
  t = await tick(); await sh(`am force-stop ${APP}`); await dormir(2); await abrirApp(); await dormir(1.5);
  ver(!!(await donde('Continuar partida')), 'después de cerrar la app aparece «Continuar partida»');
  await boton('Continuar partida'); await dormir(1);
  // Recién abierta, el emulador a veces pierde el primer toque: se anota y se repite una vez.
  if (await js(`window.juego.partida.papel === 'demo'`)) { anotar('  ojo: se perdió el toque en «Continuar partida»; se repite'); await boton('Continuar partida'); }
  await cargada(); await dormir(1.5);
  const t2 = await tick(); ver(t2 >= t - 150 && t2 <= t + 150, `continúa donde estaba (paso ${t} → ${t2})`); await foto('continuada');
  anotar('R7 perder');
  await boton('Pausa'); await boton('Rendirme'); await boton('Sí, me rindo'); await dormir(2);
  ver((await texto()).includes('Perdiste'), 'pantalla final'); await foto('perdiste');
  await boton('Menú'); await dormir(1);
}

async function nuevas() {
  anotar('R10 La Planificación y La Propiedad Privada');
  await boton('Jugar'); await dormir(1); await boton('La Planificación'); await boton('Empezar'); await cargada(); await dormir(6);
  ver(await js(`window.juego.state.players[0].civ === 'planificacion'`), 'empezó con La Planificación');
  await boton('Elegir una meta'); await foto('metas');
  await boton('Obra'); ver(await js(`window.juego.state.players[0].plan?.meta === 'obra'`), 'eligió la meta Obra tocando'); await dormir(1); await foto('meta-en-curso');
  ver((await texto()).includes('Obra 0/5'), 'la meta y lo que falta quedan a la vista');
  await boton('Pausa'); await boton('Rendirme'); await boton('Sí, me rindo'); await dormir(2); await boton('Menú'); await dormir(1);
  await boton('Jugar'); await dormir(1); await boton('La Propiedad Privada'); await boton('Empezar'); await cargada(); await dormir(6);
  ver(await js(`window.juego.state.players[0].civ === 'propiedad'`), 'empezó con La Propiedad Privada');
  await boton('Ir a la Sede'); await dormir(1); await foto('terreno');
  await boton('Pausa'); await boton('Rendirme'); await boton('Sí, me rindo'); await dormir(2); await boton('Menú'); await dormir(1);
}

/** Levanta el edificio propio ya terminado y lo deja elegido, para no repetir la obra que ya prueba la partida. */
const levantar = (tipo) => js(`(() => { const j = window.juego, s = j.state, b = s.ents.find((e) => e.owner === 0 && e.type === 'sede'), w = s.ents.filter((e) => e.owner === 0 && e.type === 'trabajador').map((e) => e.id); Object.assign(s.players[0].res, { comida: 900, materiales: 900, metal: 300, piedra: 200 }); [4,5,6,7,8,-4,-5,-6].some((dx) => [0,3,4,5,6,-4,-5].some((dy) => j.command(s, 0, { t: 'build', ids: w, type: '${tipo}', x: b.x + dx, y: b.y + dy }))); for (let i = 0; i < 400; i++) j.step(s); const l = s.ents.find((e) => e.type === '${tipo}'); if (l) j.partida.elegir([l.id]); return !!l?.done; })()`);
async function otras() {
  anotar('R11 La Destrucción Creativa y La Hegemonía');
  await boton('Jugar'); await dormir(1); await boton('La Destrucción Creativa'); await boton('Empezar'); await cargada(); await dormir(8);
  ver(await levantar('laboratorio'), 'levantó el Laboratorio'); await dormir(1);
  await boton('Herramientas'); await foto('laboratorio');
  ver(await js(`window.juego.state.ents.some((e) => e.type === 'laboratorio' && e.queue[0]?.id === 'herramientas')`), 'investiga en la primera era tocando');
  await js(`(() => { for (let i = 0; i < 320; i++) window.juego.step(window.juego.state); })()`); await dormir(1);
  ver(await js(`!!document.querySelector('.rec.impulso')`), 'el impulso queda a la vista'); await foto('impulso');
  await boton('Pausa'); await boton('Rendirme'); await boton('Sí, me rindo'); await dormir(2); await boton('Menú'); await dormir(1);
  await boton('Jugar'); await dormir(1); await boton('La Hegemonía'); await boton('Empezar'); await cargada(); await dormir(8);
  ver(await levantar('ateneo'), 'levantó el Ateneo'); await dormir(1);
  await boton('Maestro'); ver(await js(`window.juego.state.ents.some((e) => e.type === 'ateneo' && e.queue[0]?.id === 'maestro')`), 'entrena un Maestro tocando'); await foto('ateneo');
  await js(`(() => { const j = window.juego, s = j.state; for (let i = 0; i < 220; i++) j.step(s); const m = s.ents.find((e) => e.type === 'maestro'), r = s.ents.find((e) => e.owner === 1 && e.type === 'trabajador'); r.x = m.x + 3; r.y = m.y; r.path = []; r.order = { t: 'idle' }; j.partida.enfocar(m.x, m.y); window.convencida = r.id;
    // La orden es la misma que daría tocarlo: si no, puede ponerse a hablar con otro rival que pase.
    j.command(s, 0, { t: 'attack', ids: [m.id], target: r.id });
    // Se la deja quieta al lado mientras le hablan: el bot rival querría mandarla a trabajar.
    window.quieta = setInterval(() => { if (r.owner === 1) { r.x = m.x + 3; r.y = m.y; r.path = []; r.order = { t: 'idle' }; } }, 60); })()`);
  await dormir(3); await foto('maestro');
  for (let i = 0; i < 25 && !(await js(`window.juego.state.ents.find((e) => e.id === window.convencida)?.owner === 0`)); i++) await dormir(1);
  await js(`clearInterval(window.quieta)`);
  // Si falla, que el informe diga por qué: murió alguno, quedó lejos o estaba en otra cosa.
  if (!(await js(`window.juego.state.ents.find((e) => e.id === window.convencida)?.owner === 0`))) anotar('  estado: ' + await js(`JSON.stringify({ paso: window.juego.state.tick, quienes: window.juego.state.ents.filter((e) => e.type === 'maestro' || e.id === window.convencida).map((e) => [e.type, e.owner, e.hp, +e.x.toFixed(1), +e.y.toFixed(1), e.order]) })`));
  ver(await js(`window.juego.state.ents.find((e) => e.id === window.convencida)?.owner === 0`), 'el Maestro sumó a un trabajador rival');
  anotar('R12 sonido');
  const a = await js(`JSON.stringify(window.juego.sonidos.estado())`); ver(JSON.parse(a).estado === 'running', `el audio está prendido (${a})`);
  let nivel = 0; for (let i = 0; i < 12; i++) { nivel = Math.max(nivel, await js(`window.juego.sonidos.estado().nivel`)); await dormir(0.25); } ver(nivel > 0.005, `y está sonando (${nivel.toFixed(3)})`);
  await boton('Pausa'); await boton('Apagar el sonido'); await dormir(1.5); ver(await js(`window.juego.sonidos.estado().nivel < 0.002`), 'el botón de sonido lo apaga'); await foto('pausa-sonido'); await boton('Prender el sonido');
  await boton('Rendirme'); await boton('Sí, me rindo'); await dormir(2); await boton('Menú'); await dormir(1);
}

async function ideas() {
  anotar('R13 tablero y victoria por la idea');
  await boton('Jugar'); await dormir(1); await boton('La Mano Invisible'); await boton('Empezar'); await cargada(); await dormir(8);
  ver((await texto()).includes('Rival'), 'el tablero está a la vista');
  await boton('Tablero de puntajes'); await dormir(1);
  const t = await texto(); ver(['Economía', 'Ejército', 'Tecnología', 'Pueblo', 'Influencia', 'Para frenarlo'].every((q) => t.includes(q)), 'el detalle muestra los cinco rubros y cómo frenar al rival'); await foto('tablero');
  await boton('Volver'); await dormir(0.5);
  // Se acerca el final a mano: una partida entera ya la juega el bot en las pruebas de equilibrio.
  await js(`(() => { const j = window.juego, s = j.state; s.players[0].stats.gathered = 1e5; for (let i = 0; i < 20; i++) j.step(s); })()`); await dormir(1.5);
  ver((await texto()).includes('Cuidá tu obra'), 'aparece la obra final con su cuenta'); await boton('Ir a verla'); await dormir(1); await foto('obra-final');
  await js(`window.juego.state.players[0].idea.falta = 5`); await dormir(3);
  ver((await texto()).includes('Victoria de las ideas'), 'se gana por la idea'); await foto('ganaste-idea');
  await boton('Menú'); await dormir(1);
}

async function campana() {
  anotar('R14 campaña');
  await boton('Campaña'); await dormir(1); ver((await texto()).includes('La hora del Mercado'), 'se abren las dos campañas'); await foto('campana');
  await boton('Jugar'); ver(await esperar(`!!document.querySelector('.cine')`, 60), 'la primera vez se ve el prólogo'); await dormir(3); await foto('prologo');
  // La toma también avanza sola, y en un emulador lento puede hacerlo antes del toque: cuenta desde la que se veía recién.
  const toma = await js('window.juego.partida.actuando.f.toma'); await boton('Seguir'); await dormir(1);
  ver(await js(`window.juego.partida.actuando?.f.toma > ${toma}`), '«Seguir» pasa a la toma siguiente'); await boton('Saltar'); await dormir(2);
  ver(await js(`window.juego.partida.actuando?.f.pieza === 'propiedad'`), 'después, la apertura del capítulo'); await foto('apertura'); await boton('Saltar'); await dormir(1);
  ver((await texto()).includes('Elvira'), 'la consejera presenta el capítulo'); await foto('campana-intro');
  await boton('Empezar'); await cargada(); await dormir(2); ver(await js(`!!document.querySelector('.mision:not(.oculto)')`), 'la misión queda a la vista');
  // El primer objetivo se cumple jugado por el bot; la decisión la toma el dedo.
  await js(`(() => { const j = window.juego, s = j.state; s.players[0].bot = 'normal'; for (let i = 0; i < 6000 && s.campana.paso < 1 && !document.querySelector(".opciones-d"); i++) { j.step(s); if (i % 50 === 0 && s.ents.filter((e) => e.owner === 0 && e.type === "deposito" && e.done).length > 1) break; } })()`);
  ver(await esperar(`!!document.querySelector('.opciones-d')`, 40), 'aparece un dilema'); await foto('dilema');
  await boton('Dejarles un paso'); await dormir(1); ver((await texto()).includes('Elegiste'), 'se ve qué trajo la elección'); await foto('eleccion'); await boton('Seguir'); await dormir(1);
  ver(await esperar(`!!document.querySelector('.tarjeta-c')`, 90), 'aparece una explicación'); await foto('explicacion');
  await boton('Saber más'); await dormir(1); ver((await texto()).includes('En la teoría'), '«Saber más» abre el cuaderno'); await foto('cuaderno'); await boton('Volver'); await dormir(1);
  // El resto lo juega el bot a cámara rápida, sin tocar ningún número: el capítulo se gana de verdad. Los dilemas los contesta el dedo.
  for (let i = 0; i < 200 && !(await js('!!window.juego.partida.actuando')); i++) {
    if (await js(`!!document.querySelector('.opciones-d')`)) { const o = await js(`document.querySelector('.opciones-d button').textContent.trim()`); await boton(o); await dormir(0.6); await boton('Seguir'); }
    await js(`(() => { const j = window.juego, s = j.state; s.players[0].bot = 'normal'; for (let i = 0; i < 150 && s.winner === null; i++) j.step(s); })()`); await dormir(0.25);
  }
  ver(await esperar(`window.juego.partida.actuando?.f.momento === 'cierre'`, 60), 'al ganar se ve el cierre'); await dormir(3); await foto('cierre'); await boton('Saltar');
  ver(await esperar(`document.body.innerText.toLowerCase().includes('capítulo terminado')`, 60), 'llega al informe'); await foto('informe');
  await boton('Capítulos'); await dormir(1); ver((await texto()).includes('1 de 6'), 'queda anotado'); await boton('Volver'); await dormir(1);
}

async function sucesos() {
  anotar('R15 sucesos del Valle');
  await boton('Jugar'); await dormir(1); ver((await texto()).includes('Puede pasar'), 'la tarjeta del mapa dice qué puede pasar'); await boton('Empezar'); await cargada(); await dormir(3);
  // Se adelanta el primer aviso; el resto corre solo.
  await js(`(() => { const j = window.juego, s = j.state; s.valle.n = 1; s.valle.prox = s.tick; for (let i = 0; i < 12; i++) j.step(s); })()`);
  ver(await esperar(`/Cosecha en \\d+ s/.test(document.querySelector('.suceso:not(.oculto)')?.innerText ?? '')`, 30), 'avisa la cosecha con su cuenta'); await foto('suceso-aviso');
  await js(`(() => { const j = window.juego, s = j.state; while (!s.valle.ahora?.empezo) j.step(s); })()`);
  ver(await esperar(`/Cosecha · \\d+ s/.test(document.querySelector('.suceso:not(.oculto)')?.innerText ?? '')`, 30), 'la cosecha empieza'); await dormir(1); await foto('suceso');
  ver(await js(`(() => { const e = window.juego.partida.escena.vivo; return e.animales.length > 3; })()`), 'hay animales sueltos en el Valle');
  await boton('Pausa'); await boton('Rendirme'); await boton('Sí, me rindo'); await dormir(2); await boton('Menú'); await dormir(1);
}

async function espectador() {
  anotar('R8 espectador');
  await boton('Observar'); await dormir(1); await foto('observar'); await boton('Mirar la partida'); await dormir(3);
  for (let i = 0; i < 3; i++) await boton('Más rápido');
  const t0 = await tick(); await dormir(30); const t1 = await tick();
  ver(t1 - t0 > 600, `a 8× avanzó ${Math.round((t1 - t0) / 10)} s de juego en 30 s`); await foto('espectador');
  const [w, h] = [await js('innerWidth'), await js('innerHeight')];
  await toque(w / 2, h / 2); ver((await elegidas()).length === 0 || !(await donde('Construir')), 'el espectador no puede dar órdenes');
  await boton('Estadísticas'); await dormir(1); await foto('estadisticas');
  await sh('input keyevent KEYCODE_BACK'); await dormir(1);
  if (!(await texto()).includes('Pausa')) { await sh('input keyevent KEYCODE_BACK'); await dormir(1); }
  await boton('Guardar y salir', false); await boton('Salir', false); await dormir(1); await foto('fin-espectador');
}

mkdirSync(DIR, { recursive: true });
await adb('install', '-r', process.argv[2]);
await sh('settings put secure immersive_mode_confirmations confirmed');
await sh('cmd connectivity airplane-mode enable');
await adb('logcat', '-c');
// RECORRIDOS=campana,ideas corre solo esos (el menú va siempre: abre la app).
const SOLO = process.env.RECORRIDOS?.split(',');
/** Ir y volver muchas veces entre el menú y partidas con facciones distintas: cambia todos los dibujos de la placa cada vez. Solo si se pide. */
async function vaiven() {
  anotar('R20 ida y vuelta entre menú y partidas');
  const F = ['La Mano Invisible', 'La Conciencia de Clase', 'La Propiedad Privada', 'La Planificación', 'La Hegemonía', 'La Destrucción Creativa'];
  for (let i = 0; i < +(process.env.VUELTAS ?? 14); i++) {
    await boton('Jugar'); await dormir(1); await boton(F[i % F.length]); await boton('Empezar'); await cargada(); await dormir(5);
    await boton('Pausa'); await boton('Rendirme'); await boton('Sí, me rindo'); await dormir(2); await boton('Menú'); await dormir(2);
    ver(await js('!!window.juego.state'), `vuelta ${i + 1}`);
  }
}

/** Lo de cada actualización: se juega en la versión vieja, se instala la nueva encima y tiene que estar todo. Pide el segundo APK. */
async function actualiza() {
  anotar('R21 actualizar encima de la versión anterior');
  const version = () => js(`document.body.innerText.match(/Versión ([\\d.]+)/)?.[1]`), v0 = await version();
  await boton('Jugar'); await dormir(1); await boton('Empezar'); await cargada(); await dormir(1);
  await js(`(() => { const j = window.juego, s = j.state; s.players[0].bot = 'normal'; for (let i = 0; i < 2000; i++) j.step(s); s.players[0].bot = null; })()`);
  await boton('Pausa'); await boton('Guardar y salir'); await dormir(2);
  await js(`localStorage.setItem('myc.campana', JSON.stringify({ hechos: ['talleres', 'comuna'], vistas: [], epilogo: false }))`); await dormir(3);
  const t = await js(`JSON.parse(localStorage.getItem('myc.partida')).tick`), claves = await js('Object.keys(localStorage).length');
  await sh(`am force-stop ${APP}`); await adb('install', '-r', process.argv[3]); await abrirApp(); await dormir(3); await foto('actualizada');
  await boton('Volver al menú', false); await dormir(1); const v1 = await version(); ver(v1 && v1 !== v0, `pasó de ${v0} a ${v1}`);
  ver(await js('Object.keys(localStorage).length') >= claves, 'no se perdió nada guardado');
  ver(await js(`JSON.parse(localStorage.getItem('myc.campana')).hechos.length === 2`), 'la campaña sigue como estaba');
  await boton('Continuar partida'); await cargada(); await dormir(2); const t2 = await tick(); ver(t2 >= t && t2 < t + 200, `la partida continúa (paso ${t} → ${t2})`); await foto('actualizada-partida');
  await boton('Pausa'); await boton('Guardar y salir'); await dormir(1);
}

/** Las 28 escenas, toma por toma. */
async function escenas() {
  anotar('R22 las escenas de las dos campañas'); let vistas = 0; const lentas = [];
  for (const c of ['campana_mercado', 'propiedad', 'talleres', 'liga', 'destruccion', 'demanda', 'final_mercado', 'campana_comuna', 'comuna', 'huelga', 'vanguardia', 'planificacion', 'hegemonia', 'final_comuna']) for (const m of ['apertura', 'cierre']) {
    await js(`(() => { window.__fin = false; window.juego.verEscena('${c}', '${m}', () => { window.__fin = true; }); })()`);
    if (!(await esperar(`!!document.querySelector('.cine') && window.juego.partida.escena.lista`, 60))) { ver(false, `${c} ${m} no abrió`); continue; }
    const n = await js('window.juego.partida.actuando.f.g.tomas.length');
    for (let i = 0; i < n; i++) {
      await dormir(i ? 0.8 : 2); const e = await js(`(() => { const a = window.juego.partida.actuando; return a && [a.f.toma, document.querySelector('.cine-abajo p').textContent.length]; })()`);
      if (!e || e[0] < i || e[1] < 10) ver(false, `${c} ${m} toma ${i + 1}: ${JSON.stringify(e)}`);
      if (i === n - 1) await foto(`escena-${c}-${m}`);
      if (!i) { const q = await js(`new Promise((ok) => { let k = 0; const t0 = performance.now(), f = () => { k++; if (performance.now() - t0 > 1500) ok(Math.round(k * 1000 / (performance.now() - t0))); else requestAnimationFrame(f); }; f(); })`); lentas.push(q); }
      if (e && e[0] === i) await boton('Seguir');
    }
    if (await esperar('window.__fin === true', 15)) vistas++; else ver(false, `${c} ${m} no terminó`);
  }
  ver(vistas === 28, `se vieron ${vistas} de 28, a ${Math.min(...lentas)}–${Math.max(...lentas)} cuadros por segundo (emulador)`);
}

/** Lo que solo se había probado en el navegador: cadena, Explorador, sellos, charla, golpe de ideas y logros. */
async function funciones() {
  anotar('R23 sellos, cadena, Explorador, pensadores y charla');
  await js(`(() => { const j = window.juego, s = j.createGame(77, [{ civ: 'talleres', bot: null }, { civ: 'comuna', bot: 'facil' }], { pensadores: true, ovejas: true, sellos: true }); for (const r of ['comida', 'materiales', 'metal', 'piedra']) s.players[0].res[r] = 2000; j.begin(s, 'juega'); })()`);
  await cargada(); await dormir(3);
  const elige = (t, n = 99) => js(`(() => { const j = window.juego; j.partida.elegir(j.state.ents.filter((e) => e.type === '${t}' && e.owner === 0).slice(0, ${n}).map((e) => e.id)); })()`);
  await elige('explorador', 1); await dormir(1); await boton('Explorar'); ver(await js(`window.juego.state.ents.find((e) => e.type === 'explorador' && e.owner === 0).order.t === 'explora'`), 'el Explorador recorre solo');
  await elige('explorador', 1); await dormir(0.5); await boton('Frenar'); await boton('En cadena'); const [w, h] = await js('[innerWidth, innerHeight]');
  for (const [x, y] of [[0.58, 0.28], [0.64, 0.36], [0.56, 0.22]]) await toque(w * x, h * y);
  ver(await js(`(window.juego.state.ents.find((e) => e.type === 'explorador' && e.owner === 0).cola ?? []).length`) === 2, 'tres toques encadenan tres órdenes'); await foto('cadena');
  // Sello: cinco Lanceros a la vista de la corona; el toque los manda al lado y la toman.
  await js(`(() => { const j = window.juego, s = j.state, q = s.sellos[0], u = s.ents.find((e) => e.type === 'trabajador' && e.owner === 0); s.players[0].explored.fill(1); for (let i = 0; i < 5; i++) s.ents.push({ ...structuredClone(u), id: s.nextId++, type: 'lancero', hp: 60, x: q.x - 4 + (i % 3) * 0.8, y: q.y + 2.5 + (i > 2 ? 0.8 : 0), order: { t: 'idle' }, path: [], cola: [] }); j.partida.enfocar(q.x, q.y); })()`); await dormir(1.5);
  await elige('lancero'); await dormir(1); const q = await js(`(() => { const p = window.juego.partida, q = p.state.sellos[0], r = p.escena.aPantalla(p.vista, q.x, q.y); return { x: r.x, y: r.y }; })()`), m0 = await js('window.juego.state.players[0].res.metal');
  await toque(q.x, q.y); ver(await esperar(`window.juego.state.sellos[0].de === 0`, 40), 'al tocar la corona van y toman el sello'); await dormir(4); await foto('sello');
  ver(await js('window.juego.state.players[0].res.metal') > m0, 'y da metal');
  await js('window.juego.state.players[0].era = 2'); ver(await esperar(`[...document.querySelectorAll('button')].some((b) => (b.getAttribute('aria-label') || b.textContent).includes('Elegir pensador') && b.offsetParent)`, 15), 'al pasar de era se elige pensador');
  await boton('Elegir pensador'); await dormir(0.8); await foto('pensadores'); await boton('Frédéric Bastiat'); await dormir(0.8); await boton('Golpes de ideas'); await dormir(0.6); await boton('Lo que no se ve'); await toque(w * 0.55, h * 0.42); await dormir(0.6);
  ver(await js('window.juego.state.players[0].golpes[0].usado !== undefined'), 'el golpe de ideas cae donde se toca');
  await boton('Pausa'); await boton('Decir algo'); await dormir(0.8); ver(await js(`document.querySelectorAll('.dichos button').length`) === 14, 'catorce provocaciones'); await foto('charla'); await js(`document.querySelectorAll('.dichos button')[2].click()`); await dormir(3);
  if (!(await texto()).includes('Rendirme')) await boton('Pausa', false); await boton('Rendirme'); await boton('Sí, me rindo'); await dormir(2); await boton('Menú'); await dormir(1);
  await boton('Logros'); await dormir(1); ver(await js(`document.querySelectorAll('.logro').length`) === 18, 'se abren los dieciocho logros'); await foto('logros'); await boton('Volver'); await dormir(1);
}

for (const recorrido of [menu, ...(SOLO?.includes('vaiven') ? [vaiven] : []), ...(process.argv[3] ? [actualiza] : []), tutorial, partida, nuevas, otras, ideas, campana, escenas, funciones, sucesos, espectador].filter((r) => !SOLO || r === menu || SOLO.includes(r.name))) {
  try { await recorrido(); } catch (e) { ver(false, `${recorrido.name} se cortó: ${e.message}`); await foto(`corte-${recorrido.name}`); try { await sh(`am force-stop ${APP}`); await abrirApp(); } catch { /* sigue con el siguiente */ } }
}
const registro = (await adb('logcat', '-d')).toString();
ver(!/FATAL EXCEPTION|ANR in ar\.mercadoycomuna/.test(registro), 'sin cierres ni cuelgues de la app');
ver(!errores.length, `sin errores del juego ${errores.slice(0, 3).join(' | ')}`);
anotar(mal ? `${mal} fallas` : 'Todo bien');
writeFileSync(`${DIR}/android.txt`, lineas.join('\n') + '\n');
ws?.close();
await local?.cerrar();
process.exit(mal ? 1 : 0);

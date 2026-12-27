// Prueba del botón de sonido: si se apaga mientras habla el pregonero, nada vuelve a sonar solo; al prenderlo, vuelve.
//   node tools/mudo.mjs
import { abrir, chromium } from './navegador.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let mal = 0;
const dice = (bien, t) => { if (!bien) mal++; console.log(`${bien ? 'bien ' : 'FALLA'} ${t}`); };
const { page, espera, errores, cargada } = await abrir(b, { width: 852, height: 393, dpr: 1 });
const mirar = (f, x) => page.evaluate(f, x), tocar = (n) => mirar((n) => document.querySelector(`button[aria-label="${n}"]`).click(), n);
const pico = async (veces) => { let n = 0; for (let i = 0; i < veces; i++) { n = Math.max(n, await mirar(() => window.juego.sonidos.estado().nivel)); await espera(100); } return n; };
await mirar(() => { const j = window.juego; j.begin(j.createGame(5, [{ civ: 'comuna', bot: null }, { civ: 'propiedad', bot: null }])); });
await cargada(); await page.touchscreen.tap(5, 200); await espera(4000);
dice(await pico(30) > 0.005, 'la partida suena');
await mirar(() => { const s = window.juego.partida.state, c = s.ents.find((e) => e.owner === 0 && e.type === 'sede'); s.players[0].alert = { x: c.x + 2, y: c.y + 2, tick: s.tick + 1 }; });
let hablo = false; for (let i = 0; i < 60 && !hablo; i++) { hablo = await mirar(() => window.juego.sonidos.estado().frases.some((k) => /^ataque-/.test(k))); await espera(50); }
dice(hablo, 'el pregonero avisa del ataque'); await espera(300);
await mirar(() => document.querySelector('button[aria-label="Pausa"]').click()); await espera(200); await tocar('Apagar el sonido'); await espera(1200);
const callado = await pico(70); dice(callado < 0.002, `apagado, sigue en silencio cuando termina la frase (pico ${callado.toFixed(4)})`);
await tocar('Prender el sonido'); await espera(800); dice(await pico(40) > 0.005, 'al prenderlo, vuelve');
dice(!errores.length, `sin errores ${errores.slice(0, 2).join(';')}`);
await b.close(); process.exit(mal ? 1 : 0);

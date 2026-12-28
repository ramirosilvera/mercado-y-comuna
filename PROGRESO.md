# Progreso

## Versión 2
El juego se llama **Age of Ideology: Lucha de clases** desde la 2.0.40 (antes, Age of Ideas; ver `MARKETING.md`). Se mantienen los identificadores de las apps y las claves de guardado, para actualizar sin perder partidas. La dirección vieja de la página (`age-of-ideas/`) redirige a la nueva (`age-of-ideology/`).

| Parte | Estado |
|---|---|
| Android | Firmado con la clave propia; compila, no pide internet y juega en un emulador (API 34) |
| Windows | Instalador de un clic y portable; los dos se compilan en GitHub, que además instala y abre el juego |
| Linux | AppImage; abre y juega en GitHub |
| iPhone | IPA sin firma y versión web que funciona sin conexión |
| Gráficos | Modelos 3D propios, retratados en vista isométrica: edificios por era, unidades en 8 direcciones, monumento de cada facción |
| Juego | 4 eras con requisitos y ceremonia, tropas que evolucionan en cada era, una tropa propia por facción, hospital y fundición, murallas, mercado, formaciones, grupos, 3 mapas en 2 tamaños, espectador con cámara automática |
| Facciones | 4 capitalistas y 4 comunistas, con nombre, historia, color, emblema y una regla por bloque |
| Instalador universal | `web/instalar.html`: reconoce el dispositivo; probado con 9 navegadores simulados |

### Medido
- 41 pruebas unitarias en verde (`npm test`).
- `npm run gestos`: dedo en 667×375 y 915×412, y mouse y teclado en PC. Todo pasa.
- `npm run espectador`: partida entera de 14 minutos de juego hasta la pantalla final, sin errores.
- `npm run mono`: toques al azar con dedo y mouse, sin errores.
- `npm run instalar` y `npm run offline`: pasan.
- Procesador por cuadro con CPU frenada 4x y 132 unidades: 5 a 6 ms, 2 llamadas de dibujo.
- Equilibrio (200 partidas por cruce, 1.200 en total): entre 46% y 53% por facción; mediana 22,6 min; ninguna trabada.
- Difícil le gana a Fácil el 98,5%; Normal le gana a Fácil entre 95% y 97,5% según la facción.
- Prueba como usuario en PC, Android y iPhone simulados: ver `RESULTADOS-PRUEBAS.md`.

### Sin probar
- Ningún teléfono real: la fluidez y los gestos ahí están por verse. En emulador, sin placa de video, anda a 12–16 cuadros por segundo.
- La instalación en iPhone desde Safari y la firma del IPA.

## Ocho facciones y banda sonora
- La Destrucción Creativa y La Hegemonía (unidad Maestro: convence y cambia de bando a la unidad rival).
- Música propia: 11 temas (`src/audio/musica.ts`), capas por era y batalla; sonidos por acción, unidad, edificio y momento.
- Probado en navegador: `npm test` (55), `tools/sonidos.mjs`, gestos, sin conexión, mono, espectador, instalador y recorrido de teléfono simulado.
- El sonido se verificó midiendo la señal; ninguna persona lo escuchó todavía.

## Nitidez, formas de ganar y tablero
- Dibujos rehechos en alta (edificios a 192 px por casilla, unidades a 148; antes 128). Tres hojas de 4096.
- La resolución llega a 3 píxeles por punto, no baja de 2 en modo automático y se recupera sola. Opción «Calidad de imagen».
- Victoria de las ideas: una por facción, con obra final y cuenta de tres minutos (`src/sim/victoria.ts`, `data/ideas.json`). Las partidas guardadas viejas siguen por conquista.
- Tablero de puntajes, detalle por rubro, avisos y gráfico del puntaje.
- Medido con las metas finales, 224 partidas entre bots: cada facción gana entre 39% y 55%; 58% de las partidas terminan por la idea (entre 30% y 89% según la facción); mediana de 20 minutos; quien lidera el puntaje a los 15 minutos gana 76%; ninguna trabada. El primer jugador gana 42–47% en cuatro tandas: hay una leve desventaja sin corregir.

## Música y efectos con instrumentos grabados
- 24 instrumentos de cuerda, viento, teclado y campanas y 12 de percusión, todos CC0 (VSCO 2 CE y VCSL), recortados por `tools/instrumentos.mjs` a `arte/sonido` (4,3 MB). Viajan en `sonido.js` y se abren con el primer toque; si faltan, suenan los sintetizados.
- `src/audio/orquesta.ts` arregla cada tema en doce partes (48 compases) con contracanto, bajo que camina y percusión con variantes, y siete momentos: calma, prosperidad, rival cerca, batalla, ganando, perdiendo y cuenta final, más un cierre de victoria o derrota.
- Los efectos usan cornos, campanas, tambores, yunque y madera grabados, con variantes, y lo lejano suena más opaco.
- Medido: 77 arreglos sin saturar; 33 MB de memoria; un compás de batalla cuesta cerca de 6% de un procesador de escritorio. Nadie lo escuchó todavía en un teléfono.

## Pendiente del usuario
- Probar en el teléfono, con el volumen arriba.

## Vista panorámica y batallas (fases A, 0 y 1 de `PLAN-COMBATE.md`)
- Cámara a 40° (antes 30°), definida en un solo lugar: `src/iso/camara.ts`. En un teléfono arranca en 40 puntos por casilla (antes 65) y se puede alejar hasta 28; la elección se recuerda. Todos los dibujos se rehicieron con ese ángulo.
- Barra, minimapa y tablero más chicos; los mandos se aclaran al mover el mapa; el minimapa se agranda con un botón y marca dónde se pelea.
- Una hoja de dibujos por unidad (`arte/hoja-*.webp`): cada partida carga solo las de sus dos facciones.
- Combate: flechas y balas que viajan y se pueden esquivar, armadura contra golpe y contra flecha, carga del Jinete que el Lancero quieto frena, tropas que rodean sin apilarse, caballería a los costados.
- Se ve: destello al recibir un golpe, polvo, flechas clavadas, segundo golpe y segunda caída en Milicia y Lancero (y caída en Tirador), cuerpos que quedan 35 segundos. La ficha muestra a quién le gana y con quién pierde.
- El orden de proceso de los dos lados se alterna en cada paso, para que ninguno saque ventaja.
- Si el teléfono cierra el motor web por falta de memoria, la app vuelve a abrir el juego (Android e iPhone).
- Equilibrio con los valores finales, 168 partidas entre bots: entre 38% y 69% por facción (con 42 partidas por facción, el margen de error ronda 15 puntos); mediana de 20 minutos; ninguna trabada.
- La versión 2.0.23 falló el tutorial en el simulador de iPhone: el menú apareció a los 102 segundos y después dejó de responder. Los demás recorridos pasaron.

## Cuatro eras, tropas que evolucionan y tropas propias (fases 2, 3 y 4 de `PLAN-COMBATE.md`)
- Eras: Aldea, Gremios, Industria y Máquinas. Para pasar hay que pagar y tener dos edificios de la era anterior. Los edificios cambian de aspecto y un cartel muestra qué se abre.
- Cada tropa del Cuartel tiene cuatro escalones, con nombre, aspecto y valores propios (`rules.json`, `tropa`).
- Una tropa propia por facción, desde Gremios (`src/sim/propias.ts`). Hospital y Fundición, desde Industria.
- Los dibujos se cargan por hoja según lo que hay en el mapa; hasta cinco páginas, que se reacomodan solas. Medido en partidas enteras: de 179 a 380 MB de memoria gráfica.
- Medido: 74 pruebas; 224 partidas entre bots, cada facción gana entre 41% y 63%, mediana 19 min, quien lidera a los 15 min gana el 77%.
- Pasan gestos, sin conexión, toques al azar, instalador, 126 sonidos y el recorrido de teléfono simulado.
- Las partidas guardadas de tres eras siguen cargando.

## Bandos emparejados (`PLAN-EQUILIBRIO.md`)
- El problema: en los cruces entre bandos ganaban los capitalistas (57%) y el control anterior no lo miraba, porque medía cada facción contra todas.
- Cambios: bonos capitalistas más chicos que crecen al invertir; organización comunista desde la Aldea; obras en grupo 25% más rápidas para la Comuna; primer puesto gratis; el Ateneo hace rendir más; puestos y murallas no puntúan como arrasados.
- Rubro nuevo «Influencia» en el tablero. Las estrellas salen de las mediciones.
- Medido en 800 partidas: Mercado 48%, Comuna 52%; detalle en el plan.
- `node tools/sim.mjs bandos N` mide; el flujo `equilibrio.yml` avisa si se vuelve a desparejar.
- 76 pruebas pasan.

## Sonido: muestra de voces (27/12/2026)
- `data/voces.json` + `tools/voces.py` generan las frases con Kokoro en `arte/voz` (41 KB/s; viajan en `dist/voz.js` solo los anuncios de era).
- Aviso de era: barra «Avanzando a la era…», cartel con la frase del pregonero y su voz; cartel y voz propios cuando avanza el rival (mirando bot contra bot, cartel para los dos).
- Comprobado: pruebas, abre sin conexión, las dos frases suenan en 852×393 y 667×375. Las 20 frases de la muestra se revisaron con un reconocedor de voz; nadie las escuchó.

## Voces, avisos y campaña (27/12/2026)
- **Voces:** 220 frases (cada unidad al elegirla, moverse, pelear y nacer; tareas del trabajador; avisos) y 56 de los consejeros. `src/audio/turnos.ts` decide quién habla: una voz a la vez y sin repetir. Pregonero A.
- **Avisos:** registro en pantalla y en la pausa (*Mensajes*); tocar uno lleva la cámara. Distingue Sede, aldea, edificio, caravana y ejército. Subtítulos y volumen de voces aparte.
- **Campaña** (`data/campana.json`, `src/campana.ts`, `src/ui/campana.ts`): ocho capítulos de cuatro objetivos y dos dilemas, tarjetas, Cuaderno del Valle, informe final (también en partida libre). El epílogo es una partida libre completa. Fuentes en `FUENTES.md`.
- La fortaleza la cuenta el consejero propio y la crítica el del otro bando; las pruebas controlan que los textos de los dos bandos midan parecido.
- Pruebas: `node tools/voces.mjs`, `node tools/campana.mjs [ancho]`, un bot termina los ocho capítulos con cada opción de los dilemas.
- Sin comprobar: cómo suenan al oído, un teléfono real y si de verdad se aprende (hace falta gente jugando).

## Menú: versión, campaña destacada y novedades (27/12/2026)
- El menú y la página de descarga muestran la versión publicada (`VERSION_JUEGO`, que pone `ci.yml`; compilado a mano dice «de prueba»).
- *Campaña* lleva el avance y la marca «Nuevo» hasta entrar. `data/novedades.json` se muestra una vez después de actualizar: para una tanda nueva, cambiar `id`.
- La versión web también busca actualizaciones al volver a la app.
- La prueba que abre el APK comprueba que el menú tenga la campaña y diga la misma versión que el paquete.

## Tutorial y voces (27/12/2026)
- Paso del Jinete: la tropa espera quieta hasta la primera orden, y desde ahí pelea sola. Antes, tocar al costado del Jinete la dejaba mirándolo. Lo mostró el recorrido de iPhone de la 2.0.26.
- La «ll» de las voces ahora suena rioplatense: se rehicieron las frases que la tienen.
- `python tools/voces.py <kokoro> facciones <salida>` genera las frases propias de cada facción, incluidas las que van a coro.
- Las ocho facciones hablan con su voz: el trabajador siempre; Milicia, Lancero, Tirador y Jinete tres de cada cuatro veces (la otra conserva su oficio). La tropa propia, las máquinas, el Explorador, el Sanitario, el Maestro y la Caravana siguen como estaban. Mirando a los bots no habla ninguna facción.
- `npm run build` arma un `voz-<facción>.js` por facción, que se pide al empezar la partida.
- Un reconocedor de voz entendió casi todas las frases y se reescribieron las que no. Falta que las escuche una persona.
- Toque propio por facción (`TOQUE` en `src/audio/audio.ts`) y rival que comenta (`Comentarios` en `src/audio/turnos.ts`, frases en `rival` de `data/voces-facciones.json`). Prueba de pantalla: `node tools/rival.mjs`.

## Ocho mapas con ventaja leve
- `data/mapas.json`: nombre, terreno, a quién le conviene, por qué, cómo frenarla, tipo de `suelo` y parámetros del bot. Generadores en `src/sim/map.ts`, uno por función. Llanura, Ríos, Bosque, La Cuenca y El Mosaico salen idénticos a antes. En Los Tres Pasos las bases están más cerca: usar siempre `state.starts`.
- `suelo` en `data/civs.json` y `rasgos.ts` (`delSuelo`): lo que cada facción aprovecha de su terreno. Una prueba exige que el número esté escrito igual en la ficha y en la tarjeta del mapa.
- Los ocho capítulos se juegan en su mapa y tienen revancha desde el otro bando (`state.revancha`).
- Se corrigió cómo el bot de La Planificación calcula si llega a la meta de tropa: la elegía y fallaba.
- Medir: `MAPA=veta node tools/sim.mjs civs 40 destruccion` y `node tools/sim.mjs bandos 16 91000 normal veta`. Resultados en `PLAN-MAPAS.md`.
- Recorrido de la 2.0.31: Android pasó entero. En iPhone pasó todo el tutorial, incluido el Jinete; las dos fallas fueron el arranque del simulador (353 s) y una prueba que buscaba el texto viejo de la misión, ya corregida.

## Versión 3: Age of Ideas (plan en `PLAN-V3.md`)
- **Diez facciones:** se suman La Demanda Efectiva (Keynes: rueda del gasto, crédito, Tesoro Público, Zapador, Gran Represa, mapa La Seca) y La Huelga General (Luxemburgo: huelga, Sindicato, Abanderada, Monumento a las Manos, mapa El Cordón), con arte, música, toque, voces y fuentes.
- **Dos campañas** en lugar de una mezclada: La hora del Mercado y La hora de la Comuna, con cinco capítulos, una batalla final con aliados y un cierre conjunto. El progreso anterior se conserva.
- **Página para compartir** en `sitio/` → `…/mercado-y-comuna/age-of-ideas/`. Se prueba con `node tools/pagina.mjs` en ocho equipos simulados.
- **Probado acá:** 115 pruebas, recorridos de tutorial, partida, novedades y campaña en teléfono simulado, campaña en 667 y 1366 px, sin conexión, instalador en nueve equipos.
- **Equilibrio en la llanura, 25 cruces:** con los números finales, el Mercado gana 46% de 250 partidas (±6); con unos muy parecidos, 55% de 200. Facciones entre 30% (La Mano Invisible, 50 partidas) y 58%. Ventaja del Mercado a los 10 minutos: 7,6%.
- **En su mapa:** La Demanda Efectiva gana 63% y La Huelga General 53% (60 partidas cada una, ±13).
- **Batalla final:** un bot normal gana 19 de 30.
- **Pendiente:** La Mano Invisible salió baja en la última tanda; El Mosaico y Los Tres Pasos siguen algo comunistas (57%, medido en la 2.0.32) y La Revolución Permanente floja en Las Quintas.
- **Sin probar:** teléfonos reales, y cómo suenan las voces y la música al oído.

## Valle vivo (27/12/2026)
- **Sucesos** (`src/sim/sucesos.ts`, `data/sucesos.json`): feria, cosecha, incendio, crecida, niebla y hallazgo. El primero al minuto 5:30, aviso de 30 segundos, simétricos y sacados de la semilla sin tocar el azar de la partida. Se apagan al armar la partida; el tutorial y las partidas viejas no tienen. La crecida solo cierra un paso si las bases siguen conectadas.
- **Ambiente** (`src/iso/ambiente.ts`): animales por mapa, bandadas, árbol que cae, derrumbe, sombras de nubes, hojas, peces, lluvia, bruma y fuego. Solo adorno; en calidad «Fluida» queda lo mínimo. La fluidez medida es igual a la de la 2.0.33.
- **Arte:** tropas, monturas, máquinas y edificios con más detalle, y cuatro animales nuevos. `node tools/arte.mjs` completo tarda cerca de 40 minutos en 4 núcleos: no armar el juego hasta que termine de guardar las hojas.
- **Equilibrio con sucesos** (bots, números finales, todas las tandas juntas): el Mercado gana 47% en la llanura (1.300 partidas), 44% en El Mosaico (550, ±4: apenas fuera de la meta de 45%), 49% en Los Tres Pasos (550) y 51% en Las Quintas (550). Ríos 53%, Bosque 46%, La Plaza Grande 44% (200 cada uno, ±7). La Revolución Permanente en Las Quintas gana 42% de 390 (antes 33% de 130): supera el piso de 40% por poco. Una primera cuenta de 49% usaba solo las tandas con que se eligieron los números. En esa quinta los yacimientos ahora son más chicos y sus tropas cuestan 36% menos.
- Cambios de números: descuento de La Revolución Permanente 33 → 36%; Ateneo de La Hegemonía 10 → 8%; premios de La Planificación 15% más chicos.
- Medir en la nube: workflow `medir`, un mapa por máquina, con números de prueba en `cambios`.
- Recorridos locales en paralelo: `LOCAL=1 PUERTO=9301 RECORRIDOS=tutorial node tools/recorrido-android.mjs x`.
- **Botón de sonido (2.0.35):** si se apagaba mientras hablaba el pregonero, la música volvía sola al terminar la frase. Lo encontró el recorrido de Android. Prueba: `node tools/mudo.mjs`.

## Revisión de detalles (28/12/2026)
- Lista completa y lo que falta en `PLAN-DETALLES.md` (fases 3 y 6).
- Órdenes nuevas en `src/sim/commands.ts`: `luego` (cadena), `explora`, `entrega`, `demoler`, `cancel` con posición y `leave` con unidad. Los bots no las usan: cinco partidas entre bots dieron idéntico antes y después.
- `state.hitos` guarda eras, primer ataque y obras finales para el gráfico. Las partidas viejas cargan sin eso.
- Partidas apartadas en `myc.partidas` (hasta tres).
- Pruebas: `tests/detalles.test.ts` y `node tools/detalles.mjs [chico|grande|pc|grafico]`; con `FOTOS=carpeta` deja capturas.

## Age of Ideology (28/12/2026, 2.0.40)
- **Nombre nuevo** en el juego, los instaladores y la página. `…/age-of-ideas/` redirige a `…/age-of-ideology/` (`tools/sitio.mjs`).
- **Guiños** (lista en la fase 7 de `PLAN-DETALLES.md`): `src/sim/{pensadores,ovejas,sellos,codigos}.ts`, `src/ui/{pensadores,charla,logros}.ts`, `src/logros.ts`, `data/pensadores.json`. Se activan en `createGame(…, { pensadores, ovejas, sellos })`; las partidas viejas cargan sin eso.
- **Arte:** colectivo, sello, vivienda y granja de la Comuna (`deSuBando` en `src/iso/escena.ts`).
- **Errores de la saga** buscados acá: `tests/saga.test.ts`.
- Pruebas: `tests/{guinos,sellos,saga}.test.ts` y `node tools/guinos.mjs [chico|grande|pc]`; con `FOTOS=carpeta` deja capturas.
- Logros en `myc.logros`.
- **Equilibrio con pensadores, ovejas y sellos** (bots, semillas no usadas para elegir los números): el Mercado gana 51% en la llanura (1.000 partidas), 55% en El Mosaico, 52% en Los Tres Pasos y 52% en Las Quintas (250 cada uno, ±6). Los sellos habían bajado a La Revolución Permanente a 31%: ahora sus tropas cuestan 42% menos y los bots disputan sellos recién con 8 tropas (`sello` en `data/bot.json`); quedó en 49%.
- **Punto flojo:** La Huelga General gana solo 26% en El Mosaico (50 partidas, ±12).
- iPhone simulado con la 2.0.39: el recorrido completo pasó entero, y los retratos ya no salen en blanco.
- `SACAR=sellos,ovejas,pensadores` en `tools/sim.mjs bandos` mide sin cada novedad.

### La 2.0.40 no se publicó: tiraba abajo el emulador de Android

- `tools/aguante-android.sh` + `aguante-android.yml` abren el juego, juegan y salen y vuelven en varios emuladores. 2.0.39: 4 de 4 bien. 2.0.40: 4 de 4 caídas.
- Buscando commit por commit, la falla entró con la portada nueva (`mask`, `background-clip: text` y `filter` encima del lienzo WebGL). La causa es `mask`: sacando solo eso, 4 de 4 bien.
- Se sacaron esos efectos sin cambiar cómo se ve. **No volver a usar `mask` en la interfaz.**

## Precisión del dedo (2.0.43)
Llegó de un teléfono real: tocar no era preciso. `npm run punteria` toca como una persona (8 puntos de desvío, dedo que se corre) en 852×393 y 667×375 y cuenta aciertos.

| Caso | 2.0.41 | 2.0.43 |
|---|---|---|
| Unidad que camina | 0% | 86 a 100% |
| Talar tocando el árbol | 8% | 94 a 100% |
| Toque que se corre 11 a 16 puntos | 0% | 79 a 100% |
| Mina rodeada de trabajadores | 14 a 21% | 71 a 93% |
| Atacar en plena pelea | 67 a 92% | 93 a 100% |
| Después de un dedo que el sistema no soltó | 0% | 100% |

- Qué se tocó se decide **al apoyar**, sobre lo dibujado (no sobre la posición del motor), y según lo elegido. Se marca con un aro.
- Un toque que se corre hasta 18 puntos (26 si fue rápido) sigue siendo toque.
- Un dedo «principal» nuevo borra los que quedaron anotados: antes, uno perdido dejaba el juego sin toques.
- Los botones de la partida no esperan el clic del navegador; el lienzo se vuelve a medir con `ResizeObserver` al girar.
- Sin comprobar en un teléfono real.

### Caídas esporádicas del emulador de Android
La 2.0.42 no se publicó: el emulador se cayó en 3 de 13 corridas. Se cambió esto:
- El lienzo solo cambia de tamaño al empezar un cuadro (`remedir` / `alDia`), nunca desde el `ResizeObserver`.
- La guarda y los medallones de la portada son dibujos de línea y colores simples: con imágenes, `mask`, `filter` o `background-clip` el emulador de Android se caía al ir y volver del menú (4 de 6).

La 2.0.43 (adornos como imágenes) todavía se caía. La prueba que lo muestra es `aguante-android.yml` con `prueba=vaiven`: 14 idas y vueltas entre el menú y una partida.

| Portada | Corridas cortadas |
|---|---|
| 2.0.39, sin adornos | 0 de 6 |
| 2.0.43, adornos como imágenes | 4 de 6 |
| Imágenes, y además las páginas de dibujos se reutilizan | 7 de 8 |
| 2.0.44, adornos de línea y páginas reutilizadas | 0 de 8 |

- Las páginas de dibujos (`Iso.usar`) ya no se borran y crean en cada partida: se reutilizan. No era la causa, pero evita pedir el doble de memoria de video.
- Solo se vio en el emulador. Antes de tocar la portada, correr esa prueba.

## Voces por tropa (2.0.45, 28/12/2026)
- Milicia, Lancero, Tirador y Jinete tienen sus propias frases y timbre en cada facción (`data/voces-tropas.json`, `tools/voces.py <kokoro> tropas arte/voz [prefijo]`).
- `Partida.grito`: con seis unidades o más, dos de cada tres ataques los grita la facción entera.
- Avisos en el teléfono: el último que lleva a un lugar se puede tocar aunque después haya llegado otro sin lugar.
- Sin comprobar: cómo suenan al oído.

## Escenas de la campaña (28/12/2026)
- `data/escenas.json` es el guion; `src/escenas.ts` lo actúa con el motor (`Funcion`), `src/ui/cine.ts` pone subtítulo, rótulo, rueda y botones, y `Partida.actuar` lleva la cámara.
- La apertura va la primera vez antes de la misión; el cierre, al ganar y antes del informe. Se vuelven a ver desde la misión y el cuaderno. La primera vez que se entra a una campaña va antes el prólogo; al ganar la batalla final se ofrece el epílogo.
- El número que se ve en cada escena sale del motor (`medidorDe`), no es un dibujo. Donde no hay batalla nadie pega (`EN_PAZ`).
- Las voces de las escenas van aparte, en `voz-escenas.js` (unos 2,8 MB).
- Voces: `python tools/voces.py <kokoro> c-esc-<facción>`. Pruebas: `tests/escenas.test.ts` y `node tools/escenas.mjs [ancho]`.
- Las pruebas controlan que los dos bandos tengan las mismas escenas, tiempo y texto parecidos (hasta 5% de diferencia), y que el capítulo lo cierre el otro bando.

## Revisión integral como usuario (28/12/2026)
- Informe en `RESULTADOS-PRUEBAS.md`. Herramientas nuevas: `tools/actualizar.mjs` (web), `tools/actualizar-pc.mjs`, `tools/pantallas.mjs`, `RECORRIDOS=escenas,funciones` y el flujo manual «actualizar encima» (Android y Windows).
- `campana.ritmo` (`ritmoDe`): cuándo ataca el rival en la campaña, cada cuánto y con cuántos. Las partidas guardadas viejas no lo tienen y siguen como estaban.
- `data/novedades.json`: `desde` dice cuántos puntos no conoce quien vio cada tanda. Al sumar un punto, actualizar esos números.

## 2.0.52: las tropas obedecen
- Tocar el suelo, clic derecho o el minimapa mandan «ir» (sin frenar a pelear); «Atacar avanzando» es un botón aparte.
- Cuatro actitudes a la vista en la ficha: Agresiva, Defensiva, Mantener posición y No atacar (nueva). En Opciones se elige con cuál nacen.
- Comprobado en la nube: pruebas del motor (176), controles con dedo y mouse, gestos, puntería, detalles, pantallas, tutorial y campaña. Sin teléfono ni mouse reales.
- Faltan las fases 3 y 4 de PLAN-TROPAS.md.

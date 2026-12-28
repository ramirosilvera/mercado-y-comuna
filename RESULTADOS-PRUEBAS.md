# Resultados de la prueba como usuario

Sigue `PLAN-PRUEBAS.md`. Fecha: 26/12/2026.

## Cómo se probó
| Dispositivo | Cómo | Qué no cubre |
|---|---|---|
| PC | El programa de Linux publicado (2.0.12), en una pantalla virtual, con mouse y teclado | Windows: en GitHub solo se instala y se abre |
| Android | Emulador de GitHub (Pixel 6, API 34), en modo avión, con toques y deslizamientos del sistema | Teléfono real, fluidez y pellizco |
| iPhone | Simulador de GitHub, con toques y pellizco | Teléfono real, Safari y la instalación del IPA |

## Recorridos
| | PC | Android | iPhone |
|---|---|---|---|
| R1 Instalar y abrir | Pasa | Pasa (juego listo en 19 s en el emulador, sin placa de video) | Pendiente |
| R2 Tutorial completo | Pasa, con 4 problemas | Pasa | Pendiente |
| R3–R5 Facciones, armar y jugar | Pasa | Pasa | Pendiente |
| R7 Perder y pantalla final | Pasa | Pasa | Pendiente |
| R8 Espectador | Pasa: partida entera de 18 minutos | Pasa | Pendiente |
| R9 Interrupciones | Guardar, cerrar y continuar: pasa | Atrás, ir a otra app y cerrar la app: pasa | Pendiente |
| R10 Sin internet | — | Pasa (modo avión) | La app no pide red |

## Problemas encontrados y corregidos
Gravedad: 1 bloquea, 2 confunde, 3 molesta.

| Grav. | Problema | Arreglo |
|---|---|---|
| 2 | Tutorial: al mover la cámara quedaba mirando la nada | El paso 2 vuelve a los trabajadores |
| 2 | Un recuadro sobre los trabajadores elegía solo al Explorador | El Explorador solo ya no tiene prioridad |
| 2 | El paso del Jinete rival se cumplía solo | El rival espera, a la vista y fuera del alcance de la Sede |
| 2 | En teléfono, el Cuartel podía quedar tapado por el cartel | La cámara va al Cuartel y los edificios nuevos aparecen a la vista |
| 2 | En teléfono, la dificultad del rival quedaba escondida | Va arriba del texto |
| 3 | El paso de la muralla hablaba de «tocar» en PC | Texto propio para mouse |
| 3 | Etiquetas de botones cortadas | Usan dos renglones |
| 3 | Barras de vida encima del título del menú | El fondo del menú no las dibuja |
| 3 | Elegir la facción del rival dejaba dos iguales | El rival cambia solo |
| 3 | Nombres largos cortados en el marcador | Usan dos renglones |

## Jugabilidad medida con bots
- Difícil contra Fácil: gana Difícil el 98,5% (200 partidas).
- Normal contra Fácil: gana Normal entre el 95% y el 98% con cualquier facción (320 partidas).
- Facciones (200 partidas por cruce): La Mano Invisible 53%, La Ventaja Comparativa 51%, La Conciencia de Clase 50%, La Revolución Permanente 46%.
- Duración: mediana 22,6 minutos; 1% llega al límite de tiempo; ninguna trabada.

## Lo que solo se sabe en aparatos reales
- Cuántos cuadros por segundo da.
- Si los dedos aciertan cómodos en las unidades.
- El audio, el pellizco en Android y la instalación en iPhone.

## Descargas publicadas (versión 2.0.18, flujo «verificar descargas»)
Cada archivo se bajó desde su enlace público y coincidió con el publicado. El instalador de Windows y la versión sin instalar abrieron y corrieron una partida; el AppImage abrió en un Ubuntu sin libfuse2; el APK se instaló y jugó en un emulador; la página de instalación ofreció lo correcto en nueve dispositivos simulados. Del IPA solo se revisó el contenido: va sin firma.

## Simulador de iPhone
Menú, pausa al salir, continuar partida, derrota y espectador pasaron. Fallas encontradas y corregidas después: la ayuda de un botón podía quedar pegada, y el jinete del tutorial quedaba tapado por los botones en pantallas chicas. Otras dos fallas eran de la propia prueba (arrastraba desde el cartel y usaba un nombre de facción viejo). Las correcciones están por repetirse en el simulador.

## Versión 2.0.22: ocho facciones y banda sonora
- Descargas publicadas (flujo «verificar descargas»): enlaces, Windows, Linux y Android, bien.
- Emulador de Android: recorrido completo sin fallas, incluidas las ocho facciones y el sonido (señal medida).
- Simulador de iPhone: bien salvo el paso de la muralla, donde la prueba dejó 2 tramos y el tutorial pide 3. Se corrigió la prueba.
- Corregido: al construir, el juego podía ofrecer un lugar tapado por otro edificio, que después no se podía tocar.
- Equilibrio: 1.120 partidas, cada facción entre 44% y 55%. Difícil le gana a Fácil el 96% (48 partidas).
- Sin probar: ningún teléfono real; nadie escuchó todavía el sonido.

## Versión 2.0.46 y arreglos de la siguiente: revisión integral (28/12/2026)
Sigue la segunda versión de `PLAN-PRUEBAS.md`.

### Problemas encontrados
| Grav. | Problema | Cómo se encontró | Estado |
|---|---|---|---|
| 1 | «La cerca», primer capítulo del Mercado: quien jugaba despacio o en nivel fácil lo perdía siempre (0 de 4) | Jugador simulado que da órdenes un tercio del tiempo | Corregido: el rival ataca de a poco, más en cada capítulo. Los diez se ganan 4 de 4 con ese ritmo, y también dando órdenes el 15% del tiempo |
| 1 | En la batalla final del Mercado el rival ganaba por su idea a los 10 minutos, con el jugador en el segundo objetivo | Lo mismo | Corregido: en la campaña el rival no gana por su idea antes del minuto 25 (35 en la final) |
| 2 | En teléfonos, «¡Te atacan!» tapaba la cruz de la explicación: al cerrarla, la cámara se iba a la batalla | `tools/pantallas.mjs` | Corregido |
| 3 | Una tropa que rodeaba a un rival junto al borde podía salir del mapa | 130 partidas revisando cada segundo | Corregido, con prueba |
| 3 | Después de actualizar, las novedades repetían las que ya se habían visto | Actualización desde la 2.0.45 | Corregido |

### Qué se probó
| Fase | Resultado |
|---|---|
| 1. Actualizar encima | Web desde la 2.0.30, la 2.0.39 y la 2.0.45: conserva partida, campaña, opciones y logros. Desde la 2.0.45, Android conserva partida y campaña, y Linux y Windows la partida. Todos guardan lo demás en el mismo lugar. Los APK publicados se instalan uno sobre otro |
| 2 y 3. Campaña | Diez capítulos: 4 de 4 en cada ritmo de juego, salvo «El vendaval» con el bot fácil, que no investiga y ahí hace falta. Finales: 5 de 5 facciones a ritmo normal y 4 de 5 a ritmo lento, en las dos campañas. Recorrido en pantalla hasta el informe, con los dilemas tocados y sin forzar el final |
| 4. Partida libre | Las diez facciones en los trece mapas: 130 partidas entre bots, todas con final (11 a 29 minutos), y guardar y cargar da lo mismo. 129 sin fallas y una con la tropa fuera del borde, ya corregida |
| 5. Pantallas | Menú, fichas, pausa, campaña y final en 667×375, 932×430, 1180×820 y 1366×768; al girar el teléfono se acomoda |
| 5. Aguante | Partida de 40 minutos, que es el máximo: memoria estable. Diez partidas seguidas: de 10 a 14 MB |
| 6. Voces | 1.187 de 1.195 claras para un reconocedor, con volumen parejo. Las otras ocho son una risa y frases cortas con la «ll» rioplatense |
| 6. Textos | Sin faltas en el corrector. Los doce pensadores y los datos sueltos, contrastados en `FUENTES.md` |

### Lo que esta revisión no cubre
- Un teléfono real, y cómo suenan las voces al oído.
- El simulador de iPhone: en la 2.0.45 estuvo tan lento (el menú tardó 152 segundos) que una partida se perdió sola antes de que la prueba siguiera, y se cortó por tiempo. En la 2.0.46 GitHub no consiguió una Mac.
- Las 28 escenas una por una en iPhone: ahí solo se ven las del primer capítulo. En Android hay un recorrido para todas.
- Si divierte o si enseña: eso lo dicen personas.

### Recorrido de Android con la 2.0.47
Pasó todo en el emulador (tutorial, partida, facciones, campaña ganada sin forzar, las 28 escenas, sellos, pensadores, charla, logros, sucesos y espectador), salvo un control: «Seguir» en el prólogo. La toma dura 7,5 segundos y el emulador tardó 10 en llegar al toque, así que ya había pasado sola. Se corrigió la prueba; el mismo botón respondió en las 28 escenas.

### Recorrido de iPhone con la 2.0.47
Llegó al final en el simulador: tutorial, facciones, partida, interrupciones, espectador y campaña. Dos controles fallaron:
- **Falla del juego (nivel 2), corregida en la 2.0.48:** si el sistema saca la placa de video justo mientras el juego abre, quedaba en «No se pudo abrir el juego» hasta tocar «Reintentar». Ahora espera a que vuelva y se arma solo; si no vuelve en 8 segundos guarda la partida y se reabre, hasta dos veces, y recién después lo explica. Lo prueba `tools/placa.mjs`, que provoca el caso.
- **Falla de la prueba, corregida:** la apertura del capítulo se vio, pero la prueba buscaba «Año 1» y el cartel dice «AÑO 1».

La foto del menú de iPhone a los 25 segundos salió negra en la 2.0.46 y la 2.0.47. Se comparó el arranque con la 2.0.45 en Chromium frenado y tarda lo mismo: es la lentitud del simulador.

### Recorridos con la 2.0.48
- **Android:** pasó entero, sin fallas.
- **iPhone:** pasó todo (menú a los 25 segundos, tutorial, partida, espectador, facciones y campaña con sus escenas) salvo volver de otra app en pausa. El registro muestra que la app nunca salió a la pantalla de inicio: el simulador tardó 5,5 segundos en cada acción y perdió el botón de inicio y el toque siguiente. En la 2.0.47 ese paso había pasado. La prueba ahora comprueba que la app haya salido, y se repite.

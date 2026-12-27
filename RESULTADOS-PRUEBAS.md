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

# Plan: escenas de apertura y de cierre en las campañas

Estado: hecho (28/12/2026). Las 28 escenas (120 tomas) están en el juego: dos prólogos, 12 aperturas, 12 cierres y dos epílogos. Los prólogos y epílogos duran unos 50 segundos, no 60. Falta que una persona las vea y las escuche en un teléfono real.

## Qué se busca

Que cada campaña y cada capítulo abra y cierre con una escena que el juego actúa solo, con narrador. La apertura muestra el **problema**; el cierre muestra la **idea funcionando y lo que cuesta**. La idea se entiende mirándola, antes y después de jugarla.

## Cómo está hoy

Cada capítulo ya tiene texto de apertura (`intro`), texto de cierre (`cierre`) y el informe final, dichos por Elvira o Anselmo en una pantalla. No hay nada que se mueva.

## Qué se suma

| Escena | Cuántas | Duración | Contenido |
|---|---|---|---|
| Prólogo de campaña | 2 | 60 s | El Valle sin rey y la promesa de ese bando |
| Apertura de capítulo | 12 (incluye las finales) | 25 a 35 s | El problema, visto en el mapa del capítulo |
| Cierre de capítulo | 12 | 25 a 35 s | La idea en acción, su costo y la pregunta |
| Epílogo de campaña | 2 | 60 s | Qué quedó del Valle y qué diría el otro bando |

Cada escena: cámara que recorre, gente que actúa (junta, construye, para, comercia), rótulos cortos, narración con voz y subtítulos. Botones **Saltar** y **Seguir**; se vuelven a ver desde el cuaderno. Mientras dura no hay barras ni botones de juego.

## Guion de muestra: capítulo 5 del Mercado, «El año flaco»

Apertura:
1. Campo seco. Los trabajadores dejan de ir y vienen menos caravanas. «No llovió.»
2. Cada uno lleva lo suyo al depósito y se queda quieto. «Guardar parecía lo sensato.»
3. Se apaga el taller. «Pero lo que uno no gasta, otro no lo cobra.»
4. La cámara llega al Tesoro. «¿Alguien va a gastar primero?»

Cierre:
1. El pueblo pide el crédito y vuelve a moverse. «Alguien gastó, y otro cobró.»
2. La rueda del Tesoro gira; se construye. «La rueda prendió.»
3. Parte de lo que entra vuelve al Tesoro. «Y la deuda se paga.»
4. Pregunta en pantalla: «¿Y si el año que viene tampoco llueve?»

## Cómo se hace

- `data/escenas.json`: cada escena es una lista de pasos (mover la cámara, poner gente, dar órdenes, decir una frase, mostrar un rótulo, esperar).
- `src/escenas.ts` (reglas) y `src/ui/cine.ts` (pantalla): corre los pasos sobre una partida aparte, con el mismo motor y los mismos dibujos, en modo mirar. No toca la partida del jugador ni el equilibrio.
- Voces: las de Elvira y Anselmo, generadas como hoy. Estimo 3 a 5 MB más en total.
- Sin video grabado: no pesa casi nada y sigue funcionando sin internet.

## Reglas de contenido

- Los dos bandos tienen la misma cantidad de escenas, de duración parecida.
- Todo cierre muestra un logro **y** un costo. Ningún bando «tiene razón».
- Los hechos sobre autores se revisan antes de ponerlos en la narración; lo que sea simplificación del juego se dice como tal.

## Fases

0. **Muestra:** el motor de escenas y «El año flaco» completo. Se aprueba antes de seguir.
1. Los otros capítulos del Mercado.
2. Los capítulos de la Comuna.
3. Prólogos, finales y epílogos.
4. Pruebas: que cada escena termine sola, se pueda saltar, sobreviva a salir de la app y girar el teléfono, y que ningún subtítulo tape la acción.

## Riesgos

- En un teléfono lento la escena puede verse a los saltos: pocos actores a la vez y medir los cuadros.
- Si es larga, se saltea: tope de 35 segundos por capítulo.
- Cambios futuros del motor pueden romper un guion: una prueba corre todas las escenas.

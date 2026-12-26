# Plan de prueba

Objetivo: que una persona que nunca vio el juego pueda instalarlo, entenderlo, jugar una partida entera y querer otra, en PC, Android y iPhone.

## Cómo se prueba cada dispositivo

| Dispositivo | Qué se maneja | Con qué entrada | Qué no cubre |
|---|---|---|---|
| PC | El programa publicado, en una pantalla virtual de Linux | Mouse y teclado reales del sistema | Placa de video; Windows se prueba solo instalar y abrir |
| Android | El APK, en un emulador de GitHub | Toques y gestos del sistema (`adb input`) | Teléfono real, pellizco con dos dedos |
| iPhone | La app, en el simulador de Apple en GitHub | Toques y arrastres (XCUITest) | Teléfono real, Safari, instalar el IPA |

## Recorridos (en los tres)

| N.º | Recorrido | Pasa si |
|---|---|---|
| R1 | Instalar y abrir | Abre en menos de 5 s, sin permisos raros |
| R2 | Primera vez: tutorial | Se completan los 9 pasos haciendo solo lo que dicen |
| R3 | Entender las facciones | Se sabe quién es capitalista, quién comunista y en qué se diferencian |
| R4 | Armar una partida | Elegir facción, rival, dificultad y mapa sin leer ayuda |
| R5 | Economía | Juntar los 4 recursos, construir, entrenar, subir de era |
| R6 | Combate | Armar tropas, mandarlas, atacar y defender |
| R7 | Terminar | Ganar o perder y entender por qué; jugar otra |
| R8 | Espectador | Dos bots, cambiar velocidad y punto de vista, ver el gráfico |
| R9 | Interrupciones | Pausa, botón atrás, salir a otra app, cerrar y continuar |
| R10 | Sin internet | Todo lo anterior en modo avión |

## Qué se mira en cada pantalla (UX)

1. Se entiende qué está pasando y qué se puede hacer.
2. Cada acción responde al instante (se ve, se oye o las dos).
3. Los botones se pueden tocar (48 puntos) y nada se encima ni se corta.
4. Un error se puede deshacer o no cuesta caro.
5. Los textos son cortos, en español claro, sin palabras internas.
6. No hace falta recordar nada que la pantalla pueda mostrar.

## Jugabilidad

- Ritmo: primera tropa antes del minuto 5; partida de 15 a 30 minutos.
- Dificultad: Fácil se gana jugando tranquilo; Difícil le gana a Fácil más del 90%.
- Equilibrio: cada facción gana entre 40% y 60% en 200 partidas por cruce.
- Decisiones: cada facción pide jugar distinto (su truco importa).
- Que no se trabe: ninguna unidad sin salida ni partida sin final.

## Gravedad de los problemas

| Nivel | Significa | Se arregla |
|---|---|---|
| 1 Bloquea | No se puede seguir | Antes de publicar |
| 2 Confunde | Se sigue, pero con esfuerzo | Antes de publicar |
| 3 Molesta | Detalle visible | Si es barato |

## Criterio de salida

Sin problemas de nivel 1 ni 2 abiertos, recorridos R1 a R10 pasados en PC y R1, R2, R4, R8 y R9 en Android y iPhone.

## Lo que solo se puede saber en aparatos reales

Fluidez, batería y temperatura; pellizco; instalar en Safari y firmar el IPA; sonido por parlante.

## Resultados

Ver `RESULTADOS-PRUEBAS.md`.

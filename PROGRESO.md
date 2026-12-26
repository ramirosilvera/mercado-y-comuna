# Progreso

## Versión 1 (implementada en parte)
Hecho: esqueleto y CI, motor, combate, niebla, eras, bot, 4 civilizaciones, interfaz táctil cenital, sonido, menús, tutorial.
Arreglado: un trabajador en la punta de la casilla contigua nunca empezaba la obra (frenaba al bot y al jugador).

Medido:
- 19 pruebas unitarias en verde.
- Difícil contra Fácil: 99% en 200 partidas.
- Civilizaciones: entre 45% y 58% con 80 partidas por cruce (faltan las 200 por cruce).
- Rendimiento: 9 a 10 fps con 120 unidades y CPU 4x. **No cumple** (Chromium sin GPU).
- La web abre sin conexión; el recorrido táctil no da errores de consola.

No probado: pellizco, mantener y arrastrar, ningún teléfono real.

## Versión 2
### Fase 0: paquetes
- Android: compila, no pide permiso de internet y abre en un emulador (API 34).
- iOS: proyecto y compilación armados. **Sin verificar:** el runner de Mac todavía no tomó el trabajo.
- Web: se conserva como tercera vía, para iPhone. Falta activar Pages.
- El Release sale con el APK apenas pasa el emulador; el IPA se agrega cuando termina.

### Fase 1: muestra gráfica (⛔ espera la aprobación del usuario)
- Menú → "Muestra gráfica nueva": terreno con río, playa, bosque y niebla; Sede, Cuartel, Vivienda; 120 unidades en 8 direcciones que caminan, trabajan, pelean y mueren.
- `tools/arte/`: modelos, texturas e iluminación. `arte/`: resultado (8,7 MB). `src/iso/`: renderizador WebGL propio.
- `npm run muestra`: pellizco, arrastre, mantener y arrastrar, pérdida de la placa de video, botón atrás. Todo pasa en 667×375 y 915×412.
- Costo con CPU frenada 4x: 1,5 ms de procesador por cuadro y 4 llamadas de dibujo (antes, 9 a 10 fps). Los cuadros por segundo reales **no se pueden medir acá**: no hay placa de video (13 fps con placa simulada). Se mide en el teléfono.
- Si el teléfono no llega a 45 fps durante 3 segundos, la nitidez baja sola.

Para la fase 2: el atlas completo va a ocupar 2 o 3 páginas de 4096 px (unos 85 MB de memoria de video cada una); vigilar la memoria. Falta mostrar la silueta de las unidades tapadas por edificios.

## Pendiente del usuario
- Probar la muestra gráfica en el teléfono.
- Activar Pages: Settings → Pages → Source: GitHub Actions.
- Cargar el secreto `ANDROID_SIGNING`: Settings → Secrets and variables → Actions.

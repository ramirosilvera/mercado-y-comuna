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
Plan en `PLAN.md`: isométrico con sprites de modelos 3D, APK e IPA, modo espectador y más mecánicas. Sin empezar.

## Pendiente del usuario
- Cargar el secreto `ANDROID_SIGNING` en GitHub (Settings → Secrets and variables → Actions).

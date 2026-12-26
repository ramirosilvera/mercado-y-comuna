# Progreso

## Versión 2
El juego se llama **Mano contra Puño** (ver `MARKETING.md`). Se mantienen los identificadores de las apps y las claves de guardado, para actualizar sin perder partidas.

| Parte | Estado |
|---|---|
| Android | Compila, no pide internet y juega en un emulador (API 34) |
| Windows | Instalador de un clic y portable; los dos se compilan en GitHub, que además instala y abre el juego |
| Linux | AppImage; abre y juega en GitHub |
| iPhone | IPA sin firma y versión web que funciona sin conexión |
| Gráficos | Modelos 3D propios, retratados en vista isométrica: edificios por era, unidades en 8 direcciones, monumento de cada facción |
| Juego | 3 eras, 10 unidades, murallas, mercado, formaciones, grupos, 3 mapas en 2 tamaños, espectador con cámara automática |
| Facciones | 2 capitalistas y 2 comunistas, con nombre, historia, color, emblema y una regla por bloque |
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

## Próximo
- Plan para dos facciones más por sistema: `PLAN-CIVILIZACIONES.md`. Sin implementar.

## Pendiente del usuario
- Cargar el secreto `ANDROID_SIGNING`: Settings → Secrets and variables → Actions. Sin eso, cada APK nuevo obliga a desinstalar el anterior.
- Probar en el teléfono.

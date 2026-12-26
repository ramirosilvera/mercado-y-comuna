# Progreso

## Versión 2
| Parte | Estado |
|---|---|
| Android | Compila, no pide internet y juega en un emulador (API 34) |
| Windows | Portable e instalador de un clic. El portable abre y juega en GitHub; la prueba del instalador está en curso |
| Linux | AppImage; abre y juega en GitHub |
| iPhone | IPA sin firma y versión web que funciona sin conexión |
| Gráficos | Modelos 3D propios, retratados en vista isométrica: edificios por era, unidades en 8 direcciones, monumento de cada facción |
| Juego | 3 eras, 10 unidades, murallas, mercado, formaciones, grupos, 3 mapas en 2 tamaños, espectador con cámara automática |
| Facciones | 2 capitalistas y 2 comunistas, con nombre, historia, color, emblema y una regla por bloque |
| Instalador universal | `web/instalar.html`: reconoce el dispositivo; probado con 9 navegadores simulados |

### Medido
- 40 pruebas unitarias en verde (`npm test`).
- `npm run gestos`: dedo en 667×375 y 915×412, y mouse y teclado en PC. Todo pasa.
- `npm run espectador`: partida entera de 14 minutos de juego hasta la pantalla final, sin errores.
- `npm run mono`: toques al azar con dedo y mouse, sin errores.
- `npm run instalar` y `npm run offline`: pasan.
- Procesador por cuadro con CPU frenada 4x y 132 unidades: 5 a 6 ms, 2 llamadas de dibujo.
- Equilibrio: medición final en curso (200 partidas por cruce). La tanda anterior, de 40 por cruce y con números apenas distintos, dio entre 41% y 58% por facción.

### Sin probar
- Ningún teléfono real: la fluidez y los gestos ahí están por verse. En emulador, sin placa de video, anda a 12–16 cuadros por segundo.
- La instalación en iPhone desde Safari y la firma del IPA.

## Pendiente del usuario
- Activar Pages: Settings → Pages → Source: GitHub Actions. Sin eso, el enlace del instalador no abre.
- Cargar el secreto `ANDROID_SIGNING`: Settings → Secrets and variables → Actions. Sin eso, cada APK nuevo obliga a desinstalar el anterior.
- Probar en el teléfono.

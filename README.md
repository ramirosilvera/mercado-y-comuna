# Mano contra Puño

![Mano contra Puño](web/portada.jpg)

**La discusión de siempre. Ahora con lanceros.** ¿Mercado o Comuna? Estrategia en tiempo real para PC, Android y iPhone: gratis, sin cuenta y sin internet.

Estrategia en tiempo real, en español. Juntás recursos, levantás una ciudad y peleás contra un bot, o mirás una partida entre dos bots. Corre entero en tu dispositivo: sin servidores, cuentas, pagos ni internet.

## Instalar
**Un solo enlace para todo: <https://ramirosilvera.github.io/mercado-y-comuna/instalar.html>.** Reconoce el dispositivo y arranca lo que corresponde: el instalador en Windows, la app en Android y Linux, y los pasos para agregarlo al inicio en iPhone, iPad y Mac.

También se puede bajar cada archivo directamente:

| Dispositivo | Archivo | Cómo |
|---|---|---|
| **Windows** | [`ManoContraPuno-Instalar-Windows.exe`](https://github.com/ramirosilvera/mercado-y-comuna/releases/latest/download/ManoContraPuno-Instalar-Windows.exe) | Abrirlo: se instala solo y abre el juego. Si aparece un aviso azul, *Más información* → *Ejecutar de todas formas*: sale porque no tiene firma paga. |
| **Windows, sin instalar** | [`ManoContraPuno-Windows.exe`](https://github.com/ramirosilvera/mercado-y-comuna/releases/latest/download/ManoContraPuno-Windows.exe) | Doble clic. |
| **Linux** | [`ManoContraPuno-Linux.AppImage`](https://github.com/ramirosilvera/mercado-y-comuna/releases/latest/download/ManoContraPuno-Linux.AppImage) | Permitir que se ejecute y doble clic. |
| **Android** | [`mano-contra-puno.apk`](https://github.com/ramirosilvera/mercado-y-comuna/releases/latest/download/mano-contra-puno.apk) | Abrirlo y permitir instalar apps de ese origen. |
| **iPhone y iPad** | — | Abrir el enlace en Safari → Compartir → *Agregar a inicio*. Después anda sin conexión. |
| **iPhone, como app** | `mano-contra-puno.ipa` | Va sin firma. Se instala gratis desde una computadora con Sideloadly, AltStore o SideStore y un Apple ID; hay que renovarla cada 7 días. |

## Las facciones
Murió el rey del Valle, sin herederos. ¿De quién son ahora la tierra, las minas y los talleres?

| | Facción | Inspirada en | Estilo |
|---|---|---|---|
| **Capitalistas** | La Mano Invisible | Adam Smith | Fábrica: grupos que rinden más y producción rápida |
| **Capitalistas** | La Ventaja Comparativa | David Ricardo | Comercio: una especialidad y caravanas |
| **Comunistas** | La Conciencia de Clase | Karl Marx | Reparto: la gente se organiza sola por prioridades |
| **Comunistas** | La Revolución Permanente | León Trotsky | Asalto: tropas baratas y puestos que frenan al rival |

Los capitalistas cobran interés por el metal guardado. Los comunistas recuperan parte de lo que costó cada unidad caída.

## Controles
| | Dedo | Mouse y teclado |
|---|---|---|
| Mover el mapa | Arrastrar | Flechas o botón del medio |
| Acercar | Pellizcar | Rueda |
| Elegir varios | Mantener y arrastrar | Arrastrar un recuadro |
| Dar una orden | Tocar el destino | Clic derecho |
| Grupos | Mantener apretado 1 a 4 para guardar | Ctrl+1 a 9 para guardar, 1 a 9 para elegir |
| Botones de la grilla | Tocar | Q W E R T / A S D F G / Z X C V B |

En PC, además: `H` va a la Sede, `.` al próximo trabajador inactivo, `,` elige el ejército, espacio va al último aviso, `F11` pantalla completa.

## Desarrollo
Plan: `PLAN.md`. Estado y mediciones: `PROGRESO.md`.
```
npm ci && npm test && npm run build
npm run gestos        # dedo, mouse y teclado reales en Chromium
npm run espectador    # una partida completa de dos bots
npm run perf          # costo por cuadro
npm run instalar      # qué ofrece el instalador en 9 dispositivos
npm run shots         # capturas de todas las pantallas
node tools/arte.mjs   # vuelve a generar los dibujos a partir de los modelos
node tools/sim.mjs dificultad 200
node tools/sim.mjs civs 200
cd pc && npm ci && npm start
```

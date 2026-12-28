# Age of Ideology: Lucha de clases

![Age of Ideology: Lucha de clases](web/portada.jpg)

**[Ver la página del juego y descargarlo](https://ramirosilvera.github.io/mercado-y-comuna/age-of-ideology/)**

**Dos ideas. Diez facciones. Un solo Valle.** ¿Mercado o Comuna? Estrategia en tiempo real para PC, Android y iPhone: gratis, sin cuenta y sin internet.

Estrategia en tiempo real, en español. Juntás recursos, levantás una ciudad y peleás contra un bot, o mirás una partida entre dos bots. Corre entero en tu dispositivo: sin servidores, cuentas, pagos ni internet.

## Instalar
**Un solo enlace para todo: <https://ramirosilvera.github.io/mercado-y-comuna/instalar.html>.** Reconoce el dispositivo y arranca lo que corresponde: el instalador en Windows, la app en Android y Linux, y los pasos para agregarlo al inicio en iPhone, iPad y Mac.

También se puede bajar cada archivo directamente:

| Dispositivo | Archivo | Cómo |
|---|---|---|
| **Windows** | [`LuchaDeClases-Instalar-Windows.exe`](https://github.com/ramirosilvera/mercado-y-comuna/releases/latest/download/LuchaDeClases-Instalar-Windows.exe) | Abrirlo: se instala solo y abre el juego. Si aparece un aviso azul, *Más información* → *Ejecutar de todas formas*: sale porque no tiene firma paga. |
| **Windows, sin instalar** | [`LuchaDeClases-Windows.exe`](https://github.com/ramirosilvera/mercado-y-comuna/releases/latest/download/LuchaDeClases-Windows.exe) | Doble clic. |
| **Linux** | [`LuchaDeClases-Linux.AppImage`](https://github.com/ramirosilvera/mercado-y-comuna/releases/latest/download/LuchaDeClases-Linux.AppImage) | Permitir que se ejecute y doble clic. |
| **Android** | [`lucha-de-clases.apk`](https://github.com/ramirosilvera/mercado-y-comuna/releases/latest/download/lucha-de-clases.apk) | Abrirlo y permitir instalar apps de ese origen. |
| **iPhone y iPad** | — | Abrir el enlace en Safari → Compartir → *Agregar a inicio*. Después anda sin conexión. |
| **iPhone, como app** | `lucha-de-clases.ipa` | Va sin firma. Se instala gratis desde una computadora con Sideloadly, AltStore o SideStore y un Apple ID; hay que renovarla cada 7 días. |

La página para compartir está en `sitio/` y se arma sola con los datos del juego (`tools/sitio.mjs`).

## Las facciones
Murió el rey del Valle, sin herederos. ¿De quién son ahora la tierra, las minas y los talleres?

| | Facción | Inspirada en | Estilo |
|---|---|---|---|
| **Capitalistas** | La Mano Invisible | Adam Smith | Fábrica: grupos que rinden más y producción rápida |
| **Capitalistas** | La Ventaja Comparativa | David Ricardo | Comercio: una especialidad y caravanas |
| **Capitalistas** | La Propiedad Privada | John Locke | Defensa: rinde más cerca de sus edificios, que aguantan más |
| **Capitalistas** | La Destrucción Creativa | Joseph Schumpeter | Tecnología: mejoras baratas y tempranas; cada era vuelve viejas sus tropas |
| **Capitalistas** | La Demanda Efectiva | John Maynard Keynes | Crédito: gastar hace girar la rueda, y el Tesoro presta |
| **Comunistas** | La Conciencia de Clase | Karl Marx | Reparto: la gente se organiza sola por prioridades |
| **Comunistas** | La Revolución Permanente | León Trotsky | Asalto: tropas baratas y puestos que frenan al rival |
| **Comunistas** | La Planificación | Yevgueni Preobrazhenski | Metas: elegís una cada 4 minutos y cobrás un premio si llegás |
| **Comunistas** | La Hegemonía | Antonio Gramsci | Influencia: sus Maestros suman unidades rivales |
| **Comunistas** | La Huelga General | Rosa Luxemburgo | Huelga: para a todos, frena al rival y aprende de cada paro |

Los capitalistas cobran interés por el metal guardado. Los comunistas recuperan parte de lo que costó cada unidad caída.

## Cómo se gana
Hay dos caminos: destruir la Sede rival, o cumplir la idea de tu facción. Al llegar al 100% se levanta una obra final que todos ven; si aguanta tres minutos en pie, ganaste. El Mercado gana acumulando y la Comuna, organizando. Los números están en `data/ideas.json` y las reglas en `src/sim/victoria.ts`. También se puede jugar solo por conquista.

El tablero de arriba a la derecha muestra quién va ganando; al tocarlo se ve el detalle por economía, ejército, tecnología y pueblo.

## Música y sonido
Las melodías y los arreglos son propios: un tema para el menú, otro para la historia, otro para armar la partida y uno por facción. Los toca en el momento una orquesta de instrumentos grabados, y el arreglo cambia según la partida: calma, prosperidad, rival cerca, batalla, si vas ganando o perdiendo, la cuenta final y el cierre.

Las grabaciones son de dominio público (CC0): [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) y [VCSL](https://github.com/sgossner/VCSL), de Versilian Studios. `tools/instrumentos.mjs` las recorta y las comprime; viajan dentro del juego, sin internet.

Hay **dos campañas**, «La hora del Mercado» y «La hora de la Comuna». Cada una tiene cinco capítulos, uno por facción, y una batalla final donde llegan a ayudar los pueblos ya ganados. En cada capítulo se juega una idea, se ve funcionar y también su precio. Las fuentes están en [`FUENTES.md`](FUENTES.md).

Las voces se generan con [Kokoro](https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models) (licencia Apache 2.0) a partir de las frases de `data/voces.json`, que son propias. Se rehacen con `tools/voces.py` y viajan ya grabadas dentro del juego.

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

Es un juego gratuito e independiente, sin relación con Microsoft ni con Age of Empires.

## Desarrollo
Plan: `PLAN.md`. Estado y mediciones: `PROGRESO.md`.
```
npm ci && npm test && npm run build
npm run gestos        # dedo, mouse y teclado reales en Chromium
npm run espectador    # una partida completa de dos bots
npm run perf          # costo por cuadro
npm run instalar      # qué ofrece el instalador en 9 dispositivos
node tools/sitio-figuras.mjs    # figuras de la página (sitio/)
node tools/sitio-capturas.mjs   # capturas y video de la página
npm run shots         # capturas de todas las pantallas
node tools/arte.mjs   # vuelve a generar los dibujos a partir de los modelos
node tools/sim.mjs dificultad 200
node tools/sim.mjs civs 200
cd pc && npm ci && npm start
```

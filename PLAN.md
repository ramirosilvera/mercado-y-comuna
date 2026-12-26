# Mano contra Puño: plan de desarrollo, versión 2

Este documento reemplaza a la versión 1 (queda en el historial de git). Está escrito para retomar el trabajo sin conocer las conversaciones anteriores.

## 0. Cómo trabajar
- Implementá por fases, en orden, sin pedir confirmación entre fases, salvo en la compuerta marcada con ⛔. La de la fase 1 quedó levantada: el usuario pidió seguir con todo de una vez.
- Partí del código que ya existe (ver sección 1). No reescribas lo que funciona y está probado.
- Después de cada fase: pruebas, commit, push y actualizar `PROGRESO.md`.
- Usá la skill `/consejo` al cerrar las fases 1, 4 y 7.
- No declares probado algo que no probaste. No tenés un celular real.
- Hacé vos todo lo que puedas. Pedile algo al usuario solo si no tenés permisos, con pasos exactos.

## 1. Punto de partida (ya hecho)
| Parte | Estado | Qué hacer |
|---|---|---|
| `src/sim/` (motor determinista, A*, niebla, eras, 4 civilizaciones) | 19 pruebas en verde | Conservar y ampliar |
| `src/sim/bot.ts`, `tools/sim.mjs` | Difícil gana 99% a Fácil (200 partidas); civilizaciones entre 45% y 58% (80 por cruce) | Conservar; reajustar al final |
| `data/*.json` (balance) | Ajustado | Ampliar |
| App Android (`android/`), CI | El APK compila en GitHub Actions | Conservar |
| `src/render/`, `src/ui/`, estilos | Vista cenital con fichas planas | **Rehacer** |
| PWA y GitHub Pages | La web se conserva para usarla en iPhone; falta que el usuario active Pages | Conservar |
| App iOS | No existe | Crear |

Rendimiento actual: **9 a 10 fps** con 120 unidades y CPU frenada 4x (Chromium sin GPU). No cumple.

## 2. Requisitos que no se negocian
1. **Entregables:** un `.apk` (Android), un `.ipa` (iOS), un **programa para PC** (Windows y Linux) y la **versión web instalable** (para iPhone sin firmar nada; después de la primera carga anda sin conexión).
2. **Todo corre en el teléfono.** Sin servidores, base de datos, cuentas, analíticas, publicidad ni ningún servicio en la nube. Android sin permiso `INTERNET`; en iOS, sin pedidos de red. Dibujos, sonidos y datos van dentro del paquete. Las partidas se guardan en el teléfono. GitHub se usa solo para compilar y descargar el instalador.
3. **Juego original** inspirado en los clásicos de estrategia de la era de Age of Empires II. No se copian nombres, arte, sonidos, mapas, textos, civilizaciones ni valores de ese juego.
4. **Nada pago ni con suscripción**, ni para jugar ni para compilar. Lo que solo existe pagando (firma de Apple, firma de Windows) se reemplaza por la vía gratuita y se explica.
5. Español rioplatense, horizontal, táctil (en PC, mouse y teclado), un jugador o espectador. Sin multijugador, campaña ni editor.

## 3. Gráficos
Age of Empires II no es 3D en tiempo real: es vista **isométrica con sprites dibujados a partir de modelos 3D**. Ese es el objetivo, y es lo que un teléfono mueve con fluidez.

- Proyección isométrica 2:1, renderizador **WebGL** con sprites en atlas y dibujo por lotes (PixiJS o propio).
- Los atlas se generan con `node tools/arte.mjs`: modelos 3D → render con three.js en Chromium sin pantalla → WebP + índice en `arte/`, que **se guarda en el repositorio** (compilar el juego no necesita navegador).
- **Modelos propios**, hechos en código (`tools/arte/`). Reemplaza la idea inicial de usar paquetes libres: el estilo queda parejo, no hay licencias de terceros y cada edificio o unidad nueva se arma con las mismas piezas.
- Unidades: 8 direcciones; animaciones de quieto, caminar, atacar, trabajar y morir; color de equipo por máscara; sombra.
- Edificios: aspecto distinto por era, etapas de obra, daño con humo y fuego, ruinas.
- Terreno: pasto, tierra, arena y agua con transiciones suaves (sin efecto de damero), agua animada, árboles que se talan, niebla suave, proyectiles visibles.
- Íconos y retratos propios. Nada de emojis en la interfaz.

**Límite honesto:** el resultado será un estilo "low poly" prolijo. No alcanza el nivel de ilustración de un juego comercial con equipo de arte.

## 4. Jugabilidad más cercana al género clásico
**Imprescindible (v2)**
- Cuarto recurso: **Piedra** (torres, murallas).
- **Murallas y puertas**; guarnecer unidades en Sede y torres.
- Unidades nuevas: Lancero (contra caballería), Explorador montado, Ariete (contra edificios), Sanitario (cura).
- Órdenes: mover atacando, patrullar, mantener posición, agresividad (agresiva, defensiva, quieta), formaciones.
- Varios trabajadores construyen más rápido; grupos de control; seleccionar todos los de un tipo.
- Mercado para cambiar un recurso por otro.
- Tres tipos de mapa (llanura, ríos, bosque) y dos tamaños.
- Las 4 civilizaciones actuales, cada una con su edificio y su mecánica.

**Deseable (después de la v2):** elevación del terreno, pesca, objetivos de victoria alternativos, unidad única por civilización.

## 5. Modo espectador (bot contra bot)
- En "Nueva partida": **Jugar** u **Observar**. Al observar se elige civilización y dificultad de cada bot, mapa y semilla.
- El usuario no puede dar órdenes: solo mueve la cámara, toca para ver información y cambia la velocidad (0,5× a 8×) y la pausa.
- Vista: todo el mapa, o lo que ve un bando. Botón "seguir la acción".
- Panel en vivo: población, recursos, ejército, era y bajas de cada bando. Pantalla final con gráfico de la partida.
- El motor ya soporta dos bots; falta la interfaz.

## 6. Interfaz y experiencia
- Barra superior: recursos (con cantidad de trabajadores en cada uno), población, era, reloj.
- Panel inferior: grilla de órdenes, ficha de lo seleccionado (retrato, vida, ataque, cola) y **minimapa en rombo**.
- Botones de al menos 48 px, respetando muescas. Probar en 667×375 y 915×412.
- Tutorial actualizado, fichas de civilizaciones, árbol de mejoras consultable, opciones (volumen, velocidad, tamaño de interfaz).
- Sonido: efectos por acción y unidad, ambiente y música generada localmente.

## 7. Empaquetado
**Android:** el proyecto actual. Firma con el secreto de Actions `ANDROID_SIGNING` (formato `clave:keystore-en-base64`); el usuario ya tiene el archivo y falta que lo cargue. Sin él, el APK sale con firma provisoria.

**iOS:** app mínima con `WKWebView` que carga los archivos del paquete. Proyecto generado con XcodeGen y compilado en un runner `macos` de GitHub Actions, sin firma, empaquetado como `Payload/*.app` → `.ipa`.
- Instalar ese `.ipa` en un iPhone requiere firmarlo. Gratis: Sideloadly, AltStore o SideStore con un Apple ID (según guías de terceros: vence cada 7 días, hasta 3 apps, hace falta una computadora al menos la primera vez). Pago: Apple Developer Program (unos US$99 por año). Verificar las condiciones vigentes antes de documentarlo.

**PC:** Electron en `pc/`, con el mismo juego adentro y la red bloqueada. Windows: un instalador de un clic y un `.exe` portable. Linux: un `.AppImage`. GitHub Actions compila cada uno en su sistema, lo abre y saca una captura. Sin firma paga, Windows muestra un aviso la primera vez. Mac queda afuera: sin firma, macOS bloquea las apps descargadas.

**Instalador universal:** `web/instalar.html`, un solo enlace que reconoce el dispositivo y arranca la descarga o muestra los pasos. No puede haber un único archivo para todos los sistemas, y Apple no deja instalar apps desde una página.

**Publicación:** un Release de GitHub con todos los archivos. `README.md` explica cómo instalar cada uno.

## 8. Calidad
- Pruebas unitarias de cada mecánica nueva; guardar y cargar da el mismo estado.
- Recorrido automático con gestos reales, incluidos **pellizco y mantener-y-arrastrar** (todavía sin probar), con capturas revisadas.
- Rendimiento: 30 fps o más con 120 unidades, CPU frenada 4x y WebGL por software o GPU del runner; informar en qué condiciones se midió.
- Bot contra bot: Difícil gana a Fácil 85% o más; cada civilización entre 40% y 60% con **200 partidas por cruce**; ninguna pasa los 40 minutos ni queda trabada; informar cuántas se deciden por tiempo.
- El paquete no contiene URLs externas ni pide permisos de red.

## 9. Fases
| Fase | Contenido | Se aprueba si |
|---|---|---|
| 0 | Compilar APK e IPA de la versión actual; la web sigue | Los dos archivos quedan adjuntos a un Release |
| 1 | **Muestra gráfica:** una escena isométrica con terreno, 3 edificios, 120 unidades animadas, dentro del APK | Capturas y gestos revisados. La fluidez en un teléfono real se comprueba al final |
| 2 | Todos los sprites y el terreno; el renderizador nuevo reemplaza al viejo | Juego completo jugable en isométrico; capturas revisadas |
| 3 | Interfaz nueva | Recorrido táctil sin errores |
| 4 | Modo espectador | Una partida entera se puede mirar de principio a fin |
| 5 | Piedra, murallas, unidades, órdenes, mercado, mapas | Cada mecánica con su prueba; el bot las usa |
| 6 | Sonido, música, tutorial | Tutorial completable por prueba automática |
| 7 | Equilibrio, rendimiento, QA | Criterios de la sección 8 |
| 8 | Release final | APK, IPA, PC y web en un Release; README |
| — | Prueba del usuario | ⛔ Lista corta: instalar, jugar, observar, cerrar y continuar en modo avión |

Si la fluidez no alcanza en el teléfono real: bajar primero la nitidez y el tamaño de los atlas. Pasar a **Godot** (motor local, sin nube) implica reescribir el juego y es el último recurso.

## 10. Reglas de diseño que ya rigen
- Las granjas no se agotan; sin trabajadores ni comida, la Sede entrena uno gratis.
- Desde el minuto 25 los edificios reciben más daño; a los 40 gana la Sede con más vida.
- Los efectos de los puestos no se acumulan. El recurso de la Ventaja Comparativa se elige al empezar.
- Las civilizaciones son simplificaciones de ideas económicas, con tono equilibrado: ninguna es "la buena".

## Facciones (nombres e historia definitivos)
Dos bloques: **capitalistas** (La Mano Invisible, `talleres`; La Ventaja Comparativa, `liga`) y **comunistas** (La Conciencia de Clase, `comuna`; La Revolución Permanente, `vanguardia`). Los nombres internos no cambian, así las partidas guardadas siguen sirviendo. Textos en `data/civs.json` y `data/historia.json`. Cada facción tiene color, emblema y monumento propios; cada bloque, una regla: interés sobre el metal guardado, o devolución de parte del costo de cada unidad caída.

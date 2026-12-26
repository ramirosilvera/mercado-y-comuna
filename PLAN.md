# Mercado y Comuna: plan de desarrollo

## 0. Instrucciones para Claude Code
- Implementá este plan completo en este repositorio, por fases, sin pedir confirmación entre fases.
- Hacé vos todo lo que puedas. Pedile algo al usuario solo si no tenés permisos, con pasos exactos.
- Después de cada fase: corré las pruebas, hacé commit y push, y actualizá `PROGRESO.md` (hecho, pendiente, decisiones).
- Si tenés la skill `/consejo`, usala al cerrar las fases 2, 3 y 6.
- No declares probado algo que no probaste. No tenés un celular real.
- Juego **original**: nombre, arte, mapas, sonidos, textos y balance propios. No copies assets, nombres, mapas ni valores de Age of Empires ni de otro juego.

## 1. Producto
- Estrategia en tiempo real, 1 jugador contra bot, horizontal, táctil, sin internet, en español rioplatense.
- Partida objetivo: 15 a 25 minutos.
- Plataformas: Android (APK) e iPhone (web instalable desde Safari).
- Fuera de la v1: multijugador, campaña, editor de mapas.
- Victoria: destruir la Sede rival. Se puede rendir.

## 2. Diseño del juego (valores iniciales, todos ajustables en `data/*.json`)

**Recursos:** Comida, Materiales, Metal.
**Eras:** Origen, Industria, Máquinas. Cada una habilita unidades y mejoras.
**Población máxima:** 60 por bando.

**Unidades**

| Unidad | Fuerte contra | Débil contra |
|---|---|---|
| Trabajador | (recolecta y construye) | todo |
| Milicia | Jinete | Tirador |
| Tirador | Milicia | Jinete |
| Jinete | Tirador, Artillería | Milicia |
| Artillería (era 3) | edificios, grupos | Jinete |

**Edificios comunes:** Sede, Vivienda, Depósito, Granja, Cuartel, Taller de armas, Torre. Cada civilización suma uno propio.

**Civilizaciones** (cualquiera contra cualquiera, incluida contra sí misma)

| Civilización | Base | Edificio propio | Ventaja | Desventaja |
|---|---|---|---|---|
| Los Talleres | Adam Smith, división del trabajo | Manufactura | 3+ trabajadores en la misma tarea: +25% | Tras 3 min en la misma tarea: -10% hasta rotar (botón "rotar") |
| Liga de Puertos | David Ricardo, ventaja comparativa | Lonja | Un recurso a elección: +35%; comercio por caravanas | Los otros recursos: -10%; las caravanas se pueden atacar |
| La Comuna | Marx, propiedad colectiva | Casa Comunal | Reasigna trabajadores al instante con prioridades; +10% recolección desde era 2 | Producción -15% en era 1 |
| La Vanguardia | Trotsky, revolución permanente | Consejo Obrero | Puestos de influencia frenan la producción enemiga cercana; los consejos reducen la burocracia | Cada puesto cuesta mantenimiento; más de 3 generan burocracia (-producción) |

- Dentro del juego, una ficha breve por civilización explica la idea y aclara que la mecánica es una simplificación.
- Tono equilibrado: ningún sistema es "el bueno".

## 3. Bot
- Sin aprendizaje automático ni internet: máquina de estados (apertura, expansión, defensa, ataque, retirada) más puntajes de utilidad para decidir qué construir, entrenar y atacar.
- Usa la misma API de órdenes que el jugador.
- Respeta la niebla: solo sabe lo que vio. Sin recursos extra ni bonus ocultos.
- Explora, recuerda lo visto, elige tropas según las del rival, defiende, ataca en oleadas, se retira y se reconstruye.
- Cada civilización tiene su estrategia y usa su mecánica propia.

| Dificultad | Decide cada | Primer ataque aprox. | Contraunidades | Frentes |
|---|---|---|---|---|
| Fácil | 4 s | 8 min | no | 1 |
| Normal | 2 s | 6 min | parcial | 1 |
| Difícil | 1 s | 4,5 min | sí | 2 |

## 4. Arquitectura
- TypeScript + Canvas 2D, empaquetado con esbuild en **un script clásico** (los módulos ES fallan con `file://`).
- `sim/` puro, sin DOM: paso fijo, azar con semilla, determinista. `render/`, `input/`, `ui/`, `audio/` aparte.
- Esto permite correr partidas bot contra bot en Node y guardar o cargar el estado.
- Mapa de 64x64 casillas, generado con semilla, simétrico y con caminos garantizados entre bases.
- Caminos con A* (presupuesto por tick), colisiones y destrabado de unidades.
- Niebla de guerra y minimapa.
- Arte vectorial o generado por código. Sonidos sintetizados con WebAudio.

## 5. Controles e interfaz
- Arrastrar mueve la cámara; pellizco hace zoom; toque selecciona; mantener y arrastrar selecciona un grupo; toque con selección ordena.
- Botones: trabajador inactivo, todo el ejército, ir a la base, pausa.
- Punto de reunión, cola de producción, alertas de ataque en minimapa.
- Botones de al menos 48 px; respetar muescas (`safe-area-inset`).
- Equipos diferenciados por color **y** forma.
- Menú, selección de civilización propia y rival, dificultad, opciones (volumen, velocidad), tutorial interactivo, pantalla final con estadísticas.
- Guardado automático y "continuar partida".

## 6. Android
- App mínima con `WebView` que carga los assets locales, `domStorage` activado, sin permiso de internet.
- minSdk 24, targetSdk el más nuevo estable del runner.
- Pantalla completa, horizontal, pantalla encendida durante la partida.
- Botón atrás pausa; al pasar a segundo plano se guarda y se silencia.

## 7. iPhone (PWA)
- Publicada en GitHub Pages, con manifest, `apple-touch-icon` y service worker con caché **versionada** y aviso "hay una versión nueva".
- Aviso "girá el teléfono" en vertical (iOS no permite fijar la orientación).
- El audio arranca con el primer toque. Bloquear zoom y rebote de la página.
- Guía en pantalla: Safari, Compartir, Agregar a inicio.

## 8. Publicación y firma
- GitHub Actions: pruebas, compilar APK, publicar Pages y adjuntar el APK a un Release (`versionCode` = número de ejecución).
- **El repositorio puede ser público: nunca subir la clave de firma ni contraseñas.** Generar la clave, guardarla como secreto de Actions (con `gh secret set` si está disponible), no imprimir contraseñas en logs y darle al usuario un respaldo fuera del repositorio. Sin esa clave no se puede actualizar la app instalada.
- Verificar que Pages quede activado; en plan gratuito requiere repositorio público.
- `README.md` con los dos links de instalación.

## 9. Fases y criterios de aprobación

| Fase | Contenido | Se aprueba si |
|---|---|---|
| 1 | Esqueleto, CI, APK y PWA vacíos pero instalables | El workflow queda en verde y hay link al APK y a la web |
| 2 | Motor: mapa, cámara, selección, caminos, recursos, construcción, guardado | Pruebas unitarias; guardar y cargar da el mismo estado |
| 3 | Combate, niebla, eras y bot | Bot contra bot termina partidas sin trabarse |
| 4 | Las 4 civilizaciones | Cada mecánica tiene prueba propia |
| 5 | Arte, sonido, tutorial, menús | Capturas revisadas en tamaños de celular (Playwright) |
| 6 | Equilibrio y rendimiento | Ver abajo |
| 7 | Release | APK firmado, web publicada, README |

**Criterios finales**
- Difícil le gana a Fácil en 85% o más de 100 partidas simuladas.
- En el cruce de civilizaciones (bot Normal, ambos lados del mapa), cada una gana entre 40% y 60%.
- Ninguna partida simulada supera 40 minutos de juego ni queda bloqueada (sin trabajadores ni forma de recuperarse).
- 30 fps o más con 120 unidades en navegador con CPU limitada 4x (aproximación, no reemplaza un celular real).
- La web funciona sin conexión después de la primera carga.

## 10. Prueba del usuario al final
Entregá una lista corta: instalar en Android y en iPhone, jugar una partida, cerrar y continuar, jugar sin internet. Pedí qué se sintió incómodo, lento o desbalanceado.

## 11. Revisión previa a la implementación (prevalece sobre lo anterior si hay conflicto)
- **Fin de partida:** las granjas no se agotan; si un bando se queda sin trabajadores, la Sede entrena uno gratis. Desde el minuto 25 los edificios reciben más daño. A los 40 minutos gana la Sede con más vida (empate: puntaje).
- **Equilibrio:** 200 partidas o más por cruce de civilizaciones, alternando lados. Se informa cuántas partidas se deciden por tiempo.
- **Manufactura:** depósito que acelera el entrenamiento. **Lonja:** depósito que entrena caravanas; comercian con las ferias neutrales del mapa. **Casa Comunal:** depósito que suma población.
- **Rotar (Talleres):** elimina el cansancio a cambio de unos segundos de pausa.
- **Puesto de influencia (Vanguardia):** radio fijo, mantenimiento en materiales; los efectos no se acumulan.
- **Liga:** el recurso favorito se elige al empezar la partida.
- **Firma:** un solo secreto de Actions, `ANDROID_SIGNING`. Sin él, el APK se firma con una clave provisoria.
- **iPhone:** instalar antes de jugar (la app instalada no comparte el guardado con Safari).

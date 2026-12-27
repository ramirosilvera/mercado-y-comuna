# Plan: vista, eras, unidades y batallas

Estado: fases A, 0, 1, 2, 3 y 4 implementadas (27/12/2026). Falta verlo en un teléfono real. Todo el diseño y el arte son propios del juego.

## 1. Cómo está hoy (revisado en el código y en una captura)

**Se ve poco mapa.** La cámara mira a 30° (rombos 2 a 1, el ángulo clásico del género). La diferencia está en el acercamiento: en un iPhone 15 Pro cada casilla mide 65 puntos de ancho y entran unas 300 en pantalla, y no se puede alejar más allá de 40. Además, las barras de arriba y abajo tapan una parte.

**Las eras existen, pero casi no se sienten.**
- Hay 3: Origen, Industria y Máquinas. Se pasa pagando en la Sede y esperando; no pide nada más.
- A la vista solo cambian la Sede y la Vivienda. Las tropas se ven igual de principio a fin.
- La tercera era suma poco: la Artillería y dos mejoras.

**El ejército es chico.** Cuatro tropas (Milicia, Lancero, Tirador, Jinete), un Explorador y dos máquinas. No evolucionan y ninguna facción tiene una tropa de combate propia.

**La batalla se lee como un montón.**
- Las unidades se apartan muy poco entre sí y quedan encimadas.
- El daño es un número con multiplicadores; no hay armadura por tipo.
- La flecha es decorativa: el daño llega en el momento del disparo, así que moverse no sirve para esquivar.
- Hay una sola animación de ataque y no hay carga de caballería.

## 2. Qué se quiere lograr
0. Se ve el pueblo entero y su alrededor sin tener que mover la cámara todo el tiempo.
1. Al pasar de era se ve y se nota: cambian el pueblo y las tropas, y se abren cosas.
2. En una batalla se distingue quién es quién, quién gana y por qué.
3. Elegir qué tropas hacer y cómo ubicarlas importa.
4. Todo sigue funcionando en un teléfono, con partidas de 20 a 25 minutos.

## 3. Fases

### Fase A. Vista más alta y con más panorama (primera, la más barata)
- **Alejar:** arrancar en 42 puntos por casilla (unas dos veces y media más de mapa) y permitir hasta 28. Se sigue pudiendo acercar con dos dedos, y la elección se recuerda.
- **Más arriba:** probar la cámara a 35° y 40° contra los 30° actuales con capturas del mismo pueblo, y elegir con ellas. Subirla obliga a rehacer todos los dibujos, así que se decide **antes** de dibujar nada nuevo. A más ángulo, las casillas se ven más altas y entra menos mapa: se compensa alejando.
- **Menos cosas encima:** barra de recursos más baja, tablero que se achica solo, controles que se esconden al mover el mapa y un minimapa que se puede agrandar.
- **Que se siga leyendo:** al alejar, las tropas llevan contorno del color de su bando, las barras de vida aparecen solo en las heridas o elegidas, y elegir con el dedo tiene un margen más grande.
- **Salto rápido:** tocar el minimapa lleva ahí; un botón vuelve a la Sede y otro a la pelea.

**Listo cuando:** en 852×393 se ve el pueblo inicial completo, se puede elegir una unidad con el dedo al primer intento y la fluidez no baja al alejar.

### Fase 0. Hacer lugar para más dibujos (obligatoria)
Hoy hay 2317 cuadros en tres hojas de 4096, y el motor gráfico admite tres. Sumar aspectos por era no entra.
- Cargar solo lo que usa la partida (las dos facciones) y guardar las hojas comprimidas.
- Admitir más hojas.
- Mejorar la fluidez: medí 19 a 23 cuadros por segundo con placa de video simulada, y el objetivo es 30.

**Listo cuando:** se ve igual que hoy, usa no más memoria y el costo por cuadro no sube.

### Fase 1. Batallas legibles (la que más cambia con menos arte)
- Cada unidad ocupa su lugar; al atacar rodean en vez de apilarse.
- Al avanzar atacando se forman solas: infantería adelante, tiradores atrás, caballería a los costados.
- Flechas y balas que viajan; a un blanco en movimiento se le puede errar.
- Armadura contra golpe y contra flecha, además de las ventajas actuales.
- Carga del Jinete; el Lancero quieto la frena.
- Impacto visible: destello, polvo, una segunda animación de ataque y de caída, y los cuerpos quedan más tiempo.
- En el teléfono: botones para elegir todo el ejército y para avanzar atacando, y en el minimapa dónde se está peleando.
- En la ficha de cada unidad: contra quién gana y contra quién pierde, con íconos.

**Listo cuando:** en una captura de 20 contra 20 se distingue cada unidad; cada tropa vence a la que debe en una prueba automática; las facciones siguen ganando entre 40% y 60%.

### Fase 2. Eras que se sienten
- Cuatro eras: **Aldea, Gremios, Industria y Máquinas**.
- Para pasar hay que tener dos edificios distintos de la era actual, además del costo.
- Cada edificio cambia de aspecto (madera, piedra, ladrillo, hierro).
- Ceremonia corta: cartel con lo que se abre, fanfarria y música de la nueva era, que ya existe.
- Los costos se recalculan para que la partida no se alargue.

**Listo cuando:** dos capturas de eras distintas se reconocen de un vistazo y la duración típica queda entre 20 y 25 minutos.

### Fase 3. Las tropas evolucionan
Una mejora por era en el Cuartel: sube las estadísticas y cambia el dibujo.

| Aldea | Gremios | Industria | Máquinas |
|---|---|---|---|
| Milicia | Infante | Infante de línea | Guardia |
| Lancero | Piquero | Alabardero | Granadero |
| Hondero (nuevo) | Tirador | Ballestero | Fusilero |
| Explorador | Jinete | Lancero a caballo | Coracero |

**Listo cuando:** cada escalón se distingue en pantalla y el bot lo usa.

### Fase 4. Una tropa propia por facción

| Facción | Tropa | Qué la distingue |
|---|---|---|
| Mano Invisible | Mercenario | Aparece al instante, pagando metal |
| Ventaja Comparativa | Escolta | Más fuerte cerca de sus caravanas |
| Propiedad Privada | Guardián | Muy duro dentro de su terreno |
| Destrucción Creativa | Prototipo | La más fuerte, pero queda vieja al pasar de era |
| Conciencia de Clase | Piquete | Pega más cuantos más son |
| Revolución Permanente | Avanzada | Más rápida cerca de sus puestos |
| Planificación | Brigada | Más barata después de cumplir una meta |
| Hegemonía | Agitador | Baja el ataque de los rivales cercanos |

**Listo cuando:** ninguna facción queda fuera de 40% a 60% en el torneo entre bots.

## 4. Fuera de este plan
Alturas en el terreno, moral de las tropas y unidades navales: agregan trabajo y complican el control con el dedo.

## 5. Orden
**Hechas: A, 0 y 1.** Se eligió la cámara a 40° y arranca en 40 puntos por casilla en el teléfono. Siguen 2, 3 y 4.

A (vista) → 0 (lugar para dibujos) → 1 (batallas) → 2 (eras) → 3 (evolución) → 4 (tropas propias).

## 6. Cierre de cada fase
Pruebas, torneo entre bots, capturas a tamaño de teléfono, recorridos de Android e iPhone, publicación y descargas verificadas. Las partidas guardadas viejas tienen que seguir abriendo.

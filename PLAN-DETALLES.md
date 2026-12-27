# Plan: los detalles que hacen único al juego

Estado: fase 0 hecha el 27/12/2026. De la fase 1 se arma primero la muestra de dos facciones.

**Objetivo:** que cada facción se reconozca y que el Valle se sienta vivo.

**Regla:** de los clásicos se toma la idea del detalle, nunca su contenido. Frases, voces, dibujos, sonidos y nombres son propios.

## Lo que ya está (no se rehace)
Humo y fuego en lo dañado, ruinas, cuerpos y flechas clavadas, tocones, agua en movimiento, sonido ambiente según lo que se ve, sonido de cada edificio, herramienta según la tarea, carga visible, marcas de color al dar órdenes, posturas, patrullar, formaciones, grupos, punto de reunión, atajos en PC, granjas que no se agotan, trabajadores que siguen solos después de construir, gráfico al final, tema musical por facción.

## Lo que falta

Costo: **C** chico, **M** medio, **G** grande.

### Fase 0. Que la campaña se encuentre (hecha)
El 27/12/2026 la campaña no aparecía en el menú del usuario. Se comprobó que el APK 2.0.27 y la página privada sí la tienen (botón *Campaña*, al lado de *Jugar*). La causa más probable es una versión anterior abierta: la 2.0.27 salió a las 13:47 UTC y el menú no muestra la versión.

| Detalle | Qué se hace | Costo |
|---|---|---|
| Versión a la vista | Número de versión en el menú y en la página de descarga | C |
| Campaña destacada | Botón grande junto a Jugar, con el avance («0 de 8») y la marca «Nuevo» hasta entrar | C |
| Actualización de la versión web | Buscar versión nueva también al volver a la app, no solo al abrirla | C |
| Novedades | Una pantalla corta, una sola vez, después de actualizar | C |
| Apps instaladas | No usan internet, así que no pueden avisar: se compara el número del menú con el de la página de descarga | C |

Se comprueba con: la prueba de humo mira que el menú tenga *Campaña* y la versión publicada.

### Fase 1. Reconocer a la facción con los ojos cerrados (hecha)
Hoy la voz depende del tipo de unidad: las ocho facciones suenan igual. Solo cambia el lema.

| Detalle | Qué se hace | Costo |
|---|---|---|
| Timbre por bando | Una familia de voces para Mercado y otra para Comuna | C |
| Frases por facción | Trabajador y tropa hablan con el vocabulario de su idea, al elegirlos, moverlos y atacar. Unas 24 frases por facción | M |
| Toque propio | Cuerno o campana distinta por facción para avisar ataque y cambio de era | C |
| El rival comenta | Una frase corta del bando rival en momentos clave (te ataca, te pasa de era, va ganando), como mucho una cada 2 minutos | M |

Límite honesto: hay solo tres voces base en español. La diferencia va a estar más en las palabras, el ritmo y el tono que en el timbre. No se usan acentos imitados, para no caricaturizar.

**Primero una muestra:** una facción de cada bando. Si convence, las otras seis.

Voces hechas el 27/12/2026, después de aprobada la muestra: las ocho facciones, 24 frases propias cada una (`data/voces-facciones.json`), con voz de trabajador, trabajadora y tropa. La Comuna dice 7 a coro; el Mercado habla de a uno. Se carga solo la facción de quien juega (unos 400 KB). Una prueba automática cuida que haya la misma cantidad, largo parecido y ninguna repetida.

Fase 1 completa el 27/12/2026. **Toque propio:** el dibujo de notas es el mismo para las ocho, así se entiende qué pasa, y cambia el instrumento (campana y yunque, corno de barco, llamador, silbato de vapor, voces, clarín y caja, sirena, campanilla). Suena si te atacan fuera de la pantalla, al pasar de era y, más bajo, cuando pasa el rival. **El rival comenta:** diez frases por facción para cinco momentos (se cruzan, te ataca, pasa de era antes, va arriba, pierde un edificio); espera a que nadie hable, descansa dos minutos y no repite. Se apaga en Opciones; en el tutorial y la campaña no habla.

### Fase 2. El Valle vivo (solo adorno, no cambia las reglas)

| Detalle | Costo |
|---|---|
| Pájaros que levantan vuelo cuando pasan tropas | C |
| Árbol que cae al terminar de talarlo | C |
| Derrumbe con polvo antes de las ruinas | C |
| Animales sueltos (ovejas, liebres) y peces en el río, con su sonido | M |
| Gente y ropa tendida junto a las casas cuando hay paz | M |

### Fase 3. Comodidad en el teléfono

| Detalle | Qué se hace | Costo |
|---|---|---|
| Órdenes en cadena | Botón «Después ir acá»: talar, volver, atacar | M |
| Explorador automático | Un botón y recorre lo que falta ver | C |
| Momentos en el gráfico final | Marcas de cada era y del primer ataque | C |
| Logros | Uno o dos por facción, ligados a su idea | M |
| Secretos | Un par de sorpresas escondidas, apagadas en campaña | C |

### Fase 4. Que se note a la vista

| Detalle | Qué se hace | Costo |
|---|---|---|
| Adornos por facción | Toldos, carteles, banderines y faroles sobre los mismos edificios | M |
| Arquitectura por bando | Sede y casas distintas: Mercado con balcones y vidrieras, Comuna con galpones y patios | G |

Ropa distinta del trabajador por facción queda afuera: multiplica los dibujos y la memoria gráfica ya llega a 380 MB.

### Fase 5. Grandes (cambian el equilibrio)

| Detalle | Qué se hace | Costo |
|---|---|---|
| Los sellos del rey | Tres objetos en el mapa que se disputan: un Maestro los lleva a la Sede y dan un ingreso. Encaja con la historia: murió el rey y el Valle no tiene dueño | G |
| Mejora propia | Una investigación única por facción | G |

Las dos piden volver a medir que ningún bando quede más fuerte.

## Cómo se comprueba
- Las ocho facciones tienen la misma cantidad de frases, de largo parecido y sin repetir (prueba automática).
- En cada partida se cargan solo las voces de las dos facciones que juegan. El juego crece menos de 3 MB.
- La fase 2 no baja más de 5% los cuadros por segundo en la misma escena, y se puede apagar.
- Fase 5: cada bando gana entre 47% y 53%.
- A oído, con una persona: reconocer el bando en 8 de 10 intentos. Esto no lo puedo medir yo.

## Referencias de Age of Empires II
Encontradas en la búsqueda: voces propias por civilización ([nota de Intel](https://game.info.intel.com/gaming-access/age-of-empires-ii-definitive-edition-brings-new-life-to-a-classic)), reliquias que dan oro y permiten ganar y unidades o tecnologías únicas ([TV Tropes](https://tvtropes.org/pmwiki/pmwiki.php/Videogame/AgeOfEmpiresII)), frases de provocación ([notas oficiales](https://www.ageofempires.com/news/age-of-empires-ii-definitive-edition-update-99311/)), atajos para inactivos y resembrado rápido ([novedades oficiales](https://www.ageofempires.com/news/whats-new-age-empires-definitive-edition-2/)).

De conocimiento general, sin confirmar en la búsqueda: fauna, pájaros, árboles que caen, derrumbes y estilos de arquitectura por región.

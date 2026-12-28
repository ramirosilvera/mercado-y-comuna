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

### Fase 3. Comodidad (hecha, salvo logros y secretos)
Revisión de punta a punta del 28/12/2026, con la lista de lo que un jugador del género da por hecho. Los bots no usan nada de esto: cinco partidas entre bots de 15 minutos quedaron idénticas antes y después, así que el equilibrio no cambió.

| Detalle | Cómo quedó |
|---|---|
| Órdenes en cadena | Botón «En cadena»; en PC, Mayúsculas. Se ve el recorrido en el mapa. Hasta 12 |
| Obras en orden | Con Mayúsculas se ubican varias y se hacen en ese orden (antes iban a la última) |
| Explorador automático | Recorre lo que falta, esquiva torres y vuelve a casa |
| Fila de producción | Se toca un pedido para sacarlo; iguales seguidos van juntos con su número |
| Devolución justa | Cancelar devuelve lo que se pagó. Antes devolvía el precio del momento y con descuentos se podía ganar |
| Refugio | Se puede sacar a uno solo |
| Demoler y despedir | Con segundo toque. La Sede y la obra final no se pueden. No devuelve nada |
| Entregar la carga | Botón, o clic derecho sobre un depósito |
| Reunión con trabajo | Sobre una obra o una granja libre, el que nace se pone a trabajar; sobre la Sede o una Torre, se refugia |
| Puntero en PC | Cambia según lo que va a pasar: atacar, talar, construir, refugiar |
| Atajos en PC | Mayúsculas entrena cinco, Suprimir demuele o despide, P pausa |
| Partidas guardadas | Empezar otra ya no borra la anterior: quedan las tres últimas, incluidos los capítulos de campaña a medias |
| Gráfico final | Marca eras, primer ataque y obras finales |

Se comprueba con `tests/detalles.test.ts` y `tools/detalles.mjs` (dedo y mouse).

**Falta de esta fase:** nada; los logros y secretos llegaron en la fase 7.

### Fase 4. Que se note a la vista

| Detalle | Qué se hace | Costo |
|---|---|---|
| Adornos por facción | Toldos, carteles, banderines y faroles sobre los mismos edificios | M |
| Arquitectura por bando | Casas y granjas distintas: hecho. Falta la Sede | M |

Ropa distinta del trabajador por facción queda afuera: multiplica los dibujos y la memoria gráfica ya llega a 380 MB.

### Fase 5. Grandes (cambian el equilibrio)

| Detalle | Qué se hace | Costo |
|---|---|---|
| Los sellos del rey | Hecho en la fase 7: quedan en su lugar y se toman con tropa al lado, que en el teléfono es más claro que acarrearlos | — |
| Mejora propia | Una investigación única por facción | G |

Las dos piden volver a medir que ningún bando quede más fuerte.

### Fase 6. Lo que todavía extrañaría un veterano
Salió de la misma revisión. Primero lo que no toca el equilibrio.

| Detalle | Qué se hace | Costo | ¿Cambia el equilibrio? |
|---|---|---|---|
| Escoltar | Seguir y cuidar a una unidad propia | C | No |
| Volver a ver la partida | Se guardan las órdenes y se repite igual, con pausa y velocidad | M | No |
| Partida a medida | Elegir era y recursos de arranque, y ventaja para uno de los dos | M | No |
| Atacar el piso | La Artillería tira a un lugar, para frenar un avance | M | Sí |
| Reparar cuesta | Hoy reparar es gratis | C | Sí |
| Terreno con altura | Lomas que dan ventaja al que está arriba | G | Sí |
| Aliados | Dos contra dos | G | Sí |

**Orden recomendado:** los tres primeros, después los sellos del rey (fase 5), que son lo que más cambia una partida, y al final el terreno con altura.

### Fase 7. Guiños a la saga (hecha en la 2.0.40)
El juego se llama **Age of Ideology**. Los guiños toman la costumbre, nunca el contenido: textos, voces, dibujos, música y números son propios.

| Costumbre de la saga | Cómo quedó acá |
|---|---|
| Un dios menor por edad y sus poderes de una vez | Un pensador por era, de dos posibles, y su golpe de ideas. Los dos bandos tienen los mismos seis efectos |
| Reliquias que dan oro | Tres sellos del rey, a la misma distancia de los dos. Se toman con tropa al lado durante 8 segundos y dan 12 de metal por minuto |
| Ovejas que se roban | Ocho por partida, en espejo |
| Provocaciones numeradas | Catorce, con respuesta del rival según su bando |
| Códigos y el auto que no debería estar | Ocho palabras mágicas; una trae un colectivo. Solo contra bots, y esa partida no da logros |
| Logros y títulos en la tabla final | Dieciocho logros y ocho títulos por bando |
| Arquitectura por civilización | Casas y granjas propias de la Comuna: vivienda compartida y siembra sin cerco |
| Portada con friso y música de relato antiguo | Guarda de meandros, las dos ideas en sus nichos y pandero grande en el tema del menú |

### Errores de la saga que revisamos en este juego
Se buscaron notas de versiones y foros de la saga (enlaces abajo; solo se vieron los resúmenes del buscador, no las páginas enteras) y se buscó lo mismo acá. Aparecieron y se corrigieron: caminos que atravesaban murallas, unidades encerradas al construir, ganancia comprando y vendiendo, trabajador de emergencia que regalaba comida, carga que se perdía, refugio lleno y órdenes con datos inválidos. Pruebas en `tests/saga.test.ts`.

Fuentes: [caminos y formaciones](https://www.ageofempires.com/news/age-of-empires-ii-definitive-edition-update-188329/), [órdenes](https://www.ageofempires.com/news/age-of-empires-ii-definitive-edition-update-158041/), [granjas y refugio](https://ageofempires.fandom.com/wiki/Update_93001), [guardado](https://ageofempires.fandom.com/wiki/Update_125283), [trampas](https://forums.ageofempires.com/t/list-of-obvious-game-exploits/131351), [avisos que tapan](https://www.ageofempires.com/news/age-of-mythology-retold-update-18-40371/).

## Cómo se comprueba
- Las ocho facciones tienen la misma cantidad de frases, de largo parecido y sin repetir (prueba automática).
- En cada partida se cargan solo las voces de las dos facciones que juegan. El juego crece menos de 3 MB.
- La fase 2 no baja más de 5% los cuadros por segundo en la misma escena, y se puede apagar.
- Fase 5: cada bando gana entre 47% y 53%.
- A oído, con una persona: reconocer el bando en 8 de 10 intentos. Esto no lo puedo medir yo.

## Referencias de Age of Empires II
Encontradas en la búsqueda: voces propias por civilización ([nota de Intel](https://game.info.intel.com/gaming-access/age-of-empires-ii-definitive-edition-brings-new-life-to-a-classic)), reliquias que dan oro y permiten ganar y unidades o tecnologías únicas ([TV Tropes](https://tvtropes.org/pmwiki/pmwiki.php/Videogame/AgeOfEmpiresII)), frases de provocación ([notas oficiales](https://www.ageofempires.com/news/age-of-empires-ii-definitive-edition-update-99311/)), atajos para inactivos y resembrado rápido ([novedades oficiales](https://www.ageofempires.com/news/whats-new-age-empires-definitive-edition-2/)).

De conocimiento general, sin confirmar en la búsqueda: fauna, pájaros, árboles que caen, derrumbes y estilos de arquitectura por región.

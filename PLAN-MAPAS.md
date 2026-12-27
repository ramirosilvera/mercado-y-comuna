# Plan: mapas que inclinan la cancha y el Valle vivo

Estado: **hecho**. Los mapas, sus capítulos y revanchas, los seis sucesos (`src/sim/sucesos.ts`, `data/sucesos.json`) y el ambiente (`src/iso/ambiente.ts`). 27/12/2026. «Los Esteros» (agua) sigue fuera.

## Idea
En los juegos del género, el terreno conviene más a unos que a otros. Acá la ventaja sale de **cómo es el mapa**, cruzado con lo que cada facción ya sabe hacer. No hay bonos escondidos por facción.

**Lo que enseñó la muestra:** el terreno solo no alcanza. Sin una regla que dependa de él, La Mano Invisible y La Conciencia de Clase juntaban lo mismo en su mapa que en la llanura. Por eso cada facción lleva una regla propia ligada al suelo, que solo sirve donde ese suelo existe, y que se lee en su ficha y en la tarjeta del mapa. Con los otros seis se midió primero el mapa solo: inclinaba bien en Los Tres Pasos (demasiado: hubo que alejar las bases) y algo en El Camino Largo; en los demás, nada. Por eso solo La Revolución Permanente no lleva número: a ella le alcanza con la cercanía.

No hay barcos en el juego, así que no se puede copiar el caso «mapa de agua, facción naval» sin agregarlos (ver «Agua»).

## Reglas de juego limpio
- La geografía es simétrica: los dos jugadores tienen lo mismo. La facción favorecida lo aprovecha mejor.
- Ocho mapas, uno por facción: cuatro inclinan hacia el Mercado y cuatro hacia la Comuna.
- La inclinación es leve y se dice: la tarjeta del mapa muestra a quién favorece y cómo frenarlo.
- Llanura, Ríos y Bosque quedan como mapas parejos.

## Los ocho mapas

| Mapa | Cómo es | Favorece a | Por qué | Cómo frenarlo | Suceso | Ambiente |
|---|---|---|---|---|---|---|
| La Cuenca | Pocas zonas de recursos, muy grandes | Mano Invisible | Trabajar de a tres o más rinde | Hay pocos lugares: se pueden atacar | Hallazgo | Molinos girando |
| El Camino Largo | Ferias lejanas y dos rutas | Ventaja Comparativa | La caravana paga por distancia | Cortar la ruta | Día de feria | Carretas y viajeros |
| Las Quintas | Parcelas chicas separadas por setos, con pasos | Propiedad Privada | El terreno propio cubre cada parcela y se defiende | Atacar un seto por vez | Cosecha | Gallinas y perros |
| La Veta | Mucho metal al centro, poca madera cerca | Destrucción Creativa | Las mejoras tempranas piden metal | Disputarle el centro | Hallazgo | Chispas y humo en el cerro |
| El Mosaico | Manchones chicos y mezclados, que se agotan | Conciencia de Clase | La gente se reacomoda sola | Atacar a los trabajadores dispersos | Cosecha que cambia de lugar | Pájaros que levantan vuelo |
| Los Tres Pasos | Bases cercanas y tres pasos angostos | Revolución Permanente | Los puestos llegan rápido al rival | Cerrar los pasos con muralla | Incendio que abre un paso más | Antorchas y viento |
| El Campo Llano | Abierto, amplio y previsible | Planificación | Las metas se cumplen sin sorpresas | Atacar en la mitad de una meta | Crecida anunciada desde el inicio | Espigas y ovejas |
| La Plaza Grande | Una plaza vieja al centro, con lo mejor alrededor | Hegemonía | Los ejércitos se cruzan y hay a quién convencer | No mandar tropas sueltas; cazar Maestros | Niebla | Gente y campanas |

## Mapas vivos
Dos capas, separadas:

1. **Ambiente** (solo adorno): pájaros, árbol que cae al talarlo, derrumbe con polvo, animales, agua en movimiento. Se apaga en calidad «Fluida».
2. **Sucesos** (cambian la partida): se anuncian 30 segundos antes, afectan por igual a los dos lados, salen de la semilla del mapa (repetible) y se pueden apagar al armar la partida.

| Suceso | Qué hace |
|---|---|
| Hallazgo | Aparece una veta disputada en el centro |
| Día de feria | Un minuto en que las caravanas y el mercado pagan más |
| Cosecha | Rebrotan los alimentos |
| Incendio | Se quema un bosque y queda un paso |
| Crecida | Un vado se cierra un rato |
| Niebla | Se ve menos durante un minuto |

## En la campaña
- Cada capítulo se juega en el mapa de su facción (hoy los ocho usan la misma llanura).
- Cada capítulo suma un objetivo atado al terreno (por ejemplo, en El Camino Largo: completar un viaje por cada ruta).
- **Revancha**, opcional: el mismo mapa desde el otro bando. Cierra con una pregunta: «¿Habría salido igual en otro terreno?».
- Lo pedagógico: las condiciones también pesan, no solo las ideas. Sirve para los dos lados: Smith ató la división del trabajo al tamaño del mercado, y Marx escribió que la gente hace su historia, pero no en condiciones elegidas. Verificar ambas referencias y anotarlas en `FUENTES.md` antes de usarlas en el juego.
- El progreso guardado no se borra: los capítulos hechos siguen hechos.
- El epílogo deja elegir mapa.

## Agua (decisión aparte)
Un noveno mapa, «Los Esteros», pide pesca y barcos: unidades nuevas, caminos sobre agua, bot que los use y dibujos. Es lo más caro del plan. Propuesta: no hacerlo ahora. Si después se quiere, empezar por pesca desde la orilla.

## Cómo se mide
- En su mapa, la facción favorecida gana entre **5 y 10 puntos más** que su propio promedio en los mapas parejos.
- Ninguna facción queda por debajo de 40% en ningún mapa.
- Por bando: 47–53% en total y 45–55% en cada mapa.
- Unas 400 partidas entre bots por facción y mapa (margen de ±5 puntos).
- Que las victorias «por la idea» sigan siendo posibles: en El Camino Largo los viajes tardan más, así que la meta de viajes puede necesitar ajuste.
- El bot tiene que aprender a usar rutas, pasos y sucesos. Si no, la medición no refleja cómo juega una persona.
- Fluidez antes y después, en la misma escena.
- Las partidas guardadas viejas siguen cargando.

## Orden
1. **Dos mapas de muestra**: La Cuenca y El Mosaico (uno por bando), pantalla para elegirlos con su miniatura, sus dos capítulos y la medición.
2. **Los otros seis**, con sus capítulos.
3. **Sucesos**.
4. **Ambiente**.
5. Agua, solo si se pide.

## Resultados (bots nivel Normal)

| Mapa | Facción | En la llanura | En su mapa | Diferencia | Bando: gana el Mercado |
|---|---|---|---|---|---|
| La Cuenca | La Mano Invisible | 48,9% | 57,1% | +8,2 | 51% |
| El Camino Largo | La Ventaja Comparativa | 42,1% | 52,5% | +10,4 | 54% |
| Las Quintas | La Propiedad Privada | 51,8% | 58,9% | +7,1 | 53% |
| La Veta | La Destrucción Creativa | 51,1% | 59,3% | +8,2 | 54% |
| El Mosaico | La Conciencia de Clase | 44,3% | 55,4% | +11,1 | 43% |
| Los Tres Pasos | La Revolución Permanente | 46,1% | 57,5% | +11,4 | 43% |
| El Campo Llano | La Planificación | 58,6% | 64,3% | +5,7 | 46% |
| La Plaza Grande | La Hegemonía | 57,1% | 63,6% | +6,5 | 49% |

- Por facción: 280 partidas por casillero contra las otras siete (±6 cada uno). Por bando: 256 partidas por mapa (±6). La Llanura da 47% para el Mercado en 448 partidas (±5).
- Casos flojos vueltos a medir con 280 partidas: La Conciencia de Clase en La Cuenca, 48,2%; La Destrucción Creativa en El Mosaico, 52,5% y en Los Tres Pasos, 45,0%.
- **Caso flojo sin resolver:** La Revolución Permanente gana 37,9% en Las Quintas (46,1% en la Llanura), debajo del piso de 40%. Con los pasos entre setos angostos era 33,9%; se ensancharon de 5 a 7 casillas. Contra La Propiedad Privada pierde casi siempre ahí (1 de 16).
- El Mosaico y Los Tres Pasos quedan en 43% para el Mercado, un poco fuera de la meta de 45–55% por mapa, dentro del margen.
- A los 10 minutos el Mercado va arriba el 57% de las veces en la Llanura, igual que antes. En Las Quintas y La Veta sube a 63–65%, con 10% más de puntaje, aunque al final ganan 53–54%.

**Reglas del terreno:** La Mano Invisible y La Conciencia de Clase juntan 5% más; los viajes de caravana pagan 15% más; La Propiedad Privada junta 2% más en su terreno; las mejoras de La Destrucción Creativa cuestan otro 20% menos; las metas de La Planificación piden y duran 18% menos; los Maestros convencen 30% más rápido; La Revolución Permanente no necesita número.

**Ajustes generales que salieron de medir:** tropas de La Revolución Permanente 33% más baratas (antes 30%); grupo de La Mano Invisible 7% (antes 6%); terreno de La Propiedad Privada 14% (antes 15%); organización de La Conciencia de Clase 11/16/20% (la 2.0.30 tenía 12/18/24%); Ateneo 10% (antes 11%); premios de La Planificación 7% más chicos.


# Plan: dos facciones más por sistema

Pasa de 4 a 8 facciones. Este documento es el plan; todavía no hay nada implementado. Los números son de arranque y se ajustan midiendo.

## Las cuatro nuevas
Cada una cubre una forma de jugar que hoy falta.

| Bando | Facción | Idea de | Estilo | Truco | Punto débil | Edificio o unidad propia |
|---|---|---|---|---|---|---|
| Mercado | La Propiedad Privada | John Locke | Defensa | Cerca de tus edificios es «tu terreno»: se junta 12% más y los edificios tienen 25% más de vida | Fuera del terreno se junta 10% menos | Registro de la Propiedad: agranda el terreno |
| Mercado | La Destrucción Creativa | Joseph Schumpeter | Tecnología | Las mejoras cuestan 35% menos y cada una da 60 s de producción 30% más rápida | Cada era vuelve viejas a tus tropas anteriores (-10% de vida) hasta reemplazarlas | Laboratorio |
| Comuna | La Planificación | Los planes quinquenales | Metas | Cada 4 minutos elegís una meta; si la cumplís, premio grande | Si fallás, rendís 10% menos durante un minuto, y la meta no se cambia | Oficina del Plan |
| Comuna | La Hegemonía | Antonio Gramsci | Influencia | Sus Maestros suman unidades rivales a tu bando | Tropas 10% más flojas; los Maestros son frágiles | Ateneo y unidad Maestro |

Quedan 4 contra 4: fábrica, comercio, defensa y tecnología contra reparto, asalto, metas e influencia.

## Fases
Cada fase termina con pruebas, commit y `PROGRESO.md`.

| Fase | Qué se hace | Se da por hecha cuando |
|---|---|---|
| 0. Preparar | Las reglas por facción dejan de ser `if` sueltos (`civ.ts`, `bot.ts`, `hud.ts`, `state.ts`, `commands.ts`) y pasan a una tabla de rasgos | Las mismas partidas con las mismas semillas dan el mismo resultado que antes |
| 1. Propiedad Privada | Terreno, edificio, bot que defiende | Pruebas propias y gana entre 40% y 60% contra las cuatro actuales |
| 2. Destrucción Creativa | Mejoras con impulso y obsolescencia | Igual |
| 3. Planificación | Metas, su pantalla y bot que elige metas posibles | Igual |
| 4. Hegemonía | Unidad Maestro y cambio de bando (lo más difícil, por eso va último) | Igual, y sin unidades trabadas ni errores al cambiar de dueño |
| 5. Pantallas | Elegir entre 8 en un teléfono de 667×375, historia, comparación y marcador | Sin texto cortado y botones de 48 puntos o más |
| 6. Equilibrio total | 28 cruces, 200 partidas cada uno | Todas entre 40% y 60%, ninguna partida trabada |
| 7. Publicar | Recorridos en PC, Android y iPhone, y versión nueva | Sin problemas de gravedad 1 ni 2 |

## Arte
Para cada facción: color, emblema, monumento, edificio propio y, en Hegemonía, la unidad Maestro en 8 direcciones. Todo generado por código, como lo actual.

- Mercado: azul y turquesa (actuales), violeta y verde.
- Comuna: rojo y naranja (actuales), magenta y amarillo.

Como hay ocho colores, cada facción se tiene que reconocer también por el emblema, no solo por el color.

## Equilibrio
Hoy, 1.200 partidas tardan unos 26 minutos en 4 procesos. Con 28 cruces de 200 partidas serán unas 2 horas por medición. Para iterar se usan 80 por cruce.

## Riesgos
- Con 8 facciones hay 28 cruces: equilibrar es más lento y puede pedir varias rondas.
- Hegemonía cambia de dueño a las unidades, algo que el motor hoy no hace.
- El atlas de dibujos crece; hay que volver a medir la fluidez en un teléfono.

## Decisión pendiente
Confirmar las cuatro facciones o cambiar alguna antes de empezar la fase 0. La recomendación es esta lista.

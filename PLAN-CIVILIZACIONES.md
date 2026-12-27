# Plan: dos facciones más por sistema

Pasa de 4 a 8 facciones. **Las dos entregas están implementadas.** Las tablas de abajo son el plan original; los números que rigen están en `data/civs.json`.

Medido en 1.120 partidas entre bots (28 cruces de 40): cada facción gana entre 44% y 55% (Mano Invisible 51, Ventaja Comparativa 50, Propiedad Privada 50, Destrucción Creativa 44, Conciencia de Clase 55, Revolución Permanente 48, Planificación 55, Hegemonía 46), sin partidas trabadas. El cruce más desparejo es Conciencia de Clase contra Destrucción Creativa (68%).

Cambios respecto del plan: la Hegemonía quedó con tropas 5% más flojas (no 10%) y los Maestros convencen más rápido; con los números originales ganaba 11%.

## Las cuatro nuevas
Cada una cubre una forma de jugar que hoy falta.

| Bando | Facción | Idea de | Estilo | Truco | Punto débil | Edificio o unidad propia |
|---|---|---|---|---|---|---|
| Mercado | La Propiedad Privada | John Locke | Defensa | Cerca de tus edificios es «tu terreno»: se junta 12% más y los edificios tienen 25% más de vida | Fuera del terreno se junta 10% menos | Registro de la Propiedad: agranda el terreno |
| Mercado | La Destrucción Creativa | Joseph Schumpeter | Tecnología | Las mejoras cuestan 35% menos y cada una da 60 s de producción 30% más rápida | Cada era vuelve viejas a tus tropas anteriores (-10% de vida) hasta reemplazarlas | Laboratorio |
| Comuna | La Planificación | Yevgueni Preobrazhenski | Metas | Cada 4 minutos elegís una meta; si la cumplís, premio grande | Si fallás, rendís 10% menos durante un minuto, y la meta no se cambia | Oficina del Plan |
| Comuna | La Hegemonía | Antonio Gramsci | Influencia | Sus Maestros suman unidades rivales a tu bando | Tropas 10% más flojas; los Maestros son frágiles | Ateneo y unidad Maestro |

Quedan 4 contra 4: fábrica, comercio, defensa y tecnología contra reparto, asalto, metas e influencia.

## Fases: dos entregas
Se suman de a una por bando, así el juego queda parejo y publicable a mitad de camino.
Cada fase termina con pruebas, commit y `PROGRESO.md`.

| Fase | Qué se hace | Se da por hecha cuando |
|---|---|---|
| 0. Preparar | Las reglas por facción dejan de ser `if` sueltos (`civ.ts`, `bot.ts`, `hud.ts`, `state.ts`, `commands.ts`) y pasan a una tabla de rasgos | Las mismas partidas con las mismas semillas dan el mismo resultado que antes |
| **Entrega A** | | |
| 1. Propiedad Privada | Terreno, edificio, bot que defiende | Pruebas propias y gana entre 40% y 60% contra las demás |
| 2. Planificación | Metas, su pantalla y bot que elige metas posibles | Igual |
| 3. Publicar 3 contra 3 | Pantallas para 6, equilibrio de 15 cruces, recorridos | Todas entre 40% y 60% y descargas verificadas |
| **Entrega B** | | |
| 4. Destrucción Creativa | Mejoras con impulso y obsolescencia | Como la fase 1 |
| 5. Hegemonía | Unidad Maestro y cambio de bando (lo más difícil, por eso va último) | Igual, y sin unidades trabadas ni errores al cambiar de dueño |
| 6. Publicar 4 contra 4 | Elegir entre 8 en 667×375 sin texto cortado, 28 cruces de 200 partidas, recorridos | Todas entre 40% y 60%, ninguna trabada, sin problemas de gravedad 1 ni 2 |

Reglas para todas las fases:
- Las partidas guardadas de la versión anterior tienen que seguir cargando.
- Los identificadores de las apps y las claves de guardado no cambian.
- Arte, textos y reglas propios; nada copiado de otro juego.
- No dar por probado lo que no se probó.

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

## Ejecución
**Modelo:** Claude Opus 5.6 (`claude-opus-5-6`), esfuerzo alto. La fase 0 y la Hegemonía tocan el motor, y el equilibrio pide varias rondas de medir y corregir.

En una sesión nueva sobre este repositorio:

```
/model claude-opus-5-6
Leé PLAN-CIVILIZACIONES.md y PROGRESO.md e implementá la entrega A completa.
```

Con la entrega A probada en un teléfono, pedir la B.

## Decisión pendiente
Confirmar las cuatro facciones o cambiar alguna antes de empezar la fase 0. La recomendación es esta lista.

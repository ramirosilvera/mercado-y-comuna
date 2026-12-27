# Plan: que los dos bandos tengan la misma capacidad

Estado: implementado (27/12/2026). Resultados al final.

**Objetivo:** cada bando representa sus ideas en la forma de jugar, no en cuánta fuerza tiene.

## 1. Qué pasa hoy (medido)
256 partidas entre bots de nivel Normal, siempre un capitalista contra un comunista, 16 por cruce y alternando de lado.

| | Capitalistas | Comunistas |
|---|---|---|
| Partidas ganadas | 57% | 43% |
| Va arriba en el tablero al minuto 10 | 75% | 25% |
| Puntaje medio al minuto 10 | 1.776 | 1.478 |
| Ejército al minuto 10 | 447 | 315 |
| Economía al minuto 10 | 544 | 476 |

- Sumando otras 128 partidas entre bandos de la tanda anterior: 56% de 384 (margen: 51% a 61%). No parece azar.
- Las cuatro capitalistas ganan más de la mitad de sus cruces (52% a 61%). De las comunistas, solo La Planificación (62%); las otras tres ganan entre 33% y 39%.
- Los capitalistas ganan el 66% de las partidas que terminan por conquista. Las que terminan por la idea las gana más la Comuna (55%).

## 2. Por qué pasa
Se repitieron 64 partidas hasta el minuto 10, apagando una regla por vez:

| Regla apagada | Partidas con el Mercado arriba | Puntaje Mercado / Comuna |
|---|---|---|
| Ninguna | 47 de 64 | 1.773 / 1.475 |
| Interés sobre el metal | 45 de 64 | 1.772 / 1.447 |
| Fondo común (comunistas) | 51 de 64 | 1.794 / 1.429 |
| Arranque lento de Conciencia de Clase | 46 de 64 | 1.767 / 1.457 |
| **Bonos económicos de las cuatro capitalistas** | **29 de 64** | **1.565 / 1.573** |

1. **Las ventajas capitalistas rinden siempre; las comunistas, con condiciones.** Rendir 12%, 30% o 18% más funciona desde el primer minuto, sin hacer nada. Las comunistas dependen de llegar a otra era, plantar puestos, cumplir metas o tener Maestros.
2. **La ventaja temprana se acumula:** más recursos, más tropas, más conquistas.
3. **Los castigos no pesan igual.** El cansancio se quita con un botón; el mantenimiento, el arranque lento y el golpe más flojo no se evitan.
4. **El tablero premia el estilo capitalista:** suma lo recolectado, pero no las metas cumplidas, las unidades convencidas ni la producción frenada.
5. **Las estrellas de las fichas están puestas a mano:** suman 58 para las capitalistas y 53 para las comunistas.
6. **El control de calidad no lo miraba:** se medía cada facción contra todas, mezclando cruces del mismo bando, y nunca bando contra bando.

## 3. Principios
- Misma capacidad, distinto camino. El Mercado rinde por acumular; la Comuna, por organizarse.
- Los dos bandos tienen algo que rinde desde el primer minuto y algo que hay que saber jugar.
- Cada castigo se puede evitar jugando bien, en los dos bandos.
- Primero se empareja la fuerza y después se corrige el tablero. Nunca se maquilla el puntaje para tapar una diferencia real.

## 4. Fases

### Fase 1. Medir bien
- `node tools/sim.mjs bandos N`: victorias, puntaje por rubro a los 5, 10 y 15 minutos y forma de ganar, por bando.
- Una prueba automática que falle si la diferencia de puntaje entre bandos al minuto 10 pasa de 8%.

### Fase 2. Emparejar la fuerza
Valores de arranque, a confirmar midiendo de a un cambio por vez.

| Quién | Cambio | Idea que representa |
|---|---|---|
| Bando comunista | Varios trabajadores en una obra la levantan 25% más rápido, desde el principio | Trabajo colectivo |
| Conciencia de Clase | El bono crece con la organización: 8% en Aldea, 15% en Gremios, 22% en Industria. Sin arranque lento | La conciencia crece |
| Revolución Permanente | El primer puesto no paga mantenimiento y se puede plantar desde Aldea | Extenderse para no apagarse |
| Hegemonía | Sin el 5% menos de golpe; los trabajadores cerca del Ateneo rinden más | Las ideas también organizan lo propio |
| Planificación | Premios algo menores: hoy es la más fuerte de su bando | |
| Mano Invisible, Propiedad Privada | El bono arranca más bajo y crece al invertir en Manufacturas y Registros | El capital se acumula |
| Ventaja Comparativa | La especialidad rinde más con caravanas en marcha y menos sin comercio | Sin intercambio no hay ventaja |
| Destrucción Creativa | Casi sin cambios: es la más pareja (52%) | |

### Fase 3. Tablero y fichas justos
- Un rubro nuevo, **Influencia**, con el mismo peso para los dos: viajes de caravana, terreno y mejoras de un lado; puestos activos, metas y unidades convencidas del otro.
- Las estrellas salen de las mediciones, no de una opinión.

### Fase 4. Textos
- Revisar historias, ventajas y puntos débiles con la misma vara: igual tono, igual largo e igual cantidad de críticas para los dos bandos.

### Fase 5. Comprobar
- 800 partidas entre bandos con el nivel Normal, y tandas menores en Fácil, Difícil y los tres mapas.
- Recorridos, instaladores y publicación.

## 5. Cómo se sabe que quedó bien

| Medida | Hoy | Meta |
|---|---|---|
| Victorias por bando | 57 / 43 | entre 47 y 53 |
| Va arriba al minuto 10 | 75 / 25 | entre 45 y 55 |
| Diferencia de puntaje a los 5, 10 y 15 minutos | 8%, 20% y 19% | menos de 5% |
| Cada facción contra el otro bando | 33% a 62% | 43% a 57% |
| Cruce más desparejo | 81% | menos de 65% |

## 6. Riesgos
- **Los bots no son personas.** Una ventaja que rinde sola la aprovecha cualquier bot; una que pide decisiones, no. Una persona puede sacarles más a las comunistas de lo que muestra la medición, así que también hay que mejorar cómo el bot usa los puestos y los Maestros.
- **Pasarse para el otro lado.** Por eso, un cambio por vez y la misma meta para los dos bandos.
- **Que todo se parezca.** Si para emparejar hay que borrar una idea, se cambia el número, no la idea.

## 7. Cómo quedó (800 partidas entre bandos, bots en Normal, llanura chica)

| Medida | Antes | Ahora | Meta | |
|---|---|---|---|---|
| Victorias por bando (Mercado / Comuna) | 57 / 43 | 48 / 52 | 47 a 53 | cumplida |
| Va arriba el Mercado al minuto 10 | 75% | 57% | 45 a 55 | cerca |
| Diferencia de puntaje a los 5, 10 y 15 minutos | 8%, 20%, 19% | 0,8%, 6,3%, 3,6% | menos de 5% | falla a los 10 |
| Cada facción contra el otro bando | 33% a 62% | 45% a 59% | 43 a 57 | La Hegemonía, 2 puntos arriba |
| Cruce más desparejo (50 partidas) | 81% | 62% | menos de 65 | cumplida |

Lo que cambió respecto de la propuesta:
- Puestos de agitación y murallas ya no puntúan como edificio arrasado: daban ventaja en el tablero sin dar ventaja en la partida.
- Las estrellas son el puntaje medio de cada rubro al minuto 10. Reemplazan a «Velocidad» y «Facilidad», que no se podían medir. Suman 50 para las capitalistas y 43 para las comunistas, porque a los 10 minutos las capitalistas todavía tienen algo más de ejército y de pueblo.
- No se cambió cómo el bot usa los puestos y los Maestros.

Para repetir la medición: `node tools/sim.mjs bandos 50 96000`. El flujo `equilibrio.yml` avisa si un cambio de reglas vuelve a desparejar los bandos.

# Plan: avisos, voces y sonidos

Estado: fase 1 (muestra) hecha el 27/12/2026; falta que se apruebe. La voz elegida para la muestra es Kokoro (Apache 2.0) en lugar de Piper, que arrastra la duda de licencia de su voz base.

**Objetivo:** que el juego le cuente al jugador lo que pasa, por pantalla y por oído, como en los clásicos de estrategia.

**Regla:** se toma de Age of Empires II la forma de organizar el sonido, no su contenido. Frases, voces, toques y textos son propios.

La lista de categorías de referencia sale del conocimiento general del género. No encontré un inventario oficial completo.

## 1. Qué hay y qué falta

| Momento | Hoy | Se agrega |
|---|---|---|
| Elegir una unidad | Ruido del oficio y una vocal sin palabras | Frase hablada, tres variantes por tipo |
| Mandar a moverse | Vocal de asentimiento | Frase de respuesta, distinta de la de elegir |
| Mandar a atacar | Un sonido igual para todos | Grito de ataque según la tropa |
| Trabajador con tarea | Sonido del recurso | Frase por tarea: talar, minar, sembrar, juntar, construir, reparar |
| Elegir un edificio | Sonido propio de cada uno | Se conserva; se suman obra en curso, edificio dañado y en llamas |
| Unidad lista | Un sonido | Saludo de la unidad nueva |
| Avanzar de era | Cartel y fanfarria | Ver punto 2 |
| Rival avanza de era | Cartelito | Cartel, toque propio y voz del pregonero |
| Ataque a tu gente | Alarma única | Avisos distintos: aldea, ejército, edificio y Sede, con "tocá para ir" |
| Falta un recurso | Sonido de error sin explicación | Mensaje "Falta metal" y voz |
| Población llena | Cartelito y sonido | Voz |
| Trabajador inactivo | Botón | Aviso suave si pasa un rato |
| Mejora lista | Cartelito y sonido | Nombre de la mejora dicho en voz |
| Camino a la victoria | Cartelitos | Voz y cuenta regresiva hablada |
| Ganar o perder | Música | Frase final de cada facción |

## 2. Pasar de era
1. Al empezar: mensaje "Avanzando a la era Gremios" con una barra visible y un toque corto.
2. Al terminar: cartel grande con fanfarria, voz del pregonero ("¡Comienza la era de los Gremios!") y lo que se desbloquea.
3. Si es el rival: cartel más chico en su color, para saber que hay que apurarse.

## 3. Mensajes en pantalla
Un registro abajo a la izquierda con los últimos cuatro avisos, con color e ícono. Al tocar uno, la cámara va al lugar. Se apagan solos y hay un botón para ver el historial.

## 4. Voces
Frases originales en español rioplatense, con el tono de cada bando. Ejemplos: "¿Qué hace falta?", "Voy saliendo", "¡A la carga!", "Nos atacan la aldea".

| Opción | Cómo suena | Costo |
|---|---|---|
| **A. Voz sintética libre (Piper), generada al compilar** | Clara, pero con poca emoción al gritar | Cero, funciona sin internet, cerca de 2 MB (estimado) |
| B. Voces grabadas por personas | La mejor | Hay que conseguir quién grabe |
| C. Seguir con vocales sin palabras | No dice nada | Ya está |

Recomendada: **A**, con una muestra antes. Voces disponibles según su ficha:

| Voz | Acento | Licencia declarada |
|---|---|---|
| daniela | Argentina, femenina | CC BY-SA 4.0 (pide crédito) |
| davefx | España | CC0 |
| ald | México | Unlicense |
| claude | México | Apache 2.0 |
| sharvard | España, dos hablantes | CC BY 3.0 (pide crédito) |

Por verificar antes de usarlas:
- daniela se ajustó a partir de una voz en inglés (lessac) cuyos datos, según tengo entendido, tienen uso restringido. Las demás pueden tener el mismo origen.
- No escuché ninguna.

## 5. Sonidos que acompañan
- Pasos, cascos, ruedas y agua: ya están.
- Nuevo: cantos de pájaros en el bosque, viento, gallinas y martillos cerca del pueblo, fuego en edificios dañados.
- Toques distintos y reconocibles sin mirar para: ataque, era, rival, victoria cercana.

## 6. Reglas para que no canse
- Una sola voz a la vez; los avisos importantes pisan a las frases de unidades.
- No repetir la misma frase dos veces seguidas.
- El mismo aviso no suena de nuevo por 15 segundos.
- Volúmenes separados para música, efectos y voces, y subtítulos siempre.

## 7. Fases
1. **Muestra:** 20 frases en dos o tres voces y el nuevo aviso de era, para escuchar y elegir. Acá se confirman las licencias.
2. **Avisos:** era, rival, ataques, falta de recursos y registro de mensajes.
3. **Voces:** unidades, tareas y pregonero (unas 220 frases).
4. **Ambiente y mezcla.**
5. Pruebas, instaladores y publicación.

## 8. Cómo se sabe que quedó bien
- Cada momento de la tabla dispara su mensaje y su sonido (prueba automática).
- Ninguna frase se corta ni se pisa.
- El juego sigue funcionando sin internet y el instalador crece menos de 5 MB.
- Aprobación tuya de la muestra: cómo suena no lo puedo medir.

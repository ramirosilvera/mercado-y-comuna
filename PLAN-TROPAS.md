# Plan: manejar las tropas

Estado: fases 1 y 2 hechas en la 2.0.51. Faltan la 3 y la 4.

## Cómo está hoy (leído en el código)

| Qué | Estado |
|---|---|
| Actitudes | Agresiva, Defensiva y Quietos. Un solo botón que muestra la actual y rota al tocarlo: cuesta descubrirlo |
| Orden al suelo (toque o clic derecho) | Las tropas **avanzan peleando**: si cruzan a un rival, frenan a pelear |
| Obedecer sin pelear | Botón «Ir sin pelear», aparte |
| Formaciones | Cuadro, Línea y Suelta, también con un botón que rota |
| Otras órdenes | Patrullar, Escoltar, Refugiar, Frenar, cadena de órdenes, grupos |
| Defender un lugar | No existe como orden: hay que llevarlas y después cambiar la actitud |

## Cómo lo resuelve Age of Empires II

- Cuatro actitudes: agresiva, defensiva, mantener posición y no atacar.
- Órdenes de patrullar, custodiar y seguir, y varias formaciones.
- El clic derecho al suelo mueve; avanzar atacando es una orden aparte (esto último es conocimiento del género, las búsquedas no lo confirmaron).

Fuentes, vistas solo como resumen del buscador y en parte de foros: actitudes
(https://ageofempires.com/news/aoede-update-38862), manual original
(https://archive.org/download/age-of-empires-gold-edition_202006/AgeOfEmpires_GoldEdition.ISO/Manual%2FManual_AOE2.pdf),
formaciones (https://simonsan.github.io/openage-webdocs/sphinx/doc/reverse_engineering/game_mechanics/formations.html).

## Qué vamos a hacer

### Fase 1. Que obedezcan
- Toque o clic derecho al suelo: **van**, sin frenar a pelear. Sirve para retirarse.
- **Atacar avanzando** pasa a ser el botón (hoy es el comportamiento por defecto).
- Tocar a un rival sigue siendo atacar. Al llegar, cada tropa vuelve a actuar según su actitud.

### Fase 2. Actitudes a la vista
- Las cuatro, juntas, con la elegida marcada: Agresiva, Defensiva, Mantener posición y No atacar (nueva).
- Cartel corto que explica cada una, y la lista en Controles.
- En Opciones, con qué actitud nacen las tropas.

### Fase 3. Defender un lugar
- Orden **Defender acá**: van en formación, quedan en defensiva y vuelven a su puesto después de pelear.
- Con las tropas elegidas se ve el círculo que cuidan.

### Fase 4. Guiarlas mejor
- Marcas en el suelo que muestran dónde va a quedar cada una.
- Botón de retirada: a la Sede, sin pelear.
- Que el aviso de ataque permita elegir las tropas cercanas.

## Cómo se comprueba
- Pruebas del motor: cada actitud, retirada con rivales al lado, volver al puesto, partidas guardadas viejas.
- Dedo y mouse simulados en dos teléfonos y PC; tutorial y campaña.
- Equilibrio entre bandos (el bot da sus órdenes aparte, no debería cambiar).
- Sin comprobar: teléfono y mouse reales.

## Orden
1 y 2, publicar y probar; después 3 y 4.

# Plan: voces por unidad

Estado: muestra de la fase 0 hecha (28/12/2026), a la espera de que el usuario la escuche. El juego no cambió.

Muestra: `data/voces-tropas.json`, generada con `tools/voces.py <kokoro> tropas <salida>`. El reconocedor entendió las 70 grabaciones (56 frases, más el Tirador repetido con voz de mujer). Tono medido por tropa: Lancero 113–120 Hz, Milicia 128–132, Jinete 148–150, Tirador 155–157 (hombre) o 186–188 (mujer). Recomendación: Tirador con voz de mujer, porque con voz de hombre queda pegado al Jinete.

## Cómo está hoy

- Las 21 unidades tienen frases comunes y un timbre propio por oficio.
- En una partida, el Trabajador habla con la voz de su facción.
- Milicia, Lancero, Tirador y Jinete usan tres de cada cuatro veces las frases de **tropa** de la facción: las cuatro suenan igual entre sí.
- Explorador, Sanitario, Maestro, Ariete, Artillería, Caravana y la tropa propia no cambian según la facción (la tropa propia ya es exclusiva).
- Las tropas básicas cambian de nombre con las eras (el Lancero termina como Granadero), pero siguen diciendo "La lanza está lista".

## Objetivo

Que al oír una unidad se sepa **qué es** (por el timbre y el ritmo) y **de quién es** (por lo que dice).

## Fases

### 0. Muestra para escuchar
Dos facciones, una por bando (Mano Invisible y Conciencia de Clase), con las cuatro tropas básicas: 56 frases. No se sigue sin el visto bueno, porque nadie escuchó todavía las voces actuales.

### 1. Cuatro tropas básicas por facción
- 4 tropas × 10 facciones × 7 frases (3 al elegir, 2 al mover, 2 al atacar) = **280 frases**.
- Timbre: el del oficio, con un matiz de la facción (ritmo y una parte chica de su mezcla).
- Las comunistas conservan el coro en una frase de ataque por tropa.
- Mismo trato para los dos bandos: igual cantidad y largo parecido.
- Peso estimado: unos 230 KB más por facción (hoy unos 400 KB). Se sigue cargando solo la propia.

### 2. Nombres según la era
Frases que valgan en las cuatro eras (sin nombrar lanza, honda o caballo cuando el arma cambia), o una variante para las dos últimas eras. Recomendación: la primera, que no agrega archivos.

### 3. Apoyo y máquinas (opcional)
Explorador, Sanitario, Maestro, Ariete, Artillería y Caravana: una frase propia de la facción al elegir (6 × 10 = 60).

### 4. Comprobación
- Prueba automática: cada tropa de cada facción tiene sus frases, sin repetidas y con la misma cantidad por bando.
- Reconocedor de voz sobre todo lo nuevo, y sobre las 12 frases de los sucesos, que nunca se pasaron.
- Partida en teléfono simulado eligiendo cada tropa.

## Límite
La herramienta libre que usamos tiene tres voces base en español. La diferencia entre unidades se va a notar más en las palabras, el ritmo y el tono que en la identidad de la voz.

## Ejemplos (Lancero)
| Facción | Al elegir | Al atacar |
|---|---|---|
| Mano Invisible | "Firme, mientras rinda." | "¡De acá no me corren!" |
| Conciencia de Clase | "Acá, pegaditos." | "¡No pasa ninguno!" |

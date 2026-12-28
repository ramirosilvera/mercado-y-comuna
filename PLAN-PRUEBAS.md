# Plan de prueba, segunda versión: revisión integral como usuario

Estado: propuesto, sin ejecutar.

Objetivo: encontrar lo que se rompe o confunde a una persona de verdad, desde que ve el enlace hasta que termina una campaña. La primera versión de este plan es anterior a las campañas, las diez facciones y las escenas.

## Lo que las pruebas de hoy no cubren

- **Actualizar** encima de una versión instalada: en Android siempre se instaló en un emulador limpio.
- **Campañas:** un bot completa cada capítulo en las pruebas del motor, pero los recorridos de pantalla fuerzan el final. Nadie las jugó a mano.
- **Escenas:** se probaron en Chromium; los recorridos de teléfono las saltean.
- **Sellos del rey:** sin ninguna prueba de pantalla.
- **En cadena, Explorar, pensadores, ovejas, palabras mágicas, logros y provocaciones:** solo en Chromium.
- **Resultados:** `RESULTADOS-PRUEBAS.md` quedó viejo.

## Cuatro personas que probar

| Quién | Qué le importa |
|---|---|
| Nunca jugó estrategia | Entender qué hacer sin ayuda externa |
| Fan de la estrategia clásica | Controles, ritmo, detalles |
| Docente o estudiante | Que la idea se entienda y que el dato sea cierto |
| Llega desde WhatsApp con el celular | Bajar, instalar y jugar en pocos minutos |

## Fases

| Fase | Qué se hace | Pasa si |
|---|---|---|
| 0. Cerrar la versión en curso | Compilación, descargas y recorridos de Android y iPhone | Todo verde o con causa conocida |
| 1. Llegar, instalar y actualizar | Página → descarga → instalar → abrir. Después, actualizar desde la versión anterior en web, Android, Windows y Linux | Siguen la partida guardada, la campaña y los logros |
| 2. Primera vez | Tutorial y una partida en Fácil haciendo solo lo que la pantalla sugiere | Primera tropa antes del minuto 5, sin quedarse sin saber qué hacer |
| 3. Campañas completas | Los 12 capítulos sin forzar el final, con un jugador lento (pocas órdenes por minuto) y toques reales en decisiones y botones. Las 28 escenas, también en Android y iPhone | Los 12 se pueden ganar, duran entre 8 y 25 minutos y ninguno se traba |
| 4. Partida libre | Arrancar las 10 facciones en los 13 mapas; una partida entera con cada facción; cada forma de ganar; sellos, sucesos y el resto de las funciones | Sin errores, sin partidas sin final |
| 5. Aguante y pantallas | Cuatro tamaños (teléfono chico, grande, tableta y PC), girar, salir y volver, partida de 60 minutos y 10 seguidas sin cerrar | Nada cortado ni encimado; la memoria no crece sin parar |
| 6. Sonido, textos y datos | Que cada sonido exista y suene parejo, reconocedor sobre todas las voces, ortografía, y cada dato histórico contra una fuente | Sin frases ininteligibles ni datos sin respaldo |
| 7. Informe y arreglos | Cada hallazgo con pasos, captura, gravedad y estado; se corrige, se publica y se repite lo que falló | Sin problemas de nivel 1 ni 2 abiertos |

Orden: 0, 1 y 3 primero, porque la actualización arriesga el progreso de quien ya juega y las campañas son lo que se promociona.

## Gravedad

| Nivel | Significa | Se arregla |
|---|---|---|
| 1 Bloquea | No se puede seguir o se pierde progreso | Antes de publicar |
| 2 Confunde | Se sigue, pero con esfuerzo | Antes de publicar |
| 3 Molesta | Detalle visible | Si es barato |

## Qué se mira en cada pantalla

1. Se entiende qué está pasando y qué se puede hacer.
2. Cada acción responde al instante.
3. Los botones se pueden tocar y nada se encima ni se corta.
4. Un error se puede deshacer o no cuesta caro.
5. Los textos son cortos y en español claro.
6. No hace falta recordar nada que la pantalla pueda mostrar.

## Lo que estas pruebas no pueden saber

Cómo se sienten los dedos y cuánto anda en un teléfono real, cómo suenan las voces al oído, instalar en Safari, si es divertido y si se aprende. Eso solo sale de personas jugando. Opcional: una hoja de diez minutos para tres personas, una de ellas con iPhone.

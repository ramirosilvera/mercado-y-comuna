# Plan: nitidez, formas de ganar, puntajes, UX y sonido

Todavía no hay nada implementado. Los números marcados «de arranque» se ajustan midiendo.

## 1. Nitidez en iPhone 15 Pro (va primero)
Ese teléfono tiene 3 píxeles por punto. Causas, según el código:
1. El juego dibuja como mucho a 2 y la pantalla estira la imagen 1,5 veces.
2. Si anda a menos de 45 cuadros por segundo baja hasta 1 y no vuelve a subir (`src/iso/gl.ts`, `aliviar`). Con el modo de bajo consumo, iOS limita los cuadros a 30, así que ahí pasa siempre.
3. Los dibujos tienen 128 píxeles por casilla y en ese teléfono se muestran a unos 196.
4. Los retratos de los botones se arman a 112 píxeles.

| Paso | Cambio |
|---|---|
| 1 | Dibujar a 3 píxeles por punto; bajar solo por debajo de 27 cuadros sostenidos, nunca a menos de 2, y volver a subir |
| 2 | Paquete de dibujos en alta (192 por casilla), unidades incluidas, para pantallas densas; el actual queda para teléfonos modestos |
| 3 | Retratos a 168; corregir la versión reducida al alejar |
| 4 | Opciones → Calidad: Automática, Nítida o Fluida |

**Riesgo:** el paquete en alta ocupa unas 2,25 veces más memoria de video. Se mide antes de dejarlo por defecto, sobre todo en la versión web.
**Listo cuando:** capturas a 852×393 a 3× muestran la diferencia, la fluidez no empeora y se confirma en el teléfono.

## 2. Cómo se gana
Hoy todas las facciones ganan igual: destruir la Sede, o a los 40 minutos la Sede con más vida.

Pasa a haber dos caminos:
- **Conquista:** destruir la Sede rival. Sigue para todas.
- **Victoria de las ideas:** cada facción cumple su objetivo. El Mercado gana acumulando; la Comuna, organizando gente.

Al llegar al 100% se levanta su obra final y corre una cuenta de 3 minutos. El rival la frena destruyendo la obra o deshaciendo el objetivo. A los 40 minutos gana el porcentaje más alto.

| Facción | Objetivo (números de arranque) | Cómo lo frena el rival |
|---|---|---|
| Mano Invisible | **La riqueza de las naciones:** producir 12.000 recursos | Atacar sus grupos de trabajo |
| Ventaja Comparativa | **El mercado mundial:** 30 entregas de comercio | Cortar las caravanas |
| Propiedad Privada | **El Valle escriturado:** que tu terreno cubra 30% del mapa | Derribar edificios de los bordes |
| Destrucción Creativa | **El último invento:** última era y todas las mejoras | Destruir Laboratorio y Taller antes de que termine |
| Conciencia de Clase | **La gran asamblea:** 45 personas, sin nadie parado | Bajar su población |
| Revolución Permanente | **En todas partes:** 6 minutos sumados con puestos junto al rival | Derribar los puestos |
| Planificación | **El plan cumplido:** 4 metas logradas | Frustrar la meta en curso |
| Hegemonía | **El sentido común:** sumar 20 unidades rivales | Cazar a sus Maestros |

- Opción al armar la partida: «Solo conquista».
- El bot tiene que perseguir su objetivo y frenar el tuyo. Es la parte más difícil.
- Las partidas guardadas siguen con las reglas viejas.

**Listo cuando:** cada facción gana entre 40% y 60%; al menos un tercio de sus victorias son por su objetivo; la partida típica dura 20 a 30 minutos.

## 3. Tablero de puntajes
- **En la partida:** dos barras arriba, «vos» y «rival», con el porcentaje de su objetivo y los puntos. Al tocarlas se abre el detalle.
- **Rubros:** Economía, Ejército, Tecnología y Pueblo.
- **Al final:** cómo se ganó, tabla por rubro y gráfico en el tiempo. También al mirar bot contra bot.

**Listo cuando:** quien va arriba a los 15 minutos gana al menos 7 de cada 10 partidas entre bots, y la tabla no tapa botones.

## 4. UX
- Al empezar, una ficha con tu objetivo y el del rival.
- Aviso cuando alguien llega a 75% y cuando arranca la cuenta, con botón «Ir a verlo».
- Cada ficha de facción explica cómo gana; un paso nuevo en el tutorial.
- Márgenes para la isla de la cámara del iPhone, botones de 48 como mínimo y menos cosas tapando el mapa.

**Listo cuando:** en capturas de 852×393 nada se superpone y se puede saber quién va ganando sin abrir menús.

## 5. Sonido con instrumentos reales grabados
Fuentes CC0 (licencia leída en sus repositorios): [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), orquesta, y [VCSL](https://github.com/sgossner/VCSL), instrumentos varios y percusión. Falta ver qué instrumentos trae cada una; si no hay laúd, se reemplaza por otra cuerda.

1. **Muestra:** un tema con instrumentos grabados, para aprobar antes de hacer todo.
2. **Grabaciones:** solo las notas necesarias, comprimidas, sin pasar de unos 10 MB; todo sigue funcionando sin internet.
3. **Música propia más elaborada:** formas largas, contracanto, variaciones; música distinta al arrancar, prosperar, ver al rival, pelear, ir ganando, ir perdiendo y en la cuenta final.
4. **Efectos:** varias variantes, izquierda y derecha, más bajos si están lejos. Grabados cuando haya una fuente CC0 verificada; el resto, sintetizado.

**Listo cuando:** aprobaste la muestra, cada situación tiene su música, no satura y no suma más de 1 ms por cuadro.

## Orden
1. Nitidez → publicar.
2. Formas de ganar, puntajes y UX → publicar.
3. Muestra de sonido → aprobación.
4. Sonido completo → publicar.

Cada entrega cierra con pruebas, commit, `PROGRESO.md`, recorridos y descargas verificadas.

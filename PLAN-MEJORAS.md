# Plan: puntajes, sonido y nitidez

Todavía no hay nada implementado. Las causas de abajo salen de leer el código; falta confirmarlas en un aparato.

## 1. Gráficos borrosos (va primero)

### Causas probables, de mayor a menor
1. **El juego se baja la resolución solo** (`src/iso/gl.ts`, `aliviar`): si anda a menos de 45 cuadros por segundo reduce la nitidez hasta 1 punto por punto y **no la vuelve a subir**. En las pruebas se midió entre 12 y 24, así que en un teléfono lento o a medio cargar queda así.
2. **Tope de 2 píxeles por punto.** Muchos teléfonos tienen entre 2,6 y 3,5: la imagen entera se estira.
3. **Dibujos de 128 píxeles por casilla.** Con el zoom al máximo se estiran hasta 2,7 veces.
4. **Con el zoom alejado** puede elegirse una versión a media resolución (64 píxeles) y estirarse.

### Qué se hace
| Paso | Cambio |
|---|---|
| 1 | Bajar la nitidez solo por debajo de 28 cuadros sostenidos, nunca a menos de 1,5, y recuperarla cuando mejora |
| 2 | Opciones → Calidad: Automática, Nítida o Fluida |
| 3 | Permitir hasta 3 píxeles por punto en «Nítida» |
| 4 | Corregir la elección de la versión reducida al alejar |
| 5 | Redibujar edificios y naturaleza a 192 (son pocos cuadros) y bajar el zoom máximo; las unidades, a 192 solo si la memoria alcanza |

**Se da por hecho cuando:** capturas antes y después, a 2,625 píxeles por punto, muestran la diferencia; los cuadros por segundo no bajan y la memoria de video se mide antes y después.

## 2. Tablero de puntajes

- **En la partida:** tabla chica arriba a la derecha, ordenada, con color, facción y puntos de cada bando. Al tocarla se abre el detalle. Se puede ocultar. También al mirar bot contra bot.
- **Cuatro rubros:** Economía (recursos juntados), Ejército (valor de lo que derrotaste y de lo que tenés vivo), Tecnología (mejoras y eras) y Pueblo (edificios y población).
- **Al final:** la tabla por rubro y el gráfico de puntaje a lo largo del tiempo (hoy el gráfico muestra recursos juntados).
- Muestra solo números del rival, no dónde está.
- No cambia las reglas. Las partidas guardadas siguen cargando.

**Se da por hecho cuando:** en partidas entre bots, quien va arriba a los 15 minutos gana al menos 7 de cada 10; los pesos se ajustan hasta lograrlo. La tabla no tapa botones en 667×375.

## 3. Sonido y música

Hoy todo se sintetiza con osciladores simples y cada tema es una melodía, un acompañamiento, un bajo y percusión. Por eso suena plano.

### Fase de muestra (antes de rehacer todo)
Una página con botones para escuchar el mismo tema de dos maneras:
- **A:** instrumentos sintetizados mejores (cuerda pulsada modelada, conjunto de cuerdas, vientos, reverberación y estéreo).
- **B:** notas grabadas de instrumentos reales con licencia libre (CC0, a verificar al bajarlas). Suma varios MB.

Se elige escuchando. Yo puedo medir la señal pero no oírla.

### Fase completa
| Parte | Qué cambia |
|---|---|
| Composición | Formas más largas, contracanto, variaciones y remates; la música es propia |
| Situaciones | Arranque, prosperidad, rival a la vista, batalla, ganando, perdiendo (según el puntaje), últimos minutos, victoria y derrota |
| Transiciones | Cambian al final de la frase, con un enlace, sin cortes |
| Efectos | 3 o 4 variantes de cada uno, para que no se repitan; suenan a izquierda o derecha y más bajo si están lejos |
| Mezcla | La música baja cuando hay un aviso; tope de sonidos a la vez |

**Se da por hecho cuando:** aprobaste la muestra; cada situación tiene su música en las pruebas; no satura; el costo de procesador por cuadro no sube más de 1 ms.

## Orden
1. Nitidez → publicar.
2. Puntajes → publicar.
3. Muestra de sonido → la escuchás y elegís.
4. Sonido completo → publicar y correr recorridos y descargas.

Cada entrega cierra con pruebas, commit y `PROGRESO.md`.

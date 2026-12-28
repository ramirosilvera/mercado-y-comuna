# Plan: controles y comodidad al estilo de los clásicos del género

Referencia de comportamiento: Age of Empires II. Se toman ideas de manejo; textos, dibujos y sonidos siguen siendo propios.

## Lo que ya está
Clic derecho (o toque) según lo que hay debajo: atacar, juntar, construir o reparar, curar. Clic derecho además entrega la carga y refugia.
Recuadro, doble clic para todos los del mismo tipo, grupos 1 a 9, órdenes en cadena, punto de reunión, patrulla, actitudes, formaciones,
trabajador inactivo, todo el ejército, ir a la Sede, ir al último aviso, minimapa con órdenes, rueda y botón del medio.

## Lo que falta (visto en el código, sin probar todavía en un aparato)

### Fase 1. Moverse con el mouse (PC y navegador) (hecha en la 2.0.49)
- Desplazamiento por los bordes: hoy viene apagado fuera de la app de escritorio. Encenderlo siempre que haya mouse.
- Ensanchar la franja (hoy 3 puntos), acelerar según cuánto se acerque al borde y no cortarlo sobre los paneles.
- Botón de pantalla completa también en el navegador (sin él el puntero se escapa de la ventana).
- Ajuste de velocidad en Opciones. Arrastrar con el botón del medio ya funciona y queda.

### Fase 2. El toque hace lo obvio (celular) (hecha en la 2.0.49)
Hoy, con gente elegida, tocar un edificio propio solo lo elige: entregar la carga y refugiar existen nada más que con clic derecho.

| Elegís | Tocás | Pasa |
|---|---|---|
| Trabajador con carga | Depósito o Sede | Deja la carga y sigue |
| Trabajador | Obra o edificio dañado | Construye o repara (ya está) |
| Trabajador | Granja | La trabaja (hoy solo con uno elegido) |
| Trabajador o tropa | Sede o Torre, con rival cerca | Se refugia |
| Trabajador o tropa | Sede o Torre, sin peligro | Elige el edificio, como hoy |

- Segundo toque sobre el mismo edificio: lo elige. Si está dañado y con el rival encima: refugiarse, después reparar, después elegirlo.
- Vale lo que decía el cartelito al apoyar el dedo, aunque cambie algo antes de soltar.
- Debajo del dedo, un ícono dice qué va a pasar antes de soltar (lo que en PC muestra el puntero).

### Fase 3. Mandar unidades a unidades (hecha en la 2.0.50)
- Clic derecho (o mantener el toque) sobre una unidad propia: escoltarla o seguirla. Es la única orden nueva del motor.
- Sanitario sobre herido: curar (ya está). Trabajador sobre máquina dañada: no se hizo, porque hoy no se reparan y sumarlo cambia el equilibrio.
- Puntero del mouse con dibujo propio para cada acción: atacar, convencer, curar, escoltar, talar, picar, juntar, construir, dejar la carga, refugiarse, reunión, patrulla, ir y golpe.

### Fase 4. Atajos de veterano (hecha en la 2.0.50)
- Ctrl + clic: todos los del tipo en pantalla.
- Teclas J, K, L y U: siguiente Cuartel, Taller, Mercado y Fundición.
- Bandera visible del punto de reunión con el edificio elegido: ya estaba.
- Una pantalla «Controles» en Opciones con todo esto, para PC y para celular.

## Cómo se comprueba
- `node tools/controles.mjs`: la tabla de la fase 2 con dedo en dos teléfonos, y los bordes con mouse.
- Pruebas del motor para la orden nueva y para que las partidas guardadas sigan cargando.
- En navegador, con mouse de verdad: bordes, clic derecho y atajos; con dedo simulado: la tabla de la fase 2, fila por fila, y que no haya refugios sin querer.
- Recorridos en Android e iPhone simulados. Equilibrio entre bandos sin cambios fuera del margen.
- Sin comprobar: un teléfono y un mouse reales.

## Orden
1 y 2 primero (se notan en cada partida y no tocan el equilibrio), publicar, y después 3 y 4.

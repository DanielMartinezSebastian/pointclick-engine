# El editor

Hay uno solo, y va encima del juego mientras se juega. El antiguo editor de escenas de `/editor` (fase 21) se quitó el 1-1-2027: todo lo que colocaba se coloca ahora con este.

| Dónde | Qué se edita |
|---|---|
| `/editor` | Una aventura nueva, desde una sala vacía. Se queda en el navegador y se descarga en un ZIP |
| `/demos/last-light?editor` | «La última luz» |
| `/adventure?editor` | La aventura de Backlog Town |
| `http://localhost:5173/?editor` | Un juego de `npm create pointclick-game`: guarda en sus archivos |

Con `npm run dev`, **Ctrl+S** guarda en el proyecto. En la web publicada, lo hecho se queda en el navegador.

## Hacer una aventura

1. **Sala** (`Mayús+E`): se arrastra lo que se quiera mover; las esquinas cambian el tamaño; los puntos huecos del suelo añaden esquinas. «Añadir» trae cosas que se tocan, personajes, salidas, objetos, luces, muros y zonas.
2. **Historia** (doble clic sobre algo): qué pasa al usarlo, mirarlo o hablarle, y al usar un objeto con ello. Cada caso tiene su condición («solo si…») y sus pasos, en orden.
3. **Diálogos**: frases, quién las dice, respuestas y adónde lleva cada una.
4. **Objetos**: lo que se lleva, su imagen y lo que pasa con ello.
5. **Comprobar**: salas a las que nadie llega, objetos que nadie da, textos que faltan.
6. **Reproducir** y **Solo el juego** (`Mayús+Tab`): se juega sin salir.

Lo que no tiene un control propio está en **Contenido**: cualquier valor del juego, por su ruta.

## El botón derecho

| Sobre… | Hace |
|---|---|
| Algo de la sala (`Mayús+E`), o su fila en la lista | Abre su menú: qué pasa con ello, duplicar, quitar, y elegir lo que hay debajo |
| Un hueco de la sala | Añade algo en ese punto |
| Una esquina del suelo, de una zona o de un recorte | La quita |
| Una pieza, o su fila en la lista | Abre su menú: editar su dibujo, duplicar, agrupar, delante o detrás, bloquear… |
| El dibujo, pintando | Pinta con el segundo color; con la goma, recupera lo de debajo; con el cuentagotas, coge el segundo color |
| El dibujo, seleccionando | Copiar, cortar, rellenar, voltear… |
| El juego, sin editar | Lo que haga el juego |

## Los paneles

- **Tamaño**: se arrastra el borde de cada lateral, la línea entre sus dos mitades o cualquier borde de una ventana suelta. Dos clics, el tamaño de siempre. Con el teclado, el borde enfocado se mueve con las flechas.
- **Si algo no cabe**: la etiqueta pasa encima de su control, los botones van uno debajo de otro y las pestañas ocupan otra fila. Un nombre largo se acorta con «…» y se lee entero al dejar el ratón encima.
- **Letra** y «Paneles como al principio», en **Ventanas**.

## Qué se guarda dónde

- `public/…/studio/`: lo que carga el juego: `game.json`, `art/` (piezas dibujadas) y `files/` (fondos, iconos y sonidos traídos).
- `studio/`: lo necesario para seguir otro día.
- El código no se toca: `withWork` pone lo hecho encima del contenido.

Los agentes de IA tienen las mismas órdenes en `window.__editor`: [guía](../guide/12-ai-agents.md). Detalle: [README de engine-studio](../../packages/engine-studio/README.md) y [plan](../handoff/editor-plan.md).

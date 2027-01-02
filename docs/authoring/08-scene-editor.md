# El editor

Hay uno solo, y va encima del juego mientras se juega. El antiguo editor de escenas de `/editor` (fase 21) se quitó el 1-1-2027: todo lo que colocaba se coloca ahora con este.

| Dónde | Qué se edita |
|---|---|
| `/editor` | Una aventura nueva, desde una sala vacía. Se queda en el navegador y se descarga en un ZIP |
| `/demos/last-light?editor` | «La última luz» |
| `/adventure?editor` | La aventura de Backlog Town |
| `/lab/stage-3d?editor` | Un muelle con volumen, con el decorado hecho con código |
| `http://localhost:5173/?editor` | Un juego de `npm create pointclick-game`: guarda en sus archivos |

Con `npm run dev`, **Ctrl+S** guarda en el proyecto. En la web publicada, lo hecho se queda en el navegador.

## Hacer una aventura

1. **Sala** (`Mayús+E`): se arrastra lo que se quiera mover; las esquinas cambian el tamaño; los puntos huecos del suelo añaden esquinas. «Añadir» trae cosas que se tocan, personajes, salidas, objetos, luces, muros y zonas.
2. **Historia** (doble clic sobre algo): qué pasa al usarlo, mirarlo o hablarle, y al usar un objeto con ello. Cada caso tiene su condición («solo si…») y sus pasos, en orden.
3. **Diálogos**: frases, quién las dice, respuestas y adónde lleva cada una.
4. **Objetos**: lo que se lleva, su imagen y lo que pasa con ello.
5. **Comprobar**: salas y sitios a los que no se llega, objetos que nadie da, textos que faltan, modelos que se atraviesan o que tapan al personaje.
6. **Reproducir** y **Solo el juego** (`Mayús+Tab`): se juega sin salir.

Lo que no tiene un control propio está en **Contenido**: cualquier valor del juego, por su ruta.

## La vista 3D

`Mayús+D`, o «Ver en 3D» en el panel **Sala**. Vale para cualquier sala: una pintada se ve con su suelo, su pared y cada capa a su profundidad.

| Para… | Se hace |
|---|---|
| Girar la escena | Arrastrar el fondo con el botón central, desde cualquier vista (pasa a «Libre»); en «Libre», también con el izquierdo |
| Girar algo | Botón central encima: a los lados gira, arriba y abajo se inclina; con `Mayús`, como una rueda |
| Moverse, acercarse | El botón derecho, o `Mayús` y el central sobre el fondo; la rueda |
| Libre, planta, frente, lado, cámara del juego | `5`, `7`, `1`, `3`, `0` |
| Mover, girar, cambiar el tamaño | `W`, `E`, `R` y las flechas de lo elegido. Con el teclado, las flechas; con `Alt`, arriba y abajo |
| Ir de cuarto en cuarto y de 15 en 15 grados | `X` |
| Encuadrar lo elegido | `F` |
| Cambiar la forma del suelo, de una zona o de lo que cierra un modelo | Arrastrar sus esquinas; con el botón derecho se quitan |
| Elegir lo que hay debajo | `Alt` y clic |

Abajo a la derecha se ve siempre lo que verá quien juegue. En una sala pintada, cambiar la profundidad de una capa no la mueve en el dibujo: solo decide qué tapa.

**Una sala 3D** se hace con «Nueva sala 3D»: trae suelo, pared, una lámpara y una cámara en perspectiva. Con el botón derecho se añaden modelos (GLB, GLTF, FBX, OBJ, DAE, STL, PLY, 3MF, USDZ o VOX, también arrastrados) y
formas sencillas para montarla antes de tener los modelos: caja, cilindro, rampa y escalera. Cada modelo cierra el paso por donde ocupa y se puede marcar para subir encima. Para la cámara, se busca el encuadre en «Libre» y se pulsa «Poner aquí la cámara del juego».

Con «Que se pueda tocar», lo que se toca va con su modelo (`model` en el hotspot): se mueven, giran, agrandan, duplican y quitan juntos, y quien va a usarlo sigue yendo a su lado. Si se mueve solo lo que se toca, el modelo se queda donde está. Para unir o soltar algo que ya estaba hecho: «Va con el modelo». Si el modelo pasa a ser un personaje, se queda con lo que pasaba al tocarlo.

El decorado que un juego dibuja con código se ve, pero no se puede mover: el editor solo mueve lo que está en el contenido.

## Mesas de trabajo

Arriba, una pestaña por trabajo: **Escena**, **Dibujo**, **Luz**, **Historia**, **Probar** y **Todo** (`Alt+1`…`Alt+6`). Cada una tiene sus paneles y sus menús, y recuerda cómo se dejó. A su lado, las salas con su miniatura. Son datos: `engine-studio/src/editor/tables.ts`. Pedir un panel que está en otra mesa (`windows.story`) lleva a ella.

**Dibujo** es el único sitio donde se pinta. A la izquierda, lo que se puede dibujar en la sala, también lo que trae el juego; en el centro, en grande y con la sala detrás o sin ella; a la derecha, color y capas; abajo, los fotogramas. «Nuevo sprite» empieza en blanco. Por orden: `table.<mesa>`, `draw.new`, `draw.open { id | path }`, `draw.paper`, `frames.empty`.

## Encontrar algo

`Ctrl+K` busca cualquier orden, sala o panel por su nombre. `F1` abre la ayuda: cómo se hace cada cosa, con botones que la hacen, y todas las teclas. Los temas están en `engine-studio/src/editor/help.ts`, y nombran las órdenes por su `id`: una prueba avisa si alguna deja de existir. La guía pública, en inglés, es [/docs/editor](../guide/14-editor.md).

## Colocar, girar y encajar

El **botón central** gira lo que haya debajo, en la sala y en la vista 3D: a los lados da la vuelta, arriba y abajo se inclina, y con `Mayús` se tumba. Una pieza o un modelo elegidos tienen además un botón ↻ para girarlos y una esquina para el tamaño.

- «Encoger al alejar» cambia el tamaño al mover algo por el suelo, tanto como cambiaría un personaje.
- **Vista previa** (`Mayús+Q`): una ventana con el juego tal como se verá. Se mueve, se agranda o se deja a un lado. La rueda acerca, al arrastrar se recorre, y los botones encuadran lo elegido o la ponen a pantalla completa. Se puede mirar en grises, en un espejo o entornando los ojos para juzgar si algo encaja. No lleva los menús ni el filtro de pantalla del juego.

También se gira con la coma y el punto (15°), en su menú del botón derecho, o con el número exacto: «Giro» en el panel **Pieza**, o «Giro (x, y, z)» en **Sala**. Por orden, `edit.turn`.

## ¿Se puede terminar?

En **Comprobar**, «Jugarla hasta el final». El editor la juega solo y prueba todo lo que se puede hacer desde cada momento. Va aparte: la partida que está en marcha no cambia.

- **«Se acaba cuando»** dice cuál es el final: llegar a una sala, conseguir un objeto, un aviso (`emit`) o algo que ha pasado (una bandera). Si alguno se llama como un final (`the-end`, `game.over`…), sale elegido.
- **El camino más corto**, paso a paso. Al pulsar un paso, la partida va a ese momento. Dentro de una conversación no se puede.
- **Sin salida**: después de qué ya no se puede terminar. Por ejemplo, perder la única llave.
- **Se queda colgado**: guiones que esperan algo que no llega. Y las salas y los objetos que nadie ve.

No ejecuta el código propio del juego (`call`): si lo hay, lo avisa. Tampoco mira si se llega andando; eso lo hace el resto de «Comprobar». Por orden: `game.ends`, `game.explore` y `game.step`. Desde la terminal o en las pruebas, `explore`.

## Los personajes 3D

Panel **Personajes**, «Traer un personaje 3D»: un modelo con esqueleto, en cualquiera de los formatos de arriba. Si cada movimiento viene en su archivo (Mixamo), se eligen todos a la vez; más adelante, «Añadir movimientos de otros archivos». Han de tener el mismo esqueleto.

- El editor adivina por el nombre cuál es estar quieto, andar y hablar. Se ven de cerca en la ventana y se cambian ahí.
- También lee de sus pies hacia dónde mira y lo que avanza en cada paso. Si se equivoca: «Girarlo 90°» y «Paso».
- «Es quien se maneja» lo pone en lugar del personaje del juego. «Ponerlo en la sala» lo deja para hablar con él.
- **Gestos para la historia**: los movimientos que se añadan ahí salen por su nombre en el paso «Animar». El guion espera lo que duran.
- Un modelo que ya está en una sala pasa a ser alguien con «Que sea un personaje».

Valen también en una sala pintada: se ordenan con las capas por su línea de suelo, les da la luz de la sala y su sombra cae por donde se anda. Escrito es esto ([ADR-0030](../decisions/0030-characters-as-content.md)):

```ts
characters: [{ id: "robot", src: "/models/robot.glb", turn: 90, pace: 0.8, clips: { idle: "Idle", walk: "Walking" }, actions: { wave: { clip: "Wave", seconds: 1.5 } }, lead: true }],
```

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

- `public/…/studio/`: lo que carga el juego: `game.json`, `art/` (piezas dibujadas) y `files/` (fondos, iconos, sonidos y modelos traídos).
- `studio/`: lo necesario para seguir otro día.
- El código no se toca: `withWork` pone lo hecho encima del contenido.

Los agentes de IA tienen las mismas órdenes en `window.__editor`: [guía](../guide/12-ai-agents.md). Detalle: [README de engine-studio](../../packages/engine-studio/README.md) y [plan](../handoff/editor-plan.md).

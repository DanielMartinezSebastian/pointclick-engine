# Mesas de trabajo: propuesta para el editor y el taller de sprites

2-1-2027. **Aceptada por el owner; hechos los pasos 1 y 2.** La pidió él: pintar no tiene su sitio, el taller de sprites no se entiende y cambiar de sala cuesta.

## Qué pasa hoy

| | |
|---|---|
| Todo está siempre a la vista | 19 paneles y unas 200 órdenes, las mismas para pintar un barril que para escribir un diálogo |
| Se pinta en una ventanita | El panel «Asset», de 280 px, al lado de la sala. No se ve bien ni queda claro qué se está cambiando |
| Retocar algo del juego son seis pasos | Capas → abrirlo como pieza → Asset → soltar el panel → agrandarlo → coger el lápiz |
| Algunas imágenes no se pueden abrir | Los personajes 2D y los iconos de los objetos. Los fondos, solo cambiándolos enteros |
| El taller de sprites es un conversor | Nació para pasar de 3D a píxeles. No tiene «nuevo sprite», y el original ocupa media pantalla aunque no haga falta |

## La idea

Un editor con **mesas**, como los espacios de Photoshop o Blender. Cada mesa tiene su vista en el centro y solo las herramientas de ese trabajo. Se cambia con una pestaña, arriba. La partida, la sala y lo elegido se mantienen al pasar de una a otra.

| Mesa | Para | En el centro | Alrededor |
|---|---|---|---|
| **Escena** | Componer: colocar, encajar, ordenar | La sala, en juego o en 3D | Lo que hay en ella; lo elegido |
| **Dibujo** | Retocar, pintar, animar | La imagen, en grande | Herramientas, color, capas; abajo, los fotogramas |
| **Luz** | Iluminar | La sala, con sus luces | Luces y atmósfera; ver solo la luz, o sin ella |
| **Historia** | Qué pasa, conversaciones, objetos | Mapa de salas, o el diálogo | Lo que hay en la sala; la partida, pequeña |
| **Probar** | Jugar y comprobar | El juego limpio | Momentos, banderas, avisos, «¿se puede terminar?», rendimiento |

Siempre a mano, en todas: la tira de salas con miniaturas, el cajón de imágenes, la vista previa, `Ctrl+K` y deshacer.

### La mesa de dibujo

- **Siempre dice qué se cambia**: «Barril · se usa en 2 sitios». Y de dónde se ha venido, para volver con `Esc`.
- **El fondo se elige**: cuadros, un color liso, la sala atenuada o la sala tal cual, en su sitio y a su tamaño.
- **Las herramientas de píxel solo están aquí.** El panel «Asset» y el menú «Dibujo» desaparecen de las demás mesas.
- **Abajo, los fotogramas**: animaciones, duración, papel cebolla y reproducir. Se puede esconder si solo hay uno.
- **Nuevo sprite**: en blanco, desde una imagen, desde un modelo 3D o copiando otro.
- Es **un solo componente** para el editor y el taller. Hoy están duplicados y se pulen dos veces.

### Cómo se entra

Doble clic en algo lo abre en su mesa: una imagen, en Dibujo; una luz, en Luz; un personaje o una cosa que se toca, en Historia. Si hay varias posibles, el menú del botón derecho las ofrece todas.

### El taller de sprites

Abre con una pregunta, «¿Qué quieres hacer?», y cuatro caminos: **sprite nuevo**, **retocar uno**, **convertir un modelo 3D** y **montar un escenario**. Cada uno lleva a su mesa: Modelo, Dibujo, Escenario o Exportar. La mesa Modelo es lo que hoy se ve al entrar, con los estilos dentro y no sobre todo lo demás.

## Lo que hace falta por debajo

- **Poder abrir cualquier imagen del juego.** El trabajo guardado (`game.json`) llevará una lista de imágenes cambiadas: dirección de antes → archivo nuevo. El renderer las cambia al cargar. Así valen también las que están en código, como las hojas de un personaje 2D, y el original no se toca.
- **Un catálogo** de las imágenes que usa el juego y dónde. Sale del contenido y de los personajes del visor (`collectImageUrls` ya hace una parte).
- **Una mesa es un dato**: su nombre, sus paneles y sitios, sus menús y su vista (`Workspace` ya guarda la disposición por nombre). Cada una recuerda la suya.
- Las órdenes no cambian de nombre: los agentes siguen igual, y `observe` dice en qué mesa se está. `workspace.open { id }`.

## Orden

1. **Hecho. Mesas y salas.** Pestañas, tira de salas, y cada panel y menú en su mesa. Se nota desde el primer día y no cambia lo que ya funciona.
2. **Hecho. Mesa de dibujo**, para las piezas del editor, con fondo a elegir y fotogramas abajo. Y «nuevo sprite».
3. **Cualquier imagen del juego**: el cajón, el catálogo y las imágenes cambiadas.
4. **Taller de sprites** nuevo, con esa misma mesa y su pantalla de entrada.
5. **Luz** e **Historia** con sus vistas propias: ver solo la luz, y el mapa de salas.

Con cada paso, su prueba de navegador, la ayuda (`F1`) y `/docs/editor`.

## Lo que decidió el owner (2-1-2027)

1. **Una imagen que se usa en varios sitios**: al pintarla, ¿cambia en todos? **Sí, avisando**, con un botón «Solo aquí» que hace una copia. Entra con el paso 3: hoy una imagen del juego se abre como pieza de su sala.
2. **El taller de sprites**: ¿página aparte, o una parte del editor? **Aparte**: es una herramienta especializada en crear pixel art. Con la misma mesa de dibujo.
3. **Por dónde empezar**. **1 y 2 seguidos**, y probarlo antes de seguir.

## Riesgos

| | |
|---|---|
| Que lo de siempre ya no esté donde estaba | `Ctrl+K` lo encuentra y lleva a su mesa. Y una mesa «Todo», como hoy, hasta que nadie la eche en falta |
| Cambiar la imagen de un juego ajeno | Solo en `game.json`. Quitar el cambio devuelve la de antes |
| Rehacer Aseprite entero | Sigue sin ser el objetivo: retocar, corregir y animar cosas pequeñas. El `.aseprite` va y viene |

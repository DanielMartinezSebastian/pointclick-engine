# Estudio: portar *Flight of the Amazon Queen* (27-12-2026)

Datos y herramientas, fuera de git, en `C:/COMPARTIDO/queen-ref-local/`: `dl/` (ediciones oficiales de scummvm.org, con
su SHA-256 comprobado), `src/` (motor `queen` de ScummVM, como referencia) y `tools/` (`queen.mjs` lee los datos;
`survey.mjs` y `more.mjs` sacan estas cifras). `node C:/COMPARTIDO/queen-ref-local/tools/survey.mjs` pinta `salas.png`.

## Licencia

La misma que BASS: distribuir gratis con su `readme` y su copyright, y avisar de que es una versión modificada. Contenido
© John Passfield y Steven Stamatiadis.

## Tamaño, frente a BASS

| | Queen | BASS |
|---|---|---|
| Entradas de sala | 126 (128 imágenes PCX) | 75 |
| Objetos y zonas | 792, de ellos 195 salidas | 539 |
| Inventario | 100 | 45 |
| Órdenes «verbo + objeto» | 866, en una tabla | Guiones compilados |
| Conversaciones / escenas | 73 `.DOG` / 301 `.CUT` | 131 conversaciones |
| Grabaciones y efectos | 6.745 `.SB`, 170 MB sin comprimir | 3.466 voces |

## Comprobado leyendo los datos

- `QUEEN.JAS` se lee entero y la marca de versión (`CEM10`) aparece justo al final: las tablas están bien interpretadas.
- Seis salas pintadas con sus suelos (rectángulos conectados), zonas y salidas, y todo cae en su sitio.
- La lógica son **tablas**: orden → cambia objetos, inventario, suelos y marcas. Encaja con `act`/`cond` sin traducir un
  lenguaje, que fue lo más caro de BASS.

## Lo que hay que resolver

| Riesgo | Detalle |
|---|---|
| **Español** | Hay edición española en CD (ScummVM la reconoce: `CSM10`), pero no está entre las gratuitas. Con las gratuitas: inglés, francés, alemán, italiano y hebreo. Traducir son unas 35.000 palabras. |
| **Verbos** | Panel con abrir, cerrar, mover, dar, usar, coger, hablar y mirar. En BASS eran dos botones: hay que hacer el panel, y pensar su versión de móvil. |
| **Salas anchas** | 15 miden 640 de ancho y se desplazan. `createPixelCamera` sigue a alguien en una ventana, pero aún no se ha probado con una sala mayor que la pantalla. |
| **Escenas `.CUT` y `.DOG`** | Formato propio, con animaciones escritas como texto. Es el traductor que toca escribir. |
| **Lógica en código** | Unas 40 secuencias especiales y casos por sala que no están en los datos. |
| **Iluminación** | Los `.LUM` y `.MSK` oscurecen a los personajes según el suelo que pisan. |
| **Música** | MIDI en `.RL`: se sintetiza, como en BASS. |

## Hecho (27-12-2026)

**La lógica entera** (`apps/web-demo/demo-content/queen/logic/`): las 866 órdenes, los efectos de las 301 escenas y las 73
conversaciones, leídas de los datos por `tools/export-logic.mjs`. Cada orden se ejecuta en el mismo orden que el original, y
lo que cambia se guarda en marcas del motor (`q.*`), así que las partidas guardadas lo traen solo.

**Se puede terminar.** `explorer.ts` juega sin conocer la solución (hace lo que menos ha probado en cada sala). Con 30
semillas, las 30 partidas van del hotel a los créditos por 90 salas, sin atajos, en un segundo cada una. Tres quedan como
prueba fija. De lo escrito en código en el original solo hicieron falta los suelos cerrados y once movimientos especiales;
los demás son animaciones.

**La selva, en el navegador** (`/demos/queen`): ocho salas (J1 a J8) con sus salidas, objetos, personajes, conversaciones,
panel de verbos, inventario y 1.321 grabaciones. `director.ts` convierte cada paso de la lógica en acciones del motor y
también corre sin navegador (`queen.test.ts`). Empieza con el estado de una partida real recién llegada a la selva
(`start.json`). `tools/export-rooms.mjs` saca salas, voces y letra: con otros números de sala, salen otras.

**Las escenas se actúan.** `troupe.ts` mueve las figuras a diez pasos por segundo, como el original: animaciones, bucles,
recorridos, cortes a otra sala y los gestos de cada personaje al hablar. Los fotogramas y las tablas de gestos salen de los
datos (`tools/acting.mjs`). Una prueba representa las escenas de la selva cuyas salas están en la demo, y en ninguna falta
una voz. Con `?test`, `queen.visit(sala)` y `queen.play("C8A.CUT")` en la consola representan una escena suelta.

## Lo que le faltaba al motor

- `depthScale.steps`, `pixelArt.depthScaled` y `pixelArt.walkSpeed`: escala por tramos y paso medido en pantalla.
- `setPoses`: colocar un dibujo a mano en cada instante, también el del jugador, para escenas con animación propia.
- Un `walkTo` de guion que sustituye a otro paseo terminaba antes de llegar, con el aviso atrasado del anterior.

## Pendiente

- La luz de los `.LUM`, efectos y música. Las figuras que el original recorta contra un borde se ven enteras.
- Las escenas con código propio (persecución, zepelín, final) y las cabezas grandes de Faye, Azura y Frank.
- El panel usa la letra del juego, pero no sus dibujos ni los iconos del inventario.
- Dos salidas (al mirador y al río) llevan a salas que la demo aún no trae: se avisa y no se cruza.
- En un móvil en vertical la sala se ve entera y pequeña (falta `createPixelCamera`); no hay teclado ni joystick.
- Guardar partida, y las salas anchas (15 miden 640).

## Orden propuesto

1. ~~Prueba de una sala~~ y 2. ~~órdenes de la tabla~~: hechas.
3. ~~Escenas `.CUT` y gestos al hablar~~: hecho para la selva; el reproductor sirve para las demás.
4. El resto de salas (con las anchas), los iconos y el panel del juego.
5. Luz, sonido, música, guardar, móvil e idiomas.

Qué se subiría al motor con este segundo caso: menús, letra de mapa de bits, panel de verbos y salas que se desplazan.

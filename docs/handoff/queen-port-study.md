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

## Prueba de una sala (hecha, 27-12-2026)

`/demos/queen`: la cascada (`J4`), sacada entera de las tablas con `tools/export-room.mjs`. Se eligió en vez de `C5` porque
exige más: Joe encoge a la mitad al subir por las rocas y hay cascada, pez y escarabajo animados. Joe anda, mira lo que se
pulsa y lo comenta con su voz y la letra original. El contenido son unas 70 líneas; lo demás son datos.

Lo que le faltaba al motor, ya añadido: `depthScale.steps` (escala por tramos), `pixelArt.depthScaled` (el arte de píxel
ignoraba la escala de la sala) y `pixelArt.walkSpeed` (paso medido en pantalla: subir tardaba 17 s, y ahora 5).

Pendiente en ella: las salidas no llevan a otra sala, la luz de `J4.LUM`, el paso con teclado y joystick sigue a velocidad
de mundo, y en un móvil en vertical la sala se ve entera y pequeña (falta `createPixelCamera`).

## Orden propuesto

1. ~~Prueba de una sala~~: hecha.
2. Las órdenes de la tabla a acciones del motor, con un recorrido sin navegador.
3. Traductor de `.DOG` y `.CUT`.
4. Panel de verbos, en ordenador y en móvil.
5. Las 40 secuencias a mano, salas anchas, luz, voces e idiomas.

Qué se subiría al motor con este segundo caso: menús, letra de mapa de bits, panel de verbos y salas que se desplazan.

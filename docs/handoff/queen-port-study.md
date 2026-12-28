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

**El juego entero, en el navegador** (`/demos/queen`): 126 salas (77 jugables; las demás solo salen en escenas), también las
anchas y las de pantalla completa, 6.744 grabaciones, 77 melodías, los trajes de Joe, el panel original, menús, seis ranuras
de guardado más una automática, y móvil en vertical. `director.ts` convierte cada paso de la lógica en acciones del motor
y también corre sin navegador: el explorador, jugando sobre el motor real, llega a los créditos.

**Las escenas se actúan.** `troupe.ts` mueve las figuras a diez pasos por segundo, como el original: animaciones, bucles,
recorridos, cortes a otra sala y los gestos de cada personaje al hablar. Los fotogramas y las tablas de gestos salen de los
datos (`tools/acting.mjs`). Una prueba representa las 301 escenas. Con `?test`, `queen.visit(sala)` y `queen.play("C8A.CUT")` en la consola representan una escena suelta. La persecución, la pelea final y los demás movimientos con código propio están en
`troupe.ts` (`special`).

**Textos en español.** `demo-content/queen/es.json` es un diccionario de frase inglesa a frase española (5.800 frases, unas
35.000 palabras). La lógica y las voces siguen usando el inglés; la traducción se aplica solo al pintar (`words.ts`). Para
corregir una frase basta con cambiar su valor. Cada frase inglesa tiene una sola traducción aunque la digan varios
personajes: si se repite, tiene que valer para todos. El idioma sale del navegador y se cambia en Ajustes.

**La luz.** En 71 salas Joe se oscurece o se aclara según el suelo que pisa (`tones.json`, de los `.MSK` y `.LUM`).

**Interfaz** (propuesta de `queen-menus-and-modern-ui-2026-12-27.md`, aprobada). El diario original es una pantalla propia
(`Journal.tsx`) con sus cien anotaciones: las seis primeras son las ranuras del menú, con las mismas claves, así que no se pierde
ninguna partida. Puntero original, mandos en su franja, marco, vista a ventana llena, `H` para ocultar lo que no es del juego,
`J` para el diario, `F` para la pantalla completa, rueda para el zoom con la ventana llena, pellizco y arrastre, subtítulos y velocidad del texto. Las preferencias van en `queen:view`, aparte. Durante la partida el diario es el único que guarda, carga y sale (Escape lo abre);
nuestras «Opciones» solo tienen lo que a él le falta. En un móvil en vertical se parte en trozos que llenan la pantalla. Se abre
desde la mochila. Los dos botones son los del original: izquierdo (o toque), ir, o mirar en la mochila; derecho (o pulsación larga),
lo propio de cada cosa. Mientras Joe habla o corre una escena no se señala nada (`director.free`), también como en el original.
Las respuestas ocupan el panel y la línea de la orden, como en 1995, con la mayor letra que quepa en píxeles enteros (`PanelText.tsx`).
Con `?test`, `queenAsk([{ index, text }])` enseña cualquier pregunta.

**Acabado de los menús.** Piedra violácea y dorado para lo elegido, con los materiales de `docs/design/queen-game-menu/asset-kit/`
reducidos en `public/assets/demos/queen-menu/`. El menú compartido admite el tema entero por variables CSS; sin ellas, el de BASS.

**Monitores antiguos.** El marco de la vista original puede ser una habitación con un monitor (`app/components/monitor`), compartida
con BASS. Solo con ratón y en ventanas de 1000 x 600 o más. Para añadir uno: su dibujo y el rectángulo de la pantalla en `monitors.ts`.

**Lo que tapa a Joe** sale de los datos: en la habitación del hotel, la parte izquierda de la cama está pintada en el fondo y el suelo
llega por encima de la sábana, así que en el original también la pisa.

## Lo que le faltaba al motor

- `depthScale.steps`, `pixelArt.depthScaled` y `pixelArt.walkSpeed`: escala por tramos y paso medido en pantalla.
- `depthScale.zones`: el tamaño por trozos de suelo.
- `pixelArt.playerTones`: la luz pintada en el fondo, también sobre el jugador.
- `setPoses`: colocar un dibujo a mano en cada instante, también el del jugador, para escenas con animación propia.
- Un `walkTo` de guion que sustituye a otro paseo terminaba antes de llegar, con el aviso atrasado del anterior.

## Cómo se genera

Desde el repositorio, con las herramientas de `C:/COMPARTIDO/queen-ref-local/tools/`, en este orden: `export-logic.mjs`,
`export-game.mjs` (40 s), `export-voices.mjs` (un minuto), `export-music.mjs` (minuto y medio, con FluidSynth) `export-tones.mjs` y `export-journal.mjs`
(siempre después de `export-game.mjs`, que vacía la carpeta).

## Pendiente

- Releer la traducción jugando: está revisada frase a frase, no en escena.
- Las figuras recortadas contra un borde.
- Jugar una partida entera a mano, comparando con el original: la lógica está probada, pero el ritmo y los detalles no.

Qué se subiría al motor con este segundo caso: menús, letra de mapa de bits, panel de verbos y salas que se desplazan.

## Capacidad del inventario original (28-12-2026)

- **No hay tope.** En `logic.cpp` el inventario es el conjunto de objetos con `name > 0` (`inventoryInsertItem` /
  `inventoryDeleteItem`); lo único fijo es la **ventana de 4 ranuras** (`_inventoryItem[4]`, 35 px cada una desde x=182) y
  las flechas `VERB_SCROLL_UP/DOWN` que la desplazan (solo si hay más de 4). Empieza con el bate y el diario.
- **Máximo medido: 27-29 objetos a la vez**, con el explorador al azar (8 semillas; tres partidas no terminan en 30.000
  turnos). Es una **cota alta**: ese jugador acapara todo lo que puede coger y no sabe qué sobra. Media de esas partidas:
  19-24 objetos.
- **Jugando bien, es menos y no está medido**: no hay un recorrido humano comparable. Cifra solo orientativa; si hace falta
  una real, habría que reproducir un walkthrough con `world.inventory().length` en cada turno.
- Para el motor: un inventario de Queen necesita **lista desplazable de ≥30 objetos**, no una rejilla fija de 4.

## Revisión de la intro (28-12-2026)

Intro = `CLOGO.CUT` → `CDINT.CUT` (salas 115-125, la mayoría de 640 de ancho) → `CRED.CUT`. Vista en navegador, fotograma a fotograma.

- **Vista normal (4:3): la intro se ve entera y las panorámicas del reloj → Joe y Rita funcionan.** Comparado con `asmPanRightToJoeAndRita`
  y `asmPanRightToHugh` de ScummVM, los desplazamientos de las figuras coinciden.
- **Con «Llenar ventana» la intro se ve mal**: el encuadre sale descentrado (negro a la izquierda) y recorta (Hugh se corta por
  la derecha). Causa probable: en `GameScreen.tsx` (bucle de la cámara) en modo `fill` el zoom sube y la cámara sigue a
  `speech.at` / `[x, rows/2]`, pensado para Joe en una sala, no para escenas con la cámara en `scroll` del `troupe`.
  Las escenas (`director.inScene()`) deberían ir a zoom 1 y centradas, o seguir `troupe.camera()`.
- **Diferencia con el original, movimiento especial 39 (bomba, `troupe.ts`)**: ScummVM itera mientras `scroll > 0 || bomba.x < 136` y
  mueve la bomba solo si `scroll < 272`; nuestro `pan(0, 5)` termina al llegar el scroll a 0 y la bomba puede quedarse corta.
- Sin resolver: el rectángulo de la cabeza de Hugh (sala 120) se ve con borde duro frente al cuerpo; no he podido compararlo con el original.

**Resuelto el mismo día:**

- **Cabeza de Hugh**: no era un borde duro, sino que le faltaba el cuerpo. Los movimientos escritos en código desplazan también piezas
  fijas del decorado, y `numbered` (`troupe.ts`) no las encontraba nunca: se quedaban donde estaban. Ahora son figuras con número
  negativo. Afectaba a las salas 115 (el poste que cruza por delante del reloj), 120 (Hugh y sus dos matones) y 122. Hay una prueba.
- **Bomba (39)**: mismo bucle que el original. Las panorámicas rápidas van sin suavizar, a la par con sus piezas.
- **Ventana llena**: con la versión actual la intro se ve igual en las dos vistas, columna a columna; el recorte era de antes de
  `b3068eed`. Además, las escenas empiezan sin zoom y lo devuelven al acabar, y si llevan la cámara por una sala ancha solo se enseña
  la pantalla de 320 columnas del original (`framing`).

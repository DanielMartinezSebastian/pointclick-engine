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

## Regla: lo que hay que mover para llegar, no se alcanza sin moverlo (28-12-2026, pedido del owner)

**Requisito.** Cuando algo se desplaza para abrir un camino (la escalera/pértiga del sótano del hotel, sala 71), Joe **no debe poder
subir ni llegar** a lo que alcanza sin haberlo movido antes. El owner dice que hoy ha podido caminar hasta esa posición sin la
escalera. **Cuando se arregle, hay que revisar todos los casos parecidos** (lista abajo) y no solo este.

**Cómo lo hace el original.** Cada sala tiene rectángulos de suelo (`TABLES.areas`); uno con el primer campo negativo empieza
**cerrado**. Una orden con `areas: [[n, sala]]` lo abre (n>0) o lo cierra (n<0). Si Joe se topa con uno cerrado se para en el borde y,
en ciertas salas, ocurre algo (`handleSpecialArea` en ScummVM; en nuestro `game.ts`, la tabla `CLOSED`). En la sala 71 es la frase 21
(«I can't quite reach it...»). Mover la escoba/pértiga (objetos 550↔562, órdenes 175/176) abre/cierra el área 9 `[149,77–179,136]`,
que es donde están la caja de espadas (553), la palanca (556), las herramientas (557) y la foto (558).

**Lo comprobado (sin navegador, con el motor y `walk.ts`):**
- Con el área 9 cerrada, `walk()` devuelve `closed: 9` y Joe se queda en `(164,136)`, el pie de la franja. Coger, mirar o ir a esos
  objetos termina con «I can't quite reach it...» y no entra nada en el inventario.
- **Ninguna** área cerrada al empezar se solapa con una abierta en ninguna sala (así que no hay forma de pisarlas por geometría).
- Por tanto, si en el navegador se llega, el fallo está en otro sitio: **por reproducir**. Sospechas: clic directo sobre el hueco
  (`onFloor` en `director.ts` / el clic de `GameScreen.tsx`), un guardado antiguo con el área ya abierta (`q.a71.9`), o que el pie
  de la franja (y=136) ya le parezca «la posición» y falte impedir que Joe *suba* (animación/figura sobre la escalera).
  Pedir al owner el paso exacto.

**Casos parecidos para revisar** (áreas cerradas al empezar; `abre` = órdenes que las abren): 4.4 (liana, abre 2), 16.1 (abre 2),
22.10 (abre 2), 26.2, 41.3 (obj 296), 53.3, 54.5 (obj 404), 55.8 (abre 4), 56.3 y 56.4 (abre 2 cada una), 70.5 (ventana: abre 2, cierra 2),
71.9 (la escalera). Sin ninguna orden que las abra (se abren por código o no se abren): 6.6, 14.9, 16.3, 19.1, 21.5, 32.1, 40.9, 50.6,
69.4, 69.5, 72.5, 72.6, 101.5, 103.3, 103.7.

**Revisado (28-12-2026): no se reproduce.** Con el código actual, sin escalera Joe se para al pie (`164,136`), dice la frase 21 y no coge
nada; con ella sube, y al quitarla estando arriba baja antes. Probado en el navegador en la sala 71 con clics en el hueco, órdenes sobre lo
de arriba, 25 clics seguidos cambiando de idea y quitando la escalera desde arriba. En las demás salas de la lista, recorriendo todos sus
suelos y objetos. Resultado:
- Andando nunca se entra en suelo cerrado; como mucho se roza su borde uno o dos píxeles (21, 71, 72 y 103).
- En 16, 19 y 56 la puerta está dentro de un suelo cerrado: el atajo de pruebas `visit()` deja allí a Joe, y no puede salir andando.
- La tabla `CLOSED` reacciona en las mismas salas que `handleSpecialArea`. En las que faltan (19, 21, 40, 41, 54, 56, 69, 70 y 72), Joe se
  para sin decir nada también en el original.
- Dos pruebas nuevas en `queen.test.ts` lo vigilan: las rutas del motor en todas las salas, y el sótano entero.

Si vuelve a pasar, hace falta la partida guardada o los pasos exactos. El arreglo de las 00:19 (`9202c4c1`) cambió cómo se cargan las
partidas y dónde se coloca a Joe: quizá se vio con la versión anterior.

## La intro: cortes raros y recuadros (28-12-2026, resuelto)

Se grabó entera a 60 fotogramas por segundo y se midió fotograma a fotograma. Había cinco causas:
1. **Telón negro en cada corte** (unos 0,3 s, con los textos encima). El original no funde entre las salas 90–94 y 115–125: corta en seco.
   Ahora el último fotograma aguanta hasta que la sala nueva está entera; en las demás, funde a negro y vuelve, textos incluidos.
2. **Recuadros en la bañera y la explosión.** El motor aplicaba corrección de tono al fondo y no a los dibujos: el fondo salía más oscuro en
   todo el juego. Con `pixelArt` ya no se aplica: cada color sale como se pintó.
3. **La cámara se deslizaba al entrar en una sala ancha** (se veía una franja vacía en el plano 122): el lienzo cambiaba de tamaño después
   que la sala. Ahora se coloca de golpe.
4. **Colores que se mueven solos** (`palCustomScroll`): faltaban en todo el juego. Son el resplandor del fuego en la intro, el agua, los
   letreros y la carretera de la persecución (25 salas). Los escribe `export-game.mjs` como dibujos con sufijo `_paso` y piezas `c0`, `c1`…
5. **El fogonazo** duraba 250 ms; ahora, 80.

Sobre las escenas ya no se ve el puntero, como en el original. En la sala 124 el ritmo del resplandor es fijo; el original lo varía al azar.

## Las demás escenas (28-12-2026, resuelto)

Con el mismo método se grabaron las 21 escenas con más cambios de sala, incluidas las del final. Los cambios de plano salen limpios.
Aparecieron dos fallos:
- **En el beso del final, Joe y Azura desaparecían** al empezar la panorámica. Un objeto que una escena mueve sin darle otro dibujo se
  quedaba sin ninguno; ahora lleva el suyo (`drawUsual` en `troupe.ts`).
- **Rótulos y viñetas del cómic, mal colocados.** Sus coordenadas son la esquina superior izquierda del texto (figuras −2 y −3) o una fila,
  centrado en la pantalla (−4). Se trataban como la cabeza de alguien, con el texto encima (`pinned` en `Line`).

C62A y C19A no se cuelgan al reproducirlas sueltas: acaban en una conversación y esperan respuesta.

## Joe en una esquina al empezar a hablar (28-12-2026, resuelto)

Al entrar en el camerino de Lola (72) desde el sótano, Joe aparecía encima de la nevera durante la conversación. El original apunta su sitio
final y después enseña la sala (`Cutaway::stop`); aquí era al revés, y la sala salía con las coordenadas de la anterior. Afectaba a toda
escena que acaba en otra sala y sigue con una conversación. Hay una prueba para todas en `queen.test.ts`. Además, si la escena ya había
traído a Joe a la sala, no se vuelve a montar, y él sigue mirando a quien le habla.

## Con el teclado no pasa nada al llegar a un sitio cerrado o a una salida (29-12-2026, pedido del owner)

**Lo visto por el owner:** en la entrada del hotel (sala 73) los matones no dicen nada al intentar salir andando con el teclado; solo reaccionan si se mueve con el ratón cerca.

**Causa (por el código; no se ha visto en el navegador):** todo lo que ocurre al llegar a una zona cerrada o a una salida sale de `go()` en `logic/game.ts`: camina con `world.walk`, y
si hay `way.closed`, busca `CLOSED[sala]` (los matones son `CLOSED[73]`, con `C73A/B/C`; los zombis, `CLOSED[50]`; etc.). `go()` solo se llama con una **orden del ratón**
(`director.do` / `walkTo`). El teclado mueve a Joe con el movimiento del propio motor (`useKeyboardMovementInput`) sobre el suelo **estático** de la sala (`ground`
de `index.ts`, el contorno de `rooms.json`), sin pasar por la lógica: no consulta los suelos cerrados ni dispara ningún evento. Queen no tiene hotspots (D1 del ROADMAP), así que
no hay nada que `walkInto` pueda cruzar.

**Alcance:** no es solo la sala 73. Afecta a todas las entradas de `CLOSED` (4, 6, 14, 16, 17, 22, 26, 30, 32, 50, 53, 55, 71, 73, 100, 101, 103) y a las salidas por puerta con el teclado.
Y hay un segundo problema: **con el teclado se puede pisar suelo que la lógica tiene cerrado** (por ejemplo, la franja alta de la sala 71 sin la escalera), porque el
suelo del motor no sabe qué áreas están abiertas. La prueba «andando no se pisa el suelo cerrado» solo cubre las rutas del ratón.

**Propuesta:**
1. El suelo de cada sala pasa a tener las áreas de Queen como `ground.areas` con `blocked: true` y `when: not(abierta)` (el motor ya lo tiene: ADR-0025; con el teclado se
   para en el borde). Hay que mantenerlas al día cuando una orden abre o cierra un área (`world.setOpen`).
2. Un `walkInto` por cada borde cerrado y por cada salida: al empujar contra él con el teclado o el joystick, corre lo mismo que un clic (`director.walkTo` al punto, es decir, `go()`).
   Se pueden generar desde `TABLES.areas` y los objetos con `entry`, como ya se genera el resto de la sala.
3. Prueba: con el teclado, en la 73 (y en otra de `CLOSED`), empujar hacia la salida lleva a los matones; y un barrido por todas las salas que compruebe que con el teclado no se entra en suelo cerrado.
Es la misma pieza que pide la puerta de incendios de BASS (arrastrada desde el principio, ver `bass-full-progress.md`, punto 1): una salida o suelo que está cerrado debe parar al jugador y dar una reacción, vaya como vaya.

## El botones del hotel y los fotogramas de chica (29-12-2026, pregunta del owner)

El «botones» (objeto 585, actor `MIKE`) tiene **dos** apariencias, según la marca 158 (`ActorData.gsSlot/gsValue` de ScummVM):

| Marca 158 | Banco | Qué se dibuja | Cuándo |
|---|---|---|---|
| 0 | `D4.BBK` (el de la sala, fotogramas 8 y 9) | **la corista**: de espaldas (8) y de frente, con su traje verde y plumas (9) | solo hasta que acaba la escena `C70D.CUT` |
| 1 | `LARIS.ACT` (fotogramas 11 y 1, 32×62) | el botones de verdad: uniforme rojo | todo el juego jugable (`C70D` hace `-158 = 1`) |

Comprobado sacando los dibujos del propio `queen.1` con las herramientas de `queen-ref-local` y la paleta de `D4.PCX`.
`LARIS.ACT` no tiene ningún fotograma de chica. Los de la corista salen de `D4.BBK` por el estado 0 del actor, igual que las tablas de ScummVM
(`Logic::findActor` elige la fila según `GAMESTATE[slot] == value`; en esa fila `file = 0`, así que los fotogramas vienen del banco de la sala). Rico y Eddy en el estado 0 son los
dos matones de traje azul y negro: los datos son coherentes. 
## Botones del ratón (29-12-2026, pregunta del owner)

En ScummVM (`command.cpp`: `grabSelectedNoun`, `executeCurrentAction`, `State::findDefaultVerb`):
- **Izquierdo sobre algo de la sala, sin verbo elegido: ir hasta ello** (`VERB_WALK_TO`); en la mochila, mirar. Con un verbo elegido en el panel, hace ese verbo.
- **Derecho: el verbo propio de la cosa** (el nibble 4–7 del `state`: abrir, cerrar, mover, dar, hablar, usar, coger, mirar). Si no tiene ninguno, **ir** (`VERB_WALK_TO`), no mirar.
- Con el ratón encima, el rótulo dice ese mismo verbo (`lookForCurrentObject`).
Es lo que ya hacía el port (`GameScreen.pick`), salvo un detalle: el derecho sobre una cosa de la sala sin verbo propio **miraba** (salvo las puertas, que iban). Corregido en `director.defaultVerb`:
sin verbo propio, ir si es de la sala y mirar si es de la mochila. El motor no interviene: el reparto de botones es del propio Queen. Si el owner recuerda «izquierdo = mirar», no coincide con ScummVM, que reproduce el original; se puede
ofrecer como opción de accesibilidad, pero no es lo fiel.

### Corrección y causa real del botones con fotogramas de chica (29-12-2026, reproducido en pantalla)

**La explicación de arriba («solo en la escena inicial») no era la del fallo que ve el owner.** Con la partida en marcha (`g158 = 1`), el botones rojo
detrás del mostrador **enseña a ratos a la corista de espaldas** (azul con plumas) en su sitio. Reproducido con «Directamente al hotel», saltando `C70D` y
sacando recortes del mostrador cada 450 ms.

**Causa:** colisión de nombres de dibujo. El exportador nombra los dibujos `<persona>-<fotograma>f.png` y **no incluye el banco**. En la sala 73, Mike tiene
dos filas (marca 158 = 0, banco `D4.BBK`: la corista; 158 = 1, banco `LARIS.ACT`: el botones). La animación de reposo del botones (`a107`) usa los fotogramas
`mike-8f` y `mike-9f` **de `LARIS.ACT`**, pero la corista (`a106`) usa los `mike-8f` y `mike-9f` **de `D4.BBK`**: el mismo nombre, y el paquete de la sala solo guarda un archivo por
nombre (`packs/index.json`: un solo `mike-8f.png`, `mike-9f.png`). Gana el de la corista, y el botones se la «pone» en esos fotogramas.
Auditoría de todas las salas (mismo nombre de dibujo con dos bancos distintos entre las personas): **solo estas dos colisiones, `mike-8f` y `mike-9f` de la sala 73.**

**Arreglo:** el exportador (`queen-ref-local/tools/export-rooms.mjs`, fuera del repositorio) debe nombrar los dibujos con el banco cuando una persona tiene más de uno
(por ejemplo `mike-laris-8f`), regenerar `rooms.json` y los paquetes de la sala 73, y añadir una prueba: en cada sala, un nombre de dibujo no puede tener dos
bancos de origen. Los fotogramas 6, 7 y 10 de Mike no chocan.

### Resultado (29-12-2026)

- **Botones**: contrastado con `command.cpp`; el cambio de `defaultVerb` es correcto. Además, al pulsar con el izquierdo la orden dice «Ir a…», como el original, y no lo que haría
  el derecho. La posibilidad de cambiar el reparto queda en el [BACKLOG](../BACKLOG.md), como accesibilidad.
- **Teclado**: hecho. El suelo cerrado no se pisa (`ground.areas`), y empujando hacia una salida o un suelo vigilado pasa lo mismo que con un clic (`walkInto`, `director` → `queen.push`).
  Pruebas en `keyboard.test.ts`, que empuja hacia todas. Excepción: lo alto de las salas 97 y 100 es un trozo de suelo suelto, y por él solo se anda con clics.
- **Botones del hotel**: corregido. Los dibujos de `LARIS.ACT` se llaman `mike-laris-N`; el exportador ya nombra con el banco cuando alguien tiene dos en la misma sala.

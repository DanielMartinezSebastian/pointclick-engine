# BASS completo: registro de continuación

## Estado (26-12-2026): la historia se juega entera

- `/demos/bass` va de la introducción a los créditos. Cómo está hecho y cómo se comprueba: [bass-compiler-2026-12-26.md](bass-compiler-2026-12-26.md).
- Errores encontrados y cómo buscar parecidos: [bass-error-patterns-2026-12-25.md](bass-error-patterns-2026-12-25.md).
- **Falta por comprobar:** ramas opcionales de conversación, muertes fuera del camino principal, sonido y música de oído en las salas nuevas, memoria en partidas largas y comparación plano a plano con el original.
- La tarea del motor (0.7.0) también está hecha: [ficha de versión](../releases/0.7.0.md). Falta la autorización para publicar.

## Última petición de UI: acabado de PC y coherencia de controles

El usuario quiere **conservar el menú que ha dejado Claude** y unificar pausa/inventario/sonido
con esa estética, además de dar un marco adaptativo a la ventana 4:3 en escritorio. El encargo
de Codex es **valorar y preparar assets, no modificar código**. La propuesta y los recursos v2
están en `design/bass-game-menu`, commit `d183d424`; ver
[bass-desktop-finish-2026-12-26.md](bass-desktop-finish-2026-12-26.md) antes de integrarlos.

**Aclaración prioritaria:** cursores y textos dentro del juego siguen siendo los originales.
Nuestra UI es auxiliar. En PC debe poder ocultarse completamente con botón y tecla de alternancia
(propuesta H), conservando el juego y su interfaz original; en móvil se mantiene la ayuda táctil.
El detalle y las pruebas del modo nativo están en la tarea enlazada.
En PC se oculta por defecto el cursor del sistema en **toda la página del juego**, también fuera
del canvas; el cursor original lo sustituye sobre marco, franjas y menús, incluso en modo nativo.
Última ampliación: en PC habrá también **Llenar ventana con cámara asistida**, reutilizando
arrastre, seguimiento de Foster y enfoque de diálogos del móvil. El encuadre Original/Llenar
es independiente de mostrar/ocultar nuestra UI y de fullscreen. Detalles en la misma tarea.

**Último ajuste móvil:** mover nuestros controles superiores a la zona inferior alineada a la
derecha para liberar los diálogos. No duplicarlos ni superponerlos al joystick/objeto en mano.
Ver [bass-mobile-toolbar-bottom-right-2026-12-26.md](bass-mobile-toolbar-bottom-right-2026-12-26.md).

## Encargo anterior: menús y controles móviles

El usuario ha aprobado el diseño y pide que **Claude lo implemente cuando termine su iteración
actual**, sin interrumpirla. Alcance, recursos y pruebas: [bass-menus-mobile-2026-12-26.md](bass-menus-mobile-2026-12-26.md).
Los mockups y el kit están en `design/bass-game-menu` (`8ea6a49d`, `9b5c0cd8`): seis PNG
transparentes, 33 regiones y dos vistas nuevas de hover/inventario móvil. Codex ha preparado
recursos y documentación; todavía no ha implementado los menús en el juego.

El resto de este archivo es el registro histórico por bloques.

**Leer este archivo primero al retomar con Codex o Claude.** Fecha inicial: 2026-12-24.

## Instrucciones del usuario vigentes

- Ampliar la aventura por fases, registrando avances para poder cambiar de agente si se agota la cuota.
- Reutilizar la demo anterior `/demos/bass-ref` y lo resuelto en `/demos/bass-opening`.
  No inventar otra solución si ya existe; añadir al motor solo capacidades que aún falten.
- Comparación visual con el original aplazada. Las pruebas funcionales y de recursos sí están autorizadas.
- Commits atómicos en inglés/minúsculas. No publicar ni hacer push por iniciativa propia.

## Tarea hecha el 26-12-2026: actualizar el motor al cerrar su iteración

Petición del usuario (25-12-2026): **hacer esta tarea cuando termine la iteración actual de la
demo**, sin interrumpirla ahora. La documentación ya está integrada en `main` mediante
`8789dd17`; los metadatos de versión siguen separados en `release/0.7.0-docs` (`59353909`).

- [x] Comparar el `main` final con `release/0.7.0-docs` y revisar qué capacidades, API o pruebas
  cambiaron desde el snapshot `5c163bb8`. Conservar todos los avances de la demo y del motor;
  no fusionar a ciegas el candidato antiguo ni sobrescribir código más reciente.
- [x] Actualizar [el inventario de capacidades](../capabilities/README.md), las guías, README,
  changelogs y [la ficha de versión](../releases/0.7.0.md) con el estado final real.
- [x] Resolver los dos bloqueos registrados: imports de directorio/sin extensión incompatibles
  con Node ESM nativo y dependencia efectiva de React a través de las bindings de Zustand
  usadas por los stores del core. Validar core en un consumidor externo sin React.
- [x] Preparar la versión definitiva de core y renderer **sobre el `main` actualizado**. La
  propuesta actual es `0.7.0`; revisarla según los cambios finales. Coordinar manifests,
  `VERSION`/`RENDERER_VERSION`, dependencia del renderer sobre core y `package-lock.json`.
  En el momento de integrar la documentación, ambos manifests de `main` conservaban `0.6.0`.
- [x] Ejecutar `npm.cmd run build:packages`, tests, tipos, lint y build de integración; validar
  tarballs, exports/subpaths, tipos y consumidor externo con bundler y Node ESM. Registrar
  los resultados nuevos, sin reutilizar como actuales los recuentos del snapshot anterior.
- [x] Dejar la actualización revisada y commiteada en `main`, lista para publicar los paquetes
  según [el procedimiento de release](../workflow/how-to-release.md). No hacer push ni publicar
  por iniciativa propia: mantener la instrucción vigente de autorización separada.

**La publicación de la demo y la comparación visual con el original siguen aplazadas.**

## Base comprobada

- HEAD al comenzar: `7cf0cf2`; motor previo `a6066dd`, `33ccef4`.
- Plan por fases: `5a79b7d`. Subfase 1a (Joey activo): `702b23e`.
- Subfase 1b (taller conectado y diálogos de Hobbins): `7f2532c`.
- Introducción y salas 0–2 hasta reactivar a Joey, con guardias, persecución y derrota/reinicio.
- Handoff de esa parte: [bass-opening-guards-2026-12-23.md](bass-opening-guards-2026-12-23.md).
- Últimos tests: core 947, renderer 341, demo 399; build y smokes BASS en producción correctos.
- No confundir un recorrido exitoso con contenido o fidelidad gráfica completos.

## Plan y fase activa

Plan: [phase-25-bass-full](../phases/phase-25-bass-full/README.md).
**Fase activa: 3 — 3a y 3b hechas (pantallas 5-9 y 18); siguen la fábrica (12-15) y el terminal de LINC.**

- [x] Revisar el estado inicial: árbol limpio.
- [x] Inventariar compacts de las pantallas 3, 4 y 5 con las herramientas existentes.
- [x] Revisar guiones del despertar y diálogo de Joey; localizar salida 2→4 y objetos del taller.
- [x] Subfase 1a: continuación con Joey activo y conversaciones en `/demos/bass`.
- [x] Importar el taller con las herramientas existentes, sin duplicar la interfaz.
- [x] Alarma (1c): Hobbins sale, Foster recoge llave y bocadillo, Hobbins vuelve. Recorrido real comprobado.
- [x] Ronda de Hobbins (1d, JOBS_S4): puestos, torno con sonido y láser. Recorrido real comprobado.
- [x] Joey se coloca cerca de Foster como en la lógica 44 (`follow.park`) y Hobbins se gira hacia cada puesto.
- [x] Orden de listas de ratón del taller (`hotspotPick`). **Bloque 1 cerrado.**
- [x] Bloque 2: reparación del transportador, foso, horno, Reich y salida (`machine.ts`, `furnace.ts`).
- [x] Bloque 3a: pasarela (pantallas 6, 7 y 8), música por estado y rutas originales del transportador.
- [x] Bloque 3b: Skorl (5), planta motriz (18) y vestíbulo (9), con punto de vuelta tras una muerte.
- [ ] Bloque 3c: fábrica (12-15) y terminal de LINC.
- [x] Tests de contenido/ramas y recursos, typecheck, build y smoke ampliado de 1b.
- [x] Actualizar este registro y dejar los commits de 1a/1b antes de continuar con la alarma.

## Dónde está cada cosa

- Contenido de continuación: `apps/web-demo/demo-content/bass-full/`; reutiliza `bass-opening/`.
- Ruta de la aventura en ampliación: `/demos/bass`; conserva `/demos/bass-opening` y `/demos/bass-ref`.
- UI compartida: `apps/web-demo/app/demos/bass-ref/BassRef.tsx`, `bassUi.tsx`, `characters.ts`.
- Referencia reutilizable de puzles/diálogos/NPCs: `demo-content/bass-ref/index.ts` y sus tests.
- Entrada y finales compartidos: `app/demos/bass-opening/BassOpening.tsx`; `OPENING_END` termina
  al revivir a Joey solo en `/demos/bass-opening`. La ruta ampliada continúa.
- Herramientas persistentes **fuera de git**: `C:/COMPARTIDO/bass-ref-local/tools/`.
- Datos: `C:/COMPARTIDO/bass-ref-local/bass-dl/bass-cd-1.2/`.
- Fuentes de apoyo: `C:/COMPARTIDO/bass-ref-local/sky-src/`.
- Herramientas: `room.mjs`, `opening-actors.mjs`, `opening-texts.mjs`, `icons.mjs`,
  **`flow.mjs`** (decompilador, preferible a `disasm.mjs`), `machine-actors.mjs`, `industry-actors.mjs`, `power-actors.mjs`, `unroll.mjs`, `routes.mjs`, `music-calls.mjs`, `roomcpts.mjs`, `sounds.mjs` y lectores `sky-*`.
- El arte extraído está versionado por decisión del propietario; herramientas y datos originales no se suben.

## Comandos y límites conocidos

- Tras tocar paquetes: `npm.cmd run build:packages` (la app consume `dist`).
- `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test`, `npm.cmd run build`.
- `BASS_OPENING_SKIP_INTRO=1` permite probar las salas con `node e2e/smoke-bass-opening.mjs [baseUrl]`.
- El build necesita acceso a las fuentes Google que ya usa el layout. No cambiar el layout por ese motivo.
- Hay cuatro avisos anteriores de lint en generadores; no ampliarlos a este trabajo.
- El smoke general de `/adventure` tenía un timeout en `adv-town`; no afirmar que esté resuelto.
- Assets de comienzo: banco gráfico 0; frame nativo 320×192, exportado a 1600×1152 (5×6).
- Ojo con bancos posteriores: un índice de sprite puede significar otro dibujo en otro banco.
- Los archivos de `output/` son diagnósticos ignorados, nunca la única fuente de un avance.

## Último punto de continuación

**Se juega desde la huida hasta la planta motriz y el vestíbulo de Seguridad. Siguiente: bloque 3c (fábrica).**
Planta motriz y vestíbulo: [bass-power-lobby-2026-12-25.md](bass-power-lobby-2026-12-25.md).
Pasarela, música y rutas: [bass-walkway-2026-12-24.md](bass-walkway-2026-12-24.md).
Bloque 2 y decompilador nuevo: [bass-machine-furnace-2026-12-24.md](bass-machine-furnace-2026-12-24.md).
Ronda: [bass-jobs-cycle-2026-12-24.md](bass-jobs-cycle-2026-12-24.md). Alarma: [bass-alarm-2026-12-24.md](bass-alarm-2026-12-24.md).
Taller: [bass-workshop-2026-12-24.md](bass-workshop-2026-12-24.md).

- Nueva ruta `/demos/bass`, compuesta sobre `OPENING_CONTENT`; `/demos/bass-opening` conserva su cierre.
- `demo-content/bass-full/joey.ts`: bienvenida original de 12 líneas, humor 3→2→1→0,
  posición/planta automática/sensores/herramientas/hogar, análisis de la barra y despedida.
- Joey reutiliza exactamente `JOEY` de bass-ref. Se reextrajeron sus PNG con la paleta inicial:
  **0 diferencias binarias** con los existentes; se descartó la copia redundante. Altura fija nativa 28 px.
- Sigue a Foster dentro de la sala 2 por el navegador de NPC ya existente. El original NO lleva a
  Joey de vuelta a la planta baja 0: la lógica 44 solo contempla salidas de 2 hacia 4 y ascensores.
  No inventar un Joey mini en la sala 0. `sjoey_*` pertenece a otro banco/contexto posterior;
  interpretarlo en banco 0 produce incorrectamente una imagen de 32×3.
- El armazón usado deja de ser clicable al reactivarse Joey; su NPC no intercepta el cursor antes
  de estar visible. Se corrigió el selector BASS para resolver las opciones desde los `rules` del
  bloque actual, en lugar de limitarse al JSON de Anchor/Travelco.
- Pruebas nuevas: recorrido desde inicio, bienvenida única, cambios de humor, respuestas cuando
  está enfadado, análisis sin consumir la barra y restauración del progreso mediante snapshots
  existentes. **Esto no añade todavía un menú de guardado/carga en la UI.**
- El taller ya se ha conectado en 1b. La adquisición jugable de herramientas sigue dependiendo de
  la alarma de la nave, todavía pendiente; no declarar cerrado el conjunto del primer sector.
- `BASS_FULL=1 BASS_OPENING_SKIP_INTRO=1 node e2e/smoke-bass-opening.mjs [baseUrl]`
  reutiliza el smoke del comienzo y añade conversación y seguimiento de Joey.

Validación de 1a (2026-12-24): typecheck correcto; 354 tests de la app y 7 de Node correctos;
lint sin errores (los cuatro avisos anteriores); build de producción correcto; smoke en producción
correcto desde la huida hasta conversar y volver a caminar con Joey. La introducción se saltó en
este smoke; no se ha repetido su validación completa ni se ha comparado visualmente con el original.
No se han modificado paquetes del motor. El build requirió acceso a las fuentes Google existentes.

### Fuentes y herramientas de esta subfase

- `full-texts.mjs` y `full-actors.mjs`, en la carpeta local de herramientas persistente. El primero
  deriva del extractor de textos del comienzo; el segundo reutiliza los lectores del extractor de
  actores. Los PNG de Joey no se regeneran en el repositorio porque ya existen en bass-ref.
- Texto (comando actualizado tras 1b): `node C:/COMPARTIDO/bass-ref-local/tools/full-texts.mjs C:/COMPARTIDO/bass-ref-local/bass-dl/bass-cd-1.2 C:/COMPARTIDO/bass-ref-local/sky-src/hufftext.cpp apps/web-demo/demo-content/bass-full/rooms.json apps/web-demo/demo-content/bass-full/texts.json`.
- `JOEY_RECYCLE` = 4267. El desensamblador para al primer `exit`; **hay que continuar en offsets**:
  `1:15990`, `1:16588`, `1:16658`, `1:17495`. No asumir que la primera salida contiene todo el guion.
- `logic.cpp:forwardList1b`, base de variables 352: var355=JOEY_RECYCLE,
  var392=JOEY_FACTORY y var386=JOEY_BELLEVUE. `skydefs.h` tiene sus IDs.
- Quedan para sus puzles las preguntas de Joey sobre reparar el transportador y misiones de horno;
  no se han presentado opciones que prometan ejecutar esas misiones todavía.

### Procedencia de la subfase 1b: taller 4

Inventario que se ha usado para implementar el taller. Para retomar, leer el checkpoint 1b enlazado arriba:

1. Importar sala 4 con `room.mjs`: layers `[131,132,136]`, grid 137 (también se carga grid 138),
   paleta `s4_pal`, suelo `sc4_floor`, ratón `sc4_mouse` y `sc4_mouse_open`.
   Entrada original 4165; salida 4225. Spawn de Foster en entrada: nativo `(48,120)`.
   La salida derecha de 2 debe funcionar también antes de reactivar a Joey: no inventar una barrera.
2. Jobsworth presente en sala 4 impide coger llave/bocata o abrir armario si está atento.
   Los scripts permiten cogerlos cuando no está o `var501 != 0`. Resolver qué activa var501 y
   portar esa condición, sin convertirlo en recogidas incondicionales.
   Indicio confirmado: `0:4530` escribe 42 en var501 después de matar a Jobsworth si var486!=0
   al volver al sector inicial desde otra zona. No es simplemente «mirar hacia otro lado».
3. Objetos/acciones: armario 4112→4239; llave 4114→4245 (menu65/spanner_menu);
   bocata 4113→4246 (menu64/sarnie_menu); palanca 4109→4231; torno 4110→4253;
   botones 4115→4249; postal 4154→4250; aviso 4155→4252;
   monitores 4117→4254; TV 4108→4255. Láser 4111→4236 inicialmente oculto.
4. Conversación Jobsworth 4265; comportamiento 4258/JOBS_S4, primera charla MORE_JOBS=4259,
   BASIC_JOBS=4260, START_JOBS=4261. `4238` riñe con textos 4322 y 4323.
   El desensamblador puede detenerse antes del diálogo principal (tras análisis de objetos).
5. Reutilizar la navegación, diálogos, animaciones, iconos y audio existentes; ampliar el mapa
   `playerCharacters` del shell para la sala nueva. No duplicar la introducción/interfaz.

Inventario regenerable: `output/bass-next-rooms.txt`; guiones: `output/bass-phase1-scripts.txt`,
`output/bass-workshop-dialogues.txt`, `output/bass-joey-main.txt`, `output/bass-joey-logic.txt`.
La información imprescindible ya figura arriba, porque `output/` no se versiona.

## Fallos vistos por el owner (29-12-2026): investigación, sin corregir

Se investigó en el código y en los datos. Nada de esto se ha visto en el navegador ni se ha cambiado código.

### 1. Puerta de incendios: vuelta a entrar desde la cornisa (arrastrado desde el principio)

Es un fallo del motor y del contenido a la vez. En `bass-opening/index.ts`, `r1_door` (sala `s1`, la cornisa) tiene `approach: [40,112]` en
`rooms.json`, que queda **al otro lado de la hoja** (la caja de la puerta va de x 58 a 74 y su suelo, de x 64 en adelante). Antes de correr
`use`, el motor lleva a Foster hasta `approach`, así que **atraviesa la puerta cerrada** y solo entonces `use` ve `door.open = false` y lanza
`REOPEN_LEDGE_DOOR`. El caso de `s0-high` no tiene el fallo: allí el umbral (264,96) está en el lado de acá.

Qué falta en el motor: `approach` es un punto fijo (`GameSceneHotspot.approach`), sin condición. Propuesta: un estado cerrado del hotspot
(`closedWhen: Condition`, o `approach` por rama) que, mientras se cumpla, **pare al jugador en el lado de acá** (el último punto pisable
antes de la caja) y deje correr `use` desde ahí; abierto, `approach` y `walkInto` cruzan siempre. Con lo que ya existe se puede aproximar con una
`GroundArea` `{ blocked: true, when: not(door.open) }` sobre la hoja más un `REOPEN` que empiece en (72,120).
Falta comprobar en el original (guion 4145 / compact 97) por qué lado está el umbral con la puerta cerrada. **Pendiente: leerlo.**

### 2. El vigilante del horno, tras morir, no queda donde acaba su caída (sala 3)

`machine.json` (generado por `machine-actors.mjs`, fuera del repositorio):

| | rect nativo [x, y, w, h] |
|---|---|
| último fotograma de `reich_shot.shot2` | [245, 137, 61, 55] |
| `smoulder.idle` (el cadáver que se queda con `BODY`) | [221, 113, 51, 28] |

Es el mismo dibujo (la misma pose, un lienzo más recortado), pero el cadáver aparece **24 px a la izquierda y 24 px arriba** de donde
acaba la caída: salta al terminar. El de la caída acaba a la derecha de la puerta (que está en x 270–287), y el cadáver, a su izquierda.
Lo que se vería correcto es alinear el cadáver con el último fotograma de `shot2`: esquina (245, 137). La causa parece de la extracción:
`seq("smoulder_seq")` toma las coordenadas por fotograma (221,113) y no las del compact del vigilante tras caer (ver la nota de `hook_seq` y
`ticket_seq` en `bass-ref-local/README.md`: usar siempre las de cada fotograma).
El arreglo más seguro: en `machineVisuals.ts`, el sprite `smoulder` toma su esquina del último fotograma de `shot2`, con un comentario; y
regenerar `machine.json` cuando se corrija la herramienta.

### 3. «El robot no queda donde debería tras su animación» al salir del horno

Hipótesis común a los puntos 2 y 3: **una animación y la figura que le sigue se colocan con datos extraídos por separado y no coinciden
al empalmar**. Comprobación sobre `machine.json` (último fotograma de un clip contra el primero del siguiente) para todos los sprites:

- `reich_shot.shot2` → `smoulder`: salto de (24, 24). **Es el del punto 2.**
- `loader_unload.seq1`/`seq2` → `reverse`: el robot empieza 2 px a la derecha y mide 37 de ancho en vez de 47 (cambia el lienzo, no el pie).
- `loader_unload.seq1` (empieza en x 104, 47 de ancho, centro 127) contra donde lo deja `loaderRoutine(5)` (se para en (120,128), `machine.ts`
  línea 45): unos 7 px de salto al empezar a descargar. Es el candidato más claro para lo que se ve en la sala 2 tras salir del horno.
- `loader_unload.reverse` (acaba en x 96–133, centro 114) → el robot que sigue (`loaderRoutine(9)` arranca en (112,128)): 2 px, no se nota.
- `low_barrel.down` → `.in`: 3 px, sin importancia. El resto de pares (`eye_bolt`, `low_lift*`, `lift_*`) no empalma a propósito.

No se ha confirmado cuál es el robot que ve el owner. Hay que mirarlo en pantalla antes de tocar nada.

### 4. La plataforma del horno, por delante de Foster

`machineVisuals.ts` fija `LOW = { feet: 183 }` para los tres ascensores bajos, con el comentario «STEVE_SPY_LOGIC: el ascensor bajo tapa a
Foster salvo que pise la franja de delante (y ≥ 184)». Es decir, el código **hace** que la plataforma tape a Foster siempre que está por encima
de esa franja. O se leyó mal el guion original o el owner ve un caso que no se contempló (por ejemplo, Foster subido a la propia plataforma).
Pendiente: leer STEVE_SPY_LOGIC, ver el caso en pantalla y decidir. No se cambia sin eso.

### Orden propuesto

1. Puerta (1), por ser común a otras puertas del juego, con el cambio de motor aparte y su prueba.
2. Cadáver (2), un cambio pequeño en `machineVisuals.ts`.
3. Barrido de empalmes (3): una prueba que compare, para cada sprite encadenado, el último fotograma con el primero del siguiente.
4. Plataforma (4), tras leer el original.

### 5. Personajes que se pintan por delante de otros (taller, Jobsworth junto al panel; captura del owner)

Sin reproducir en pantalla. Lo que se sabe del código:

- El orden entre actores sale de `actorRenderOrder(scene, z)` (`engine-renderer-r3f/src/scene/cameraFollow.ts`): **su z, pero solo si la escena
  tiene algún plano o sprite con `baseZ`; si no, 0 para todos** y manda el orden de three.js por distancia al centro del sprite. Con la cámara
  inclinada, un sprite alto tiene el centro más cerca de la cámara que uno bajo, aunque sus pies estén más lejos: queda **por delante**.
  Esto explicaría un personaje alto (Foster, Jobsworth) sobre uno bajo (Joey) en escenas sin `baseZ`.
- El taller (`S4`) sí tiene planos con `baseZ` (`room.ts:43`), así que ahí el orden debería ser el de los pies: allí el fallo no sale de esa
  regla y hay que verlo en pantalla (z real de Foster y de Jobsworth en la captura: Foster (152,136) delante de Jobsworth (192,120)).
- Prueba que falta: recorrer las escenas de BASS y comprobar, con dos actores solapados, que el de pies más cercanos se pinta encima.
- Duda para el owner: en la captura, ¿«Joey» es el robot (el bulto de la izquierda) o Foster?

### 6. Helicóptero (sala 8): Foster crece antes de salir. Causa encontrada (29-12-2026)

`sky/industry.json`, `down_exit_s8`: el guion empieza con `{"addFlag":"foster.set","by":1}`, y solo después hacen `wait 80` y `changeScene`.
`BassAdventure.tsx` elige el juego de sprites de Foster con `foster.set` (`playerSet`, `useFoster`), y el cambio es inmediato: **en la sala 8,
todavía en pantalla, Foster pasa de pequeño a grande**. En `right_exit_s7` (sala 7 → 8) pasa lo contrario, con `by: -1`.
Se repite en más salidas: industry 7 y 8; belle 19, 23, 28 y 29 (la marca va la primera, antes de `changeScene`); y con la marca algo antes de
`changeScene`: linc 90 y 91, under 74, belle 10, park 36 y 37.
Arreglo: en `sky/load.ts`, al convertir el guion, mover cada `addFlag foster.set` a **justo después** del primer `changeScene` de la misma lista
(así «aguanta la escala» en la sala que se deja y se ve bien en la siguiente). Prueba: un guion de salida no puede cambiar `foster.set` antes de
cambiar de escena.

### 7. Volver al ascensor por la puerta de la fábrica (salas 12 → 7): entra por otro sitio

`industry.json`, sala 12, `factory_exit`: `[{"placePlayer":[248,112]}, {"lockInput":true}, {"wait":80}, {"changeScene":7,"spawnPosition":[246,124]}, …,
{"walkTo":[216,144]}]`. El `placePlayer` (248,112) corre **en la sala 12**, antes del cambio (Foster salta de sitio mientras se va), y luego aparece
en la 7 en (246,124), 12 px más abajo y 2 más a la izquierda. Si el original fijaba la posición de Foster para la sala nueva (como parece: es el
único guion de todos los skies con `placePlayer` antes de `changeScene`), la entrada correcta sería (248,112), junto al pie de la puerta (que va de
x 228 a 234 y llega a y 104), y no (246,124). Falta confirmarlo con el guion original (compact de `factory_exit`).

### 8. El cursor desaparece al elegir en una conversación

`bassUi.tsx`, línea ~425: el puntero dentro de la escena solo se pinta con `pointer && !touch && !locked && !paused`, y `BassCursor.tsx` esconde el
de la página sobre `[data-game-cursor]` (toda la pantalla). Casi todas las conversaciones (por ejemplo `skorl_guard`, `robot soldando`) empiezan
con `lockInput(true)` y las elecciones salen **con la entrada bloqueada**: no se pinta ninguno de los dos y el puntero no se ve ni sobre el
lienzo ni sobre las frases. Arreglo: pintar el puntero en la escena también cuando hay elecciones en pantalla (`useDialogueStore`:
opciones visibles), aunque `inputLocked` sea cierto; y la etiqueta, no. Prueba: con una conversación abierta, el puntero existe.

### 9. Taller/sala 18: el hombre se pinta por delante de Foster (visto en pantalla)

Reproducido (captura local `.playwright-mcp/zz-bass-room-18.png`, partida inyectada desde el recorrido): el hombre sentado junto al panel se pinta sobre
Foster aunque Foster tiene los pies más abajo. En la sala 18 no hay sprite de ese hombre en `sprites["18"]` (solo monitor, vapor, puerta, palancas,
`foster`), así que es un personaje; hay que ver su `position`/`height` y el orden con el jugador. Sin resolver.

### 10. Elegir en las conversaciones con el teclado (pedido del owner, 29-12-2026)

Pedido: elegir con **W y S además de las flechas** (igual que el movimiento) y confirmar con **Enter o la tecla E**.

Estado del código:
- El motor ya tiene la navegación: `navigateChoices` (`engine-renderer-r3f/src/hooks/dialogueLogic.ts`) la usan los `DialogueChoices` de fábrica. Admite flechas (con vuelta), Inicio y Fin, Enter y Espacio, y los dígitos del 1 al 9. **No** admite W, S ni E.
- `BassChoices` (`app/demos/bass-ref/bassUi.tsx`, ~línea 442) es propio: pinta las frases como imágenes, resalta solo con el **ratón** (`pointer`) y solo
  sabe responder a Enter o Espacio en una frase con el foco (`tabIndex=0`). Con el teclado no se puede moverse entre opciones ni hay ninguna resaltada de entrada.
- El movimiento con W/A/S/D ya está en `adapters/keyboardInput.ts` y `useKeyboardMovementInput.ts`. Con las opciones en pantalla la entrada está bloqueada,
  así que W y S no chocan con el movimiento.

Propuesta, en dos partes:
1. **Motor** (`navigateChoices`): `w` y `s` se comportan como `ArrowUp` y `ArrowDown`; `e` como `Enter`. Test en `__tests__/dialogue.test.ts`.
   Cuenta como API pública de comportamiento: se anota en la guía de autoría y en el contrato.
2. **BASS** (`BassChoices`): una opción activa (posición), con el teclado y con el ratón; resalta la activa con `row.lit`, se mueve con `navigateChoices`
   y confirma con `onChoose`. Al mover el ratón, manda el ratón; al pulsar una tecla, manda la tecla. Que la primera opción esté activa al abrirse.
   Escuchar `keydown` en `window` mientras haya opciones (el foco no suele estar en ninguna de ellas) y quitar el oyente al cerrarlas.
Conviene hacerlo junto con el punto 8 (el puntero, que hoy tampoco se ve en las opciones) y probarlo con una conversación real.
Misma mejora para Queen y la plantilla: `navigateChoices` es del motor y las dos usan opciones propias, así que lo mejor es que lo lea una sola función.

### Resultado (29-12-2026)

Contrastado con los guiones originales desensamblados y visto en el navegador.

| Punto | Estado | Qué era |
|---|---|---|
| 1. Puerta de la cornisa | **Corregido** | El original va a (72, 120) con la puerta cerrada y a (40, 112) abierta (guion 4144). Se quedó solo el segundo. No hace falta cambiar el motor |
| 2. Cadáver del horno | **Corregido** | El guion 4215 usa `fnRunFrames`, que ignora las coordenadas de la secuencia. También en la herramienta de extracción |
| 3. El robot tras su animación | **Sin reproducir** | Joey en el horno, Joey en la sala 6 y el transportador acaban donde empieza lo siguiente. Falta saber qué robot y en qué sala |
| 4. Plataforma sobre Foster | **Corregido** | La regla era correcta, pero la franja de delante empieza en la fila 180 y no en la 184: se notaba andando con el teclado |
| 5 y 9. Orden de dibujo | **Corregido** | La extracción ponía «siempre delante» a quien tiene dibujos propios (salas 14, 18, 21, 27, 31, 38, 72, 73, 76, 81 y 82). Ahora se ordenan por donde pisan. El caso del taller no se ha reproducido |
| 6. Foster crece antes de salir | **Corregido** | Su aspecto cambia tras el corte, en todas las salidas |
| 7. Sala 12 → 7 | **Corregido** | Llega a (248, 112), el sitio del original (`rs_foster_12_7`) |
| 8. Puntero en las conversaciones | **Corregido** | |
| 10. Conversaciones con el teclado | **Hecho en el motor** | `useChoiceKeys`: flechas o W y S, y Enter, Espacio o E. Lo usan BASS, Queen y el selector de serie |

Pruebas: `demo-content/bass-full/joins.test.ts`.

### Puertas: el camino por dentro del hueco (29-12-2026)

Visto por el owner en la sala 7: para entrar en la fábrica, Foster se paraba delante de la barandilla. El original anda por celdas libres que quedan detrás de las
paredes; el extractor solo exportaba el suelo visible y movía cada destino al punto de suelo más cercano. Ahora `build.mjs` (fuera del repositorio) calcula ese camino con la
rejilla del juego: `door` en las 18 salidas que lo necesitan y `via` en las llegadas. `load.ts` los anda con `straight`. Antes de tocar una puerta, mirar esos campos.

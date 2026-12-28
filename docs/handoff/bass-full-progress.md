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

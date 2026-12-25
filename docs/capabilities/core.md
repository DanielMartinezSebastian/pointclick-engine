# Capacidades del core

Paquete `@pointclick-engine/engine-core`. Snapshot: [estado general](README.md).
La API exportada está en [src/index.ts](../../packages/engine-core/src/index.ts).
Los modelos extensos están en [game/types](../../packages/engine-core/src/game/types/index.ts).

## Runtime e integración

- `createGameRuntime`: registra escenas, ítems, reglas y árboles de diálogo; expone comandos,
  eventos, scripts y handlers del host. `dispose` limpia suscripciones y ejecución.
- Registros y consultas de contenido; adaptación `toRuntimeScene`; acceso a estado y acciones.
- Bus tipado, command bus y eventos de cambios de escena, movimiento, inventario, diálogo,
  audio, i18n, flags, guiones y bloqueo de entrada. `emit`/`call` permiten ampliar comportamientos.
- Puertos para bucle, entrada, viewport, audio, i18n y reloj; adaptadores headless y reloj controlable.
- Stores para escena/jugador, inventario, objetos colocados, mundo, interfaz, audio y traducción.
  La arquitectura actual usa stores compartidos: no asumir aislamiento de varios juegos simultáneos
  por crear varios handles de runtime.

Ver [runtime](../../packages/engine-core/src/game/runtime/index.ts),
[commands](../../packages/engine-core/src/game/commands/index.ts),
[events](../../packages/engine-core/src/game/events/index.ts) y
[ports](../../packages/engine-core/src/ports/index.ts).

## Escenas, movimiento y geometría

| Capacidad | Comportamiento |
|---|---|
| Suelo y muros | Límites, muros rotados, huecos, activación por condición |
| Zona transitable | Contorno poligonal y agujeros; planificación de caminos evitando obstáculos |
| Jugador | Destino, camino, finalización/aborto, parada, respawn y colocación instantánea |
| Salidas | Colisión, drop, consumo o interacción con ítem; spawn, destino y diálogos de transición |
| Condiciones de salida | `when` y guion `blocked`; reglas de entrada e ítems iniciales sembrados una vez |
| Espacios de autoría | Proyección pantalla/mundo, espacio en píxeles, ayudas de construcción y profundidad |
| Composición | Datos y cálculo puro para planos, máscaras, parallax, sombras, luces y atmósfera |

El core calcula reglas y geometría; el renderer representa la escena y conecta el movimiento visible.
Ver [logic](../../packages/engine-core/src/game/logic/index.ts) y pruebas
[walkable](../../packages/engine-core/src/__tests__/walkable.test.ts),
[walls](../../packages/engine-core/src/__tests__/walls.test.ts),
[sceneProjection](../../packages/engine-core/src/__tests__/sceneProjection.test.ts).

## Puzles, inventario y conversaciones

- Inventario por slots y cantidades; recoger, soltar, consumir, devolver y colocar ítems;
  reglas de interacción y eventos de rechazo/capacidad. `inventory:pickup` y `inventory:drop`
  tienen ejecutores. Uso desde inventario y combinación de dos ítems mediante ramas.
- Hotspots `look`, `use`, `talk`; ramas por ítem y respuesta por defecto; visibilidad por estado;
  acercamiento y orientación. Las condiciones se vuelven a evaluar al llegar.
- Selección de hotspots por proximidad o por orden de lista (`hotspotPick: "listOrder"`).
- Flags booleanas, numéricas o de texto; escenas visitadas. Condiciones de igualdad, rangos,
  inventario, objeto colocado, escena actual y visitada; composición `all`, `any`, `not`.
- Árboles de diálogo con líneas, opciones condicionales, acciones y eventos. `say` lleva clave
  de texto y speaker; espera al cierre de la línea para continuar.

Ver [narrative](../../packages/engine-core/src/game/narrative/index.ts) y
[guías de autoría](../authoring/README.md). Pruebas: `hotspots.test.ts`, `dialogueTrees.test.ts`,
`inventoryCommands.test.ts`, `itemCombine.test.ts`, `itemUse.test.ts` en
[src/__tests__](../../packages/engine-core/src/__tests__).

## Guiones y ejecución concurrente

Las acciones son datos TypeScript serializables. `act`, `branch` y `otherwise` construyen:

| Grupo | Acciones |
|---|---|
| Estado y objetos | `setFlag`, `addFlag`, `setRandom`, `giveItem`, `removeItem`, `placeItem`, `removePlacedItem` |
| Flujo | `branch`, `loop`, `leave`/`again`, `wait`, `waitForFlag`, `waitUntil` |
| Escena y movimiento | `changeScene`, `walkTo`, `placePlayer`, `face`, `npcWalkTo` |
| Presentación e integración | `say`, `startDialogue`, `playSfx`, `focus`, `animate`, `lockInput`, `emit`, `call` |

- Cola FIFO por carril (`lane`); carriles distintos pueden progresar a la vez. `interrupt` actúa
  en el carril seleccionado. Cancelación individual o por carril; limpieza de esperas y locks.
- Handle `ScriptRun`: `done`, `cancel`, `pause`, `resume`, `position`. La pausa se aplica al
  terminar la acción actual. La posición identifica la acción, no los milisegundos restantes.
- `createSequencer().run(script, { from })` reanuda el mismo guion repitiendo la acción guardada.
  El tipo público de `GameRuntime.runScript` expone `interrupt` y `lane`, pero aún no `from`.
- Reloj y aleatoriedad inyectables para pruebas deterministas. Bucles sin espera ceden al reloj.
- Handlers registrados por el host para efectos que exceden el vocabulario declarativo.

Ver [actions](../../packages/engine-core/src/game/narrative/actions.ts),
[sequencer](../../packages/engine-core/src/game/narrative/sequencer.ts),
[scriptLoops](../../packages/engine-core/src/__tests__/scriptLoops.test.ts) y
[sequencerFlow](../../packages/engine-core/src/__tests__/sequencerFlow.test.ts).

## NPCs y compañeros

- NPC con personaje, posición, orientación, altura, caja clicable, verbos, diálogo y condiciones.
  `drawnWhen` permite mantener la interacción mientras un sprite de escena dibuja su animación.
- Seguimiento con distancia/velocidad, planificación de rutas y obstáculos; no desplazamiento
  directo atravesando muros. `follow.park` elige lugares permitidos cerca del jugador y lo mira.
- Movimiento por guion con `npcWalkTo`, escena, origen, velocidad, espera y orientación al llegar.
  `null` libera el destino para volver al seguimiento. Suelo y margen propios por NPC.
- Movimiento y poses fuera de pantalla conducidos por el reloj del core; rutinas de fondo que
  pueden continuar al cambiar el jugador de sala. El host define cuándo arrancarlas y reponerlas.
- Planificador puro de gestos de reposo; la reproducción de clips pertenece al renderer.

Pruebas: [npcBackground](../../packages/engine-core/src/__tests__/npcBackground.test.ts),
[followPark](../../packages/engine-core/src/__tests__/followPark.test.ts),
[idleScheduler](../../packages/engine-core/src/__tests__/idleScheduler.test.ts).

## Sonido, idioma, guardado y pruebas

- Modelo de sonidos por categoría, reglas ligadas a eventos, música de escena y variantes por
  estado, incluida una variante silenciosa. Volumen, mute, fades, precarga y repetición mediante
  `AudioPort`. El core no incorpora una implementación Web Audio ni archivos de música.
- Diccionarios y locales, traducción y fallback, comandos/eventos de idioma, adaptador headless.
- Snapshot versionado: escena, posición opcional, inventario, objetos colocados, escenas ya
  sembradas, flags, visitas y datos extra del host; migración del formato anterior.
- `game:save`, `game:load`, `game:reset`, almacenamiento inyectado. Guardar no serializa el
  proceso completo del secuenciador; las rutinas persistentes requieren restauración del host.
- `validateContent`: referencias, estructura y consistencia del contenido; validación en desarrollo
  y opción de fallo explícito. No sustituye a comprobar que cada recurso existe en disco o red.
- Subpath `/testing`: `createPlaythrough`, reloj controlado y adaptadores sin renderer para probar
  escenas, acciones y recorridos de puzles.
- Tipos y utilidades de cinemática de actores y de `CutsceneSequence`: pantallas, fundidos,
  animaciones completas o por parches, voces/subtítulos, música y esperas; renderizados por R3F.

Pruebas: `saveGame.test.ts`, `validateContent.test.ts`, `audioRules.test.ts`, `cutscene.test.ts`,
`miniAdventure.playthrough.test.ts` en [tests](../../packages/engine-core/src/__tests__).

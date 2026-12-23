# Evaluación: un motor de aventuras point & click clásicas (LucasArts / SCUMM)

Fecha: 2026-12-23. Base: lo aprendido al montar *Beneath a Steel Sky* sobre el motor. Para el móvil, ver además
[`mobile-classic-adventures-2026-12-23.md`](mobile-classic-adventures-2026-12-23.md).

Objetivo: que un juego clásico (salas de 320x200, actores, verbos, inventario, diálogos, cinemáticas) se pueda
escribir solo con contenido y piezas del motor. Hoy la referencia de BASS necesita unas 900 líneas de interfaz
propia (`bassUi.tsx`, `BassRef.tsx`) y piezas de cámara y de entrada que deberían ser del motor.

## Qué ya está bien

- **Narrativa declarativa:** condiciones, ramas, diálogos con opciones de un uso, guiones con espera,
  `createPlaythrough` y `validateContent`.
- **Lo añadido hoy:** sprites de escena, acciones, acompañantes, puntos de parada con orientación, hablar por
  dirección, entrada andando y reposo aleatorio. Es lo que pide un juego de este tipo.
- **Interfaz sustituible:** `speechBubble`, `verbMenu`, `dialogueChoices` y `overlay`. Con ellas se calcó la interfaz
  de BASS sin tocar el motor.
- **Estado:** separación core/renderer limpia; los paquetes no dependen de la demo.

## Core: qué cambiar (por prioridad)

| # | Cambio | Por qué |
|---|--------|---------|
| 1 | **Paseo bloqueado termina.** Si el destino es inalcanzable, ir al punto alcanzable más cercano, acabar el paseo y emitir `player:walkBlocked`. | Hoy el paseo puede quedar activo para siempre, deslizándose contra una valla: es el fallo intermitente del smoke de la plaza. Un guion con `walkTo` se cuelga. |
| 2 | **Verbos por botón.** `buttonVerbs: { primary, secondary }` en el juego o la escena, y el botón que abrió el menú en `VerbMenuProps`. | Cada juego de dos botones tiene que adivinar con qué botón se pulsó. BASS lo hace a mano (`rightAt` y `leftAt`) y tuvo dos fallos. |
| 3 | **Entradas por puerta.** `entries: { [desde]: { spawn, walkTo, facing } }` en la escena, y `changeScene(id, { entry })`. | Hoy el mismo destino se repite en cada salida y en cada transición. En SCUMM y BASS es un dato de la sala de llegada. |
| 4 | **Actor genérico.** Jugador y NPC con las mismas capacidades: andar con ruta, girar, hablar, animar, ser controlado y cambiar de jugador. | El jugador es un caso aparte (`GameTouchSpriteRuntime`). `npcWalkTo` solo vale para acompañantes. SCUMM trata a todos igual. |
| 5 | **Guiones concurrentes y cinemáticas.** Varios guiones a la vez, `cutscene` saltable (como la tecla ESC de SCUMM), `onExit` de sala, temporizadores y variables locales. | Las animaciones de fondo, los NPCs con rutina y las secuencias largas hoy se resuelven con banderas y esperas. |
| 6 | **Animaciones con estado guardado.** La animación actual de cada sprite, la posición de los acompañantes y la pista de música, en la partida. | Al cargar, un objeto ya usado vuelve a su animación inicial (por eso el billete repite su impresión). |
| 7 | **Clases de objeto.** Cogible, intocable, «usar con» (frase *Usar X con Y*) y nombre dinámico. | El inventario y los verbos de SCUMM dependen de ellas. Hoy van por convenciones de contenido. |
| 8 | **Audio de juego.** Canal de voz (talkies), música con puntos de transición (al estilo iMUSE), ambientes por sala y el desbloqueo web como pieza reutilizable. | La lógica de desbloqueo vive en la app (`platform-web-audio.ts`) y otros proyectos la perderían. |

## Renderer: qué cambiar (por prioridad)

| # | Cambio | Por qué |
|---|--------|---------|
| 1 | **`<PixelArtStage>`:** tamaño de render exacto, `dpr` real, filtrado sin suavizar, color sin tone mapping y una capa de interfaz en píxeles nativos. | Hoy lo monta cada juego: `FlatColors`, la caja escalada, `--dpr` y `NativeImage` en BASS. Es lo primero que necesita cualquier juego clásico. |
| 2 | **Cámara de sala con desplazamiento:** `usePixelWindowCamera`, que siga al jugador, vaya a quien habla, permita arrastrar y vuelva sola. | Las salas de SCUMM son más anchas que la pantalla. Hoy son unas 40 líneas en `BassRef.tsx`, con las funciones puras ya en el motor. |
| 3 | **Kit de interfaz clásica:** barra de 9 verbos con línea de frase, inventario con flechas, cursores por estado, texto sobre la cabeza con reglas de colocación y fuente de mapa de bits. | Son las piezas comunes de LucasArts y Revolution. BASS las tiene escritas a mano para su caso. |
| 4 | **Precarga con memoria acotada.** Liberar las texturas de escenas lejanas, controlar el crecimiento de `THREE.Cache` e informar del progreso. Lista explícita de recursos por escena como alternativa al recorrido. | La precarga de hoy acierta, pero solo acumula. En un juego de 80 salas, la memoria crecería sin parar. |
| 5 | **Entrada unificada.** El joystick y su modo flotante, en el renderer como adaptador de `getMobileInput`, y tests en DOM de `useTouchMouseButtons`. | Hoy el joystick vive en la app y el reenvío de eventos táctiles no tiene tests de integración. |
| 6 | **Un solo cálculo de puntero.** El rayo, el hover de la interfaz y las dianas de soltar deben calcular el punto igual. | El fallo de Android vino de dos cálculos distintos: el nombre salía bien y la acción caía en otro sitio. El de los eventos reales sigue con `offsetX`, por prudencia. |
| 7 | **Hover genérico** (`HoverLabel`) en la interfaz por defecto. | La lupa y el ratón solo enseñan nombres si el juego los pinta. |

## Estabilidad del proyecto

- **Finales de línea.** Hay ficheros con CRLF y LF mezclados, y los parches automáticos fallaron por eso varias
  veces. Propuesta: un `.gitattributes` con `* text=auto eol=lf`.
- **Smoke de la aventura.** Depende del punto 1 del core. Mientras tanto, el recorrido de la plaza falla a ratos.
- **Validación visual automática.** Un arnés que compare capturas del motor con capturas de referencia por diferencia
  de píxeles. Los errores de hoy (billete desplazado, puntos de parada) se ven así a la primera.
- **Herramientas de extracción.** Las de BASS viven fuera del repo. Para otros juegos SCUMM convendría un paquete de
  importación: fondos, máscaras, rejillas o cajas de paso, actores y textos al formato del motor. Los ficheros
  de cada juego no entrarían en el repo.

## Orden recomendado

1. Core 1 (paseo bloqueado) y estabilidad (finales de línea, smoke).
2. Renderer 1 y 2 (escenario y cámara de pixel art). Con ellos, BASS pierde la mitad de su código propio.
3. Core 2 y 3 (verbos por botón, entradas) y renderer 3 (kit de interfaz clásica).
4. Core 4 y 5 (actor genérico, guiones concurrentes): es el cambio de fondo, con un ADR antes.
5. El resto, según lo pida el siguiente juego de referencia.

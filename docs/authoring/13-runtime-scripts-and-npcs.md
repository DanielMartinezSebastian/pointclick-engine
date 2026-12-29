# Guiones de fondo, personajes y audio (candidato 0.7.0)

Complementa [condiciones y acciones](02-conditions-and-actions.md) y
[NPCs y diálogos](03-dialogues-and-npcs.md), [animación clásica](09-classic-animation.md),
[cutscenes](11-cutscenes.md) y [NPCs en paralelo](12-background-npcs.md). Esta guía reúne
el contrato reciente y añade bucles, esperas, pausas y límites de restauración. Las firmas reales están en
[actions.ts](../../packages/engine-core/src/game/narrative/actions.ts),
[sequencer.ts](../../packages/engine-core/src/game/narrative/sequencer.ts) y
[CharacterDefinition](../../packages/engine-renderer-r3f/src/sprite/character.ts).

## Ejecutar una rutina sin bloquear la interacción principal

```ts
import { act, cond, type GameRuntime, type Script } from "@pointclick-engine/engine-core";

export function startPatrol(runtime: GameRuntime) {
  const patrol: Script = [
    act.loop([
      act.npcWalkTo("guard", [3, 0, 4], { sceneId: "hall", wait: true, facing: "west" }),
      act.wait(800),
      act.npcWalkTo("guard", [-3, 0, 4], { sceneId: "hall", wait: true, facing: "east" }),
      act.wait(800),
    ], { while: cond.not(cond.flag("guard.offDuty")), label: "patrol" }),
  ];
  return runtime.runScript(patrol, { lane: "guard-patrol", interrupt: true });
}
```

La escena `hall` debe estar registrada y contener el NPC `guard`. Los destinos son coordenadas
de mundo. Una orden fuera de pantalla progresa por `ClockPort`; no depende de que su sprite esté
montado. El host arranca la rutina una vez y conserva el handle para cancelarla al cerrar el juego
o reconstruirla tras cargar. No arrancarla otra vez en cada render de React.

Cada carril es FIFO. `interrupt: true` cancela el actual y la cola **de ese carril**. La interacción
normal usa el carril principal; una rutina de fondo no debería apropiarse del diálogo o del jugador
sin coordinarse con él. Los locks de entrada se agregan por propietario y se liberan al finalizar
la ejecución. `runtime.dispose()` cancela y limpia el runtime.

## Esperas, contadores y bucles

```ts
const script: Script = [
  act.addFlag("attempts"),                 // suma 1; sin valor previo parte de 0
  act.setRandom("choice", 3),             // entero 0, 1, 2 o 3 (máximo incluido)
  act.waitUntil(cond.flag("power.ready")),
  act.loop([
    act.wait(200),
    act.branch(
      { when: cond.flag("alarm.stopped"), do: [act.leave("alarm")] },
    ),
  ], { label: "alarm" }),
];
```

`waitForFlag(name, value)` espera igualdad. `waitUntil` acepta una condición compuesta y reevalúa
al cambiar flags, inventario o escena. `while` se comprueba al terminar una vuelta: no es una
comprobación inicial previa a ejecutar el cuerpo. `leave()` sale del bucle más cercano;
`leave(label, { again: true })` inicia su siguiente vuelta. Un cuerpo sin espera cede al reloj;
para una rutina real es preferible expresar explícitamente su cadencia.

## Pausar y restaurar el progreso de un guion

`run.pause()` se detiene después de acabar la acción actual; `run.resume()` continúa el mismo
handle. `run.position()` devuelve un camino de índices serializable, o `null` antes de comenzar
/después de terminar. El secuenciador de bajo nivel admite `sequencer.run(sameScript, { from })`.
La acción donde se guardó vuelve a ejecutarse completa; no recupera el tiempo restante.

El tipo público de `GameRuntime.runScript` todavía no expone `from`. No documentar un ejemplo
`runtime.runScript(script, { from })` ni forzar un cast para fingir que forma parte de su contrato.
El guardado estándar conserva mundo/inventario/escena, no la ejecución completa del secuenciador.
Para restaurar rutinas, el host guarda sus fases/datos extra y las vuelve a iniciar de forma
idempotente; un cambio de estructura del guion invalida los índices guardados de otro guion.

## Movimiento, colocación y animación

- `act.walkTo(position)` espera a que el jugador llegue o aborte. `act.placePlayer(position)`
  cambia su posición sin caminar: sirve al terminar una animación que ya lo ha desplazado.
- `act.face("east")` cambia su orientación. `approachFacing` permite girarlo antes de usar
  un hotspot o conversar con un NPC.
- `act.npcWalkTo(id, position, options)` admite `sceneId`, `from`, `speed`, `wait` y `facing`.
  Con `position: null` libera el destino para recuperar el seguimiento configurado.
- `act.animate(target, name, { wait, sceneId, durationMs })` reproduce una acción del jugador,
  NPC o sprite. El target `"player"` usa `CharacterDefinition.actions`; otros ids deben existir.
  El renderer notifica el final de los clips visibles; las poses de NPC con `sceneId` requieren `durationMs` y usan reloj.

## Compañeros y representación alternativa

`GameSceneNpc.follow` admite `distance` y `speed`. La ruta usa obstáculos y suelo transitable;
`navigationGround`/`navigationPadding` permiten una zona propia para el NPC. `height` fija su altura
sin heredar la escala del jugador. `follow.park` admite `spread: [x,z]`, `everyMs` y zonas
`{ rect: [minX,minZ,maxX,maxZ], allow }`: entre zonas que contienen un punto gana la última.

`visibleWhen` controla la presencia del NPC. `drawnWhen` solo controla su sprite: puede seguir
siendo interactivo mientras una animación de escena lo representa. No ocultar toda la presencia
con `visibleWhen` si aún se debe poder hablar con él.

`clickableWhen` controla solo el clic: mientras no se cumple, el NPC se ve, pero el clic llega a lo que tenga detrás.
Sirve para quien duerme, está muerto o participa en una escena sin control.

Para que un paseo acabe justo en su destino, aunque caiga en un umbral o fuera de cuadro, usa
`act.walkTo(destino, { through: true })`, o `approachExact: true` en el hotspot. Sin ello, el jugador se aparta del borde.
Por dentro de una puerta o detrás de una pared, donde no hay suelo, `act.walkTo(paso, { straight: true })` va en línea recta: un paso por cada esquina.

En `CharacterDefinition`, `stand` conserva la última orientación; `speakingByDirection` selecciona
el habla orientada (fallback `speaking`); `idleLoop` anima el reposo completo; `idleVariants` contiene
clips con peso y `idlePause` limita la pausa aleatoria entre gestos. Peso cero excluye una variante.
Los clips se interrumpen al hablar o actuar. Un gesto del personaje no exige un temporizador propio
por NPC en el código del juego.

## Música por estado y cutscenes

`GameScene.music` puede declarar una pista base y `variants` con condiciones. La primera variante
aplicable selecciona la pista; una variante con `trackUrl: null` permite silencio. El enlace de audio reevalúa
el estado y lo envía al `AudioPort`. Respetar `loop: false` para pistas de una sola reproducción.
`act.playSfx` sirve para un efecto puntual; volumen, mute y fades se gestionan por el sistema de audio.
El host implementa Web Audio y desbloquea el audio según las políticas del navegador.

`CutsceneSequence` es un formato normalizado distinto del guion de aventura. Describe pantallas,
animaciones por hojas/parches, voces/subtítulos, fundidos, sonido, música y esperas. Se valida con
`validateCutscene` y se presenta con `CutscenePlayer`; el importador de un juego traduce sus datos
a este formato. No es una promesa de leer directamente los archivos de cualquier aventura.

## Validación útil

Probar las rutinas con un reloj controlado y `random` inyectado. Cubrir cancelación, cambio de sala,
vuelta del NPC durante el acercamiento, carga de partida y el caso de destino inaccesible.
Referencias ejecutables: [npcBackground.test.ts](../../packages/engine-core/src/__tests__/npcBackground.test.ts),
[scriptLoops.test.ts](../../packages/engine-core/src/__tests__/scriptLoops.test.ts),
[scriptedNpc.test.ts](../../packages/engine-renderer-r3f/src/__tests__/scriptedNpc.test.ts).
Una prueba headless comprueba lógica; la escala, encuadre y resultado visual requieren su revisión aparte.

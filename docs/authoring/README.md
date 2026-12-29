# Guía de autoría

Cómo escribir una aventura con el motor (candidato local 0.7.0): escenas, puzzles y diálogos como **datos** TypeScript, sin callbacks. Modelo y motivación: [`../architecture/10-narrative-model.md`](../architecture/10-narrative-model.md) y [ADR-0010](../decisions/0010-declarative-narrative-model.md).

> Core y renderer preparan 0.7.0 en una rama aislada. Publicación pendiente de los gates de [la versión](../releases/0.7.0.md). Inventario completo: [capacidades](../capabilities/README.md).

## Orden de lectura

1. [`01-scenes-and-hotspots.md`](01-scenes-and-hotspots.md) — escenas, transiciones, hotspots y verbos.
2. [`02-conditions-and-actions.md`](02-conditions-and-actions.md) — flags, condiciones, acciones, ramas y `call`.
3. [`03-dialogues-and-npcs.md`](03-dialogues-and-npcs.md) — árboles de diálogo con opciones y NPCs.
4. [`04-items-and-combining.md`](04-items-and-combining.md) — ítems, reglas de drop y combinaciones.
5. [`05-saving-and-testing.md`](05-saving-and-testing.md) — guardado, validación y test de recorrido.
6. [`06-ambience.md`](06-ambience.md) — escala, luces, estados, planos y foco para ambientar una escena.

7. [`07-sprite-normal-maps.md`](07-sprite-normal-maps.md) — herramienta externa y flujo para generar mapas de normales desde sprites existentes.
8. [`08-scene-editor.md`](08-scene-editor.md) — el editor de escenas (`/editor`): colocar, ajustar, jugar y guardar.
9. [`09-classic-animation.md`](09-classic-animation.md) — sprites animados, acompañantes, reposo aleatorio, arte de píxel y bocadillos.
10. [`10-touch-and-portrait.md`](10-touch-and-portrait.md) — clic derecho en táctil, juego a toda pantalla en el móvil con cámara que sigue al personaje, y joystick.
11. [`11-cutscenes.md`](11-cutscenes.md) — introducciones por fotogramas, voces, subtítulos y zonas del mismo fondo.
12. [`12-background-npcs.md`](12-background-npcs.md) — colas paralelas, NPCs fuera de pantalla y sincronización.

13. [`13-runtime-scripts-and-npcs.md`](13-runtime-scripts-and-npcs.md) — Carriles, bucles, pausas, NPCs fuera de pantalla, compañeros, animación y música por estado.
14. [`14-porting-a-classic.md`](14-porting-a-classic.md) — portar una aventura clásica: qué pone el motor, qué escribe el port y en qué orden.
15. [`15-floor-areas-and-volume.md`](15-floor-areas-and-volume.md) — zonas del suelo (cerradas, con altura o con guion) y escenas en 3D.
16. [`16-players-and-accessibility.md`](16-players-and-accessibility.md) — varios personajes jugables, `onLeave` y jugar sin ratón.
17. [`17-several-games.md`](17-several-games.md) — varios juegos en una página.
18. [`18-settings.md`](18-settings.md) — ajustes de quien juega: volúmenes, idioma, subtítulos y los propios.

## Ejemplos que se ejecutan

Los fragmentos de la guía están copiados de código que corre:

- `packages/engine-core/src/__tests__/fixtures/miniAdventure.ts`: "El faro", una mini-aventura completa (3 escenas, 2 NPC, 5 ítems, 4 puzzles encadenados). Su test `miniAdventure.playthrough.test.ts` la resuelve sin renderer.
- `apps/web-demo/demo-content/`: escenas, ítems y el diálogo `dialogues/guide.ts` de la demo.
- `apps/web-demo/app/example-minimal/page.tsx`: un hotspot y un ítem inicial en una escena, montados con `GameViewport`.

## Lo mínimo: un hotspot que habla

Tomado de `example-minimal/page.tsx`. Una escena con un hotspot `notice` cuyo verbo `look` pone un flag y dice una frase:

```ts
import { act, otherwise, sceneAuthoring, type GameSceneConfig } from "@pointclick-engine/engine-core";

/** Todas las posiciones son píxeles del fondo (1920x1080): `standAt` es donde van los pies; `boxOver`, una caja que se puede tocar. */
const at = sceneAuthoring();

const SCENE_A: GameSceneConfig = {
  id: "minimal-a",
  label: "Minimal Scene A",
  background: "/assets/background/town.jpg",
  playerSpawn: at.standAt(992, 846),
  // El suelo, trazado sobre el dibujo: por donde pueden ir los pies.
  ground: at.groundWalk([[400, 760], [1200, 700], [1240, 660], [1440, 660], [1500, 740], [1800, 800], [1800, 1060], [400, 1060]]),
  walls: [],
  interactions: [],
  hotspots: [
    {
      id: "notice",
      label: "notice.label",
      ...at.boxOver(1118, 300, 1236, 575, 700),
      verbs: {
        look: [otherwise(act.setFlag("notice.seen"), act.say("notice.look"))],
      },
    },
  ],
};
```

Con un solo verbo, un click lo ejecuta directamente; con varios sale un menú de verbos.

## Textos: `say` y las líneas resuelven una clave

`say`, `line`, `text` y `label` son **claves**, no texto. Se resuelven así (`dialog:trigger`, `packages/engine-core/src/game/runtime/executors.ts`):

- Con reglas registradas: `rules: [{ key, phrases }]` en `createGameRuntime` (o `registerRule`). Se elige una frase al azar.
- O con un `dialogAdapter` propio que traduzca la clave, como hace la demo (`apps/web-demo/app/lib/engine/runtime/demoViewportOptions.ts`).
- Sin ninguno de los dos se muestra la clave literal.

```ts
const created = createGameRuntime({
  scenes: [SCENE_A, SCENE_B],
  items: [TROPHY_ITEM],
  rules: [{ key: "notice.look", phrases: ["Un cartel de la plaza: 'SE BUSCA... un buen guía.'"] }],
});
```

## Dónde mirar cuando algo no funciona

| Síntoma | Causa habitual | Guía |
|---------|----------------|------|
| El bocadillo sale sobre el jugador y no sobre el NPC | `speaker` no es exactamente el `id` del NPC | [03](03-dialogues-and-npcs.md) |
| El `onEnter` de "solo la primera vez" no se dispara nunca | Se usó `not(visited(...))` | [02](02-conditions-and-actions.md) |
| El cambio de estado tarda en aplicarse | Va después de un `say`, que espera al cierre del bocadillo | [02](02-conditions-and-actions.md) |
| Aparece la clave en lugar del texto | Faltan `rules` o `dialogAdapter` | esta página |
| El NPC no se puede clicar | El host usa su propio `resolveScene` y no proyecta NPC | [03](03-dialogues-and-npcs.md) |
| Avisos en consola al arrancar | `validateContent` encontró referencias rotas | [05](05-saving-and-testing.md) |

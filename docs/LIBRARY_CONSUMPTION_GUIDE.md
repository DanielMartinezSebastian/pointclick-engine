# Library Consumption Guide

Guía para integrar el Point & Click Game Engine en una aplicación host. Core y renderer están en 0.7.0, sin publicar todavía; ver [validación y límites](releases/0.7.0.md). Ejemplo verificable: `apps/web-demo/app/example-minimal/page.tsx`. Para escribir escenas, puzzles y diálogos: [`authoring/README.md`](authoring/README.md).

## 1. Paquetes

```bash
npm install @pointclick-engine/engine-core @pointclick-engine/engine-renderer-r3f
# + peer deps del renderer (ver packages/engine-renderer-r3f/README.md)
```

| Paquete | Responsabilidad |
|---------|----------------|
| `@pointclick-engine/engine-core` | Runtime agnóstico (`createGameRuntime`, registros, comandos/eventos), stores, reglas, pathfinding, puertos. Sin implementación de DOM/Three/R3F; estado Zustand. |
| `@pointclick-engine/engine-renderer-r3f` | `GameViewport` jugable, hooks de estado, sprites y escena R3F. Depende del core. |

El runtime vive en `packages/engine-core/src/game/runtime/`. Contrato exacto de exports: [`LIBRARY_API_CONTRACT_V1.md`](LIBRARY_API_CONTRACT_V1.md).

## 2. Flujo canónico

Resumen de `apps/web-demo/app/example-minimal/page.tsx` (importa solo de los paquetes): crear el runtime una vez, y montar `GameViewport` cuando exista.

```tsx
"use client";

import { useEffect, useState } from "react";
import {
  createGameRuntime,
  sceneAuthoring,
  sceneTransitionOnCollision,
  type GameItemConfig,
  type GameRuntime,
  type GameSceneConfig,
} from "@pointclick-engine/engine-core";
import { GameViewport } from "@pointclick-engine/engine-renderer-r3f";

/** Todas las posiciones son píxeles del fondo (1920x1080): `standAt` es donde van los pies; `boxOver`, una caja que se puede tocar. */
const at = sceneAuthoring();

const SCENE_A: GameSceneConfig = {
  id: "minimal-a",
  label: "Minimal Scene A",
  background: "/assets/background/town.jpg",
  playerSpawn: at.standAt(992, 846),
  // El suelo, trazado sobre el dibujo: por donde pueden ir los pies.
  ground: at.groundWalk([[400, 760], [1200, 700], [1240, 660], [1440, 660], [1500, 740], [1800, 800], [1800, 1060], [400, 1060]]),
  walls: [], interactions: [],
  // Ítem inicial declarado en la propia escena (sin callback del host).
  initialItems: [
    {
      item: {
        id: "trophy-in-scene-a", itemId: "trophy", interactionId: "trophy-pickup-zone",
        name: "Trophy", spriteUrl: "/assets/trophy/trophy.png",
        worldPosition: at.itemAt(1184, 810), canPickup: true,
      },
    },
  ],
  transitions: [
    sceneTransitionOnCollision({
      id: "transition-a-to-b",
      targetSceneId: "minimal-b",
      ...at.floorZone(1150, 655, 1450, 715),
      spawnPosition: at.standAt(960, 928), targetPosition: at.standAt(960, 795),
    }),
  ],
};

// Resumida: el ejemplo real añade la transición de vuelta B -> A.
const SCENE_B: GameSceneConfig = {
  id: "minimal-b", label: "Minimal Scene B", background: "/assets/background/mazmorra.jpg",
  playerSpawn: at.standAt(960, 840),
  ground: at.groundWalk([[620, 760], [760, 720], [1480, 720], [1560, 900], [1560, 1060], [500, 1060]]),
  walls: [], interactions: [],
};

const TROPHY_ITEM: GameItemConfig = {
  id: "trophy", name: "Trophy", spriteUrl: "/assets/trophy/trophy.png",
  interactionRules: {}, defaultRule: { outcome: "return" },
};

export default function MinimalGame() {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  useEffect(() => {
    const created = createGameRuntime({ scenes: [SCENE_A, SCENE_B], items: [TROPHY_ITEM] });
    setRuntime(created);
    return () => {
      created.dispose();
      setRuntime(null);
    };
  }, []);

  if (!runtime) return null;
  return <GameViewport runtime={runtime} initialSceneId="minimal-a" />;
}
```

Con estos valores por defecto el juego es jugable: personaje incluido, inventario, recogida/colocación de ítems y transiciones. Sin `storage` no persiste la escena; sin `audio` no suena.

## 3. Opciones de `GameViewport`

`GameViewportProps` = opciones de `useGameViewportController` + props de `GameViewportView` + `debug` y `onRuntimeEvent`. Todas son opcionales.

| Para... | Opciones |
|---------|----------|
| **Escena inicial y persistencia** | `initialSceneId` (escena si no hay guardada), `storage` (`SceneProgressStorage`: `loadSceneId`/`saveSceneId`), `startPersistence` (arranca el guardado de inventario e ítems; devuelve su limpieza), `resolveScene` (por defecto, el registro del runtime) |
| **Reglas del juego** | `getPhrase(key)`, `itemContext`, `filterPlacedItems`, `canPickupItems`. Vía avanzada (0.6.0 prefiere los datos de escena, ver sección 5b): `canLeaveScene` (`true` deja salir; `{ text, dialogKey? }` bloquea), `getInitialPlacedItems(sceneId, allItems)` (array = siembra; `null` = no marca la escena como sembrada), `onSceneEnter(sceneId, { showDialog })` |
| **Narrativa (0.6.0)** | `characters` (`Record<string, CharacterDefinition>` para los `characterId` de los NPC), `verbMenu` (sustituye `VerbMenu`), `dialogueChoices` (sustituye `DialogueChoices`), `noActionDialogKey` (frase de `hotspot:noAction`) |
| **Audio** | `audio`: `{ port, defaults, items, transitions, settingsStore, scenes? }`. Sin `audio` no hay sonido. Los sonidos se declaran en datos (`pickupSoundUrl`/`dropSoundUrl` del ítem, `music` de la escena). Solo `outcome: "place"` reproduce el sonido de soltar |
| **Personaje** | `character: CharacterDefinition` (por defecto, el incluido), `spriteRuntimeProps` |
| **Extensión** | `children` (dentro de `<Physics>`, p. ej. puertas), `canvasChildren` (en el Canvas, fuera de `<Physics>`), `overlay` (HTML sobre el canvas), `cameraMode` (`"fixed"` por defecto), `onSceneReady` |
| **Observación** | `runtime` (por defecto, `getGameRuntime()`), `onRuntimeEvent` (callback legacy), `debug` |

## 4. `useGameViewportController` + `GameViewportView`

`GameViewport` es la composición de ambos. Úsalos por separado cuando tu UI necesita datos del controlador (escena actual, estado del diálogo, inventario) fuera del Canvas:

```tsx
import {
  GameViewportView,
  useGameViewportController,
} from "@pointclick-engine/engine-renderer-r3f";

function Game() {
  const controller = useGameViewportController({ initialSceneId: "minimal-a" });
  return <GameViewportView controller={controller} overlay={<p>{controller.sceneId}</p>} />;
}
```

## 5. Comandos y eventos

```ts
import { getGameRuntime } from "@pointclick-engine/engine-core";

const runtime = getGameRuntime(); // null antes de createGameRuntime o tras dispose()

runtime?.executeCommand({ type: "scene:set", sceneId: "minimal-b", spawnPosition: [0, -1.1, 20] });
runtime?.executeCommand({ type: "dialog:trigger", dialogKey: "welcomeMessage" });
runtime?.executeCommand({ type: "inventory:toggle" });

const unsub = runtime?.on("item:pickedUp", (ev) => console.log(ev.itemId));
unsub?.();
```

- `scene:set` acepta `spawnPosition?`; `transition:activate` respeta el `spawnPosition` de la transición.
- `player:stop` aborta una caminata por ruta (emite `player:walkAborted`); **no** detiene el movimiento manual por teclado/joystick.
- Texto de diálogos: `registerRule({ key, phrases })` (o `rules` en `createGameRuntime`) o un `dialogAdapter` propio que traduzca la clave. Sin ninguno, `dialog:trigger` muestra la propia clave.
- Catálogo completo de comandos y eventos: [`architecture/05-bidirectional-communication.md`](architecture/05-bidirectional-communication.md).

## 5b. Narrativa declarativa (incluida en el candidato 0.7.0)

Escenas con `hotspots`, `npcs`, `initialItems` y `onEnter`, transiciones con `when`/`blocked`, ítems con `combine` y árboles de diálogo (`dialogues` en la config) son datos: ver [`authoring/`](authoring/README.md) y [`architecture/10-narrative-model.md`](architecture/10-narrative-model.md).

- Comandos nuevos: `hotspot:interact`, `inventory:combine`, `dialogue:start|choose|advance|end`, `script:run`, `script:cancelAll`, `state:setFlag|clearFlag`, `game:save|load|reset`. Eventos: `hotspot:interacted|noAction`, `dialogue:*`, `item:combined|combineFailed`, `script:started|finished`, `state:flagChanged`, `game:saved|loaded|reset`. Lista en [`LIBRARY_API_CONTRACT_V1.md`](LIBRARY_API_CONTRACT_V1.md) (2.4).
- Guardado: `storage` (y `saveKey`) en `createGameRuntime` activan `game:save` / `game:load`. Una partida de 0.5.0 se migra con `migrateLegacySave`.
- `call` en un guion invoca lo que registres con `runtime.registerHandler(name, fn)`. `validate` en la config valida el contenido (solo en desarrollo por defecto); `dialogKeys` y `handlerNames` amplían la comprobación.
- Si sobrescribes `resolveScene` con tus propias escenas, proyecta tú los NPC con `npcToHotspot` (`toRuntimeScene` lo hace solo para el registro).
- Tests sin renderer: `createPlaythrough` de `@pointclick-engine/engine-core/testing`. Los outcomes `pickup-blocked` e `item-interact` de `item:dropped` son obsoletos.

## 6. Leer estado desde la UI

```tsx
import { useGameActions, useGameState } from "@pointclick-engine/engine-renderer-r3f";

export function SceneSwitcher() {
  const sceneId = useGameState((s) => s.sceneId);
  const { setScene } = useGameActions();
  return (
    <button onClick={() => setScene("minimal-b")}>
      {sceneId} → B
    </button>
  );
}
```

`GameState` = `sceneId`, `scene`, `playerPosition`, `respawnSignal`. `GameActions` también trae `setPlayerPosition` y `requestRespawn`. `GameActions.setScene` es `(sceneId: string) => void`.

Stores reactivos del core (selector de zustand): `useSceneStore`, `useInventoryStateStore` (`slots`), `usePlacedItemsStateStore` (`items`), `useDialogStore`, `useInventoryUiStore` y, en 0.6.0, `useWorldStateStore` (`flags`, `visitedSceneIds`) y `useDialogueStore`. La persistencia va por puerto (`KeyValueStoragePort`). Desde 0.7.0 el core no carga React: estos stores funcionan como hooks cuando se ha importado `engine-renderer-r3f`. Si lo cargas en diferido (`dynamic` con `ssr: false`) y usas los hooks antes, importa `@pointclick-engine/engine-renderer-r3f/stores`, que solo hace ese enlace. Con otro renderer basado en React, llama una vez a `setStoreHook(useStore)`, con el `useStore` de `zustand`. `getState()` y `subscribe()` funcionan siempre.

## 7. SSR

- `GameViewport` y los hooks del renderer llevan `"use client"`: no renderizan en servidor.
- Crea el runtime en `useEffect` y monta el viewport cuando exista (como en el flujo canónico).

## 8. Limitaciones conocidas

- `inventory:pickup` e `inventory:drop` tienen executor en 0.6.0 (solo cambian estado y emiten eventos; los textos los muestra el viewport).
- El renderer no trae UI para combinar ítems: el host lanza `inventory:combine` (la demo lo hace en `GameTouchCanvas.tsx`).
- Las puertas son de la demo (`apps/web-demo/app/lib/engine/runtime/useDoorSystem.ts`), no del motor.
- Los registros de escenas, ítems y reglas son globales de módulo: un solo juego por página.

## 9. Errores comunes

| No hacer | En su lugar |
|----------|-------------|
| Importar `createGameRuntime` o `registerRule` de `engine-renderer-r3f` | Importar del core: `@pointclick-engine/engine-core` |
| Escuchar `item:dropped` para detectar recogidas | Escuchar `item:pickedUp` |
| Montar `GameViewport` antes de crear el runtime | Esperar al runtime (estado + `useEffect`) |
| Crear el runtime varias veces | Un `createGameRuntime()` por juego; `dispose()` al desmontar |
| Esperar que `player:stop` frene el teclado | Solo detiene caminatas por ruta |

## 10. Ver también

- [`LIBRARY_API_CONTRACT_V1.md`](LIBRARY_API_CONTRACT_V1.md) — Superficie soportada y novedades 0.5.0 y 0.6.0
- [`architecture/02-public-api.md`](architecture/02-public-api.md) — Resumen de la API pública
- [`architecture/05-bidirectional-communication.md`](architecture/05-bidirectional-communication.md) — Commands & Events

## Capacidades recientes y compatibilidad

[Inventario completo](capabilities/README.md) y [guía de scripts/NPCs](authoring/13-runtime-scripts-and-npcs.md). Los paquetes se importan con bundler o directamente desde Node (ESM). El core se instala y funciona sin React. Las pruebas en proyectos externos están en la [ficha de versión](releases/0.7.0.md).

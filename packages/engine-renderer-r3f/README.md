# @pointclick-engine/engine-renderer-r3f

React Three Fiber renderer for the [Point & Click Game Engine](https://www.npmjs.com/package/@pointclick-engine/engine-core). Provides `GameViewport`: a playable game in one component.

Version 0.7.0 is prepared on `main`; publication on npm is not confirmed.

## Current capabilities (0.7.0 candidate)

- Character definitions with directional stand/speech, action clips, animated/random idle and per-frame held items.
- NPC companions and scripted movement, interactive alternative representations, verb menus and dialogue choices.
- Pixel art, scene sprites, depth scaling/occlusion, 2.5D planes, parallax, masks, lights, shadows and weather.
- Camera controls, touch button gestures, scene preloading, audio-port wiring and cutscene playback.
- Replaceable viewport/controller presentation, quality settings and integration hooks.

[Complete capability inventory](../../docs/capabilities/renderer.md) · [Advanced authoring](../../docs/authoring/13-runtime-scripts-and-npcs.md) · [Release readiness](../../docs/releases/0.7.0.md).

## Install

```bash
npm install @pointclick-engine/engine-renderer-r3f @pointclick-engine/engine-core
```

Peer dependencies (install in your app):

```bash
npm install react react-dom three @react-three/fiber @react-three/drei zustand postprocessing
```

`@react-three/rapier` is optional: install it only for scenes with real volume, and pass `physics={rapierPhysics}` (from `@pointclick-engine/engine-renderer-r3f/physics`) to the viewport.

Supported ranges: React 18/19 · Three ≥0.150 · R3F 8/9 · Drei 9/10 · Rapier 1/2 · Zustand 4/5 · postprocessing ^6.36.0.

## Quick start

The runtime comes from `engine-core`; the viewport from this package. Create the runtime once, mount the viewport when it exists (`GameViewport` is client-only).

```tsx
"use client";

import { useEffect, useState } from "react";
import {
  createGameRuntime,
  sceneAuthoring,
  type GameRuntime,
  type GameSceneConfig,
} from "@pointclick-engine/engine-core";
import { GameViewport } from "@pointclick-engine/engine-renderer-r3f";

/** Every position is in pixels of the background, drawn at 1920x1080. */
const at = sceneAuthoring();

const TOWN: GameSceneConfig = {
  id: "town",
  label: "Town",
  background: "/assets/background/town.jpg",
  playerSpawn: at.standAt(960, 860), // where the feet go
  ground: at.groundWalk([[120, 700], [1800, 700], [1800, 1060], [120, 1060]]), // the floor, as a polygon
  walls: [],
  interactions: [],
};

export default function Game() {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);

  useEffect(() => {
    const created = createGameRuntime({ scenes: [TOWN] });
    setRuntime(created);
    return () => {
      created.dispose();
      setRuntime(null);
    };
  }, []);

  if (!runtime) return null;
  return <GameViewport runtime={runtime} initialSceneId="town" />;
}
```

With the defaults the game is playable: a placeholder character that needs no files, inventory, item pick-up/placing and scene transitions. Pass your own `character` when you have its art. No persistence and no audio unless you pass `storage` / `audio`: `webStorage` and `WebAudioAdapter` are ready for the browser. A complete example that imports only from the packages: `apps/web-demo/app/example-minimal/page.tsx` in the monorepo. Option groups: [consumption guide](https://github.com/DanielMartinezSebastian/pointclick-engine/blob/main/docs/LIBRARY_CONSUMPTION_GUIDE.md).

Need your own UI around the game state? Use `useGameViewportController` + `GameViewportView` instead of `GameViewport`.

For an embedded preview, put the viewport inside a positioned container with an explicit height
and pass `layout="container"`. The default remains `layout="fullscreen"`. `onSceneReady` signals
that the player assets have loaded; `onBackgroundReady` fires whenever the active background loads.

`LayeredScene` is an experimental, independent image-plane compositor for depth workbenches:
perspective/orthographic cameras, per-plane distance and blur, parallax and transparent painter
occlusion. It does not read the game stores or change `SceneOverlay` semantics. See `/lab/depth`
in the demo and [ADR-0014](../../docs/decisions/0014-layer-depth-laboratory.md) before integrating it into a game.

## i18n / Localization

`useI18n`, `useLocaleDetection`, `I18nProvider` and `LocaleSwitcher` are exported from the root entry point. Dictionaries are registered with `registerDictionary` from `engine-core`. Next.js recipes: [`docs/integrations/nextjs-i18n.md`](https://github.com/DanielMartinezSebastian/pointclick-engine/blob/main/docs/integrations/nextjs-i18n.md).

## Subpath exports

```ts
// Port adapters (implement engine-core interfaces for R3F / browser)
import { useR3FGameLoop, WebKeyboardInput } from "@pointclick-engine/engine-renderer-r3f/adapters";

// React components (canvas, sprites, a subset of scene primitives)
import { GameCanvasCore, CharacterSprite, SceneGround } from "@pointclick-engine/engine-renderer-r3f/components";
```

`GameViewport`, the hooks and the i18n components are only in the root entry point.

## What this package provides

### Viewport

| Export | Description |
|--------|-------------|
| `GameViewport` | Playable game: controller + view with sensible defaults |
| `useGameViewportController` | Hook (no JSX) that runs the generic game hooks and returns what the view and your UI need |
| `GameViewportView` | Presentational view: Canvas, scene, character, items, fade curtain. Extend with `children`, `canvasChildren`, `overlay` |
| `GameCanvasCore` | Minimal R3F `Canvas` shell |
| `GameTouchSpriteRuntime` | Player movement runtime: click-to-move, touch, keyboard |

### Scene primitives

| Export | Description |
|--------|-------------|
| `SceneGround`, `SceneWalls`, `SceneWallPlane` | Ground and collidable walls |
| `SceneBackgroundPlane`, `CameraController`, `CameraFitHeight` | Background and fixed camera |
| `SceneTransitions` | Renders transition zones from `GameSceneTransition[]` |
| `SceneDropTargets`, `PlacedSceneItems` | Inventory drop targets and items placed in the scene |
| `computeWallSegments` | Pure function: converts walls → `WallSegment[]` |

### Sprite

Character clips optionally accept `normalFrames` (one tangent-space normal map per
color frame) and `normalStrength` (0–2, default 1) for per-pixel directional lighting.
Maps must match each frame's canvas and pivot. The game uses its existing active
lights and approximate body-shadow transmission; clips without maps keep their
previous tint. Normal maps use +X right, +Y up, +Z out of the image and are loaded
as non-color data. A standalone `CharacterSprite` can instead receive explicit
`lighting: SpriteVolumeLighting`. See the demo's `/lab/volume` and
[authoring notes](../../apps/web-demo/app/lab/volume/README.md).

Normal-mapped clips can also opt into `rimLight: { strength: 1, width: 1.75 }`
for stylized backlighting on their alpha silhouette (width at a 256px reference
sprite height). `SpriteLightHalo` renders a visible light source with per-pixel
alpha occlusion from a referenced sprite, including its current animation frame
and mirror. It accepts a world-space `SceneLight`, `occluder` mesh ref, `strength`,
`radius`, and optional `onlyBehind` (default true). The caller supplies active
lights; this component does not collect every occluder in a game scene.

| Export | Description |
|--------|-------------|
| `CharacterSprite` | Billboarded sprite driven by a `CharacterDefinition` (clips per direction, optional speaking clip) |
| `DavidSprite` | **Deprecated** — use `CharacterSprite` (also the `clips.ts` exports) |
| `SpeechBubble` | In-world speech bubble |

### Hooks

| Export | Description |
|--------|-------------|
| `useGameState`, `useGameActions` | Read `GameState` / get `GameActions` from React |
| `useSceneRuntime` | Scene seeding and optional scene-id persistence |
| `useTransitionSystem` | Scene transitions with fade and an optional `canLeaveScene` rule |
| `useInventoryRuntime` | Inventory drag/drop, pick-up, initial placed items, `onSceneEnter` |
| `useAudioSystem`, `attachAudioSystem` | Connect an `AudioPort` to runtime events (`attachAudioSystem` has no React) |
| `usePlayerWalkAnimation`, `useClickToMoveController` | Walk animation and ground-click movement |
| `useKeyboardMovementInput` | WASD / arrow-key input state |
| `useI18n`, `useLocaleDetection` | Translator access and locale detection |

### Port adapters

| Export | Description |
|--------|-------------|
| `useR3FGameLoop` | `GameLoopPort` implementation — delegates to R3F `useFrame` |
| `WebKeyboardInput` | `InputPort` implementation — browser `KeyboardEvent` listener |

### Narrative (included in the 0.7.0 candidate)

| Export | Description |
|--------|-------------|
| `SceneHotspots`, `useHotspotInteractions`, `VerbMenu` | Clickable hotspots with a verb menu |
| `SceneNpcs`, `NpcSprite` | NPCs drawn as sprites; pass their characters in the `characters` prop of `GameViewport` |
| `DialogueChoices`, `useDialogue` | Conversation choices UI and its hook |

Other new `GameViewport` props: `verbMenu`, `dialogueChoices`, `noActionDialogKey`. The advanced callbacks `canLeaveScene`, `onSceneEnter` and `getInitialPlacedItems` keep working; prefer the declarative scene data. See the [authoring guide](https://github.com/DanielMartinezSebastian/pointclick-engine/blob/main/docs/authoring/README.md).

## Known limitations

- Doors are not part of the engine (the monorepo demo implements them).
- The scene/item registries live in `engine-core` and are module-global.

## License

MIT © Daniel Martínez Sebastián

## Status

`0.7.0` — local release candidate, paired with core ^0.7.0; publication is not confirmed. R3F is the implemented renderer. `LayeredScene` remains experimental.

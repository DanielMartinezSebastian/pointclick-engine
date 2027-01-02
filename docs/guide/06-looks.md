---
title: Characters, light and old screens
summary: Sprites, lamps, rain, and a television from 1987.
---

## Characters

A character is a handful of clips: what they look like standing, and walking each way.

```ts
import type { CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";

const walk = (way: string) => ({ frames: Array.from({ length: 8 }, (_, i) => `/art/ada/${way}-${i}.webp`), fps: 10, loop: true });

export const ada: CharacterDefinition = {
  id: "ada",
  clips: { idle: { frames: ["/art/ada/idle.webp"], fps: 1, loop: true }, north: walk("north"), south: walk("south"), west: walk("west"), east: walk("east") },
  actions: { shrug: { frames: ["/art/ada/shrug-0.webp", "/art/ada/shrug-1.webp"], fps: 6, loop: false } },
};
```

`stand`, `speaking`, `speakingByDirection` and `idleVariants` add rest poses, talking and fidgeting. `modelCharacter` puts a 3D model in its place.

Somebody made of a GLB with its clips needs no code at all. They go in the content, and an NPC wears them by their `id`:

```ts
import type { GameCharacter } from "@pointclick-engine/engine-core";

export const robot: GameCharacter = {
  id: "robot",
  src: "/models/robot.glb",
  clips: { idle: "Idle", walk: "Walking" },
  actions: { wave: { clip: "Wave", seconds: 1.5 } },
  lead: true,
};
```

`createGameRuntime({ characters: [robot], … })`. `lead` is who is played, `actions` are for `act.animate`, `turn` is how many degrees they have to be turned to look ahead, and `pace` how many times their own height they walk in a second, so that their feet do not slide. The editor works out the last two by itself.

For them to run, give the floor a speed, `ground.runSpeed: [6, 6]`, and the character a clip, `clips.run`, with its own `runPace`. They run while Shift is held, or to where the floor is clicked or tapped twice. Without `runSpeed`, nobody runs.

`ground.momentum: { start: 0.25, stop: 0.35 }` gives them weight: those are the seconds that they take to get going and to stop. They slow down before they arrive, and lean as they start, brake and turn.

## Light

Turn the ambient down first: a candle does nothing at noon.

```ts
import { sceneAuthoring, type GameSceneConfig } from "@pointclick-engine/engine-core";

const at = sceneAuthoring();

export const lighting: GameSceneConfig["lighting"] = {
  ambient: { color: "#1a2040", intensity: 0.25 },
  lights: [
    { id: "candle", kind: "point", position: at.lightAt(620, 540, 860), color: "#ffb35c", intensity: 1, radius: 4, profile: "flame" },
  ],
};
```

Lights can be steady, flicker like a flame, drop out like a dying bulb, and go off with a condition. Characters cast shadows, and a flashlight can be an item.
Try them in the [labs](/lab): rain, fog, parallax, depth of field, magma. The magma is not a metaphor.

The animated objects of a room (`sprites`) are painted with their own light. With `receivesLight: true` the lamps of the room light them too, like a character that stands at `baseZ`; `normal` in each frame gives them relief.

## Pixel art

`pixelArt: { frame: [1600, 1200], scale: [5, 6] }` in a scene snaps everything to the grid of the original: `frame` is the size of the background and
`scale`, how much each of its pixels was enlarged. `usePixelStage` fits the room in its place in whole pixels, follows the player on a phone, and
moves with fingers and the wheel.

## Real depth

A room does not have to be painted. Give it `models` and a camera in perspective, and it is a place with volume: GLB files, or plain boxes, ramps and stairs until they are ready.

```ts
import type { GameSceneConfig } from "@pointclick-engine/engine-core";

export const attic: Partial<GameSceneConfig> = {
  background: "",
  models: [
    { id: "chair", src: "/models/chair.glb", position: [2, 0, 1], rotation: [0, 30, 0], size: [0.8, 1, 0.8], solid: true },
    { id: "stairs", shape: "stairs", position: [-3, 0, 0], size: [1.4, 1.2, 2], climb: true },
  ],
  camera: { view: { position: [0, 5, 12], target: [0, 1, 0], follow: { x: 2 } } },
};
```

`solid` closes the way and `climb` lets one walk on top: routes know of both. The lights of the room light them. The editor makes all of this with the mouse: «New 3D room», or `Shift+D` to see any room from any side.

## Depth

A scene can be a stack of `planes`, each one with a `depth`: 0 is the room, `-0.9` almost the sky, `0.5` something close to the camera. With `camera.follow`, the camera
goes with the player and each plane moves at its own pace. `drift` makes one go by on its own, like clouds, and a scene sprite with `depth` sails between two of them.

```ts
import type { ScenePlane } from "@pointclick-engine/engine-core";

export const planes: ScenePlane[] = [
  { id: "sky", image: "/art/sky.png", depth: -0.94 },
  { id: "clouds", image: "/art/clouds.png", depth: -0.8, drift: [-0.01, 0] },
  { id: "room", image: "/art/room.png", depth: 0 },
  { id: "chains", image: "/art/chains.png", depth: 0.4, receivesLight: false },
];
```

[The last light](/demos/last-light) is built this way.

## Rain among the planes

`weather` paints haze, rain, snow or ash over the whole picture. With `layers`, what falls does it at a distance, like the planes: behind the rocks, or in front of the
characters and behind what is closest to the camera. Indoors, a curtain with a negative `depth` is only seen through the holes of the room. `splashes` are the areas where
the drops land: `splash` on hard ground, `ripple` on water. Their outlines go from 0 to 1, from the top left corner of the background.

```ts
import type { SceneWeather } from "@pointclick-engine/engine-core";

export const weather: SceneWeather[] = [{
  wind: -0.3,
  precipitation: {
    kind: "rain", intensity: 0.4,
    layers: [{ depth: -0.8 }, { depth: 0.2, amount: 0.7 }],
    splashes: [
      { area: [[0, 0.7], [1, 0.7], [1, 0.8], [0, 0.8]] },
      { kind: "ripple", area: [[0, 0.8], [1, 0.8], [1, 1], [0, 1]], depth: -0.3 },
    ],
  },
}];
```

## Stars

```ts
import type { SceneWeather } from "@pointclick-engine/engine-core";

export const weather: SceneWeather[] = [{ stars: { amount: 0.5, height: 0.4, shooting: { intervalSec: 25 } } }];
```

Each star is one pixel of your game, and the bright ones twinkle. They sit at the distance of the sky, so clouds, hills and window frames go over them. With `shooting`, one
falls now and then. Players will tell each other they saw it.

And a moon, that shines in the damp air and goes behind the clouds:

```ts
import type { SceneWeather } from "@pointclick-engine/engine-core";

export const night: SceneWeather[] = [{ stars: { amount: 0.4 }, moon: { at: [0.2, 0.16], radius: 0.12 } }];
```

`at` goes from 0 to 1 across and down the background, and `radius` is in heights of it. The sky, the stars and the moon are as far as each other (`depth: -0.94`); give the clouds
a smaller distance, and they will cross it.

## Lightning

`lightning` flashes over the whole picture. With a `depth`, only what is that far away or further does, and what is closer is seen against it: a ship, the rocks, the
frame of a window. A light with the profile `storm` does the rest. It is out until lightning strikes, flashes with it, and leaves a glow that dies out.

```ts
import type { SceneLight, SceneWeather } from "@pointclick-engine/engine-core";

export const weather: SceneWeather[] = [{ lightning: { strength: 0.5, intervalSec: 12, depth: -0.7 } }];
export const lights: SceneLight[] = [
  { id: "bolt", kind: "point", position: [2, 2, 1], color: "#cfe2ff", intensity: 1, radius: 12, profile: "storm", profileParams: { intervalSec: 12, strength: 0.3, afterglowSec: 1.2 } },
];
```

The same `intervalSec` (and `seed`, if you set one) makes both the same storm. `strength` is how much of the flash stays as a glow.

## Old screens

`engine-ui` has a CRT monitor, a television, a video tape, a film projector and a tired laptop, over the whole game and its menus:

```tsx
import { ScreenEffect } from "@pointclick-engine/engine-ui";

export const Tape = ({ room }: { room: string }) => <ScreenEffect choice={{ screen: "vhs", tint: "color", strength: 0.6 }} rows={200} pulse={room} />;
```

Put it inside the box of the game, with `isolation: isolate`. `pulse` shakes the signal when it changes: give it the room. Nothing in it flashes hard, and it
stays still for anyone whose system asks for less motion.

You can see all of them in the options of [either adventure](/docs/demos).

## The picture as a whole

`PictureFilter` changes the light and the colour of everything at once: to give the game its own look, or to let players choose theirs. Say only what changes:

```tsx
import { PictureFilter } from "@pointclick-engine/engine-ui";

export const Look = () => <PictureFilter picture={{ brightness: 1.2, contrast: 1.05, tint: "#2b3f7a", tintStrength: 0.15 }} />;
```

It goes next to `ScreenEffect`, before it. In *The last light* you can try values out by hand: open [the game](/demos/last-light) with `?debug` in its address and unfold *Imagen*.

## A room around the game

The game can be seen on a drawing of an old monitor, on its desk. Bring the drawing, and say where its screen is, in its own pixels:

```tsx
import { useRef, useState, type ReactNode } from "react";
import { MonitorScene, monitorStyle, useMonitorDistance, useMonitorHere, type Monitor } from "@pointclick-engine/engine-ui";

const DESK: Monitor = { image: "/desk.webp", size: [1672, 941], screen: [455, 106, 762, 559] };

export function OnTheDesk({ children }: { children: ReactNode }) {
  const page = useRef<HTMLDivElement>(null), monitor = useMonitorHere(DESK), [distance, setDistance] = useState(0);
  useMonitorDistance(page, monitor, distance, setDistance);
  if (!monitor) return children;
  return (
    <div ref={page} style={{ position: "fixed", inset: 0, display: "grid", placeItems: "center", ...monitorStyle(monitor, { distance }) }}>
      <MonitorScene monitor={monitor} />
      <div style={{ position: "relative", width: "var(--screen-w)", height: "var(--screen-h)" }}>{children}</div>
    </div>
  );
}
```

The wheel, and `+` and `-`, step back from the desk and closer to the screen; with `nearest: PANORAMIC`, until the game fills the window. On a phone and in small
windows there is no monitor: the space is for the game. [Here](/lab/monitors) are the ones of the demos.

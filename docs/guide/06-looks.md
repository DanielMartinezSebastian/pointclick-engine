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

## Pixel art

`pixelArt: { frame: [1600, 1200], scale: [5, 6] }` in a scene snaps everything to the grid of the original: `frame` is the size of the background and
`scale`, how much each of its pixels was enlarged. `usePixelStage` fits the room in its place in whole pixels, follows the player on a phone, and
moves with fingers and the wheel.

## Old screens

`engine-ui` has a CRT monitor, a television, a video tape, a film projector and a tired laptop, over the whole game and its menus:

```tsx
import { ScreenEffect } from "@pointclick-engine/engine-ui";

export const Tape = ({ room }: { room: string }) => <ScreenEffect choice={{ screen: "vhs", tint: "color", strength: 0.6 }} rows={200} pulse={room} />;
```

Put it inside the box of the game, with `isolation: isolate`. `pulse` shakes the signal when it changes: give it the room. Nothing in it flashes hard, and it
stays still for anyone whose system asks for less motion.

You can see all of them in the options of [either adventure](/docs/demos), next to a set of monitors to play *inside of*. Use the wheel to step back from
the desk.

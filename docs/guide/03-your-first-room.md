---
title: Your first room
summary: A background, a floor and something to click. Measured in pixels, like a civilised person.
---

A room is an object. Every position is a **pixel of its background**, which is taken as 1920 × 1080: open the picture in any program, point, and copy
the numbers.

```ts
import { act, otherwise, sceneAuthoring, type GameContent, type GameSceneConfig } from "@pointclick-engine/engine-core";

const at = sceneAuthoring();

const hall: GameSceneConfig = {
  id: "hall",
  label: "Hall",
  background: "/art/hall.webp",
  playerSpawn: at.standAt(900, 900),
  ground: at.groundWalk([[60, 780], [1860, 780], [1860, 1040], [60, 1040]]),
  depthScale: at.depthScaleRows({ by: 780, px: 360 }, { by: 1040, px: 470 }),
  walls: [],
  interactions: [],
  hotspots: [
    {
      id: "crate",
      label: "crate",
      ...at.boxOver(360, 620, 660, 830, 830),
      approach: at.standAt(520, 890),
      approachFacing: "north",
      verbs: { look: [otherwise(act.say("crate.look"))] },
    },
  ],
};

export const CONTENT: GameContent = { scenes: [hall], items: [] };
```

| Field | What it does |
|---|---|
| `ground` | Where feet can go, as a polygon. A second argument takes holes: a table, a well, a sleeping dog |
| `depthScale` | How tall the player is at the back and at the front of the room |
| `boxOver(left, top, right, bottom, row)` | The area to click. The last number is the row of floor under it, which decides who is in front of whom |
| `approach` | Where the player walks to before doing anything. Without it, they do it from where they are |
| `label` | The key of its name: what the pointer, a screen reader and the player call it. Name it "Crate", not `crate_01_final_v2` |

## The words

`act.say("crate.look")` says a *key*, not a sentence. The sentences live apart, so a translation is another list and not another game:

```ts
import { registerDictionary } from "@pointclick-engine/engine-core";

registerDictionary("en", { "crate": { phrases: ["Crate"] }, "crate.look": { phrases: ["A crate. Something rattles inside."] } });
registerDictionary("es", { "crate": { phrases: ["Caja"] }, "crate.look": { phrases: ["Una caja. Algo suena dentro."] } });
```

Several phrases under one key are said at random. Handy for "I can't do that", which your players will hear a lot.

## Another room, and a way there

```ts
import { act, otherwise, sceneAuthoring, type GameSceneHotspot } from "@pointclick-engine/engine-core";

const at = sceneAuthoring();

export const exit: GameSceneHotspot = {
  id: "to-garden",
  label: "garden",
  ...at.boxOver(1700, 300, 1900, 900, 900),
  approach: at.standAt(1840, 900),
  walkInto: true,
  verbs: { use: [otherwise(act.changeScene("garden", at.standAt(120, 900), { transition: "fade" }))] },
};
```

With `walkInto`, walking into it with the keyboard, a gamepad or the on-screen stick counts as using it. The engine loads the art of the next rooms while
the player is still busy looking at the crate.

## Things in front

A column that hides the player when they walk behind it is a cut-out of the background with the row where it stands:

```ts
import { sceneAuthoring, type ScenePlane } from "@pointclick-engine/engine-core";

const at = sceneAuthoring();

// Left, top, width and height, as parts of the background.
export const column: ScenePlane = { id: "column", image: "/art/hall-column.webp", rect: [0.4, 0, 0.1, 0.9], depth: 0, baseZ: at.floorZ(860) };
```

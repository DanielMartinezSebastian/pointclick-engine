---
title: Saving and testing
summary: Play the whole adventure in milliseconds, before anybody else gets stuck in it.
---

## A game that plays itself

The core needs no screen, so a test can play from the first room to the last:

```ts
import { validateContent, type GameContent } from "@pointclick-engine/engine-core";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import { expect, it } from "vitest";

declare const CONTENT: GameContent; // your game

it("has no loose ends", () => {
  expect(validateContent(CONTENT)).toEqual([]);
});

it("can be finished", async () => {
  const game = createPlaythrough(CONTENT);
  await game.use("crate");
  expect(game.state().inventory).toEqual(["key"]);
  await game.useItemOn("key", "door");
  await game.use("door");
  expect(game.state().sceneId).toBe("garden");
  game.dispose();
});
```

Keep it green and nobody will ever write to you because the key can be thrown down the well.

| Step | Does |
|---|---|
| `look(id)`, `use(id)`, `talk(id)` | what a click would, walking included |
| `useItemOn(item, id)`, `combine(a, b)` | the inventory |
| `choose(i)` | picks an answer |
| `settle()` | lets everything that is under way finish |
| `state()` | where they are, what they carry, and every flag |

## Can it be finished?

A test plays the solution. The computer can also look for it, and for what you did not think of:

```ts
import type { GameContent } from "@pointclick-engine/engine-core";
import { explore } from "@pointclick-engine/engine-core/testing";
import { expect, it } from "vitest";

declare const CONTENT: GameContent; // your game

it("can be finished, whatever one does", async () => {
  const found = await explore(CONTENT, { finished: ({ events }) => events.includes("the-end") });
  expect(found).toMatchObject({ finishable: true, complete: true, deadEnds: [], broken: [] });
});
```

It tries everything that can be done from every place it gets to. For a game of ten minutes, that is half a second.

| It says | |
|---|---|
| `finishable` | `true`, `false` or `"unknown"`, if it gave up before seeing everything (`maxStates`, `maxMs`) |
| `path` | the shortest solution, as data: `replay` plays it again |
| `deadEnds` | where one is left without a way out, and how to get there. Dropping the only key down a drain, for example |
| `unseen` | rooms and items that nobody gets to |
| `broken` | what made a script stop for ever |

`finished` is the end of *your* game: an `act.emit("the-end")`, a scene, an item.

The editor does the same without writing a test: open «Check» and press «Play it to the end». Each step of the solution, and of each dead end, can be pressed to take the game there.

## Saving

```ts
import { applySnapshot, captureSnapshot, createSaveSlots } from "@pointclick-engine/engine-core";
import { webStorage } from "@pointclick-engine/engine-renderer-r3f";

export const slots = createSaveSlots(webStorage, { gameId: "my-game:v1" });

export function save(index: number, name: string) {
  return slots.save(index, captureSnapshot(), { name, savedAt: Date.now(), playedMs: 0 });
}
export function load(index: number) {
  const snapshot = slots.load(index);
  return snapshot !== null && applySnapshot(snapshot);
}
```

- `slots.save` tells you whether there was room.
- `createSaveGuard(runtime).ready()` says if this is a good moment. In the middle of a cutscene, it is not.
- `SlotsPanel`, in `engine-ui`, is the menu, with names and pictures.
- Changed something that breaks old games? Change the `v1`.

## Several games on one page

Each with its own rooms, flags and pause: `createGameRuntime(content, { isolated: true })`. [Two of them, side by side](/lab/several-games).

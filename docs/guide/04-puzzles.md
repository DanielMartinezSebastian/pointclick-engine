---
title: Puzzles
summary: Flags, conditions and actions. Or how to make somebody carry a fish for three hours.
---

Everything that happens is a list of **branches**. The first one whose condition holds runs its actions, in order. That is the whole trick.

```ts
import { act, branch, cond, otherwise, type Branch } from "@pointclick-engine/engine-core";

export const useCrate: Branch[] = [
  branch(cond.flag("key.found"), act.say("crate.empty")),
  otherwise(act.setFlag("key.found"), act.giveItem("key"), act.say("crate.key")),
];
```

## Conditions

| Condition | Holds when |
|---|---|
| `cond.flag("door.open")` | the flag is set. `{ equals: 3 }`, `{ gte: 2 }` and `{ lte: 5 }` compare it |
| `cond.hasItem("key")` | it is in the inventory |
| `cond.itemPlaced("lamp", { inScene: "hall" })` | it was left there |
| `cond.inScene("hall")`, `cond.visited("attic")` | they are, or have been, there |
| `cond.all(…)`, `cond.any(…)`, `cond.not(…)` | the usual logic, with fewer brackets |

A **flag** is anything worth remembering: `true`, a number, a word. Conditions also decide whether a hotspot, a light, a picture or an answer
exists at all, through its `when` or `visibleWhen`.

## Actions

| To | Use |
|---|---|
| Talk | `act.say(key, speaker?)`, `act.startDialogue(id)` |
| Remember | `act.setFlag(name, value?)`, `act.addFlag(name, by)`, `act.setRandom(name, max)` |
| Handle things | `act.giveItem(id)`, `act.removeItem(id)`, `act.placeItem(item)` |
| Move | `act.walkTo(place)`, `act.face("north")`, `act.npcWalkTo(id, place)`, `act.changeScene(id)` |
| Stage it | `act.animate(who, clip, { wait: true })`, `act.playSfx(url)`, `act.wait(ms)`, `act.lockInput(true)` |
| Point the camera | `act.lookAt(what, { ms, zoom })`, `act.lookBack()` |
| Decide on the way | `act.branch(…)`, `act.loop(…)`, `act.waitUntil(condition)` |
| Reach your own code | `act.call(name, args)`, `act.emit(name)` |

Each action waits for the one before it. A cutscene is just a longer list:

```ts
import { act, sceneAuthoring, type Action } from "@pointclick-engine/engine-core";

const at = sceneAuthoring();

export const COLLAPSE: Action[] = [
  act.lockInput(true),
  act.walkTo(at.standAt(700, 900)),
  act.face("north"),
  act.say("bridge.creak"),
  act.animate("bridge", "fall", { wait: true }),
  act.setFlag("bridge.gone"),
  act.say("bridge.oops"),
  act.lockInput(false),
];
```

### Show what matters

On a phone held upright only a piece of the room is seen, and the ship that has just appeared may not be in it. Take the camera there:

```ts
import { act, type Action } from "@pointclick-engine/engine-core";

export const OPENING: Action[] = [
  act.lookAt("ship", { ms: 0, zoom: 1.9 }), // a cut, from close by
  act.wait(2000),
  act.emit("horn"),
  act.lookAt("player", { ms: 2000 }),
  act.say("pier.wake"),
];
```

It takes the id of a character, a sprite or a hotspot, or a point of the background (0 to 1, across and down). The script goes on when the camera gets there; with `wait: false`,
right away. `act.lookAt("player", { wait: false })` sticks to the player, so that they do not leave the picture in a run or a leap. When the script ends, or is skipped, the
camera goes back on its own.

It works in any scene; without `camera.follow`, the camera only moves across. With `usePixelStage`, pass it on: `follow: () => ({ target: feet(), look: look() })`, with the `look` of `roomView`. `zoom` is only for these.

## Items

```ts
import { act, otherwise, type GameItemConfig } from "@pointclick-engine/engine-core";

export const key: GameItemConfig = {
  id: "key",
  name: "Key",
  spriteUrl: "/art/key.webp",
  interactionRules: {},
  defaultRule: { outcome: "return" },
  verbs: { look: [otherwise(act.say("key.look"))] },
};
```

Using one on something is a branch of that something, by item. `"*"` answers for all the others, which is where the jokes go:

```ts
import { act, otherwise, type GameSceneHotspot } from "@pointclick-engine/engine-core";

export const lock: Pick<GameSceneHotspot, "withItem"> = {
  withItem: {
    use: {
      key: [otherwise(act.removeItem("key"), act.setFlag("door.open"), act.say("door.click"))],
      fish: [otherwise(act.say("door.fish"))],
      "*": [otherwise(act.say("door.no"))],
    },
  },
};
```

## Your own verbs

`look`, `use` and `talk` come in the box. Another set replaces them, and a verb can answer when nothing else does:

```ts
import { act, otherwise, type GameVerb } from "@pointclick-engine/engine-core";

export const VERBS: GameVerb[] = [
  { id: "open", fallback: [otherwise(act.say("cant.open"))] },
  { id: "lick", fallback: [otherwise(act.say("please.dont"))] },
];
```

They go in `GameContent.verbs`. The first one with something to do is the one of a plain click.

## Mistakes, found early

In development, the runtime reads all your content when it starts and lists what makes no sense: an item nobody defined, a scene that does not exist, a
flag that is read and never set, a line without words. It is the colleague who reads everything and is, annoyingly, right.

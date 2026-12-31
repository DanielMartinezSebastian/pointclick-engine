---
title: Introduction
summary: What this engine is, what it is not, and why there is a duck involved.
---

Point & Click Engine makes 2D and 2.5D adventures for the browser: rooms you walk through, things you poke, people who talk too much, and a
door that will not open until you find the one object you walked past an hour ago.

You write the game as **plain data** in TypeScript. The engine takes care of walking, pathfinding, inventory, branching conversations, saves,
light, sound, touch, keyboard, gamepad and screen readers.

```ts
import { act, cond, otherwise, sceneAuthoring, type GameSceneHotspot } from "@pointclick-engine/engine-core";

const at = sceneAuthoring();

export const door: GameSceneHotspot = {
  id: "door", label: "door", ...at.boxOver(1320, 300, 1600, 780, 785),
  verbs: {
    use: [
      { when: cond.flag("door.open"), do: [act.changeScene("garden")] },
      otherwise(act.say("door.locked")),
    ],
  },
};
```

That is a working door. It has no classes, no callbacks and no opinion about your art.

## What you get

| Package | What it is for |
|---|---|
| `engine-core` | The game itself: scenes, puzzles, conversations, saves. No React, no DOM. It runs in Node, which is how you test a whole adventure in milliseconds |
| `engine-renderer-r3f` | The game on screen, with React Three Fiber: sprites or 3D models, light, camera, sound, input |
| `engine-ui` | Menus, save slots, settings and old screens (yes, there is a VHS one). Optional |
| `create-pointclick-game` | A small finished game to start from |

## What it is not

- **Not only a visual editor.** There is [one](/editor), over the game itself, and it can make a whole adventure; but a game is data in your code, and you can use either, or both.
- **Not a general 2D engine.** If your game has a jump button, you want something else. If it has a talking parrot, stay.
- **Not finished.** It is on its way to 1.0. Two adventures of the nineties already run on it from start to end: [see for yourself](/docs/demos).

## Where to go next

- In a hurry: [Get started](/docs/get-started).
- Building something: [Your first room](/docs/your-first-room), then [Puzzles](/docs/puzzles).
- You are a language model, or you brought one along: [For AI agents](/docs/ai-agents).

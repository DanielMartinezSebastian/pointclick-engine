---
title: How it works
summary: The map of the engine, for people about to open its files.
---

```text
 your content ──►  engine-core  ──►  engine-renderer-r3f  ──►  the player
  (plain data)     what happens       what it looks like
                        ▲                     │
                        └────── commands ◄────┘
```

One rule holds it together: **the core never imports React, Three.js or the browser.** If it can happen, the core knows; if it can be seen, the renderer does.

## A click, step by step

1. The renderer finds what is under the pointer and sends `{ type: "hotspot:interact", hotspotId: "door" }`.
2. The core picks the verb, and in it the first branch whose condition holds.
3. The **sequencer** runs its actions one by one: walk there, turn, say the line, set the flag.
4. Each one changes a **store**: where the player is, what they carry, which flags are set.
5. The renderer is subscribed to those stores and draws what they say. Walking is the exception: the renderer moves the player on every frame, and tells the
   core when they arrive.

## Where things live

| In `engine-core/src/game` | |
|---|---|
| `runtime/` | `createGameRuntime`: commands, registries and the scope of each game |
| `narrative/` | conditions, actions, the sequencer, conversations, NPCs, and the validator |
| `state/` | the stores, saves, slots and settings |
| `logic/` | pure sums: pathfinding, floors, light, cameras, rules |
| `types/` | the shape of a game |

| In `engine-renderer-r3f/src` | |
|---|---|
| `viewport/` | `GameViewport` and what goes with it: start here |
| `scene/`, `sprite/`, `lighting/` | the background, the people and the light |
| `hooks/` | the bridge to the stores: transitions, music, inventory |
| `adapters/` | mouse, touch, keyboard and gamepad |
| `speech/`, `audio/`, `cutscene/` | bubbles, voices, music and introductions |

## Two doors into each package

- The main entry is **stable**. A test holds its list of names; from 1.0 on, changing one is a new major version.
- `/advanced` is for editors, ports and the curious. It works, and it may change in any release.

The reasons behind the big decisions are written down, one page each, in
[`docs/decisions`](https://github.com/DanielMartinezSebastian/pointclick-engine/tree/main/docs/decisions).

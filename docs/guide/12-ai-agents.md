---
title: For AI agents
summary: How to build an adventure with a language model without ending up in a different adventure.
---

The engine suits agents well: a game is data, the validator explains what is wrong, and a test can play it from start to end with no screen. An agent can
check its own work before you do.

## Give it this

- [`/llms.txt`](/llms.txt): what there is, one line per page.
- [`/llms-full.txt`](/llms-full.txt): this whole guide as one text, ready to paste.
- In the repository, [`AGENTS.md`](https://github.com/DanielMartinezSebastian/pointclick-engine/blob/main/AGENTS.md): the rules of the house and how to run things.

## The loop that works

1. Write or change the content: rooms, branches, texts.
2. Run `validateContent(CONTENT)`. Every issue has a code, a place and a sentence. Fix them all, warnings too.
3. Extend the playthrough test with the new puzzle, and run it. It takes milliseconds.
4. Only then, open a browser and look at the room: a test cannot see that the door is floating.

## Playing without knowing the solution

An agent that only reads the content knows the answer. One that plays finds out whether the puzzle makes sense:

```ts
import type { GameContent } from "@pointclick-engine/engine-core";
import { createAgent } from "@pointclick-engine/engine-core/testing";

declare const CONTENT: GameContent, TEXTS: Record<string, string>; // your game, and its words by key

const agent = await createAgent(CONTENT, { texts: TEXTS });
agent.observe(); // the room, what is in it, what is carried, and the conversation if there is one
agent.legalActions(); // [{ action: { do: "interact", verb: "use", on: "crate" }, text: "use: Crate" }, …]
const result = await agent.act({ do: "interact", verb: "use", on: "crate" });
if (result.ok) console.log(result.value.said, result.value.gained);
else console.log(result.error.message, result.error.hint);
```

- Everything is JSON, and takes milliseconds.
- It sees what a player sees. `inside: true` adds the flags, and only offers the uses of an item that have an answer: for whoever is checking, not for whoever is playing.
- What cannot be done is not an exception: the answer has a `code`, and a `hint` with what can.
- The same `seed` is the same game.

### From a terminal

The same in lines of JSON, for an agent that writes no code. It is in the repository, `packages/engine-cli`:

```bash
pointclick explore src/game/content.ts --end the-end
pointclick play src/game/content.ts --texts src/game/texts.ts#TEXTS
```

### With the game running

Anything can be changed while the game goes on, from its editor. An agent does it from a terminal, or through MCP:

```bash
pointclick edit http://localhost:5173
pointclick mcp http://localhost:5173
```

It looks for a word (`content.find`), changes a light or a line (`content.set`), hears it (`play.dialogue`), looks at the picture (`snapshot`) and, when it is good, saves it in the project (`file.save`). What would break the game is refused, and `batch` does several orders or none. It makes games too: `room.new`, `things.add.*`, `things.move`, `story.write`, `dialogue.new`, `items.new` and `game.check`. And `game.explore` plays the whole game by itself, to tell whether it can still be finished. It paints too: `assets.read` gives a drawing as text, `pixels.select` and `pixels.move` work on part of it, and `file.aseprite` gives it as a file with its layers.

### In the browser

Any game answers the same questions on its page, if the address has `?agent`:

```js
await window.__pointclick.act({ do: "interact", verb: "use", on: "crate" });
```

`help()`, `observe()`, `legalActions()` and `act()` always answer with `ok`. The walks are real, so it takes seconds. `?seed=7` makes chance the same every time, and `?agent=inside` adds the flags. Whoever plays downloads
nothing of it; `<GameViewport agent={false} />` closes the door for good.

To know whether it can be finished at all, there is [`explore`](09-saving-and-testing.md#can-it-be-finished).

## What models get wrong

| Instead of | Do |
|---|---|
| Inventing an `onClick` for a hotspot | `verbs: { use: [ …branches ] }` |
| Positions in made-up world units | Pixels of the background, through `sceneAuthoring()` |
| A sentence in `act.say` | A key, with its sentence in the dictionary |
| `if` around the content | `when`, with `cond` |
| A timer from the browser | `act.wait(ms)`: it stops with the pause and works in tests |
| React state for puzzles | A flag |
| `otherwise` first | Specific branches first, `otherwise` last: only one of them runs |
| Importing React or Three.js in the core | Never. Not even types |
| Reaching for `/advanced` because it was there | The main entry |
| Saying it works | Showing the output of the test |

## A prompt to start with

```text
You are writing a point and click adventure with @pointclick-engine/engine-core.
Read /llms-full.txt first. The game is plain data: no callbacks, no React in the content.
Positions are pixels of a 1920x1080 background, through sceneAuthoring().
After each change, run validateContent and the playthrough test, and show me their output.
Story: <two sentences>. Rooms: <three>. Puzzle: <what opens what>.
```

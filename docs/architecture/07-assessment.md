# Is it too complicated?

An honest look at the core and the renderer, on 29 December 2026, with two readers in mind: a language model that opens the repository for the first time,
and a person who does the same. The conclusion first: **the design is right and the size is reasonable; what costs is reaching the right file.**

| | Files | Lines of code | Runs without |
|---|---|---|---|
| `engine-core` | 124 | 13,500 | React, a screen, a clock |
| `engine-renderer-r3f` | 155 | 16,900 | any knowledge of a particular game |
| `engine-ui` | 11 | 1,000 | the renderer |

Two complete adventures of the nineties run on them, each with a test that plays it to the credits. That is the best evidence that the pieces are the right ones.

## What works, and should not be touched

- **Content is data.** A model writes a room as an object, and `validateContent` answers with the place of the mistake
  (`scene:town > hotspot:well > verbs.use[0].do[2]`). It is the feature that helps agents the most: they can correct themselves without a browser.
- **The core plays alone.** `createPlaythrough` runs a whole game in milliseconds. Whoever changes something knows at once whether they have broken it.
- **One direction.** The renderer sends commands, the core changes stores, the renderer draws them. There is a test that keeps React out of the core.
- **Two doors.** Around 65 names to learn in the core and 58 in the renderer; everything else is in `/advanced`.
- **Pure logic apart.** Floors, light, cameras and rules are functions with tests, without state.

## What makes it harder than it should be

| Problem | Who it hurts | State |
|---|---|---|
| Comments, tests and error messages in Spanish, in an engine whose documents are in English | Everyone who does not read it, and models, which mix languages | **Fixed**: packages, demo and checks |
| All the types in a single file of 1,200 lines: 20,000 tokens to look up one field | Agents above all | **Fixed**: one file per subject in `types/`, starting with `scene.ts` |
| The player lived in `GameTouchSpriteRuntime`, a name that says neither player nor walking | Everyone | **Fixed**: `sprite/PlayerRuntime.tsx` |
| `AGENTS.md` only talked about Next.js | Agents | **Fixed**: map, rules and commands |
| `PlayerRuntime.tsx` did too much in 1,100 lines: input, walking, sprite, light and bubble | Whoever touches how the player moves | **Fixed**: in parts, in `sprite/player/` |
| Two ways of saying some things: `interactions` and `hotspots`, `dialog` (a line) and `dialogue` (a conversation), `onRuntimeEvent` and the bus | Models copy the old one if they find it first | Half: the old ones are `@deprecated`, and `dialog` is now `useSpeechStore`. Removing them is for 1.0 |
| Very dense lines, of up to 200 characters, in the newest code | People reading a diff | Pending: agree on a width and let a formatter apply it |
| Documents by phase, in Spanish, next to the current ones | Agents that search the whole of `docs/` | Partly: `AGENTS.md` says they are history. Moving them to `_archive` would settle it |

## Is it right for agents?

Yes, and better than most: typed data, one validator, tests without a screen and no hidden state. The three things to keep are these.

1. **Fail with words.** Every new part of the content comes with its check in `validateContent`.
2. **One way to do each thing.** Before adding an option, see whether a branch, a flag or `act.call` already does it.
3. **Small files with obvious names.** A model reads what its search finds; a good name is worth more than a good comment.

## What I would not do

- **Split the packages further.** Four are easy to explain. Light, weather and shadows are optional in the content, not in the installation, and that is enough.
- **Hide Three.js behind another layer.** There is one renderer. The day there is a second one, it will show where the border goes.
- **Rewrite anything before 1.0.** What is pending is moving and naming, not designing.

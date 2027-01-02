---
title: Using the editor
section: The editor
summary: Change a game while it is running, or make one from nothing. What is where, how to find anything, and how to save.
---

![The editor over The Last Light: the game in the middle, panels at both sides and the help open](../../apps/web-demo/public/assets/site/docs/editor.webp)

The editor is the game itself with panels around it. Nothing is a picture of the game: what you move, moves there.

## Opening it

| | |
|---|---|
| [An empty adventure](/editor) | To make one from nothing, in your browser |
| Any demo with `?editor` | To look inside a game that is already made: [The Last Light](/demos/last-light?editor) |
| Your own game | Add `?editor` to its address while you develop it. Games made with `npm create pointclick-game` have it already |

Whoever plays your game downloads none of it.

## What is where

- **The tables**, above. Each one is for a kind of work, and has only what that work needs.
- **The rooms**, beside them, with a picture of each. Press one to go there.
- **The menus** have every order, and change with the table.
- **The panels**, at both sides. Press a tab to see it, and again to fold it. `⧉` lets it loose as a window, and its edges make it bigger.
- **The game**, in the middle. The right button opens a menu for whatever is under the mouse.

| Table | For |
|---|---|
| **Scene** | placing things, people and models, and making them fit, in the game or in three dimensions |
| **Drawing** | painting, touching up and animating, in big. [More](/docs/editor-drawing) |
| **Light** | the lights of the room, and nothing else |
| **Story** | what happens with each thing, conversations and objects |
| **Try** | playing, and finding what is wrong |
| **Everything** | every panel at once |

`Alt+1` to `Alt+6` go from one to another. Each one remembers how you left it, and two clicks on something take you to where it is worked on.

`Shift+Tab` leaves only the game. *Windows → Panels as at the beginning* puts everything back.

## Finding anything

You do not have to learn the menus.

- `Ctrl+K` and write what you want: `light`, `new room`, `kitchen`. Enter does the first one. Rooms, objects and panels are in the list too.
- `F1` opens **Help**: how each thing is done, step by step, with buttons that do it. At the end, every key and what the mouse does.

## Saving

| Where you are | What happens |
|---|---|
| Anywhere | What you do is kept in this browser by itself, and it is there the next day |
| Your own project | `Ctrl+S` writes it in its files. The game reads them from then on |
| To take it away | `Ctrl+Shift+S` downloads a ZIP. Open it again with `Ctrl+O` |

`Ctrl+Z` takes back anything you have done in the editor, whatever it was. What would break the game is refused, and it says why.

## In your own project

Two lines: the server that writes the files, and the hook that opens the editor.

```ts file=vite.config.ts
import { pointclickStudio } from "@pointclick-engine/engine-studio/vite";

export default { plugins: [pointclickStudio()] };
```

What you do is saved as changes over your content, in `public/studio/game.json`, and never in your code. To take something back to how you wrote it, take the change away in *Content*.

## With an agent

Everything in the menus is also an order with a name, so an agent can use the editor as you do. [How](/docs/ai-agents#with-the-game-running).

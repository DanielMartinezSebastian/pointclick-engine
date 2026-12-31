# My adventure

Made with the [Point & Click Game Engine](https://github.com/DanielMartinezSebastian/pointclick-engine).

```bash
npm install
npm run dev     # play it
                # …and add ?editor to the address to make it: see below
npm test        # play it whole, without a screen
npm run build   # static files in dist/, for any web host
```

## Making it with the editor

`npm run dev` and open `http://localhost:5173/?editor`. Rooms, what can be touched, people, conversations, objects, lights, 3D models and pictures drawn as pixel art, all over the game
while it runs. **Shift+E** edits the room with the mouse; double click on something to say what happens with it; **Ctrl+S** saves.

- `public/studio/` is what the game loads: `game.json`, its drawings and your pictures and sounds.
- `studio/` is to go on another day. Keep both in your repository.
- Your code is not touched: what is done in the editor goes over `content.ts`. You can use both, or only one.
- The editor is not in what you build. A game started at the editor of the engine's web is brought here with *File › Import*: its ZIP.
- An AI agent has the same orders in `window.__editor` of that page.

## Where things are

| | |
|---|---|
| `src/game/content.ts` | The game: rooms, things, verbs, texts. Start here |
| `src/game/playthrough.test.ts` | The solution, played by the computer. Add a line per puzzle |
| `public/art/` | The pictures, 1920x1080. Replace the SVGs with your own PNG, WebP or SVG |
| `src/Game.tsx` | The viewport, the inventory and the automatic save |
| `src/main.tsx` | Title and menus. Their look is the `--menu-*` variables of `pce-theme` |
| `src/editor.ts` | The editor, only while developing |
| `src/settings.ts` | What the player can adjust, and the voices |

The character is a stand-in drawn by the engine. Pass your own to `<GameViewport character={…}>`.

## Good to know

- Positions are pixels of the background. `at.standAt(x, y)` is where feet go; `at.boxOver(left, top, right, bottom, floorRow)`, a clickable box.
- Hold **H** to see what can be touched. The game can also be played with Tab and Enter, a screen reader or a gamepad (`useGamepad`).
- Guides: scenes, dialogues, saving, 3D scenes, porting a classic… in the engine's
  [docs/authoring](https://github.com/DanielMartinezSebastian/pointclick-engine/tree/main/docs/authoring).

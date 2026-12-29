# My adventure

Made with the [Point & Click Game Engine](https://github.com/DanielMartinezSebastian/pointclick-engine).

```bash
npm install
npm run dev     # play it
npm test        # play it whole, without a screen
npm run build   # static files in dist/, for any web host
```

## Where things are

| | |
|---|---|
| `src/game/content.ts` | The game: rooms, things, verbs, texts. Start here |
| `src/game/playthrough.test.ts` | The solution, played by the computer. Add a line per puzzle |
| `public/art/` | The pictures, 1920x1080. Replace the SVGs with your own PNG, WebP or SVG |
| `src/Game.tsx` | The viewport, the inventory and the automatic save |
| `src/main.tsx` | Title and menus. Their look is the `--menu-*` variables of `pce-theme` |
| `src/settings.ts` | What the player can adjust, and the voices |

The character is a stand-in drawn by the engine. Pass your own to `<GameViewport character={…}>`.

## Good to know

- Positions are pixels of the background. `at.standAt(x, y)` is where feet go; `at.boxOver(left, top, right, bottom, floorRow)`, a clickable box.
- Hold **H** to see what can be touched. The game can also be played with Tab and Enter, a screen reader or a gamepad (`useGamepad`).
- Guides: scenes, dialogues, saving, 3D scenes, porting a classic… in the engine's
  [docs/authoring](https://github.com/DanielMartinezSebastian/pointclick-engine/tree/main/docs/authoring).

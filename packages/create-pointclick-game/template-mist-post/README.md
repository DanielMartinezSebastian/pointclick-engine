# Mist Post

A short adventure in three rooms, to be taken apart: a post office in the mountains, its last letter of the day and a signal lantern that does not turn.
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
| `src/game/content.ts` | The game: rooms, people, things, verbs, conversations. Start here |
| `src/game/texts.ts` | Every text, in English and Spanish |
| `src/game/characters.ts` | What people look like: their pictures for standing, walking and talking |
| `src/game/playthrough.test.ts` | The solution, played by the computer. Add a line per puzzle |
| `src/game/eightVerbs.ts`, `src/VerbBar.tsx` | The same game with the eight verbs of the classics, chosen in the settings of the title |
| `public/art/` | The pictures. Rooms measure 1920x1080, people 256x384 and items 128x128. Replace any of them, with the same name |
| `src/Game.tsx` | The viewport, the inventory and the automatic save |
| `src/main.tsx` | Title and menus. Their look is the `--menu-*` variables of `pce-theme` |
| `src/settings.ts` | What the player can adjust, and the voices |

## The art

It was generated with AI and reviewed by hand, and it is given away under CC0: use it, change it or sell it, without asking or crediting.

## The solution

The cord is on the hook, the magnet on Miro's bench (ask Miro about the lantern, then about the key and how to reach it). Join them, fish the key out of the
drain, open the locker, oil the lantern, turn it with the crank and post the letter. `playthrough.test.ts` does exactly that.

## Good to know

- Positions are pixels of the background. `at.standAt(x, y)` is where feet go; `at.boxOver(left, top, right, bottom, floorRow)`, a clickable box.
- Hold **H** to see what can be touched. The game can also be played with Tab and Enter, a screen reader or a gamepad (`useGamepad`).
- Guides: scenes, dialogues, saving, 3D scenes, porting a classic… in the engine's
  [docs/authoring](https://github.com/DanielMartinezSebastian/pointclick-engine/tree/main/docs/authoring).

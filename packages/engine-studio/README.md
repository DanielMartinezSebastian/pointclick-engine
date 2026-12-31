# @pointclick-engine/engine-studio

Tools to make the art of a game with the [Point & Click Game Engine](https://github.com/DanielMartinezSebastian/pointclick-engine). They are for whoever makes the game: a game does not need them, and nobody who
plays it downloads them.

**Not published yet.** For now it is what the pixel lab of the site (`/lab/pixel-character`) is made with.

## Over a game

```tsx
const studio = useStudioFromUrl(() => import("@pointclick-engine/engine-studio")); // from engine-renderer-r3f/advanced
return <GameViewport runtime={runtime} studio={studio} />;
```

With `?studio` in the address, its windows open: bring a model or a picture, and it stands in the room with the pixels and the colours of the game.

What is done can be undone (Ctrl+Z), the room can be seen with whole pixels up to ×32 and with their grid, and the lights of the room light the pieces as they are at each moment, like the characters.

**Download everything (ZIP)** saves the drawings, the `SceneSprite`s that put them in each room, and what is needed to go on another day: open the same ZIP.

## The editor

`?editor` is the studio with a bar over the game: files, editing, assets, what is seen, the game (its moments, rooms and items) and the windows. The game says what it has with `setStudioGame`, and leaves room for the bar with the CSS variable `--pce-editor-bar`.

Every order has a name, and `window.__editor` gives the same ones to an agent: `commands()` tells what there is and what can be done now, and `run("edit.duplicate", { id: "chair" })` does it.

## For agents

While it is open, `window.__studio` does the same with orders. They answer `{ ok: true, value }` or `{ ok: false, error: { code, message, hint } }`.

```js
await __studio.open({ url: "/models/chair.glb", id: "chair", x: 200, y: 190, height: 44 });
__studio.view({ time: false }); // what moves by itself stops, so that two pictures can be compared
const { value } = await __studio.snapshot(); // { png, width, height, pieces: [{ id, x, y, width, height }] }
```

`__studio.help()` lists the rest.

## Entries

| Entry | What it has |
|---|---|
| `.` | The studio over a game, and what it is made with: `createStage`, `createDrawer` |
| `/pixel` | Opening models and pictures, palettes and styles, reducing and cleaning up, sprite sheets, scenes put together from pieces, and the kit that is downloaded. Most of it is pure |
| `/pixel/studio` | `PixelStudio`: draws an open model or picture with those settings. It needs a browser with WebGL |

The labels of the settings are still in Spanish, like the lab. The decoders of compressed models (Draco and Basis) are looked for in `/assets/lab/decoders`.

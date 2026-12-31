# @pointclick-engine/engine-studio

Tools to make the art of a game with the [Point & Click Game Engine](https://github.com/DanielMartinezSebastian/pointclick-engine). They are for whoever makes the game: a game does not need them, and nobody who
plays it downloads them.

**Not published yet.** For now it is what the pixel lab of the site (`/lab/pixel-character`) is made with.

## Over a game

```tsx
const studio = useStudioFromUrl(() => import("@pointclick-engine/engine-studio")); // from engine-renderer-r3f/advanced
return <GameViewport runtime={runtime} studio={studio} />;
```

With `?editor` in the address, it opens over the game: bring a model or a picture, and it stands in the room with its pixels and its colours. **Colours of the room** can be taken away from any piece, that is then seen with its own.

What is done can be undone (Ctrl+Z), the room can be seen with whole pixels up to ×32 and with their grid, and the lights of the room light the pieces as they are at each moment, like the characters.

**Download everything (ZIP)** saves the drawings, the `SceneSprite`s that put them in each room, and what is needed to go on another day: open the same ZIP.

## The editor

It has a bar over the game: files, editing, assets, what is seen, the game (its moments, rooms and items) and the windows. The game says what it has with `setStudioGame`, and leaves room for the bar with the CSS variable `--pce-editor-bar`.

Every order has a name, and `window.__editor` gives the same ones to an agent: `commands()` tells what there is and what can be done now, and `run("edit.duplicate", { id: "chair" })` does it. `batch([…])` does several, or none.

Several pieces are selected with Ctrl or Shift, grouped (Ctrl+G), lined up, and copied to another room. Each one has its history: going back in one leaves the rest as they are.

### Painting

The panel **Asset** shows a piece from close. What is painted goes in layers over its drawing, that is never touched: each one is hidden, locked, mixed and ordered by itself. Pixels are selected (rectangle, lasso, colour), and moved, turned and copied between frames and pieces. A frame can be repeated, to paint it in another way, kept for longer, moved or taken away.

Files of Aseprite and LibreSprite (`.aseprite`) are opened pixel by pixel, with an animation for each tag, and any piece is saved as one, with its painted layers. One that came from there gets its own layers and tags back too, as long as it is still at its size and with its frames in order; otherwise its drawing goes in a single layer. Not read: layers of tiles.

By orders: `pixels.select`, `pixels.move`, `pixels.layers`, `frames.list`, `file.aseprite`.

### Saving in the project

What is done is kept in the browser by itself. **Ctrl+S** writes it in the project, if its development server has somewhere to:

```ts
// app/api/studio/route.ts (Next.js). Any server that speaks Request and Response will do.
import { createProjectRoutes } from "@pointclick-engine/engine-studio/project";
const routes = createProjectRoutes({ work: "studio", game: "public/studio", url: "/studio" }), dev = process.env.NODE_ENV === "development";
export const GET = () => (dev ? routes.GET() : new Response(null, { status: 404 }));
export const PUT = (request: Request) => (dev ? routes.PUT(request) : new Response(null, { status: 404 }));
```

**Never in a published site**: whoever reaches it writes in the disk. Then the game tells where it is (`project: "/api/studio"` in `setStudioGame`) and reads what is saved over its content:

```tsx
const editing = dev && editorAsked(location.search);
const work = useGameWork(editing ? null : "/studio/game.json"); // undefined while it arrives
createGameRuntime(withWork(CONTENT, work)); registerDictionaries(textsWithWork(DICTIONARIES, work));
```

`studio/sources` has the models as they came, with the licence of whoever made them: it is better out of a public repository.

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

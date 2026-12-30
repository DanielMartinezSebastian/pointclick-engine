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

## Entries

| Entry | What it has |
|---|---|
| `.` | The studio over a game, and what it is made with: `createStage`, `createDrawer` |
| `/pixel` | Opening models and pictures, palettes and styles, reducing and cleaning up, sprite sheets, scenes put together from pieces, and the kit that is downloaded. Most of it is pure |
| `/pixel/studio` | `PixelStudio`: draws an open model or picture with those settings. It needs a browser with WebGL |

The labels of the settings are still in Spanish, like the lab. The decoders of compressed models (Draco and Basis) are looked for in `/assets/lab/decoders`.

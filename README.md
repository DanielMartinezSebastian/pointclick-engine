# Point & Click Engine

Adventures for the browser: rooms you walk through, puzzles, long conversations and, if you insist, a rubber duck.

**[Documentation](https://pointclick-engine-web-demo.vercel.app/docs)** · [Play *Beneath a Steel Sky*](https://pointclick-engine-web-demo.vercel.app/demos/bass) ·
[Play *Flight of the Amazon Queen*](https://pointclick-engine-web-demo.vercel.app/demos/queen) · [Play *The Last Light*](https://pointclick-engine-web-demo.vercel.app/demos/last-light) · [All the demos](https://pointclick-engine-web-demo.vercel.app/docs/demos)

![The Last Light: a robot, a lighthouse and a ship heading for the rocks](docs/guide/images/last-light.webp)

A game is plain TypeScript data. The core runs it without a screen, so a test can play the whole adventure in milliseconds, and the renderer shows it with
React Three Fiber.

```ts
import { act, cond, otherwise, sceneAuthoring, type GameSceneHotspot } from "@pointclick-engine/engine-core";

const at = sceneAuthoring(); // positions are pixels of the background

const door: GameSceneHotspot = {
  id: "door", label: "door", ...at.boxOver(1320, 300, 1600, 780, 785),
  verbs: { use: [{ when: cond.flag("door.open"), do: [act.changeScene("garden")] }, otherwise(act.say("door.locked"))] },
  withItem: { use: { key: [otherwise(act.removeItem("key"), act.setFlag("door.open"), act.say("door.click"))] } },
};
```

## What is in the box

- Walking with pathfinding, floors with holes, ramps and bridges, doors, companions and people with a life of their own.
- Verbs, inventory, branching conversations, cutscenes, voices and music that follows the story.
- Sprites, pixel art or 3D models, with light, shadows, weather and depth.
- Mouse, touch, keyboard, gamepad and screen readers.
- Saves, settings and menus in seven languages, and old screens: a CRT, a television, a video tape, a film projector.
- A validator that explains what is wrong with your content, and a player for tests.

## Packages

| Package | |
|---|---|
| [`engine-core`](packages/engine-core) | The game: content, state, scripts, saves. No React, no DOM |
| [`engine-renderer-r3f`](packages/engine-renderer-r3f) | The game on screen, with React Three Fiber |
| [`engine-ui`](packages/engine-ui) | Menus, save slots, settings and old screens |
| [`engine-studio`](packages/engine-studio) | Tools to make the art: 3D models and pictures drawn as pixel art. Not published yet |
| [`engine-cli`](packages/engine-cli) | A game checked, played and solved from a terminal, for AI agents. Not published yet |
| [`create-pointclick-game`](packages/create-pointclick-game) | A small finished game to start from |

> Version 0.9 is getting ready. npm still has old previews of the first two packages: until it is published, use this repository.

## Run it

```bash
git clone https://github.com/DanielMartinezSebastian/pointclick-engine
cd pointclick-engine
npm ci
npm run dev
```

`http://localhost:3000/docs` is the documentation, `/demos` the games, `/lab` the experiments and `/editor` the editor, to make an adventure from an empty room.

## Contribute

[CONTRIBUTING.md](CONTRIBUTING.md) is the way from here to your first pull request, and [AGENTS.md](AGENTS.md) has the map, the commands and the rules of the house: it is
written for language models, but people are welcome too.
The [roadmap](docs/ROADMAP-1.0.md) says what is missing for 1.0.

## Licence

The engine is [MIT](LICENSE). The art made for the demos is [CC0](apps/web-demo/public/assets/LICENSES-art.md); that of others, the music, the voices and the fonts have their own notices. *Beneath a Steel Sky* (© Revolution Software) and *Flight of the
Amazon Queen* (© John Passfield and Steven Stamatiadis) are freeware: what is here are modified versions, not official products, and their resources are not
under MIT.

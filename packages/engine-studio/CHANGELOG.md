# Changelog

All notable changes to `@pointclick-engine/engine-studio` are documented in this file.

## [Unreleased]

### Added

- `window.__studio` while the studio is open, and `createStudioApi`: the studio with orders and answers in JSON, for agents and tests.
- `snapshot` also tells where everything is in the picture (what can be touched, the floor and the feet of the player), and `compare`, how much it has changed and where.
- Everything is downloaded in a ZIP, with the drawings and the `SceneSprite`s of each room, and it can be opened again to go on.
- The studio over a game: `Scene` and `Page`, for `studio` of `GameViewport`. Models and pictures are opened in the room, in pixels of the game and with its colours, and are placed with the mouse.
- `createStage`, `createDrawer` and the maths of native pixels, for a studio of your own or without windows.
- `/pixel` and `/pixel/studio`: the pixel engine of the lab `/lab/pixel-character`, as it was.

# Changelog

All notable changes to `@pointclick-engine/engine-studio` are documented in this file.

## [Unreleased]

### Fixed

- A picture of the game that is opened to be touched up keeps the light that it had.
- A loose window no longer hides under the bar.
- With the middle button, the front of a piece goes where the mouse goes, and not the other way.
- The first light of a painted room that had none can be added.

### Added

- Working tables: Scene, Drawing, Light, Story, Try and Everything, each with its panels, its menus and how it was left; and the rooms of the game beside them, with a picture of each (`table.*`, `Alt+1` to `Alt+6`).
- The drawing table: what is in the room, in big, over it or without it, with its frames below. New sprites that begin empty (`draw.new`, `Piece.paper`), and empty frames.
- Help (`F1`), and any order, room or panel by its name (`Ctrl+K`), in the editor and in the sprite lab. The room is changed from the bar. `/panels`: `HelpPanel`, `Palette` and `helpCommands`.
- The middle button turns what is under it also in the view in three dimensions and models in any room, and the room itself from any of its views. With Shift, it leans or moves.
- A corner to change the size of a piece or a model, and «Make it smaller further away».
- «Preview» (`Shift+Q`): a window with the game as it will be seen, loose or at a side, from close, full screen, in greys, in a mirror or squinting.
- Pieces and models have a handle to be turned by, over them; also with `,` and `.`, in their menu, and by order (`edit.turn`).
- Whether the adventure can be finished: «Check» plays it by itself, in a worker, and tells the shortest way, where one is left without a way out and what hangs; each step can be gone to. By orders, `game.ends`, `game.explore` and `game.step`.
- What is touched of a model goes with it when it is moved, turned, resized, copied or taken away, and stays with whoever it becomes.
- 3D characters: a model and its movements, in one file or in several, seen from close, to be played or to stand in a room (window «Characters», and by orders, `characters.*` and `models.person`).
- The view in three dimensions (`Shift+D`), for any room: free, from above, from the front, from the side and as in the game, with arrows to move, turn and resize, the corners of the floor, and the picture of the game in a corner. By orders, `space.*`.
- Rooms with volume: «New 3D room», models that are brought in any format and become GLB, plain shapes, what each one closes, and the camera of the game (`room.new3d`, `things.add.models`, `things.shape.*`, `room.camera`).
- `game.check` walks the rooms: places nobody gets to, models that are walked through, and those that hide who is played.
- `StepList`, in `/panels`: what has been done, step by step, for a page of one's own. The sprite lab has its history with it.
- Panels are as wide as they are wanted, and loose windows are made bigger by their edges. What is in them makes room, what is shortened is read by leaving the mouse on it, and their letters have four sizes.
- The right button: a menu for what is under the mouse, in the room, on a piece, in their lists and on selected pixels; while painting, it paints with the second colour.
- Whole adventures are made in the editor: rooms, things to touch, people, exits, objects, floors, walls and lights, over the game itself; what happens with each thing, conversations, and a check of what is wrong. All of it by orders too (`room.*`, `things.*`, `story.*`, `dialogue.*`, `items.*`, `game.check`).
- Backgrounds, icons and sounds are brought to the game, and saved in its `files/`.
- `@pointclick-engine/engine-studio/vite`: the server of a project made with Vite saves what is done.
- Symmetry, a clean line, a woven brush, gradients of two colours, outlines, one colour for another, and layers that say which way each part looks, for the light.
- `window.__studio` while the studio is open, and `createStudioApi`: the studio with orders and answers in JSON, for agents and tests.
- `?studio` and `?assets` open the editor: there is no longer another studio with loose windows.
- A piece has the colours of its room when it is opened (`Piece.roomColours`), and its own if they are taken away (`stage.wearRoom`, `assets.room-colours`).
- What is painted goes in layers (`Piece.paint`), that are hidden, locked, mixed, joined and ordered. What was painted before is opened as one of them.
- Pixels are selected, moved, turned and copied; an ellipse, and a tool that brings back what is under. `createEasel` and `pixelCommands` do it in a page of one's own, as in the sprite lab.
- The frames of an animation are repeated, moved, taken away or kept for longer (`Piece.timeline`), and those before and after can be seen behind.
- `.aseprite` files are opened, with their tags and their times, and saved, with their layers.
- Several pieces at once: groups, lining up, front and back, copying to another room. A history for each piece, with names and variants. `batch`: several orders, or none.
- Saving: by itself in the browser, and in the files of the project with Ctrl+S (`/project`, `createProjectRoutes`). The ZIP has `game.json`, that the game reads.
- One canvas draws every piece, and the copies share their model: there is no longer a limit of ten.
- `/panels`: the bar, the panels and the tools to paint, for a page of one's own. The sprite lab is made with them.
- The editor has its panels at both sides (`Workspace`), and changes anything that is written in the game while it goes on: each value has a path (`content.set`), and what would break the game is refused.
- Layers of the room, dialogues, and playing any script, dialogue or flag of the game.
- A piece from close: its layers, its environment map, its animations, and tools to paint it, also as text for agents (`assets.read`, `assets.paint`). Sprite sheets are cut on their own when they are opened.
- Every control of the pixel engine, from a single list that also refuses wrong values; palettes that are changed colour by colour.
- A window of performance, that only measures while it is open: frames per second, milliseconds of the processor and of the graphics card, draw calls, textures and what each layer costs. By order, `perf.measure` and `perf.layers`.
- With the middle button, a piece turns freely.
- `?editor`: a bar with every order of the studio and of the debug menu, their keys, and `window.__editor`, that gives them to an agent by their name. `duplicate` for a piece.
- The debug menu of the game, in a window like the rest: whatever the game says with `setStudioGame` (`engine-renderer-r3f/advanced`).
- The lights of the room light the pieces (`lit`), as they are at each moment, and they cast a shadow on the floor: what is downloaded has its normals and does the same in the game.
- Undo and redo (`undo`, `redo`, Ctrl+Z), whole pixels bigger with their grid, `light` to tint a piece with the light of the room, and windows in English for games that are not in Spanish.
- `setDecodersUrl`, for the decoders of Draco and KTX2; `tint` in the settings of a drawing.
- `/pixel`: a free camera (`pan`, `zoomAt`, `lookAt`), a canvas of any shape (`height`), the front or the back of a model cut away, its real size, its origin and which way up it is, its parts hidden,
  views that are kept, and big pictures in sections that fit together (`sections`, `gridFor`, `joined`).
- `snapshot` also tells where everything is in the picture (what can be touched, the floor and the feet of the player), and `compare`, how much it has changed and where.
- Everything is downloaded in a ZIP, with the drawings and the `SceneSprite`s of each room, and it can be opened again to go on.
- The studio over a game: `Scene` and `Page`, for `studio` of `GameViewport`. Models and pictures are opened in the room, in pixels of the game and with its colours, and are placed with the mouse.
- `createStage`, `createDrawer` and the maths of native pixels, for a studio of your own or without windows.
- `/pixel` and `/pixel/studio`: the pixel engine of the lab `/lab/pixel-character`, as it was.

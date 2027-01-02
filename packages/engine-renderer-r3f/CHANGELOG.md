# Changelog

All notable changes to `@pointclick-engine/engine-renderer-r3f` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Deprecated

- `useEditedGame` and `editedGame` (`/advanced`): a game tells the editor what it has.
- An NPC that is written somewhere else while the game goes on moves there.
- `onRuntimeEvent`: use `runtime.on(type, …)`, which has every event.

### Changed

- `editorAsked` answers for `?editor`, and for `?studio` and `?assets`, that open the same (`EDITOR_NAMES`); it takes the place of `studioAsked`.
- `/advanced`: `useGameWork` and `loadGameWork`, what was saved in the editor, before the game begins; `StudioGame.project`, where it is saved.
- `PlayerRuntime` is in parts, in `sprite/player/`: how they move, which drawing is seen, their light, where they come in and the walls of the editor. It does the same.
- `/advanced`: `GameTouchSpriteRuntime` is now `PlayerRuntime`.
- Messages, warnings and the default hint for skipping a cutscene are in English.

### Fixed

- Pausing, and the pictures of saved games, kept neither the effects of the camera nor a game that paints its own way: they are painted as in any other frame.
- `GameScene.models` are seen in a painted room: they take their turn among its planes by the line of the floor where they are, as the characters do.
- What has volume in a scene casts its shadow also after the viewport is drawn again.
- The thumbnail of a saved game is seen through the camera of now, also if its scene brought another one.
- The speech bubble can always be read: its letters never measure less than 15 pixels of the screen, it stays inside the picture, it goes over the head when there is no room
  beside it, it stays with whoever speaks if the camera moves, and somebody else's opens on the side where the player is not.
- `act.lookAt` also works in rooms without `camera.follow`: the camera goes across to what matters.
- `useTouchMouseButtons({ mouse: true })`: a click with the mouse reaches the game once, and not twice.
- Rain, snow, ash and haze no longer draw a regular pattern on some phones: their chance (`/advanced`: `SHADER_CHANCE`, for shaders of your own) is
  worked out with whole numbers, the same on every graphics card.
- Using something while still walking to an earlier click no longer sends the player back to that click afterwards.
- Going between two scenes with the same background image no longer waits for the curtain's limit of six seconds.

### Added

- `ground.momentum`: speeds that rise and fall, with a click, the keys or a script; the last steps after letting go of the key; and a body that leans as it gets going, brakes and turns. From walking to running the step goes on.
- Momentum when the view is dragged, in `usePixelStage` and `useTouchMouseButtons`: it goes on as fast as the finger went and slows down, several flicks in a row add up, and a touch stops it. `glide: false` turns it off; it is off for whoever asks for less motion. `onDrag` is told with the phase `"glide"`.
- Who is played runs with Shift held, or to where the floor is clicked or tapped twice, on a floor with `ground.runSpeed`. `CharacterModelProps.running`.
- The characters of the content are drawn: they look where they go, their steps keep up with them, and in a painted room they take their turn among the planes and have a shadow on its floor.
- `CharacterDefinition.modelFiles`: what its model opens, to be loaded with the scene.
- `/advanced`: `carrierOf` and `onTheSpot`.
- The models of a scene and its camera in perspective (`GameScene.models`, `camera.view`) are drawn, loaded before the curtain goes up and lit by `lighting`. Whoever has no models downloads nothing for them.
- `/advanced`: `SceneModels`, `SceneViewCamera`, `SceneVolumeLights`, `loadSceneModel`, `shapeGeometry` and `copyGameFrame`.
- `setStudioGame`: what a game gives to whoever works on it (rooms, moments, items), for the menus of `?editor`.
- Scene sprites with `receivesLight` are lit by the lights of the scene as if they stood at their `baseZ`, and so are the drawings placed by hand (`setPoses`).
- An agent can play on the page: with `?agent` in the address there is `window.__pointclick` (`observe`, `legalActions`, `act`), and with `?seed=7` chance is the same every time. `agent={false}`, never.
- `accessible` also gives a button for each exit and a list of what is carried.
- `studio` of `GameViewport`, and `/advanced`: `useStudioFromUrl`, a place for a studio over the game that is only downloaded with `?studio`; and more switches in `setStudioOverrides`: shadows, atmosphere, sky, frozen
  time, quality, and only the ambient or only some lights.
- `/advanced`: `createSpeechAnchor`, for a text of your own that waits for the camera to get to whoever speaks and then stays with them.
- `useTouchMouseButtons({ swap })`: the two buttons change places, with a finger and with the mouse.
- The camera obeys `act.lookAt`, in scenes with `camera.follow` and in `usePixelStage` (`look` of what `follow` returns, from `roomView().look()`), where it can also come closer.
- The moon of `weather.moon`.
- `/advanced`, for lights of your own: `PicturePass` draws shaders over the whole picture; `lightPasses`, a light that takes the colour of what it falls on instead of a veil;
  and `ORDERED_DITHER` and `orderedAt`, the pattern of pixel art.
- `/advanced`, for what goes over the game: `roomView`, from the pixels of a room to those of the picture, and `placeSpeech` and `keepSpeechInSight`, a text over whoever says it that keeps in sight.
- `/advanced`: `createSynth`, sounds made on the spot, without files.
- The stars of `weather.stars`.
- `usePointedHotspot`: what the mouse is over in the scene. With `<PointerLabel>` and `<GameCursor state>` of `engine-ui`, its name goes next to the pointer.
- Far lightning (`lightning.depth`), painted behind what is closer: it comes in by the windows.
- `moveStick` walks with an on-screen stick, without connecting anything else, and `clickScene` clicks on what is under something that covers it. They go with
  `<PhoneControls>` of `engine-ui`.
- Curtains of rain at their distance, behind or in front of planes and characters, and drops that land (`precipitation.layers` and `splashes`).
- `/advanced`: `getLivingTime`, the clock of what drifts and flows, to go with it.
- Scene sprites have a name in the Three.js scene (`scene-sprite:<id>`), for effects of your own on them.
- `CharacterClip.foot`: how many pixels of the image are below the feet, in pixel art. Characters drawn from above stand on their shadow.
- `spriteShadows.contactSize` and `contactSoftness`: a smaller contact shadow, and one without a visible edge.
- Planes that drift (`ScenePlane.drift`) and scene sprites in far layers (`SceneSprite.depth`).
- Pixel art with a camera that follows: the camera, the parallax and the drift move in whole pixels, and planes and overlays are not smoothed.
- `/advanced`: `spriteRenderOrder`, to paint something of your own at a distance, among the planes.
- `/advanced`: `getCameraFollowOffset`, to place something of your own over a scene whose camera moves.
- `/advanced`: `createJukebox` (playlists, effects, volumes and pause) and `PixelAnimation` (a pixel art canvas behind a menu), out of the two ported adventures.
- Space (and `.`) goes past a line, like a click; `skipKeys` changes it. Choices wait an instant before taking a key.
- `useChoiceKeys`: the keyboard for dialogue choices you draw yourself. The built-in ones also take W, S and E.
- `useGameSettings` and `webLanguages`, for `createGameSettings`.

- **Several games on one page**: each `GameViewport` belongs to its `runtime`. `<GameProvider runtime>` for what is outside the viewport. Keyboard and gamepad
  go to the last one touched.

- **Fingers are not a mouse.** A touch that lands beside a hotspot counts as on it, with no setup: anything narrower or shorter than 72 CSS px gets a margin of up to 24, in the viewport and in
  `useTouchMouseButtons` (`aim`; `aimAt` for a game with zones of its own). A long press takes 400 ms, forgives 16 px of shaking and buzzes.

### Fixed

- Dialogue choices sit at the foot of their viewport, not of the page (`layout="container"`).

- Nobody blinks when a scene takes over (`setPoses`) or lets go: the usual drawing stays until the other one is on screen. A character no longer shows
  the speaking pose for a frame after falling silent, nor turns when sent to where they already are.
- **The camera stays with whoever is speaking** between their lines (`usePixelStage`: `speaker` and `conversation` in `follow`). It used to set off back
  to the player and be pulled in again.

### Changed

- **Breaking: a smaller API.** The root exports 51 names and every type; the parts of the viewport are in `/advanced`, which may change in any minor
  version. `/adapters` and `/components` are gone, and so are `DavidSprite` and the `DAVE_*` sprites. See `docs/releases/migration-0.9.md`.

## [0.7.0] — Unreleased (local candidate)

Requires `@pointclick-engine/engine-core` ^0.7.0.

### Changed

- **Rapier is optional.** The viewport walks and collides with `planarPhysics`, which has no dependencies and saves about 800 KB
  of compressed JavaScript. For scenes with real volume (bodies that fall, roll and push each other) pass
  `physics={rapierPhysics}` from `@pointclick-engine/engine-renderer-r3f/physics` and install `@react-three/rapier`.
  `usePhysics().Solid` gives a game solid objects (doors) that work with either; `PhysicsBackend` lets it bring its own.
- **Breaking:** `<RigidBody>` children need `physics={rapierPhysics}`. `SceneCollisionSphere` moved to `/physics`, and the
  `collisionSphere` prop is gone: render the component as a child of the viewport.
  See `docs/releases/migration-0.7.md` in the repository.

### Added and improved

- **Playing without a mouse**: `accessible` puts a real button on everything that can be touched (Tab and Enter), and screen readers read
  names and lines. `revealHotspots` shows all the names.
- **Voices**: `voice={createSpeechVoice(settings, voiceFiles("/voices"))}` on the viewport. A line lasts as long as its recording, or as its text asks
  if there is none or it cannot be heard; a click cuts both. `useSpokenLine` gives the same to a bubble of your own.
- **Gamepad**: `useGamepad()` once in the page, with `accessible`. Stick to walk, D-pad from one thing to the next, A to use it or skip a line,
  B to go back, Start for the menu. Menus, verbs and dialogue choices too.
- **Text size**: `textScale` on the viewport; `useTextScale` for a bubble of your own.
- `useFullscreen`, `useMediaQuery`, `usePreferences`, `<BitmapText>` and `renderBitmapText`.
- **Scenes with volume.** `camera` replaces the fixed one (a perspective camera, for instance), `shadows` turns three's on and
  `modelCharacter` makes a character out of meshes, for the player or an NPC. Everything else works the same.
- The player no longer shakes for ever against something in the way: with no progress towards its goal, it stops.
- The verb menu follows a language change.
- Verb menu and labels follow the game's own verbs (`label`, or the key `engine.verb.<id>`). With a verb chosen in `useVerbStore`,
  the next click on a hotspot carries it out instead of opening the menu.
- Directional standing/speaking, character action clips, animated idle and weighted random idle gestures.
- Companion path navigation and parking, scripted NPC playback, arrival facing, and interactive NPCs drawn by alternative scene sprites.
- Pixel-art scenes (`pixelArt`) are drawn without tone mapping: every colour comes out as painted. Backgrounds used to be
  darker than the sprites on them.
- `usePixelStage`: the window of a pixel-art room in one hook — fits it, follows someone, drags, pinches and zooms with the
  wheel. The canvas never changes size while zooming, so the picture does not flash or jump.
- Scripts can cut or fade between scenes and wait until the new one is on screen (`act.changeScene` with `transition`,
  `act.cover`, `act.uncover`). The `curtain` option lets the host cover its own texts too.
- The camera no longer slides into place when a scene of another size resizes the canvas.
- `act.placePlayer` right after `act.changeScene` is no longer lost while the new scene mounts.
- Player placement, scene sprite animations, pixel-art rendering, native-resolution windows and transparent-pixel depth handling.
- Layered 2.5D composition, masks/parallax, lighting/normal maps, sprite and plane shadows, atmosphere/weather and camera effects.
- Per-frame held-item anchors, camera helpers for host actors, touch button gestures and scene/character image preloading.
- Normalized cutscene playback with image/patch animation, voice/subtitles, fades, sound and skipping.
- Hotspots with `walkInto` are used when the player walks into them with keyboard or joystick.
- `GameViewportView` freezes completely while the runtime is paused (physics, walks, sprites, speech) and keeps the last
  frame, also after a resize. `captureGameImage()` returns a small image of the game, for save thumbnails.
- `CutscenePlayer`: `volumes` per part, and `skipHint` accepts an element that places itself.
- `useTouchMouseButtons`: `onPinch` (two fingers zoom and pan; lifted without moving they are still the secondary button) and
  `mouse` (left-button panning). `pixelWindowZoom`.
- `holdFrame` on the viewport controller keeps the last frame of the previous scene until the next one is ready;
  `curtainColor` sets the loading colour.
- `playerVariants` preloads every look the player can take in a scene. Character textures are shared between looks and
  uploaded a few per frame.
- `preloadScene` loads everything visible in a scene before the game is mounted, from a menu or an intro.
- Browser pieces every game had to write: `WebAudioAdapter` (music with fades, effects, pause and autoplay permission),
  `bindAudioPersistence` and `webStorage`.
- `./tools` entry, for Node: `packImages` and `packVoices` write the files read by `loadImagePacks` and `createVoiceBank`.
- Spoken lines: `createVoiceBank` keeps the voices of a game in a few files (one per run of lines) and `createVoicePlayer`
  plays one line at a time with the voice volume, game pause and browser permission taken care of. A `speechBubble` uses
  them to keep each text on screen for as long as its voice.
- `createPixelCamera`: the camera of a pixel-art window (follow, drag, two-finger zoom) without React or DOM. It gives size
  and position together, once per frame, so the picture does not shake while pinching.
- `sceneAhead` tells the preloader what a scene may need soon that is not written in it: other scenes, music and sounds.
  `preloadAudio` downloads audio ahead and `audioSource` gives an audio port the copy to play. `CutscenePlayer` uses both.
- Image packs: `loadImagePacks(manifestUrl)` (or `registerImagePacks`) serves the small images of a game from a few files
  instead of one request each. Content keeps its image paths; whatever is not packed, or fails, is requested as before.
- Audio wiring reacts to state-dependent scene music, including silent variants.

### Changed

- Without a `character`, the viewport shows `PLACEHOLDER_CHARACTER`, drawn in code. The previous default pointed to images that
  were never part of the package. A character image that fails to load is reported and left blank instead of stopping the game.
- Speech bubbles carry their own font (Noto Sans, OFL; Latin, Greek and Cyrillic). Before, the host had to serve
  `/fonts/NotoSans-Regular.ttf` or no text appeared. `setSpeechFont` changes it.
- Importing the package connects the core stores to React (`setStoreHook`); the core no longer does it by itself.
  Hosts that load the renderer lazily (`next/dynamic` with `ssr: false`) but read core stores as hooks earlier should
  import the small `@pointclick-engine/engine-renderer-r3f/stores` entry first.
- The compiled output can be imported by Node without a bundler.

### Fixed

- The player vanished for a moment, and the game hitched, whenever its character definition changed.
- Click-to-move bent its way to each waypoint; it now walks straight. Scripted walks face the next waypoint, not the final one,
  and may start or end outside the view.
- A game loaded before the viewport mounts starts at the saved position instead of the scene's `playerSpawn`.
- Movement keys are ignored while paused or while typing in a form field.
- Keyboard and joystick could walk through the back and front edges of `ground.walkable`. The edges are now enforced by
  `stepInsideWalkable` on every physics step instead of by thin colliders.
- After a scene change, the border colliders of the previous ground could stay active and block the player halfway.

### Documentation and packaging

- Coordinated 0.7.0 metadata and core dependency; capability inventory and current API guide.
- Peer installation instructions include `postprocessing`; experimental `LayeredScene` is identified explicitly.
- Release validation is recorded separately from demo completion/deployment. No registry publication is asserted.
- The 0.6.0 section below preserves historical narrative-development notes.


## [0.6.0] — Unreleased

Phase 17: narrative primitives in the viewport. Requires
`@pointclick-engine/engine-core` ^0.6.0. Additive over 0.5.0. Guide:
[`docs/authoring/`](../../docs/authoring/README.md).

### Added — Hotspots, NPCs and conversations

- Clickable hotspots: `SceneHotspots`, `useHotspotInteractions`,
  `useVisibleHotspots`, `VerbMenu` (a single applicable verb runs on click,
  several open the menu), item drops onto hotspots, and the engine texts
  `ensureEngineTexts`, `ENGINE_VERB_LABEL_KEYS`, `ENGINE_NO_ACTION_KEY`
  (Spanish and English defaults the host can override).
- NPCs: `SceneNpcs`, `useVisibleNpcs`, `NpcSprite`, `selectNpcAnimation`,
  `spriteScaleAtDepth`; the speech bubble goes over the NPC whose `id` matches
  the line `speaker`. `GameSceneNpc.clickBox` adjusts the clickable box.
- Conversations: `DialogueChoices` (keyboard: arrows, Enter/Space, 1-9) and
  `useDialogue`.
- New `GameViewport` / `GameViewportView` props: `characters` (character
  definitions by `characterId`), `verbMenu`, `noActionDialogKey`,
  `dialogueChoices`. The controller also returns `speechSpeaker`, `dialogue`,
  `dialogueChoicesVisible`, `speechPersistent` and `onSpeechTypingDone`.
- The renderer applies the declarative scene rules with the pure core
  functions: `initialItems` when seeding, `onEnter` on entering a scene, and
  `when` / `blocked` before a transition.
- Path walks emit `player:walkCompleted` and `player:walkAborted`.

### Changed

- Closing the speech bubble goes through the `dialog:dismiss` command, so
  `dialog:dismissed` is emitted (scripts waiting on a `say` rely on it).

### Fixed

- The walk clip no longer flickers between directions.

### Deprecated

- `canLeaveScene`, `onSceneEnter` and `getInitialPlacedItems` are not removed:
  they stay as an advanced path and are evaluated after the declarative rules.
  Prefer `transition.when` / `blocked`, `onEnter` and `initialItems`.

## [0.5.0] — Unreleased

Phase 16: the playable game composition moves into this package. The demo
becomes a consumer. Requires `@pointclick-engine/engine-core` ^0.5.0.

### Added — Playable `GameViewport`

- `GameViewport` works with defaults: uses the active runtime
  (`getGameRuntime()`), built-in character, inventory and transitions.
  Optional props: `initialSceneId`, `storage`, `resolveScene`,
  `canLeaveScene`, `getPhrase`, `getInitialPlacedItems`, `onSceneEnter`,
  `itemContext`, `audio`, `filterPlacedItems`, `startPersistence`,
  `character`, `cameraMode`, `spriteRuntimeProps`, `canPickupItems`,
  `canvasChildren`, `children`, `overlay`, `onSceneReady`, `debug`,
  `onRuntimeEvent`.
- `useGameViewportController` + `GameViewportView`: the two halves of
  `GameViewport`, for hosts that need the controller in their own UI.
- Hooks: `useSceneRuntime`, `useTransitionSystem`, `useInventoryRuntime`,
  `useGameState`, `useGameActions`; `attachAudioSystem` (no React) behind
  `useAudioSystem`.
- `CharacterSprite`, `CharacterDefinition`, `CharacterClip`,
  `CharacterDirection` and helpers (`buildFrameUrls`, `selectClip`,
  `resolveCharacterSprites`, `listCharacterAnimations`, `toSpriteAnimation`).
- Scene components moved from the demo:
  `SceneBackgroundPlane`, `CameraController`, `CameraFitHeight`,
  `SceneDropTargets`, `PlacedSceneItems`.

### Changed

- `useGameState` / `useGameActions` are implemented here and re-exported by
  the demo's `publicApi.ts`.
- Picking up an item is emitted as `item:pickedUp` (see Breaking); the audio
  bridge plays the drop sound only for `outcome: "place"`.

- The loose physics test sphere is no longer rendered by default. Enable it
  with the `collisionSphere` prop of `GameTouchSpriteRuntime` (or
  `spriteRuntimeProps.collisionSphere` on the viewport) and pass your own
  `textureUrl`; the package no longer requests `/globe.svg` from the host.
- Items returned by `getInitialPlacedItems` without `sceneId` are assigned to
  the scene being seeded.

### Fixed

- Peer range for `three` was `^0.150.0`, which only matched 0.150.x and made
  the package uninstallable next to current three releases. Now `>=0.150.0`.
- Test files are no longer shipped in the published package.

### Deprecated

- `DavidSprite` / `DavidSpriteHandle`: use `CharacterSprite` /
  `CharacterSpriteHandle`.
- The exports of `sprite/clips.ts`: pass a `CharacterDefinition` via the
  `character` prop (speaking clip: `CharacterDefinition.speaking`).

### Breaking

- Behavior (from `engine-core` 0.5.0): pick-ups arrive as `item:pickedUp`,
  no longer as `item:dropped` with `outcome: "pickup-success"`. Listeners on
  the runtime bus must be updated.

### Known limitations

- Doors are not an engine primitive (the demo implements them).
- Registries are module-global (one game per page).
- The default character has no bundled assets: without a `character` prop the
  host must serve the frames under `/assets/sprites/david/`.

## [0.4.0] — 2026-05-31

This release folds in everything between v0.1.x and v0.4.0 (phases 6, 8, 9,
10, 11, 12, 13). Pure additions — no breaking changes for the public surface.

### Added — Wall renderer with openings (Phase 6)

- `SceneWalls` now renders true 3D wall segments with visible cuts at
  each opening; sensible default opening positions and editor support.

### Added — Scene transition renderer (Phase 8)

- `SceneTransitions` component handles collision-zone detection and
  triggers transitions via the core handlers (cached empty-transitions
  array prevents infinite loops).

### Added — Player walk animation (Phase 10)

- `usePlayerWalkAnimation` hook reacts to `player:walkTo` / walk
  events from core and drives sprite movement; input is blocked during
  the walk and animation runs on entry-position arrivals.

### Added — Audio system R3F bridge (Phase 11)

- `useAudioSystem` hook wires `GameEvent`s to an `AudioPort` adapter
  (default = web), syncs mute / volume state, and applies persisted
  settings on load.

### Changed — Architecture cleanup (Phase 12)

- Renderer no longer leaks into core; pulled debug logs; `GameCanvasCore`
  added as the headless variant for hosts that supply their own Canvas.

### Added — i18n React surface (Phase 13)

- `useI18n()` → `{ locale, availableLocales, setLocale, t, getPhrase }`.
  Re-renders the consumer when the locale changes.
- `useLocaleDetection({ port, config? })`: mount-time bridge that calls
  `store.bindPort(port)` once. Accepts partial config overrides.
- `<I18nProvider config={...}>`: optional config-reset wrapper, useful
  for tests and Storybook.
- `<LocaleSwitcher />`: drop-in language picker with three modes —
  `as="buttons"` (default), `as="select"`, and `renderOption` render-prop.
  Accessible (`aria-current`, group `aria-label`).

### Changed

- `GameTouchSpriteRuntime.getPhrase` deprecated. The prop was already
  unused inside the runtime (the host resolves boundary phrases from
  `onCollide` events). Hosts should drop the DI and rely on `useI18n`
  or `getRandomPhrase` from `@pointclick-engine/engine-core`. Kept as a
  no-op for backward compat.

### Backward compatibility

- Pure additions — no breaking changes.

## [0.1.0] — 2026-05-27

### Added

- Initial release.
- **`GameViewport`**: main React component composing Canvas, physics (Rapier), and R3F runtime.
- **`createGameRuntime`**: factory that registers scenes, items, and dialog rules; returns a bidirectional handle with `executeCommand`, `on`, `emit`, and `dispose`.
- **Adapters**:
  - `useR3FGameLoop` — `IGameLoopPort` implementation using `useFrame` from `@react-three/fiber`.
  - `WebKeyboardInput` — `IInputPort` implementation for keyboard events.
- **Sprite system**: `DavidSprite` with 2.5D depth scale, directional animation clips, speaking animation.
- **Scene primitives**: `SceneGround`, `SceneWalls`, `SceneCollisionSphere`, `SceneWallPointPreview`.
- **`GameTouchSpriteRuntime`**: player click-to-move controller (mouse, touch, keyboard, joystick).
- **`SpeechBubble`**: in-world dialog display component.
- **Subpath exports**: `/adapters`, `/components`.
- Backwards-compatible `onRuntimeEvent` callback via legacy adapter.

### Notes

- Requires peer dependencies: `react`, `react-dom`, `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/rapier`, `zustand`.
- API subject to change in v0.2+.

# Changelog

All notable changes to `@pointclick-engine/engine-core` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Deprecated

They still work, and go in 1.0:

- `withWork` brings what is new in an editor, and not only what changes: rooms, objects, conversations, and entries of any list by their `id`. Its new texts are added to `dialogKeys`.
- `interactions` of a scene, that can now be left out: use `hotspots`, with `verbs.useItem` for what an item is dropped on.
- `useDialogStore`, `getDialogState` and `DialogStoreState` are `useSpeechStore`, `getSpeechState` and `SpeechStoreState`: too close to `useDialogueStore`, the conversations.
- `RuntimeEventHandler`: use the events of the runtime, `runtime.on(type, …)`.

### Fixed

- `registerDictionary` is enough to use a language: `setLocale` turned it down unless it was also in `setAvailableLocales`.
- A click outside the floor, next to a closed area that reaches beyond it, no longer takes the player off the floor.
- `i18n:setLocale` and `i18n:registerDictionary` work in every game: `createGameRuntime` did not connect them, and they only warned that nobody was listening.

### Changed

- The messages of `validateContent`, the warnings and the errors are in English. Codes have not changed: compare those, not the text.

### Added

- `ground.momentum`: who is played gets going and stops little by little.
- Running: `ground.runSpeed`, and `clips.run` and `runPace` for whoever is made of a model. Without them, nothing changes.
- `GameRuntime.getPlayers()`: the playable characters of the game.
- `explore` tells how far it has got (`onState`).
- Agents and `explore` walk over the parts of the floor where something happens (`{ do: "tread", area }`): a game that needed it was said to have no end.
- `GameSceneHotspot.model`: the model of the scene that a hotspot is part of, for the editor to take them together. `validateContent` warns if it is not there (`unknown-model`).
- `characters` in the content (`GameCharacter`): who is made of a GLB, with the clip for each moment, gestures for the scripts and who is played (`lead`). `GameRuntime.getCharacters()`; `withWork` and `validateContent` know of them.
- `/advanced`: `useCharacterStore` and `getCharacterState`.
- `GameScene.models`: things with volume, GLB files or plain shapes (`box`, `cylinder`, `ramp`, `stairs`). What is `solid` closes the way and what can be climbed is another height of the floor, for routes, for the keyboard and without a screen.
- `camera.view`: a camera in perspective, written in the scene, that can go with the player.
- `/advanced`: `groundWithModels`, `modelArea`, `modelOutline`, `modelCorners`, `modelPoint`, `modelScale` and `hullOf`.
- `/advanced`: `withWork` and `textsWithWork`, a game with what was done to it in the editor (`GameWork`); `withChanges`, `readAt` and `pathOf`, any value of the content by its path.
- `SceneSprite.receivesLight`: the lights of the scene light it like a character, with the normals of each frame (`normal`), the light behind it (`rimLight`) and its shadow (`castShadow`).
- `/advanced`: `agentOver`, the look and the orders of `createAgent` over any game that is running; `chance` and `setChance`, where all the chance of the engine comes from.
- `/testing`: `createAgent`, a game for somebody who does not know the solution (`observe`, `legalActions`, `act`); `explore`, that tries everything and says whether it can be finished, how, and where
  one is left without a way out; and `replay`, a game written down as data.
- `/testing`: `seed` in `createPlaythrough`, and `restore`, back to a moment that was saved. `/advanced`: `seededRandom`, for the `random` of `createGameRuntime`, that now also chooses among the phrases of a line.
- `createGameSettings`: `swapButtons` and `longPressMs`, for whoever finds it hard to hold or to use the right button.
- `act.lookAt` and `act.lookBack`: a script takes the camera to what matters, or sticks to the player in a leap, and it goes back on its own when the script ends.
- `GameSceneHotspot.cursor`: which drawing the pointer has over it.
- `weather.moon`: a moon that shines, behind whatever is closer.
- `weather.stars`: a night sky with stars that twinkle and, with `shooting`, one that falls now and then. The clouds and whatever is closer go over them.
- Lightning that lights: the light profile `storm` flashes with it and leaves a glow that dies out, and `lightning.depth` keeps the flash behind what is closer, so
  that indoors it comes in by the windows.
- `precipitation.layers`: rain, snow and ash among the planes of a scene; `precipitation.splashes`: areas in which the drops are seen to land, on hard ground or on water.
- `spriteShadows.contactSize` and `contactSoftness`: the size of the contact shadow, and how softly it fades.
- `ScenePlane.drift`: a plane that goes by on its own and joins its own edge, for clouds, seas and haze.
- `SceneSprite.depth`: an animated object in a far layer, with its parallax and its place among the planes.
- `act.walkTo(…, { pace: 2 })`: a scripted walk faster or slower than usual, to run or to limp.
- `act.walkTo(…, { straight: true })`: a straight step that ignores the floor, for walking inside a doorway or behind a wall.
- `createGameSettings`: volumes, language (chosen, or the one the player understands), subtitles and the game's own settings, kept together and validated.
  `inherit` picks up what an earlier version kept elsewhere. `matchLanguage`.

- **Several games on one page**: `createGameRuntime({ isolated: true })` gives a game its own stores, registries, texts and scripts. `runtime.inside(fn)`
  runs code of yours in it and `useSceneStore.in(runtime.scope)` reads one of its stores. Without it, everything works as before.

### Fixed

- Pushing at an angle along a stepped floor edge no longer pins the player there: they step aside and go on.

### Changed

- **Breaking: a smaller API.** The root exports the 65 names a game needs, and every type. The rest is in `/advanced`, which may change in any
  minor version, or is no longer exported. `/state`, `/types`, `/ports`, `/commands` and `/events` are gone. See `docs/releases/migration-0.9.md`.

## [0.7.0] — Unreleased (local candidate)

### Added

- **Several playable characters**: `players`, `act.playAs` and `player:switch`. Each keeps their scene, place and inventory; the ones not being
  played stand where they were left. Saved with the game.
- `onLeave` on scenes.
- **Voice is part of `say`**: `act.say(key, speaker, { voice, ms })`, `voice` on dialogue nodes and `voices` on rules (one per phrase). Without a
  name, the recording is that of the key. `dialog:triggered` and the dialog store carry it.
- `createPreferences`: validated player settings that survive broken or unavailable storage.
- Bitmap fonts: `BitmapFont`, `wrapBitmapText`, `layoutBitmapText`, `plotBitmapText`, `fitBitmapText`, `outlineBitmap`.
- **Bridges**: a `ground.areas` entry with `bridge: true` is another storey; people walk over it and under it, and routes find the way up.
  `on` puts a trap or a fence on a bridge. Drops higher than a step stop the player and the routes. `planWalk`, `stepOnGround`.
- `walkBoxes`: floors made of linked boxes, as many classics stored them.
- `createSaveSlots` takes any saved game (`format`, with `upgrade` for older layouts), an `"auto"` slot and `open`, which returns the game with its details.
- `ground.areas`: parts of the floor with a condition, closed (`blocked`), at another `height` (flat or sloped) or with a script when
  walked into (`onEnter`). Routes go around the closed ones and climb ramps and stairs, for the player and the NPCs alike.
  `ground:areaEntered`, `ground:areaLeft`. `ground.walkSpeed`.
- A route to a point inside something solid ends at its foot, not inside it.
- **Your own verbs.** `createGameRuntime({ verbs: [{ id: "open" }, { id: "give", fallback: [...] }, …] })` declares them in order of
  preference; without it, talk, use and look as before. Hotspots, NPCs and items accept any of them.
- `withItem`: verbs with two things ("give X to Y"), one branch per item and `"*"` for any other. `useItem` is `withItem.use`.
- `defaultVerb` picks the verb of a click; a verb's `fallback` answers when nothing else does (`reason: "fallback"`).
- `inventory:interact`, `item:interacted` and `item:noAction`: any verb on something in the inventory (`verbs` on the item).
- `useVerbStore`: the order being given ("give banana to…"), for verb panels. `Playthrough.interact` and `interactItem`.
- `stepPlanarBody` and `planarOverlap`: a body that walks on a floor, collides with boxes and slides along them, without a
  physics engine.
- `act.changeScene(id, at, { transition: "cut" | "fade", ms })`: the script goes on once the new scene is on screen. `act.cover` and
  `act.uncover` do it in two steps, to dress the scene behind the curtain. Without a renderer they never wait.
- `getSceneAnimationState().setPoses`: place any image by hand, instant by instant (the player, a scene sprite or a new one),
  for cutscenes with their own animation. `clearPoses`, `SpritePose`.
- `depthScale.zones`: floor areas with their own character scale; `characterHeightAt` and `depthRatioAt` accept the feet's `x`.
- `pixelArt.playerTones` (`SceneToneMap`, `toneAt`) and `SpritePose.tone`: the player's colours follow the shadows and lights
  painted on the background, cell by cell.
- `pixelArt.depthScaled` and `pixelArt.walkSpeed`: pixel-art characters that shrink with the room, walking at a speed measured
  in game pixels. `depthRatioAt`.
- `depthScale.steps`: characters can shrink at a different rate on each stretch of the floor (rocks, stairs).
- `createSaveGuard` tells when a game can be saved without leaving a scene or conversation half-way.
- FIFO script lanes, per-lane interruption/cancellation, pause/resume and serializable script positions.
  Low-level sequencer resumption repeats the current action of the same script; runtime typing does not yet expose `from`.
- Conditional waits, loops with labelled exit/continue, numeric flag increments and injectable random choices.
- Scripted player placement/facing and player/NPC/scene animation actions, including waitable completion.
- Clock-driven NPC movement and poses outside the displayed scene, obstacle-aware follow paths, parking zones,
  NPC-specific navigation, arrival facing and independent sprite visibility through `drawnWhen`.
- Scripted walks that end exactly at their target, even outside the walkable area (`walkTo(..., { through: true })`,
  `approachExact` on hotspots), and go straight along stepped edges (`isStraightWalk`).
- Doors crossed on foot: `walkInto` on hotspots runs the same verb as a click when the player walks through them with
  keyboard or joystick (`createWalkIntoTracker`, `findWalkedInto`).
- `ground.walkable.clearance` and `stepInsideWalkable`: manual walking stays on the walkable area, slides along its
  edges and rounds small corners.
- Real pause: `runtime.pause()`, `resume()` and `isPaused()`, events `game:paused` / `game:resumed`, `usePauseStore`. The
  runtime clock stops, and with it scripts, waits and NPC routines everywhere; resuming does not skip time.
  `createPausableClock` is exported.
- Save slots: `createSaveSlots(storage, { gameId, count })` with name, scene, date, played time and thumbnail. A failed
  write keeps the previous save; unreadable and newer saves are reported, not deleted. `parseSnapshot`.
- `"voice"` sound category with its own optional volume and mute; optional `AudioPort.setPaused`.
- `findPath`: `depthWeight` and `halfWidth`. Floors with `ground.walkable.clearance` get finer, straighter routes that no
  longer wander sideways to save depth; their grid is cached per floor.
- `clickableWhen` on NPCs: seen but not clickable, so the click reaches what is behind.
- Scene music variants selected by world state, including explicit silence and non-looping tracks.
- Layered scene, lighting/shadow, author-space/projection, weather, pixel-art and cinematic/cutscene models/helpers.

### Changed

- `runtime.getClock()` returns the pausable game clock, which wraps `GameRuntimeConfig.clock` instead of being that object.
- The core no longer loads React: stores use `zustand/vanilla`. They can still be called as hooks when a renderer has
  registered one with `setStoreHook`; `engine-renderer-r3f` does it when imported. **Migration:** a React app that uses
  the core without that renderer must call `setStoreHook(useStore)` once, with `useStore` from `zustand`.

### Fixed

- A scripted `walkTo` that replaces a walk in progress no longer ends early with the late abort of the previous one.
- `walkInto` doors stopped reacting once the player had passed the middle of the door frame. They now also count the foot of
  the door, at its full width, and keep working up to the spot from which they are used.
- NPCs flickered to a front or back pose on nearly horizontal walks; facing now follows on-screen movement.
- Loading a game saved in the scene already on screen moves the player to the saved position.
- `EventBus.emit` no longer skips a listener when another one unsubscribes while being notified; two scripts waiting
  for the same event could freeze.

### Documentation and packaging

- Coordinated 0.7.0 metadata with renderer; complete capability and authoring inventories.
- The compiled output has full file extensions in relative imports, so Node can import it without a bundler.
- Adventure snapshots retain state, not the complete execution of background routines.
- The 0.6.0 section below preserves historical narrative-development notes.


## [0.6.0] — Unreleased

Phase 17: narrative primitives (ADR-0010, [authoring guide](../../docs/authoring/README.md)).
Additive over 0.5.0.

### Added

- World state (`useWorldStateStore`, flags, visited scenes), conditions
  (`Condition`, `evaluateCondition`, `cond`) and actions (`Action`, `Script`,
  `Branch`, `pickBranch`, `act`, `branch`, `otherwise`), with `createSequencer`,
  `GameRuntime.runScript` / `registerHandler` / `getDialogues`, commands
  `state:*` and `script:*`, and events `state:flagChanged`, `script:*`,
  `input:lockChanged`, `custom`.
- Hotspots with verbs (`Verb`, `GameSceneHotspot`, `hotspot:interact`), NPCs
  (`GameSceneNpc`, `npcToHotspot`; `toRuntimeScene` projects them), dialogue
  trees (`DialogueDefinition`, `dialogue`, `dialogue:*`) and item combination
  (`combine`, `inventory:combine`), with their events.
- Declarative scene rules: `initialItems` (with `when`), `onEnter`, and
  `when` / `blocked` on transitions (`resolveInitialItems`,
  `resolveEnterScript`, `evaluateTransitionGate`).
- `validateContent`, run by `createGameRuntime` per `validate` (dev only by default).
- Single versioned save (`GameSnapshot`, `saveGame`, `loadGame`,
  `migrateLegacySave` for the 0.5.0 keys), commands `game:save|load|reset`,
  config `storage` / `saveKey`.
- `ClockPort`, `systemClock`, `HeadlessClock`; config `clock`, `instantWalk`;
  subpath `engine-core/testing` with `createPlaythrough`.
- Executors for `inventory:pickup` / `inventory:drop`; events
  `inventory:pickupFailed`, `inventory:full`, `item:removed`.

### Changed

- `item:dropped.outcome` declares every value that can travel (`rule-miss`,
  `unknown-item`, `on-player`, and the `@deprecated` `pickup-blocked` and
  `item-interact`).
- `dialog:trigger`, `dialog:triggered` and `DialogUIAdapter.show` accept `speaker`.

## [0.5.0] — Unreleased

Phase 16: the game runtime moves into this package. `createGameRuntime` and
the content registries no longer live in the demo app.

### Added — Agnostic runtime (`src/game/runtime/`)

- `createGameRuntime`, `getGameRuntime`, `getGameState`, `getGameActions`,
  `registerScene`, `registerItem`, `registerRule`, `toRuntimeScene`,
  `createInventoryRuleContext`, plus the config types (`GameSceneConfig`,
  `GameItemConfig`, `GameRuntimeConfig`, `GameRuntime`, `GameState`,
  `GameActions`, `InventoryUIAdapter`, `DialogUIAdapter`, ...).
- `GameSceneConfig` keeps `transitions` and `music` through registration
  and `scene:set`.
- `scene:set` accepts `spawnPosition?`.
- `player:stop` executor: aborts route walks (emits `player:walkAborted`);
  it does not stop manual keyboard/joystick movement.

### Added — Stores and persistence

- `useDialogStore`, `useInventoryUiStore` (used by `dialog:*` and
  `inventory:toggle` when no host adapter is passed), `useInventoryStateStore`
  and `usePlacedItemsStateStore` (reactive slots and placed items).
- Port-based persistence in `gameStatePersistence.ts`: `KeyValueStoragePort`,
  `loadInventorySlotsState` / `saveInventorySlotsState`,
  `loadPlacedItemsState` / `savePlacedItemsState`.
- Declarative audio: item `pickupSoundUrl` / `dropSoundUrl` and scene
  `music` are resolved by `audioRules` from `item:pickedUp` / `item:dropped`.
- Test `coreAgnosticism.test.ts`; `process.env` access is guarded.

### Changed

- `transition:activate` respects the transition's `spawnPosition`.
- Default dialog-key fallbacks in the core inventory rules use `??`
  instead of `||`: an explicit empty key is now respected.
- `GameActions.setScene` is `(sceneId: string) => void`.
- Audio rules play the drop sound only for `outcome: "place"`.

### Breaking

- Picking up an item travels on the bus as `item:pickedUp`; it used to
  arrive as `item:dropped` with `outcome: "pickup-success"`. Listeners that
  detected pick-ups on `item:dropped` must listen to `item:pickedUp`. The
  legacy `onRuntimeEvent` callback is unchanged.

### Fixed

- Test files are no longer shipped in the published package.

### Known limitations

- `inventory:pickup` and `inventory:drop` have no executor (they only warn).
- Scene/item/rule registries are module-global.
- Other legacy outcomes (`rule-miss`, `on-player`, `pickup-blocked`,
  `item-interact`, `unknown-item`) still travel as `item:dropped` with an
  `outcome` outside the declared type.

## [0.4.0] — 2026-05-31

This release folds in everything between v0.1.x and v0.4.0 (phases 6, 8, 9,
10, 11, 12, 13). Pure additions — no breaking changes for the public surface.

### Added — Walls with openings (Phase 6)

- Wall type extended with `openings: { start, end }[]`; pathfinding respects
  the gaps and produces traversable holes through wall segments.

### Added — Scene transitions as first-class primitives (Phase 8)

- `GameSceneTransition` union with three variants: `kind: "onCollide"`,
  `kind: "onItemDrop"`, `kind: "onItemInteraction"`.
- Helpers `canTransitionBeTriggered`, `resolveTransitionFromItemDrop`,
  and a transition state slice on `sceneStore` (`setScene` clones
  transitions, `updateTransition` / `addTransition` / `removeTransition`).
- Commands and events for scene change requests + transition triggers.

### Added — Placed items in core (Phase 9)

- Agnostic `placedItemsStore` + dialog keys so renderers can drop items
  into a scene and pick them back up without owning the data model.
- Unified placed-item types between authoring (scene config) and runtime.

### Added — Scene entry positions + player walk lifecycle (Phase 10)

- Scene transitions carry `entryPosition` (spawn + target) so cross-scene
  arrivals can animate the player into place.
- New `player:walkTo` command, `playerWalkingState` slice, and
  `player:walkStarted` / `player:walkEnded` events for renderer-side
  pathwalk animations.
- Position validation utilities for `GameVec3`.

### Added — Audio system (Phase 11)

- Types: `SoundDefinition`, `SceneMusicConfig`, `AudioSettings`.
- `AudioPort` interface + `HeadlessAudioAdapter` for tests / SSR.
- `audioSettingsStore` with persistence helpers (mute, volumes).
- `audioRules` processor that translates `GameEvent`s (pickup, drop,
  scene change, dialog) into audio commands.
- New commands and events in the audio namespace.

### Changed — Architecture cleanup (Phase 12)

- Stricter core agnosticism: no `window` / `document` references, no
  framework imports from `engine-core`. Library boundaries verified by
  `sceneStoreAgnosticism` tests.

### Added — i18n / Localization System (Phase 13)

- Core types: `Locale` (BCP-47 string), `DialogEntry`, `DialogDictionary`,
  `LocaleDictionaries`, `I18nConfig`, `I18nState`, `DEFAULT_I18N_CONFIG`.
- New port `I18nPort` (`detectLocale` / `persistLocale` / `clearLocale?`)
  with `HeadlessI18nAdapter` for tests and SSR.
- `i18nStore` with `createI18nStore`, `getI18nStore`, `resetI18nStore`,
  `subscribeI18n`, `setI18nStoreEmitter`, and `bindPort(port)` for one-line
  detect + persist wiring.
- Dictionary registry: `registerDictionary`, `registerDictionaries`,
  `getDictionary`, `clearRegistry`, `getRegisteredLocales`. Incremental
  merge with collision warning.
- Translator: `translate(key, { vars, locale })`, `getRandomPhrase(key,
  { vars, locale, random })` with active → fallback → key fallback chain
  and `{{var}}` interpolation. `matchLocale(candidate, available)` BCP-47
  negotiation.
- Commands: `i18n:setLocale`, `i18n:registerDictionary`.
- Events: `i18n:localeChanged`, `i18n:dictionaryUpdated`.
- `registerI18nExecutors(handler, emit?)` wires both commands against a
  `CommandHandler`.
- 48 new tests (store / registry / translator / headless adapter / executors).

### Changed

- `Locale` is now `string` (BCP-47) instead of a fixed union. The demo
  keeps a narrowed `DemoLocale = "es" | "en"` alias for authoring.

### Backward compatibility

- Pure additions — no breaking changes. Existing consumers continue to work.

## [0.1.0] — 2026-05-27

### Added

- Initial release.
- Framework-agnostic core: no React, no Three.js, no browser globals.
- **State**: `useSceneStore` (Zustand) — scene, player position, interactions, respawn.
- **Types**: `GameVec3`, `GameScene`, `GameSceneWall`, `GameSceneInteraction`, `GameSceneGround`.
- **Commands**: `CommandHandler`, `GameCommand` union (`scene:set`, `scene:respawn`, `player:stop`, `inventory:toggle`, `inventory:pickup`, `inventory:drop`, `dialog:trigger`, `dialog:dismiss`).
- **Events**: `EventBus`, `GameEvent` union (`scene:changed`, `player:moved`, `dialog:triggered`, `dialog:dismissed`).
- **Ports**: `IGameLoopPort`, `IInputPort`, `IViewportPort` — agnostic renderer interfaces.
- **Logic**: `findPath` grid-based pathfinding, inventory interaction rules.
- **Subpath exports**: `/commands`, `/events`, `/ports`, `/types`, `/state`.

### Notes

- API subject to change in v0.2+.
- Commands `player:stop`, `inventory:pickup`, `inventory:drop` are registered but executors are deferred to v0.2.0 (require renderer-side integration).

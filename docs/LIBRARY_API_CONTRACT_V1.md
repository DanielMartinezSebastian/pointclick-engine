# Library API Contract v1

Este documento define qué superficie está soportada oficialmente para consumidores externos del engine.

## 1. Objetivo

- Congelar una frontera pública estable.
- Reducir acoplamiento a detalles internos.
- Hacer explícito qué puede cambiar sin aviso y qué no.

## 2. Soportado oficialmente (v1)

**Desde la 0.9** ([ADR-0027](decisions/0027-public-and-advanced-api.md)) lo estable es exactamente lo que exporta la raíz de cada paquete, y lo
guarda una prueba. Lo que esté en `/advanced` puede cambiar. Donde el historial de más abajo nombre algo que no está en estas listas, se
importa de `/advanced` o ya no se exporta.

- `engine-core` (69): `useSpeechStore`, `getSpeechState`, `createGameSettings`, `matchLanguage`, `ACTIVE_PLAYER_FLAG`, `DEFAULT_AUDIO_SETTINGS`, `DEFAULT_VERBS`, `VERSION`, `act`, `applySnapshot`, `branch`, `captureSnapshot`, `clearSave`, `cond`, `createAudioSettingsStore`, `createGameRuntime`, `createPreferences`, `createSaveGuard`, `createSaveSlots`, `dialogue`, `evaluateCondition`, `findPath`, `getDialogState`, `getDialogueState`, `getGameActions`, `getGameRuntime`, `getGameState`, `getI18nStore`, `getInputLockState`, `getInventoryState`, `getInventoryUiState`, `getPartyState`, `getPauseState`, `getPlacedItemsState`, `getRandomPhrase`, `getSceneState`, `getVerbState`, `getWorldState`, `loadGame`, `matchLocale`, `otherwise`, `registerDictionaries`, `registerDictionary`, `registerItem`, `registerRule`, `registerScene`, `resetGameState`, `saveGame`, `sceneAuthoring`, `sceneSpace`, `sceneTransitionOnCollision`, `sceneTransitionOnItemConsume`, `sceneTransitionOnItemDrop`, `sceneTransitionOnItemInteraction`, `subscribeI18n`, `translate`, `useDialogStore`, `useDialogueStore`, `useInputLockStore`, `useInventoryStateStore`, `useInventoryUiStore`, `usePartyStore`, `usePauseStore`, `usePlacedItemsStateStore`, `useSceneStore`, `useVerbStore`, `useWorldStateStore`, `validateContent`, `validateCutscene`.
- `engine-renderer-r3f` (58): `useChoiceKeys`, `useGameSettings`, `webLanguages`, `GameProvider`, `aimAt`, `aimAtScene`, `TOUCH_TARGET_PX`, `BitmapText`, `CharacterSprite`, `CutscenePlayer`, `DialogueChoices`, `ENGINE_VERB_LABEL_KEYS`, `GameViewport`, `GameViewportView`, `I18nProvider`, `LYING_PHONE`, `LocaleSwitcher`, `PLACEHOLDER_CHARACTER`, `RENDERER_VERSION`, `SpeechBubble`, `TOUCH_SCREEN`, `VerbMenu`, `WebAudioAdapter`, `bindAudioPersistence`, `buildFrameUrls`, `captureGameImage`, `createSpeechVoice`, `createVoiceBank`, `hasSpeechSkip`, `loadImagePacks`, `modelCharacter`, `preloadAudio`, `preloadImages`, `preloadScene`, `registerImagePacks`, `registerSpeechSkip`, `setSpeechFont`, `skipSpeech`, `useActionClip`, `useDialogue`, `useFullscreen`, `useGameActions`, `useGameState`, `useGameViewportController`, `useGamepad`, `useHotspotInteractions`, `useI18n`, `useLocaleDetection`, `useMediaQuery`, `usePhysics`, `usePixelStage`, `usePreferences`, `useSpokenLine`, `useTextScale`, `useTouchMouseButtons`, `useVisibleHotspots`, `voiceFiles`, `webStorage`.
- Entradas: `engine-core/advanced`, `engine-core/testing`, `engine-renderer-r3f/advanced`, `/physics`, `/stores` y `/tools`. Los tipos, en la raíz.

### 2.1 Engine public API

Archivos fuente:

- `packages/engine-core/src/game/runtime/` (runtime agnóstico; se re-exporta desde `packages/engine-core/src/index.ts`)
- `packages/engine-renderer-r3f/src/index.ts` (viewport, hooks y componentes R3F)
- `apps/web-demo/app/lib/engine/publicApi.ts`: barrel de compatibilidad. Re-exporta ambos paquetes con los nombres del contrato v1; ningún nombre se ha renombrado ni eliminado.

Exports soportados de `@pointclick-engine/engine-core`:

- Tipos de contenido:
  - `GameVec3`, `GameSceneGround`, `GameSceneWall`
  - `GameSceneInteractionDialogKeys`
  - `GameSceneConfig` (incluye `transitions?` y `music?`)
  - `GameItemDropOutcome`, `GameItemRule`, `GameItemConfig`, `GameRuleConfig`
  - `GameRuntimeConfig`, `GameRuntime`, `GameState`, `GameActions`
  - `GameRuntimeEvent`, `GameRuntimeEventHandler`
  - `InventoryUIAdapter`, `DialogUIAdapter`
- Funciones:
  - `registerScene`, `registerItem`, `registerRule`
  - `createGameRuntime`, `getGameRuntime`
  - `getGameState`, `getGameActions`
  - `toRuntimeScene`, `createInventoryRuleContext`
- Comandos y eventos: `GameCommand`, `GameCommandType`, `GameEvent`, `GameEventType`, `GameEventHandler`.

Exports soportados de `@pointclick-engine/engine-renderer-r3f`:

- Tipos: `GameViewportProps`, `GameViewportViewProps`, `GameViewportController`, `GameViewportControllerOptions`, `GameViewportAudioOptions`, `CharacterDefinition`, `CharacterClip`, `CharacterDirection`.
- Componentes: `GameViewport`, `GameViewportView`, `CharacterSprite`.
- Hooks: `useGameState`, `useGameActions`, `useGameViewportController`, `useSceneRuntime`, `useTransitionSystem`, `useInventoryRuntime`, `useAudioSystem`.
- Funciones: `attachAudioSystem`.

Animación clásica (detalle y ejemplos en [`authoring/09-classic-animation.md`](authoring/09-classic-animation.md)):

- Core: `SceneSprite`, `SceneSpriteFrame`, `SceneSpriteAnimation`, `ScenePixelArt`; campos
  `GameSceneConfig.sprites`, `pixelArt` y `GameSceneNpc.follow`; acciones `act.animate` y `act.npcWalkTo`.
- Core: `createIdleScheduler`, `IdleTiming`; azar inyectable y pausas en milisegundos.
- Core/renderer: `GameSceneNpc.height`, `navigationGround`, `navigationPadding` y `moveSpeed`.
  `act.npcWalkTo` mueve también NPCs sin `follow`; al llegar conservan su posición.
- Renderer: `CharacterDefinition.stand`, `actions`, `speakingByDirection`, `idleLoop`, `idleVariants`, `idlePause`.
- Renderer: `SceneSpriteMeshes`, `PixelArtCharacters`, `selectNpcAnimation` y la prop `speechBubble`
  (`SpeechBubbleProps`) de los viewports y NPCs.
- Runtime: `useSceneStore.npcPositions` / `setNpcPosition` sincronizan las cajas de NPC móviles;
  `act.playSfx` llega al `AudioPort` conectado mediante `audio:sfxRequested`.

Notas de la superficie:

- Cinemáticas: `CutsceneSequence`, `CutsceneAnimation`, `CutsceneStep`, `CutsceneStepKind`,
  `cutsceneStepKind`, `validateCutscene`, `cutsceneAssets` y `cutsceneFrameRect` en el core;
  `CutscenePlayer` y `CutscenePlayerProps` en el renderer. Detalle en
  [`authoring/11-cutscenes.md`](authoring/11-cutscenes.md).
- `GameSceneConfig.curtainGroup?`: dos escenas con el mismo grupo no vacío cambian sin cortina.
- `GameSceneConfig.hotspotPick?` (`"nearest"` por defecto | `"listOrder"`): con `listOrder`, entre hotspots solapados recibe el clic el primero de la lista; los NPC van delante de los `hotspots`. Renderer: `yieldsToEarlierHotspot` y `DROP_HIT_SCALE` exportados.

- `GameSceneInteraction` en el barrel de la demo es un alias de `GameSceneInteractionFull` del core. En `engine-core` el nombre `GameSceneInteraction` designa la interfaz base.
- `GameActions.setScene` es `(sceneId: string) => void` (`packages/engine-core/src/game/runtime/types.ts`).
- `GameViewportProps` = opciones de `useGameViewportController` + props de `GameViewportView` + `debug` + `onRuntimeEvent`. Todas opcionales; ver [`LIBRARY_CONSUMPTION_GUIDE.md`](LIBRARY_CONSUMPTION_GUIDE.md).
- Superficie i18n (Fase 13): ver [`architecture/02-public-api.md`](architecture/02-public-api.md).

### 2.2 Platform adapters

Archivo fuente:

- `apps/web-demo/app/lib/platform-web.ts`

Puertos soportados:

- `StoragePort`
- `ClipboardPort`
- `RoutingPort`
- `NetworkPort`
- `TimerPort`
- `EnvironmentPort`

Adapters y barrel soportados:

- `localStorageAdapter`
- `browserClipboardAdapter`
- `browserRoutingAdapter`
- `fetchNetworkAdapter`
- `browserTimerAdapter`
- `browserEnvironmentAdapter`
- `webPlatform`

### 2.3 Novedades 0.5.0

Solo adiciones, salvo la nota breaking.

- `engine-core`: runtime agnóstico (`createGameRuntime` y registros), `scene:set` con `spawnPosition?`, `player:stop` implementado, stores `useDialogStore`, `useInventoryUiStore`, `useInventoryStateStore`, `usePlacedItemsStateStore` y persistencia por puerto (`gameStatePersistence.ts`).
- `engine-renderer-r3f`: `GameViewport` jugable con valores por defecto, `useGameViewportController` + `GameViewportView`, `CharacterSprite` / `CharacterDefinition`, `attachAudioSystem`, y las props nuevas de `GameViewport` (`storage`, `canLeaveScene`, `getInitialPlacedItems`, `onSceneEnter`, `audio`, `character`, `children`, `overlay`, entre otras).
- `GameSceneConfig.transitions` y `music` se conservan al registrar la escena y al ejecutar `scene:set` (`toRuntimeScene`).
- `music.variants` (`{ when, trackUrl, loop? }`) elige la pista por estado: suena la primera cuyo `when` se cumple y, sin ninguna, `trackUrl`. Se reevalúa al cambiar flags o inventario y al cargar. `loop: false` suena una vez y `trackUrl: null` en una variante es silencio. Funciones puras: `activeMusicTrack` y `sceneMusicEvent`.
- El sistema de audio atiende también `audio:musicRequested` y `audio:musicStopped` emitidos por el juego.
- Obsoletos (siguen exportados): `DavidSprite` y los exports de `sprite/clips.ts`.

**Cambio breaking de comportamiento**: recoger un ítem viaja por el bus como `item:pickedUp`; antes llegaba como `item:dropped` con `outcome: "pickup-success"`. Quien detectaba recogidas por `item:dropped` debe pasar a `item:pickedUp`. El callback legacy `onRuntimeEvent` no cambia. Las reglas de audio solo reproducen el sonido de soltar con `outcome: "place"`.

Limitaciones conocidas en 0.5.0: algunos outcomes legacy viajaban como `item:dropped` fuera del tipo; `inventory:pickup` e `inventory:drop` no tenían executor; `player:stop` no detiene el movimiento manual (sigue igual). Los dos primeros se resuelven en 0.6.0 (ver 2.4).

### 2.4 Base narrativa 0.6.0 (incluida en el candidato 0.7.0)

Solo adiciones. Guía de uso: [`authoring/README.md`](authoring/README.md); modelo: [`architecture/10-narrative-model.md`](architecture/10-narrative-model.md).

- `engine-core` (raíz): `cond`, `evaluateCondition`, `getConditionContext`, `act`, `branch`, `otherwise`, `pickBranch`, `dialogue`, `createSequencer`, `validateContent`, `resolveCombine`, `npcToHotspot`, `getAvailableVerbs`, `getDefaultVerb`, `isHotspotVisible`, `resolveInitialItems`, `resolveEnterScript`, `evaluateTransitionGate`, `getSceneRuleContext`, `getDeclaredScene`; tipos `Condition`, `Action`, `Script`, `Branch`, `ScriptRun`, `DialogueDefinition`, `DialogueNode`, `DialogueChoice`, `ContentIssue`, `GameContent`.
- Tipos de contenido: `Verb`, `GameSceneHotspot`, `GameSceneNpc`, `NpcFacing`, `SceneInitialItem`; campos nuevos opcionales `hotspots`, `npcs`, `initialItems`, `onEnter` (escena), `when` y `blocked` (transición), `combine` (ítem).
- Estado y guardado: `useWorldStateStore`, `getWorldState`, `useDialogueStore`, `useInputLockStore`, `captureSnapshot`, `applySnapshot`, `saveGame`, `loadGame`, `clearSave`, `resetGameState`, `migrateLegacySave`, `SAVE_FORMAT_VERSION`, `SAVE_STORAGE_KEY`, `GameSnapshot`.
- Puertos: `ClockPort`, `systemClock`, `HeadlessClock`.
- Subpath `@pointclick-engine/engine-core/testing`: `createPlaythrough`, `Playthrough`.
- `GameRuntime`: `runScript`, `registerHandler`, `getDialogues`. `GameRuntimeConfig`: `dialogues`, `storage`, `saveKey`, `clock`, `instantWalk`, `validate`, `dialogKeys`, `handlerNames`. `DialogUIAdapter.show` recibe `speaker?`.
- Comandos nuevos: `state:setFlag`, `state:clearFlag`, `game:save`, `game:load`, `game:reset`, `script:run`, `script:cancelAll`, `hotspot:interact`, `inventory:combine`, `dialogue:start`, `dialogue:choose`, `dialogue:advance`, `dialogue:end`. Campos opcionales nuevos: `inventory:pickup.placedItemId`, `inventory:drop.interactionId` / `hotspotId`, `dialog:trigger.speaker`.
- Eventos nuevos: `state:flagChanged`, `game:saved`, `game:loaded`, `game:reset`, `script:started`, `script:finished`, `input:lockChanged`, `custom`, `hotspot:interacted`, `hotspot:noAction`, `dialogue:started`, `dialogue:nodeEntered`, `dialogue:choiceMade`, `dialogue:ended`, `inventory:pickupFailed`, `inventory:full`, `item:removed`, `item:combined`, `item:combineFailed`. `dialog:triggered` gana `speaker?`. `item:dropped.outcome` declara ahora todos sus valores (`rule-miss`, `unknown-item`, `on-player`, y los obsoletos `pickup-blocked`, `item-interact`).
- `engine-renderer-r3f`: props nuevas de `GameViewport` / `GameViewportView`: `characters`, `verbMenu`, `noActionDialogKey`, `dialogueChoices`. Componentes y hooks: `VerbMenu`, `DialogueChoices`, `SceneHotspots`, `SceneNpcs`, `NpcSprite`, `useDialogue`, `useHotspotInteractions`, `useVisibleHotspots`, `useVisibleNpcs`, `ensureEngineTexts`, `ENGINE_VERB_LABEL_KEYS`, `ENGINE_NO_ACTION_KEY`.
- Vía avanzada (siguen soportados, se evalúan después de las reglas declarativas): `canLeaveScene`, `onSceneEnter`, `getInitialPlacedItems`.

### 2.5 Novedades 0.7.0 (sin publicar)

Solo adiciones ([ADR-0011](decisions/0011-scene-overlays.md), [ADR-0012](decisions/0012-layered-lighting-and-camera-effects.md)).

- Luz y cámara (ADR-0012), todo opcional:
  - En `GameSceneConfig` y `GameScene`: `lighting?: SceneLighting` (`ambient`, `dark?`, `emissive?`, `lights?: SceneLight[]`) y `camera?: SceneCameraConfig` (`effects`: `vignette`, `grain`, `chromaticAberration`, `focus: { mode: "layers"; background?; foreground?; sprites? }`, radios en px a 1080p). `toRuntimeScene` los conserva.
  - En `GameRuntimeConfig`: `playerLight?: PlayerLight`, la luz que lleva el jugador. Es una `SceneLight` sin `position` ni `direction`, con `offset?`.
  - Tipos: `HexColor`, `SceneLight`, `SceneAmbientLight`, `SceneLighting`, `SceneCameraConfig`, `SceneCameraEffects`, `SceneCameraFocusLayers`, `PlayerLight`, `LightColor`, `LightSample`.
  - Funciones puras: `evaluateLight(lights, point, ambient)` (la fórmula está documentada en `game/logic/lighting.ts`), `lightContribution`, `selectActiveLights(lights, ctx)`, `facingToDirection(facing)` y `parseHexColor`. Constantes: `DEFAULT_SPOT_ANGLE` y `DEFAULT_SPOT_SOFTNESS`.
  - `validateContent`:
    - `duplicate-id` para luces con el mismo id en una escena.
    - `invalid-light` si `intensity < 0`, `radius <= 0`, `angle` está fuera de (0, π), `softness` fuera de [0, 1], `ambient.intensity` fuera de [0, 1], o hay un `spot` de escena sin `direction`.
    - `invalid-color` si un color no es `#rgb` ni `#rrggbb`.
    - Condiciones `when` válidas. `GameContent` gana `playerLight?`, que se valida igual.
  - Foco y efectos de cámara (19.04):
    - Acción `act.focus({ background?, foreground?, sprites?, ms })` (`{ focus: FocusRadii; ms? }`); `validateContent` da `invalid-focus` con radios o `ms` negativos.
    - Acciones `act.lookAt(target, { ms?, wait?, zoom?, depth? })` y `act.lookBack({ ms?, wait? })`; `validateContent` da `unknown-look` e `invalid-look`. En `/advanced`: `useCameraLookStore`, `lookPoint`, `lookProgress` y `roomView().look`.
    - Tipos `FocusRadii` y `ResolvedFocus`, y `SceneOverlay.layer?: "background" | "foreground"`.
    - Estado `useCameraFocusStore` / `getCameraFocusState` y funciones puras `sceneFocus`, `focusAt` y `currentFocus`.
    - `invalid-camera-effect`: viñeta, grano o aberración fuera de [0, 1], `focus.mode` distinto de `"layers"` o radios negativos.
  - `GameRuntime.getPlayerLight()`; `PlayerLight.flicker?` y `flickerFactor(amount, timeMs)`.
  - `engine-renderer-r3f`:
    - Prop `lightingQuality` (`"low" | "medium" | "high"`) en `GameViewport` y `GameViewportView`; exporta `QUALITY_LIGHT_COUNT` y `LightingQuality`. Valores actuales: `low` 8, `medium` 10, `high` 12 luces por frame (antes 2/4/8), linterna incluida.
    - `ScenePlaneShadow.silhouette?` (aditivo): polígono de la sombra que sustituye al alfa de la imagen o la máscara del plano. **Desde la tarea 20.11**, si el host no la fija, el renderer la elige al crear el Canvas: `?lighting=low|medium|high` en la URL la fuerza; con renderer de software (SwiftShader, llvmpipe, softpipe, Microsoft Basic Render) o en táctil con `navigator.deviceMemory` ≤ 4, `low`; si no, `medium`. Antes era siempre `medium`.
    - **ADR-0020** (aditivo): `SceneLight.hardness?`, `castShadows?`, `affects?` (`LightTargets`: `scenery`, `characters`, `items`); `SceneLighting.spriteShadows?` (`SpriteShadowSettings`); `GameSceneNpc.castShadow?` y `PlacedSceneItem.castShadow?`; `receivesLight?` en planos, ítems y NPCs (core `unlitGroupBit`); en el core `lightAffects` y `spriteShadowCasts` (`SPRITE_SHADOW_DEFAULTS`); `lightTransmission` respeta `castShadows`. En el renderer, `SpriteShadows` y la uniforme `uLightHardness`.
    - **ADR-0021** (aditivo): core `stepTouchesZone`; renderer `passedTarget` y `stuckEpsilonFor` (controlador de clic). Las salidas se comprueban con el paso entero y se reintentan con una orden de movimiento nueva.
    - **ADR-0022** (aditivo): core `evaluateCinematic`, `sampleRoute`, `routeLength`, `shotAt`, `toShotSpace`, `viewIndex8`, `actorLights` y tipos `Cinematic*`; `SceneLighting.space` (`"frame"` | `"world"`). Renderer `setRuntimeLights`/`getRuntimeLights`, `useSpriteLightTint`, `actorRenderOrder`, `RuntimeLightHalos` (halos de la escena tapados por un sprite cualquiera), `sceneHaloOcclusion` y `GameViewportView.showPlayer`. `SpriteLightHalo` respeta la celda del atlas del sprite que lo tapa (`offset`/`repeat` de su textura).
    - **ADR-0023** (aditivo): `GameScene.weather` (`SceneWeather`: `mist`, `precipitation`, `shafts`, `lightning`, `wind`, `gloom`, con `when`); core `activeWeather`, `weatherState`, `blendWeather`, `hasWeather`, `lightningFlash`; el renderer lo dibuja solo (`WeatherOverlay` en el viewport).
    - Pinta `lighting`, la luz del jugador, el tinte de sprites e ítems, el foco por capas y los efectos de pantalla.
    - Peer dependency nueva: `postprocessing` (^6.36). Solo se monta un `EffectComposer` si la escena enciende viñeta, grano o aberración.

- Tipo `SceneOverlay = { id: string; image: string; when?: Condition }` y campo opcional `overlays?: SceneOverlay[]` en `GameSceneConfig` y `GameScene`. `toRuntimeScene` lo conserva.
    - Extensión aditiva: `rect?: [x,y,w,h]` normalizado, `animation?: { frames: string[]; fps: number }` en bucle y `pulse?: { min: number; max: number; periodMs: number }`. `image` sigue siendo obligatorio y sirve de fallback estático. El renderer respeta movimiento reducido y pausa el reloj en pestañas ocultas. La API anterior no cambia.
- `validateContent`: `duplicate-id` si dos capas de una escena comparten id, `empty-overlay-image` si `image` está vacía, y las condiciones de `when` se validan como las de `visibleWhen`.
- `engine-renderer-r3f`: sin API nueva. `GameViewport` pinta las capas visibles encima del fondo, con su mismo encuadre, y debajo de ítems, NPCs y jugador, en el orden del array. No reciben clicks ni tienen colisión. Sus texturas se cargan con la escena y se precargan al disparar una transición.

- Entrada (18.14): `engine-renderer-r3f` exporta `setRayFromCamera(raycaster, pointer, camera)`, un `raycaster.setFromCamera` que con la cámara ortográfica de `near` negativo lleva el origen del rayo al plano cercano (three lo pone en el plano de la cámara y no toca el suelo de la franja inferior). `GameViewportView` lo usa para sus eventos.

- Perfiles de luz y luz de área (20.01, [ADR-0015](decisions/0015-ambient-lights-and-scene-planes.md)), opcionales:
  - En `SceneLight` (y `PlayerLight`): `profile?: LightProfile` (`"steady" | "bulb" | "flame" | "led"`) y `profileParams?: LightProfileParams` (`strength?`, `speed?`, `jitter?`, `seed?`).
  - `kind` admite `"area"`, con `size: [ancho, alto]` (rectángulo vertical centrado en `position`) y `softness` (fracción de `radius` en la que cae desde el borde; por defecto `DEFAULT_AREA_SOFTNESS` = 1). `lightContribution` la evalúa.
  - Funciones puras: `lightProfileAt(light, timeMs)` → `{ intensity, radius, offset, colorShift }` (factores; la fórmula está en su JSDoc), `applyLightProfile(light, timeMs)`, `shiftLightColor(color, shift)` y `lightSeed(id)`. Constantes `DEFAULT_PROFILE_STRENGTH` y `DEFAULT_FLAME_JITTER`.
  - `GameRuntime.getClock()`: el reloj de la partida, sobre `GameRuntimeConfig.clock` (por defecto `systemClock`); se detiene en la pausa.
  - `validateContent`: `invalid-light` si `profile` no es uno de los cuatro, `strength` o `jitter` < 0, `speed` <= 0, `seed` no es un número, o una `area` no trae `size` con dos números > 0.
  - `engine-renderer-r3f`: sin API nueva. El fondo, sus capas y el tinte de sprites aplican el perfil cada frame con `GameRuntime.getClock()` y pintan la luz de área. Sin perfiles ni áreas, nada cambia.

- Planos de escena y cámara con seguimiento (20.05, [ADR-0015](decisions/0015-ambient-lights-and-scene-planes.md) punto 3), opcionales:
  - `planes?: ScenePlane[]` en `GameSceneConfig` y `GameScene` (`toRuntimeScene` lo conserva). `ScenePlane = { id; image?; mask?: PlaneMask; depth; baseZ?; focus?; when? }`; `PlaneMask` es un polígono normalizado (`GameVec2[]`).
  - `plane?: string` en `GameSceneHotspot`, en las transiciones (`BaseSceneTransition`) y en `PlacedSceneItem`.
  - `camera.follow?: SceneCameraFollow` (`{ x?; y?; smoothing? }`) en `SceneCameraConfig`.
  - Funciones puras: `planeParallaxShift(depth, cameraOffset)`, `planeOccludes(plane, feetZ)`, `planePaintKey(plane)`, `planeFocusRadius(plane, focus)`, `visiblePlanes(planes, ctx)`, `followTarget`, `followStep`, `followViewHeight` y `pointInPolygon`. Constantes `PLANE_MIN_DEPTH`, `PLANE_FOCUS_PER_DEPTH` y `DEFAULT_FOLLOW_SMOOTHING`.
  - `validateContent`: `duplicate-id` entre planos, `invalid-plane` (`depth` <= -1 o no numérico, `baseZ`/`focus` no numéricos, `image` vacía), `invalid-plane-mask` (< 3 puntos o fuera de [0, 1]), `unknown-plane` (un hotspot, una transición o un ítem inicial con un `plane` que no existe) e `invalid-camera-follow` (valores negativos).
  - `engine-renderer-r3f`: sin API nueva. Pinta los planos sobre el fondo con su máscara y su parallax. Con planos con `baseZ`, ordena jugador, NPCs e ítems por la z de sus pies. Desplaza hotspots, zonas e ítems de un plano con él, y proyecta luz y foco sobre cada plano. Con `camera.follow`, la cámara sigue al jugador y la vista se acerca lo justo para no enseñar los bordes del fondo; el fondo queda fijo en el mundo. Sin `planes` ni `camera.follow`, nada cambia.

- Capas vivas (20.08, ADR-0015 punto 4; lógica del prototipo de `/lab/magma`), opcionales:
  - `ScenePlane.living?: LivingLayer` = `{ flow?: LivingFlow; glyphs?: LivingGlyphs; emit?: LivingEmit }`. `LivingFlow = { speed; direction?; path?: Polyline; pulse? }`, `LivingGlyphs = { path; charset?; speed; spacing; size?; color?; seed? }`, `LivingEmit = { count; color; intensity; radius; profile?; along?: "path" }` y `Polyline = { points: GameVec2[]; widths?: number[] }`, normalizada al plano.
  - Funciones puras: `polylineLength`, `samplePolyline`, `nearestOnPolyline`, `glyphAt`, `glyphCount` y `planeEmittedLights(plane, timeMs, mapToWorld)` → `SceneLight[]` (fórmulas en su JSDoc). Constantes `DEFAULT_GLYPH_CHARSET`, `DEFAULT_GLYPH_COLOR`, `MAX_GLYPHS` y `MAX_EMITTED_LIGHTS`.
  - `validateContent`: `invalid-living` (rutas con < 2 puntos o fuera de [0, 1], `widths` mal formados, velocidades no numéricas, `spacing`/`size`/`radius` <= 0, colores no hexadecimales, `charset` vacío, `count` fuera de [1, 8], `profile` desconocido o `emit` sin ruta).
  - `engine-renderer-r3f`: sin API nueva. Un plano con `flow` desplaza su imagen por la ruta o la dirección; uno con `glyphs` pinta los caracteres desde un atlas generado en el cliente. Las dos animaciones se detienen con `prefers-reduced-motion` y con la pestaña oculta. `collectLights` añade las luces emitidas por los planos vivos visibles, en mundo y con el desplazamiento de su plano, después de la del jugador y antes de las de la escena; cuentan para el tope de calidad y tiñen sprites e ítems. Corrección: las luces se proyectan respecto a la cámara en reposo, así que con `camera.follow` ya no se descolocan del fondo.

- El heap vivo (20.09), aditivo:
  - `ScenePlane.rect?: [x, y, ancho, alto]` (dónde va `image` en el encuadre, como `SceneOverlay.rect`; puede salirse para dejar margen al parallax; las rutas de `living` van en coordenadas de la imagen) y `ScenePlane.dark?` / `ScenePlane.emissive?` (las capas oscura y emisiva de su imagen). `validateContent` da `invalid-plane` con un `rect` mal formado, o con `dark`/`emissive` sin `image`.
  - `engine-renderer-r3f`, sin API nueva:
    - En una escena con `lighting`, las capas (`overlays`) y los planos con imagen a la profundidad del fondo sin `dark` propio usan la versión oscura del fondo en su sitio del encuadre, en vez de negro. Las capas usan también su máscara emisiva.
    - El recorte (`mask`) se lee en coordenadas del encuadre, también con `rect`.
    - Los perfiles de luz y las luces emitidas usan el tiempo de las capas vivas (el reloj del runtime, parado con `prefers-reduced-motion` o la pestaña oculta); antes los perfiles seguían moviéndose con movimiento reducido.
    - El flujo se desplaza como mucho 0.012 de la imagen (el prototipo, 0.045, rompía cauces estrechos).

- Huecos que se abren (20.07), aditivo:
  - `GameSceneWall.when?: Condition`: el muro solo existe (colisión y caminos) mientras se cumple. Función pura `activeWalls(walls, ctx)`. El runtime (`player:walkTo`) y el renderer (`SceneWalls`, la caminata por clic) la usan. `validateContent` revisa la condición. Sin `when`, nada cambia.

- Zona transitable fiel al dibujo (20.12), aditivo:
  - `GameSceneGround.walkable?: GameSceneWalkable` (`{ outline: GameVec2[]; holes?: GameVec2[][] }`, en (x, z) de mundo). Funciones puras `isInsideWalkable`, `distanceToWalkableEdge`, `clampToWalkable(point, walkable, inset)` y `walkableEdges`.
  - `findPath` acepta `walkable` y `walkablePadding` (0.7 por defecto): fuera de la zona, o más cerca del borde, bloquea, y el destino se lleva al punto válido más cercano. El runtime (`player:walkTo`) y la caminata por clic se la pasan.
  - Renderer: `SceneWalls` pone un colisionador fino por borde, y `SceneGround` recoge los clics detrás del suelo cuando hay zona.
  - `validateContent`: `invalid-walkable` (error) y `spawn-outside-walkable` (aviso, también para las llegadas desde otras escenas). Sin `walkable`, nada cambia.

- Escala de personajes por escena (18.13), opcional:
  - Campo `depthScale?: SceneDepthScale` en `GameSceneConfig` y `GameScene` (`{ far: { z; height }; near: { z; height }; maxHeight? }`). `toRuntimeScene` lo conserva. Tipos `SceneDepthScale` y `DepthScalePoint`.
  - Función pura `characterHeightAt(depthScale, z)`: altura en mundo del sprite de un personaje de tamaño por defecto, lineal en `z`, extrapolada fuera de [`far.z`, `near.z`] y limitada a [`MIN_CHARACTER_HEIGHT` (0.5), `maxHeight` ?? `DEFAULT_MAX_CHARACTER_HEIGHT` (0.62 × 19.28)].
  - `validateContent`: `invalid-depth-scale` si una altura no es > 0, una `z` no es un número, `far.z >= near.z` o `maxHeight <= 0`.
  - `engine-renderer-r3f`: sin API nueva. Con `depthScale`, el jugador (y su colisionador), los NPCs, el bocadillo y el radio de las luces siguen `characterHeightAt`; un personaje de otro `size` se escala por `size[1] / DEFAULT_CHARACTER_SIZE[1]`. Sin `depthScale`, la escala global de siempre (`spriteScaleAtDepth`).

## 3. No soportado para consumidores externos

No se garantiza estabilidad en:

- `apps/web-demo/app/lib/engine/runtime/*` (incluye `useDoorSystem.ts`: las puertas son de la demo)
- `apps/web-demo/app/components/*`
- `apps/web-demo/app/store/*`
- `packages/engine-core/src/game/runtime/executors.ts` y `registry.ts` (internos; los registros son globales de módulo)
- Cualquier símbolo de los paquetes no listado en 2.1 o 2.3.

Estos módulos pueden cambiar internamente sin política de compatibilidad para integradores.

## 4. Reglas de consumo

1. Consumir el runtime desde `@pointclick-engine/engine-core` y el viewport desde `@pointclick-engine/engine-renderer-r3f` (o desde el barrel `publicApi`).
2. Consumir interoperabilidad desde `platform-web`.
3. No depender de comportamiento implícito de stores internos.
4. Tratar tipos/eventos públicos como contrato de integración.

## 5. Compatibilidad

Compatibilidad semántica esperada para v1:

- Mantener nombres de exports públicos.
- Mantener comportamiento de acciones/estado públicos.
- Mantener puertos de plataforma con fallback SSR en capacidades actuales.

## 6. Política de cambios

Extensión de NPCs en segundo plano (2026-12-24): `runScript`/`script:run` aceptan `lane`;
`script:cancelAll` permite seleccionar una cola. Los eventos de guion incluyen su `lane`
cuando tiene nombre. `npcWalkTo` acepta `sceneId`, `from` y `speed`; `animate` admite
`sceneId`/`durationMs`. Se añaden `act.branch`, `act.waitForFlag`, `planNpcPath` y el estado
de presentación `useNpcMotionStore`/`npcMotionKey`. La cola principal conserva su API.
Los hotspots comprueban de nuevo sus ramas al terminar `approach`, para respetar cambios
de vigilancia durante el paseo. Uso, cancelación y límites de persistencia en
[guiones de NPC en paralelo](authoring/12-background-npcs.md).
`act.animate` con `wait` sobre un sprite de escena termina también si el sprite deja de dibujarse
(su `when` pasa a falso o la sala cambia); antes quedaba pendiente. `npcWalkTo` con `sceneId`
acepta `facing`: la orientación del NPC al llegar. `GameSceneNpc.follow.park` (`FollowPark`,
`FollowParkZone`) coloca al acompañante en un sitio al azar cerca del jugador; funciones puras
`parkAllowed`, `pickParkSpot`, `shouldRepark` y `faceToward`.

Cambios permitidos sin breaking:

- Nuevos exports opcionales.
- Campos opcionales en tipos públicos.
- Mejoras internas en runtime sin modificar contratos públicos.

Cambios breaking (requieren plan de migración):

- Remover o renombrar exports públicos.
- Cambiar firmas públicas.
- Cambiar semántica observable de eventos/acciones.
- Alterar puertos de plataforma sin compatibilidad equivalente.

## 7. Validación mínima para PRs que toquen contrato

1. Actualizar este documento si cambia la superficie pública.
2. Mantener tests de contrato de `publicApi` en verde (`apps/web-demo/app/lib/engine/publicApi.test.ts`).
3. Mantener tests de `platform-web` en verde.
4. Ejecutar y validar:
   - `npm run lint`
   - `npm run test`
   - `npm run build`
5. Con la demo en marcha: `npm run smoke` (`e2e/smoke.mjs` y `e2e/smoke-minimal.mjs`).

## Ampliación preparada en 0.7.0

Se conservan los subpaths declarados en los manifests: core `.`, `/commands`, `/events`, `/ports`, `/types`, `/state`, `/testing`; renderer `.`, `/adapters`, `/components`, `/stores`. Importar por el barrel raíz salvo que el subpath exponga expresamente la función. No usar rutas internas `src`/`dist` como contrato.

- Core: acciones `waitUntil`, `addFlag`, `setRandom`, `loop`, `leave`, `placePlayer`, `face`, `animate`, `npcWalkTo`; carriles y handles de guion con cancelación/pausa/posición; NPCs fuera de pantalla, `follow.park`, navegación propia y `drawnWhen`; música por estado y datos de cutscenes.
- Renderer: `CharacterDefinition` con `stand`, `speakingByDirection`, `actions`, `idleLoop`, `idleVariants`, `idlePause`; reproducción de NPCs/animaciones, `CutscenePlayer`, gestos táctiles, ventana pixel art y precarga.
- `GameRuntime.runScript(script, { interrupt, lane })` no expone `from` en su tipo público. La restauración por índices se ofrece en el secuenciador de bajo nivel; repite la acción guardada del mismo guion. No equivale a serializar su ejecución completa.
- Core: `clickableWhen` en los NPC (se ven, pero no se pueden pulsar), `walkTo` con `through` y `approachExact` en los hotspots (el paseo acaba justo en su destino) e `isStraightWalk`.
- Core: `walkInto` en los hotspots (puertas que se cruzan con teclado o joystick), con `createWalkIntoTracker`, `findWalkedInto` y `WALK_INTO_REACH`; `ground.walkable.clearance`, `stepInsideWalkable` y `WALKABLE_CLEARANCE`.
- Core: `setStoreHook(hook)` enlaza los stores con la librería de vistas. El core deja de importar React; `useSceneStore(selector)` y los demás hooks lanzan un error si ningún renderer lo ha registrado. `engine-renderer-r3f` lo hace al importarse.
- Los tipos de escena incluyen capacidades visuales; las implementa el renderer, no el core. `LayeredScene` es experimental y el editor/importador BASS pertenecen a la demo.

[Inventario del core](capabilities/core.md), [renderer](capabilities/renderer.md), [ejemplos de autoría](authoring/13-runtime-scripts-and-npcs.md) y [validación de versión](releases/0.7.0.md). Los paquetes se importan con bundler o desde Node (ESM).

## Pausa, ranuras de guardado y voces (0.7.0)

- `engine-core`: `GameRuntime.pause()`, `resume()` e `isPaused()`; eventos `game:paused` y `game:resumed`; `usePauseStore` /
  `getPauseState`; `createPausableClock`; `createSaveSlots` (tipos `SaveSlot`, `SaveSlotInfo`, `SaveSlots`…); `parseSnapshot`.
- Sonido: categoría `"voice"`, `AudioSettings.voiceVolume` / `voiceMuted` (opcionales) y `AudioPort.setPaused` (opcional).
- `engine-renderer-r3f`: `captureGameImage`; `CutscenePlayer` con `volumes` y `skipHint` como elemento propio.
- Todo es ampliación. Lo único que cambia: `getClock()` ya no devuelve el mismo objeto que se pasó en `clock`.

import type { GameScope } from "./gameScope";
import type {
  GameVec3,
  GameSceneGround,
  GameSceneWall,
  GameSceneInteractionFull,
  GameSceneTransition,
  GameSceneHotspot,
  GameSceneNpc,
  SceneInitialItem,
  SceneMusicConfig,
  SceneOverlay,
  SceneLighting,
  SceneCameraConfig,
  SceneDepthScale,
  SceneAtmosphere,
  SceneWeather,
  SceneModel,
  GameCharacter,
  ScenePlane,
  ScenePixelArt,
  SceneSprite,
  PlayerLight,
  GameVerb,
  Verb,
} from "../types";
import type {
  GameEvent,
  GameEventType,
  GameEventHandler,
} from "../events/types";
import type { GameCommand } from "../commands/types";
import type { Script, ScriptRun, Branch } from "../narrative/actions";
import type { DialogueDefinition } from "../narrative/dialogueTypes";
import type { ClockPort } from "../../ports/clock";
import type { useSceneStore, KeyValueStoragePort } from "../state";

/** A scene, as the public API registers it. */
export type GameSceneConfig = {
  id: string;
  label: string;
  background: string;
  playerSpawn: GameVec3;
  ground: GameSceneGround;
  walls: GameSceneWall[];
  /** @deprecated Before hotspots. Use `hotspots`, with `verbs.useItem` for what an item is dropped on. It goes in 1.0. */
  interactions?: GameSceneInteractionFull[];
  /** Declarative exits. */
  transitions?: GameSceneTransition[];
  music?: SceneMusicConfig;
  /** Hotspots with narrative verbs. */
  hotspots?: GameSceneHotspot[];
  /** NPCs. They also become hotspots when the scene is registered. */
  npcs?: GameSceneNpc[];
  /** Items that are there from the start. */
  initialItems?: SceneInitialItem[];
  /** Branches that run on entering. */
  onEnter?: Branch[];
  /**
   * Branches that run on leaving for another scene: setting flags, picking something up. They run while the new one is being entered, so this is no
   * place to talk or walk. They do not run when a game is loaded.
   */
  onLeave?: Branch[];
  /** Conditional layers over the background. */
  overlays?: SceneOverlay[];
  /** Light of the scene. */
  lighting?: SceneLighting;
  /** Camera effects. */
  camera?: SceneCameraConfig;
  /** Size of the characters by depth. */
  depthScale?: SceneDepthScale;
  /** Things with volume: GLB models and plain shapes. */
  models?: SceneModel[];
  /** Planes of the scene. */
  planes?: ScenePlane[];
  /** Animated objects. */
  sprites?: SceneSprite[];
  /** Pixel art. */
  pixelArt?: ScenePixelArt;
  /**
   * Scenes that share a drawing (a room with two separate levels, for example): going from one to another in the same group does not lower the
   * curtain. Without it, every change of scene does.
   */
  curtainGroup?: string;
  /**
   * Which hotspot takes a click when several overlap. "nearest" (the default): the closest to the camera. "listOrder": the first of `hotspots`, like
   * the mouse lists of classic 2D adventures, whose boxes are coplanar and depth decides nothing.
   */
  hotspotPick?: "nearest" | "listOrder";
  /** Atmosphere by group of planes. */
  atmosphere?: SceneAtmosphere[];
  /** Screen weather. */
  weather?: SceneWeather[];
};

export type GameItemDropOutcome =
  | "consume"
  | "place"
  | "return"
  | "rule-miss"
  | "unknown-item"
  | "on-player"
  | "pickup-blocked"
  | "pickup-success";

export type GameItemRule = {
  outcome: GameItemDropOutcome;
  hitDialogKey?: string;
  missDialogKey?: string;
  placeCanPickup?: boolean;
  placeHasCollision?: boolean;
  placeCollisionHalfSize?: GameVec3;
  pickupSuccessDialogKey?: string;
  pickupBlockedDialogKey?: string;
  dropSoundUrl?: string;
};

/** A playable character: who they are and, the first time they are played, where they are and what they carry. */
export type GamePlayerConfig = {
  /** What they look like is `characters[id]` in the viewport. */
  id: string;
  sceneId?: string;
  position?: GameVec3;
  items?: string[];
};

/** An item, as the public API registers it. */
export type GameItemConfig = {
  id: string;
  name: string;
  spriteUrl: string;
  descriptionDialogKey?: string;
  pickupSoundUrl?: string;
  dropSoundUrl?: string;
  interactionRules: Record<string, GameItemRule>;
  defaultRule: GameItemRule;
  /** Conditional branches to combine this item with another one, by id. */
  combine?: Record<string, Branch[]>;
  /** Branches for using the item from the inventory (`inventory:use`). */
  use?: Branch[];
  /** Other verbs on the item in the inventory (`inventory:interact`): looking at it, opening it. */
  verbs?: Partial<Record<Verb, Branch[]>>;
};

/** A rule of text, as the public API registers it. */
export type GameRuleConfig = {
  key: string;
  phrases: string[];
  /** The recording of each phrase, in the same order. Without it, the one `act.say` names or, failing that, the key. */
  voices?: string[];
};

/** Runtime events (legacy, kept for backwards compatibility). */
export type GameRuntimeEvent =
  | {
      type: "onMove";
      position: GameVec3;
      action: "idle" | "north" | "south" | "west" | "east";
    }
  | { type: "onCollide"; reason: "boundary" | "stuck"; position: GameVec3 }
  | { type: "onDrop"; outcome: string; itemId: string; interactionId?: string }
  | { type: "onDialog"; text: string; dialogKey?: string; source: string };

export type GameRuntimeEventHandler = (event: GameRuntimeEvent) => void;

export type ScriptHandler = (args: unknown) => void | Promise<void>;

/** What createGameRuntime returns. */
export type GameRuntime = {
  /** The scope of this game: its stores and registries (`useSceneStore.in(scope)`). */
  readonly scope: GameScope;
  /**
   * Runs `fn` in the scope of this game: inside, `getWorldState()`, `registerDictionary()`… are its own. Needed with several games on the page,
   * outside the viewport and after an `await` of yours.
   */
  inside<T>(fn: () => T): T;
  getScenes: () => Record<string, GameSceneConfig>;
  getItems: () => Record<string, GameItemConfig>;
  getRules: () => Record<string, GameRuleConfig>;
  getDialogues: () => Record<string, DialogueDefinition>;
  /** Those of the content (`GameRuntimeConfig.characters`). */
  getCharacters: () => Record<string, GameCharacter>;
  /** The playable characters (`GameRuntimeConfig.players`), as they begin. */
  getPlayers: () => readonly GamePlayerConfig[];
  /** The light the player carries (`GameRuntimeConfig.playerLight`), or `undefined`. */
  getPlayerLight: () => PlayerLight | undefined;
  /** The clock of the game (over `GameRuntimeConfig.clock`, `systemClock` by default): it stops with the pause. */
  getClock: () => ClockPort;
  /** Sends a command to the engine. Sync, fire-and-forget. One without an executor logs a warning and does nothing. */
  executeCommand: (cmd: GameCommand) => void;
  /** Subscribes to a type of event. Returns unsubscribe. */
  on: <T extends GameEventType>(type: T, handler: GameEventHandler<T>) => () => void;
  /** Emits an event on the bus of the runtime. */
  emit: (event: GameEvent) => void;
  /** Runs a narrative script (a FIFO queue; `interrupt` cancels the current one and empties the queue). */
  runScript: (script: Script, opts?: { interrupt?: boolean; lane?: string }) => ScriptRun;
  /** Registers a handler for the action `call`. Returns the function that removes it. */
  registerHandler: (name: string, fn: ScriptHandler) => () => void;
  /**
   * Stops the game: its clock (the waits of the scripts, the walks and rounds of the NPCs, off-screen too) and, with the renderer, physics and
   * animations. It can be saved while paused. Emits `game:paused`.
   */
  pause: () => void;
  /** Goes on where it was, without counting the time it was stopped. Emits `game:resumed`. */
  resume: () => void;
  isPaused: () => boolean;
  /** Lets go of the bus and the commands, and stops the emissions of the store. */
  dispose: () => void;
};

export type SceneStoreSnapshot = ReturnType<typeof useSceneStore.getState>;

export type GameState = Pick<
  SceneStoreSnapshot,
  "sceneId" | "scene" | "playerPosition" | "respawnSignal"
>;

export type GameActions = {
  setScene: (sceneId: string) => void;
  setPlayerPosition: SceneStoreSnapshot["setPlayerPosition"];
  requestRespawn: SceneStoreSnapshot["requestRespawn"];
};

/** Adapter that connects the engine to the host's inventory. */
export interface InventoryUIAdapter {
  toggle(): void;
  isOpen(): boolean;
}

/** Adapter that connects the engine to the host's dialogue system. */
export interface DialogUIAdapter {
  show(text: string, dialogKey?: string, speaker?: string): void;
  hide(): void;
}

export type GameRuntimeConfig = {
  /**
   * With its own state, to have several games on a page. Off by default: it shares the common one, which is what the stores read by themselves
   * (`useSceneStore`…) outside a viewport.
   */
  isolated?: boolean;
  scenes?: GameSceneConfig[];
  items?: GameItemConfig[];
  rules?: GameRuleConfig[];
  /** Dialogue trees (conversations), registered like scenes and items. */
  dialogues?: DialogueDefinition[];
  /** Who is made of a 3D model, with their clips. Those that are drawn go in the viewport (`characters`). */
  characters?: GameCharacter[];
  /** The playable characters, if there is more than one (`act.playAs`). The first one starts. */
  players?: readonly GamePlayerConfig[];
  /** The verbs of the game, by preference. By default, talk, use and look (`DEFAULT_VERBS`). */
  verbs?: readonly GameVerb[];
  /** UI adapter for the inventory. Without it, inventory:toggle uses the store of the core (useInventoryUiStore). */
  inventoryAdapter?: InventoryUIAdapter;
  /** UI adapter for dialogue. Without it, dialog:trigger/dismiss use the store of the core (useSpeechStore) and emit the event. */
  dialogAdapter?: DialogUIAdapter;
  /** Storage for game:save / game:load / game:reset. Without it those commands only warn. */
  storage?: KeyValueStoragePort;
  /** Key inside `storage` (`pointclick-save` by default). */
  saveKey?: string;
  /** Clock for the waits of the sequencer (`systemClock` by default). */
  clock?: ClockPort;
  /** If true, the `walkTo` of a script teleports and emits `player:walkCompleted` (headless). */
  instantWalk?: boolean;
  /** Chance for the scripts (`setRandom`), in [0, 1); `Math.random` by default. */
  random?: () => number;
  /**
   * Checks the content when the runtime is created (`validateContent`).
   * `true`: a single grouped `console.warn`. `"throw"`: throws if there are errors (warnings go to the console). `false`: no check. Without a value:
   * like `true` only when `NODE_ENV === "development"`, and nothing in tests or production.
   */
  validate?: boolean | "throw";
  /** Known text keys, so that the check covers `say`, `line`, `text` and `label`. */
  dialogKeys?: ReadonlySet<string>;
  /** Names of the `call` handlers the host registers, so that the check covers them. */
  handlerNames?: ReadonlySet<string>;
  /** The light the player carries (a flashlight, for example), with `when` to switch it on. */
  playerLight?: PlayerLight;
};

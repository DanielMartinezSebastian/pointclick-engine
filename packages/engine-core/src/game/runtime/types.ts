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

/** Configuración de escena registrable via API pública. */
export type GameSceneConfig = {
  id: string;
  label: string;
  background: string;
  playerSpawn: GameVec3;
  ground: GameSceneGround;
  walls: GameSceneWall[];
  interactions: GameSceneInteractionFull[];
  /** Zonas de transición declarativas (se conservan al registrar la escena). */
  transitions?: GameSceneTransition[];
  music?: SceneMusicConfig;
  /** Hotspots con verbos narrativos (se conservan al registrar la escena). */
  hotspots?: GameSceneHotspot[];
  /** NPCs (se conservan y se proyectan a hotspots al registrar la escena). */
  npcs?: GameSceneNpc[];
  /** Items iniciales declarativos (se conservan al registrar la escena). */
  initialItems?: SceneInitialItem[];
  /** Ramas de entrada declarativas (se conservan al registrar la escena). */
  onEnter?: Branch[];
  /**
   * Ramas al salir hacia otra escena: poner marcas, recoger algo. Corre a la vez que se entra en la nueva, así que no es sitio para hablar
   * ni andar. No corre al cargar una partida.
   */
  onLeave?: Branch[];
  /** Capas condicionales sobre el fondo (se conservan al registrar la escena). */
  overlays?: SceneOverlay[];
  /** Luz de la escena (se conserva al registrar la escena). */
  lighting?: SceneLighting;
  /** Efectos de camara (se conservan al registrar la escena). */
  camera?: SceneCameraConfig;
  /** Escala de los personajes por profundidad (se conserva al registrar la escena). */
  depthScale?: SceneDepthScale;
  /** Planos de escena (se conservan al registrar la escena). */
  planes?: ScenePlane[];
  /** Objetos animados (se conservan al registrar la escena). */
  sprites?: SceneSprite[];
  /** Arte de píxel (se conserva al registrar la escena). */
  pixelArt?: ScenePixelArt;
  /**
   * Escenas del mismo dibujo (una sala con dos niveles separados, por ejemplo): pasar de una a otra con el mismo grupo
   * no baja la cortina de fundido. Sin él, cada cambio de escena la baja.
   */
  curtainGroup?: string;
  /**
   * Qué hotspot recibe un clic cuando varios se solapan. "nearest" (por defecto): el más cercano a la cámara.
   * "listOrder": el primero de `hotspots`, como las listas de ratón de las aventuras clásicas en 2D, donde las cajas
   * son coplanares y la profundidad no decide nada.
   */
  hotspotPick?: "nearest" | "listOrder";
  /** Atmosfera por grupo de planos (se conserva al registrar la escena). */
  atmosphere?: SceneAtmosphere[];
  /** Clima de pantalla (se conserva al registrar la escena). */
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

/** Un personaje jugable: quién es y, la primera vez que se le maneja, dónde está y qué lleva. */
export type GamePlayerConfig = {
  /** Su aspecto es el de `characters[id]` en el visor. */
  id: string;
  sceneId?: string;
  position?: GameVec3;
  items?: string[];
};

/** Configuración de ítem registrable via API pública. */
export type GameItemConfig = {
  id: string;
  name: string;
  spriteUrl: string;
  descriptionDialogKey?: string;
  pickupSoundUrl?: string;
  dropSoundUrl?: string;
  interactionRules: Record<string, GameItemRule>;
  defaultRule: GameItemRule;
  /** Ramas condicionales para combinar este ítem con otro por id. */
  combine?: Record<string, Branch[]>;
  /** Ramas al usar el ítem desde el inventario (`inventory:use`). */
  use?: Branch[];
  /** Otros verbos sobre el ítem en el inventario (`inventory:interact`): mirarlo, abrirlo. */
  verbs?: Partial<Record<Verb, Branch[]>>;
};

/** Regla de texto/diálogo registrable via API pública. */
export type GameRuleConfig = {
  key: string;
  phrases: string[];
  /** La grabación de cada frase, en el mismo orden. Sin ella, la que diga `act.say` o, si no, la clave. */
  voices?: string[];
};

/** Eventos de runtime (legacy — mantenidos por backwards compat). */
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

/** Handle de runtime devuelto por createGameRuntime. */
export type GameRuntime = {
  /** El ámbito de este juego: sus almacenes y registros (`useSceneStore.in(scope)`). */
  readonly scope: GameScope;
  /**
   * Ejecuta `fn` en el ámbito de este juego: dentro, `getWorldState()`, `registerDictionary()`… son los suyos. Hace falta con varios juegos en
   * la página, fuera del visor y tras un `await` propio.
   */
  inside<T>(fn: () => T): T;
  getScenes: () => Record<string, GameSceneConfig>;
  getItems: () => Record<string, GameItemConfig>;
  getRules: () => Record<string, GameRuleConfig>;
  getDialogues: () => Record<string, DialogueDefinition>;
  /** Luz que lleva el jugador (`GameRuntimeConfig.playerLight`), o `undefined` si no hay. */
  getPlayerLight: () => PlayerLight | undefined;
  /** Reloj de la partida (sobre `GameRuntimeConfig.clock`, por defecto `systemClock`): se detiene en la pausa. */
  getClock: () => ClockPort;
  /**
   * Envía un comando al motor. Sync, fire-and-forget.
   * Comandos sin executor registrado loguean warn y no hacen nada.
   */
  executeCommand: (cmd: GameCommand) => void;
  /** Suscribe a un tipo de evento. Devuelve unsubscribe. */
  on: <T extends GameEventType>(type: T, handler: GameEventHandler<T>) => () => void;
  /** Emite un evento al bus del runtime. */
  emit: (event: GameEvent) => void;
  /** Ejecuta un guion narrativo (cola FIFO; `interrupt` cancela el actual y vacía la cola). */
  runScript: (script: Script, opts?: { interrupt?: boolean; lane?: string }) => ScriptRun;
  /** Registra un manejador para la acción `call`. Devuelve la función que lo quita. */
  registerHandler: (name: string, fn: ScriptHandler) => () => void;
  /**
   * Detiene la partida: su reloj (esperas de los guiones, paseos y rutinas de los NPCs, también fuera de la escena) y,
   * con el renderer, la física y las animaciones. Se puede guardar en pausa. Emite `game:paused`.
   */
  pause: () => void;
  /** Sigue donde estaba, sin contar el tiempo detenido. Emite `game:resumed`. */
  resume: () => void;
  isPaused: () => boolean;
  /** Libera el bus, los comandos y desactiva las emisiones del store. */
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

/** Adapter para conectar el engine con la UI de inventario del host. */
export interface InventoryUIAdapter {
  toggle(): void;
  isOpen(): boolean;
}

/** Adapter para conectar el engine con el sistema de diálogos del host. */
export interface DialogUIAdapter {
  show(text: string, dialogKey?: string, speaker?: string): void;
  hide(): void;
}

export type GameRuntimeConfig = {
  /**
   * Con su propio estado, para tener varios juegos en una página. Por defecto no: comparte el común, que es el que leen los almacenes sin más
   * (`useSceneStore`…) fuera de un visor.
   */
  isolated?: boolean;
  scenes?: GameSceneConfig[];
  items?: GameItemConfig[];
  rules?: GameRuleConfig[];
  /** Arboles de dialogo (conversaciones); se registran igual que escenas e items. */
  dialogues?: DialogueDefinition[];
  /** Los personajes jugables, si hay más de uno (`act.playAs`). Se empieza con el primero. */
  players?: readonly GamePlayerConfig[];
  /** Los verbos del juego, por preferencia. Por defecto, hablar, usar y mirar (`DEFAULT_VERBS`). */
  verbs?: readonly GameVerb[];
  /** Adapter de UI para inventory. Si no se pasa, inventory:toggle usa el store del core (useInventoryUiStore). */
  inventoryAdapter?: InventoryUIAdapter;
  /** Adapter de UI para diálogos. Si no se pasa, dialog:trigger/dismiss usan el store del core (useDialogStore) y emiten el evento. */
  dialogAdapter?: DialogUIAdapter;
  /** Almacenamiento para game:save / game:load / game:reset. Sin él esos comandos solo avisan. */
  storage?: KeyValueStoragePort;
  /** Clave de guardado dentro de `storage` (por defecto `pointclick-save`). */
  saveKey?: string;
  /** Reloj para esperas del secuenciador (por defecto `systemClock`). */
  clock?: ClockPort;
  /** Si true, `walkTo` de un guion teletransporta y emite `player:walkCompleted` (headless). */
  instantWalk?: boolean;
  /** Azar de los guiones (`setRandom`), en [0, 1); por defecto `Math.random`. */
  random?: () => number;
  /**
   * Validacion del contenido al crear el runtime (`validateContent`).
   * `true`: avisa por consola con un unico `console.warn` agrupado. `"throw"`: lanza si hay
   * errores (los avisos van a consola). `false`: no valida. Sin valor: como `true` solo cuando
   * `NODE_ENV === "development"`, y nada en test o produccion.
   */
  validate?: boolean | "throw";
  /** Claves de dialogo conocidas, para que la validacion compruebe `say`, `line`, `text` y `label`. */
  dialogKeys?: ReadonlySet<string>;
  /** Nombres de manejadores `call` que el host registra, para que la validacion los compruebe. */
  handlerNames?: ReadonlySet<string>;
  /** Luz que lleva el jugador (p. ej. una linterna), con `when` para encenderla. */
  playerLight?: PlayerLight;
};

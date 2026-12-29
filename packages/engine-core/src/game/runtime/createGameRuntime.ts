import { EventBus } from "../../events";
import { CommandHandler } from "../commands/CommandHandler";
import { getCurtainState, getPauseState, setSceneStoreEmitter, useSceneStore, useWorldStateStore } from "../state";
import type { GameEvent, GameEventType, GameEventHandler } from "../events/types";
import type {
  GameRuntime,
  GameRuntimeConfig,
  GameState,
  GameActions,
  SceneStoreSnapshot,
} from "./types";
import {
  registerScene,
  registerItem,
  registerRule,
  registerDialogue,
  sceneRegistry,
  itemRegistry,
  ruleRegistry,
  dialogueRegistry,
  toRuntimeScene,
} from "./registry";
import { createGameScope, enterGame, inGame, scoped, sharedGame, type GameScope } from "./gameScope";
import { registerRuntimeExecutors } from "./executors";
import { createSequencer } from "../narrative/sequencer";
import { createNpcMotionController } from "../narrative/npcMotion";
import { registerCombineCommands } from "../narrative/combine";
import { registerHotspotCommands } from "../narrative/hotspots";
import { wireGroundAreas } from "../narrative/groundTriggers";
import { registerPlayerSwitch } from "../narrative/playerSwitch";
import { pickBranch } from "../narrative/branches";
import { getConditionContext } from "../narrative/conditions";
import { getPartyState } from "../state/partyStore";
import { isRestoringSnapshot } from "../state/saveGame";
import { DEFAULT_VERBS, getVerbState } from "../state/verbStore";
import { registerDialogueCommands } from "../narrative/dialogue";
import { registerInventoryCommands } from "./inventoryExecutors";
import { systemClock } from "../../ports/clock";
import { createPausableClock } from "../../ports/pausableClock";
import { validateContent, type ContentIssue } from "../narrative/validateContent";

const isDevelopment = (): boolean =>
  typeof process !== "undefined" && process.env?.NODE_ENV === "development";

const formatIssue = (i: ContentIssue): string =>
  `  [${i.severity}] ${i.code} @ ${i.where}: ${i.message}`;

/** Valida el contenido de `config` segun `config.validate` (ver `GameRuntimeConfig.validate`). */
function runContentValidation(config: GameRuntimeConfig): void {
  const mode = config.validate ?? (isDevelopment() ? true : false);
  if (mode === false) return;
  if (!config.scenes?.length && !config.items?.length && !config.dialogues?.length) return;
  const issues = validateContent({
    scenes: config.scenes ?? [],
    items: config.items ?? [],
    ...(config.dialogues ? { dialogues: config.dialogues } : {}),
    ...(config.dialogKeys ? { dialogKeys: config.dialogKeys } : {}),
    ...(config.verbs ? { verbs: config.verbs } : {}),
    ...(config.players ? { players: config.players } : {}),
    ...(config.handlerNames ? { handlers: config.handlerNames } : {}),
    ...(config.playerLight ? { playerLight: config.playerLight } : {}),
  });
  if (issues.length === 0) return;
  const errors = issues.filter((i) => i.severity === "error");
  const text = `[validateContent] ${errors.length} error(es), ${issues.length - errors.length} aviso(s):\n${issues.map(formatIssue).join("\n")}`;
  if (mode === "throw" && errors.length > 0) throw new Error(text);
  console.warn(text);
}

/**
 * Cablea el estado de mundo con el bus (los stores no se conocen entre sí ni al bus):
 *  - suscripción al store de mundo -> emite `state:flagChanged` por diff de flags
 *    (cubre comandos y llamadas directas a `getWorldState().setFlag`).
 *  - `scene:changed` del bus -> `markSceneVisited` (incluida la escena ya activa).
 * Devuelve la función que suelta ambas suscripciones.
 */
function wireWorldState(bus: EventBus): () => void {
  const unsubStore = useWorldStateStore.subscribe((state, prev) => {
    if (state.flags === prev.flags) return;
    const names = new Set([...Object.keys(prev.flags), ...Object.keys(state.flags)]);
    for (const name of names) {
      const before = prev.flags[name];
      const after = state.flags[name];
      if (before === after) continue;
      bus.emit("state:flagChanged", {
        type: "state:flagChanged",
        name,
        ...(after !== undefined ? { value: after } : {}),
        ...(before !== undefined ? { previous: before } : {}),
      });
    }
  });
  const unsubScene = bus.on<{ sceneId: string }>("scene:changed", (e) => {
    useWorldStateStore.getState().markSceneVisited(e.sceneId);
  });
  const activeSceneId = useSceneStore.getState().sceneId;
  if (activeSceneId) useWorldStateStore.getState().markSceneVisited(activeSceneId);
  return () => {
    unsubStore();
    unsubScene();
  };
}

/** El runtime activo de cada ámbito. Accesible vía getGameRuntime(). */
const runtimeHandle = scoped<GameRuntime | null>(() => null);

/**
 * Inicializa el runtime con las escenas, ítems y reglas proporcionadas.
 * Crea EventBus y CommandHandler, cablea store → bus y devuelve el handle
 * (`executeCommand`, `on`, `emit`, `dispose`), guardado como el del juego en curso.
 *
 * Con `isolated`, el juego tiene su propio estado y convive con otros en la página (ver `gameScope.ts`).
 */
export function createGameRuntime(config: GameRuntimeConfig = {}): GameRuntime {
  const scope = config.isolated ? createGameScope() : sharedGame();
  return inGame(scope, () => buildRuntime(config, scope));
}

/** El mismo objeto, con cada función llamada siempre en su ámbito. */
function boundTo<T extends object>(scope: GameScope, target: T): T {
  return Object.fromEntries(Object.entries(target).map(([name, value]) => [name, typeof value === "function" ? (...args: unknown[]) => inGame(scope, () => value(...args)) : value])) as T;
}

function buildRuntime(config: GameRuntimeConfig, scope: GameScope): GameRuntime {
  runContentValidation(config);
  for (const scene of config.scenes ?? []) registerScene(scene);
  for (const item of config.items ?? []) registerItem(item);
  for (const rule of config.rules ?? []) registerRule(rule);
  for (const dlg of config.dialogues ?? []) registerDialogue(dlg);
  getVerbState().setVerbs(config.verbs ?? DEFAULT_VERBS);

  const bus = new EventBus();
  const commands = new CommandHandler();
  const send = bus.emit.bind(bus);
  bus.emit = (type, data) => inGame(scope, () => send(type, data));
  const time = config.clock ?? systemClock;
  const clock = createPausableClock({ now: () => time.now(), setTimeout: (fn, ms) => time.setTimeout(() => inGame(scope, fn), ms) });

  setSceneStoreEmitter((event) => bus.emit(event.type, event));
  const unregisterExecutors = registerRuntimeExecutors(commands, bus, config, () => { sequencer.cancelAll(); npcMotion.reset(); });
  const unwireWorldState = wireWorldState(bus);

  // Secuenciador narrativo: despacha comandos por el handle y espera eventos del bus.
  const npcMotion = createNpcMotionController(clock, (id) => sceneRegistry.get(id));
  const sequencer = createSequencer({
    npcMotion,
    execute: (cmd) => runtime.executeCommand(cmd),
    emit: (event) => bus.emit(event.type, event),
    on: (type, handler) => bus.on(type, handler as (data: unknown) => void),
    clock,
    instantWalk: config.instantWalk ?? false,
    random: config.random,
    enter: () => enterGame(scope),
    getItem: (id) => itemRegistry.get(id),
  });
  commands.register("script:run", (cmd) => {
    sequencer.run(cmd.script, { interrupt: cmd.interrupt, lane: cmd.lane });
  });
  commands.register("script:cancelAll", (cmd) => sequencer.cancelAll(cmd.lane));
  // Al cruzar una salida, los guiones de la escena que se deja se cortan: sus frases no deben
  // seguir en la escena nueva (p. ej. un `say` de David tras el del NPC). Un `changeScene` de
  // un guion no emite `transition:triggered`, asi que ese guion sigue en la escena nueva.
  const offTransitionTriggered = bus.on("transition:triggered", () => sequencer.cancelAll(""));
  // Un guion cancelado con el telon cerrado no dejara el juego a oscuras.
  const offCurtain = bus.on("script:finished", () => { const { abandoned, open } = getCurtainState(); if (abandoned?.()) open(); });
  const emitEvent = (event: GameEvent) => bus.emit(event.type, event);
  registerHotspotCommands(commands, { emit: emitEvent, runScript: (s) => sequencer.run(s) });
  const dialogueEngine = registerDialogueCommands(commands, {
    emit: emitEvent,
    runScript: (s) => sequencer.run(s),
    registerExecutor: (key, executor) => sequencer.registerExecutor(key, executor),
  });
  registerCombineCommands(commands, {
    emit: emitEvent,
    runScript: (s) => sequencer.run(s),
    getItem: (id) => itemRegistry.get(id),
  });
  registerInventoryCommands(commands, emitEvent);
  getPartyState().reset(config.players?.[0]?.id ?? null);
  registerPlayerSwitch(commands, { players: config.players ?? [], getItem: (id) => itemRegistry.get(id), emit: emitEvent });
  // `onLeave` de la escena que se deja, en su propio carril: no espera a la entrada de la nueva ni la retrasa.
  let shownScene = useSceneStore.getState().sceneId;
  const offLeave = bus.on<{ sceneId: string }>("scene:changed", ({ sceneId }) => {
    const left = shownScene;
    shownScene = sceneId;
    if (!left || left === sceneId || isRestoringSnapshot()) return;
    const script = pickBranch(sceneRegistry.get(left)?.onLeave, { ...getConditionContext(), sceneId: left });
    if (script) sequencer.run(script, { lane: `leave:${left}` });
  });
  const unwireGroundAreas = wireGroundAreas(emitEvent, (s) => { sequencer.run(s, { interrupt: true }); });

  const runtime: GameRuntime = boundTo<GameRuntime>(scope, {
    scope,
    inside: (fn) => fn(),
    getScenes: () => Object.fromEntries(sceneRegistry),
    getItems: () => Object.fromEntries(itemRegistry),
    getRules: () => Object.fromEntries(ruleRegistry),
    getDialogues: () => Object.fromEntries(dialogueRegistry),
    getPlayerLight: () => config.playerLight,
    getClock: () => clock,
    executeCommand: (cmd) => commands.execute(cmd),
    on: <T extends GameEventType>(type: T, handler: GameEventHandler<T>) =>
      bus.on(type, handler as (data: unknown) => void),
    emit: (event: GameEvent) => bus.emit(event.type, event),
    runScript: (script, opts) => sequencer.run(script, opts),
    registerHandler: (name, fn) => sequencer.registerHandler(name, fn),
    pause: () => {
      if (clock.isPaused()) return;
      clock.pause();
      getPauseState().setPaused(true);
      bus.emit("game:paused", { type: "game:paused" });
    },
    resume: () => {
      if (!clock.isPaused()) return;
      clock.resume();
      getPauseState().setPaused(false);
      bus.emit("game:resumed", { type: "game:resumed" });
    },
    isPaused: () => clock.isPaused(),
    dispose: () => {
      if (clock.isPaused()) getPauseState().setPaused(false);
      dialogueEngine.dispose();
      sequencer.dispose();
      npcMotion.dispose();
      unwireWorldState();
      unwireGroundAreas();
      offLeave();
      unregisterExecutors();
      offTransitionTriggered();
      offCurtain();
      bus.clear();
      commands.clear();
      setSceneStoreEmitter(null);
      if (runtimeHandle.get() === runtime) runtimeHandle.set(null);
    },
  });

  runtimeHandle.set(runtime);
  return runtime;
}

/** Handle del runtime activo, o `null` si no hay o tras `dispose()`. */
export function getGameRuntime(): GameRuntime | null {
  return runtimeHandle.get();
}

/** Proyección pública del estado del store (reutilizable por hooks). */
export function toGameState(state: SceneStoreSnapshot): GameState {
  return {
    sceneId: state.sceneId,
    scene: state.scene,
    playerPosition: state.playerPosition,
    respawnSignal: state.respawnSignal,
  };
}

/** Construye las acciones públicas a partir de un snapshot del store. */
export function toGameActions(state: SceneStoreSnapshot): GameActions {
  return {
    setScene: (id: string) => {
      const sceneConfig = sceneRegistry.get(id);
      if (!sceneConfig) {
        console.warn(`Scene not registered: ${id}`);
        return;
      }
      state.setScene(id, toRuntimeScene(sceneConfig));
    },
    setPlayerPosition: state.setPlayerPosition,
    requestRespawn: state.requestRespawn,
  };
}

/** Lee snapshot del estado público sin hooks. */
export function getGameState(): GameState {
  return toGameState(useSceneStore.getState());
}

/** Lee acciones públicas sin hooks. */
export function getGameActions(): GameActions {
  return toGameActions(useSceneStore.getState());
}

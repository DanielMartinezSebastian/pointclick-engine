import { setSceneStoreLogger } from "../game/state";
import { useSpeechStore } from "../game/state/dialogStore";
import { getDialogueState, useDialogueStore } from "../game/state/dialogueStore";
import { useInputLockStore } from "../game/state/inputLockStore";
import { DEFAULT_VERBS, getVerbState } from "../game/state/verbStore";
import { DEFAULT_INVENTORY_SLOT_COUNT, getInventoryState } from "../game/state/inventoryStore";
import { getPlacedItemsState } from "../game/state/placedItemsReactiveStore";
import { applySnapshot, captureSnapshot, type GameSnapshot } from "../game/state/saveGame";
import { getSceneState, useSceneStore } from "../game/state/sceneStore";
import { getWorldState, type FlagValue } from "../game/state/worldStateStore";
import type { KeyValueStoragePort } from "../game/state/gameStatePersistence";
import { createGameRuntime, getGameRuntime } from "../game/runtime/createGameRuntime";
import { dialogueRegistry, itemRegistry, ruleRegistry, sceneRegistry } from "../game/runtime/registry";
import type { GameRuntime, ScriptHandler } from "../game/runtime/types";
import {
  evaluateTransitionGate,
  getDeclaredScene,
  getSceneRuleContext,
  resolveEnterScript,
  resolveInitialItems,
} from "../game/narrative/sceneRules";
import type { GameContent } from "../game/narrative/validateContent";
import type { Verb } from "../game/types";
import { HeadlessClock } from "../ports/headlessClock";
import { seededRandom } from "../game/logic/seededRandom";

/** Options of `createPlaythrough`. */
export interface PlaythroughOptions {
  /** The scene where the game starts. By default, the first of `content.scenes`. */
  initialSceneId?: string;
  /** Handlers of the action `call`. They are registered BEFORE entering the first scene, so that an `onEnter` that uses them finds them. */
  handlers?: Record<string, ScriptHandler>;
  /**
   * Called with the runtime just created, BEFORE entering the first scene: the place to subscribe to events that already happen at the start (the
   * bubble of an `onEnter`, for example).
   */
  onRuntime?: (runtime: GameRuntime) => void;
  /**
   * A saved game to start from (`anotherGame.save()`, for example). It is restored without running the `onEnter` of its scene again; `initialSceneId`
   * is ignored.
   */
  snapshot?: GameSnapshot;
  /** How long each line lasts before closing by itself (0): for background scripts that count on that time. */
  speechMs?: number;
  /** The seed of whatever the content leaves to chance. The same one, the same game. */
  seed?: number;
  /** How far the clock moves on each turn of `settle`; `SETTLE_STEP_MS` by default. */
  stepMs?: number;
}

export interface PlaythroughState {
  sceneId: string;
  /** One id per unit (an item stacked x2 appears twice), in slot order. */
  inventory: string[];
  flags: Record<string, FlagValue>;
  /** true while a conversation (a dialogue tree) is open. */
  dialogueActive: boolean;
}

export interface Playthrough {
  runtime: GameRuntime;
  clock: HeadlessClock;
  /** Looks at the hotspot / NPC `id` of the active scene. Verb `look`. */
  look(id: string): Promise<void>;
  /** Uses the hotspot / NPC `id` (verb `use`). */
  use(id: string): Promise<void>;
  /** Talks to the hotspot / NPC `id` (verb `talk`). It stops at the first pending choice. */
  talk(id: string): Promise<void>;
  /** Any verb of the game on the hotspot / NPC `id`; with `itemId`, done with that item ("give X to Y"). */
  interact(verb: Verb, id: string, itemId?: string): Promise<void>;
  /** A verb on an item of the inventory. */
  interactItem(verb: Verb, itemId: string): Promise<void>;
  /** Uses the item `itemId` of the inventory on the hotspot / NPC `id`. */
  useItemOn(itemId: string, id: string): Promise<void>;
  /** Combines two items of the inventory. */
  combine(a: string, b: string): Promise<void>;
  /** Picks up an item placed in the active scene (by the `id` of the placed item). */
  pickUp(placedItemId: string): Promise<void>;
  /**
   * Picks an option of the current conversation. `index` is its ORIGINAL position in `node.choices` (the one `dialogue:choose` uses), not the one
   * among those visible. Throws if that option is not available now.
   */
  choose(index: number): Promise<void>;
  /** Goes through the exit `transitionId` of the active scene, respecting `when` / `blocked`. */
  goThrough(transitionId: string): Promise<void>;
  /** Moves the clock and dismisses bubbles until no script is under way. */
  settle(): Promise<void>;
  state(): PlaythroughState;
  save(): GameSnapshot;
  /** Back to a moment that was saved, in this same game: whatever was under way is forgotten. */
  restore(snapshot: GameSnapshot): Promise<void>;
  dispose(): void;
}

/** Turns of `settle` before giving the run up as stuck. */
export const SETTLE_MAX_ITERATIONS = 2000;
/** Milliseconds of virtual clock that `settle` moves on each turn. */
export const SETTLE_STEP_MS = 250;

const MICROTASKS_PER_TURN = 40;

async function flushMicrotasks(times = MICROTASKS_PER_TURN): Promise<void> {
  for (let i = 0; i < times; i++) await Promise.resolve();
}

function memoryStorage(): KeyValueStoragePort {
  const data = new Map<string, string>();
  return {
    getItem: (key) => (data.has(key) ? data.get(key)! : null),
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

/** Leaves the global registries of the runtime and the stores of the game as if just started. */
function resetGlobalState(): void {
  sceneRegistry.clear();
  itemRegistry.clear();
  ruleRegistry.clear();
  dialogueRegistry.clear();
  useSpeechStore.setState({ text: "", key: undefined, speaker: undefined, visible: false, triggerCount: 0 });
  useDialogueStore.getState().clear();
  getVerbState().setVerbs(DEFAULT_VERBS);
  useInputLockStore.setState({ inputLocked: false });
  getInventoryState().reset(DEFAULT_INVENTORY_SLOT_COUNT);
  getPlacedItemsState().reset();
  getWorldState().reset();
  useSceneStore.setState({ sceneId: "", playerPosition: [0, 0, 0], playerWalkingState: null });
}

/**
 * Creates a headless game of `content`: a real runtime, `HeadlessClock`, storage in memory and instant walking. It validates the content and throws
 * if there are errors.
 *
 * The registries of scenes, items and dialogues are global to the module: creating a game cleans them (and drops the previous active runtime), and
 * `dispose()` cleans them again. There is one live game at a time per process.
 *
 * Without a renderer, the declarative rules that the renderer applies in the game are applied here, with the same pure functions of the core: seeding
 * `initialItems` and `onEnter` on entering a scene, and `when` / `blocked` in `goThrough`.
 */
export function createPlaythrough(content: GameContent, opts: PlaythroughOptions = {}): Playthrough {
  const first = content.scenes[0];
  const initialSceneId = opts.initialSceneId ?? first?.id;
  if (!opts.snapshot) {
    if (initialSceneId === undefined) throw new Error("[playthrough] the content has no scenes");
    if (!content.scenes.some((s) => s.id === initialSceneId)) {
      throw new Error(`[playthrough] the first scene does not exist: "${initialSceneId}"`);
    }
  }

  getGameRuntime()?.dispose();
  resetGlobalState();
  setSceneStoreLogger(() => {});

  const handlerNames =
    content.handlers ?? (opts.handlers ? new Set(Object.keys(opts.handlers)) : undefined);
  const clock = new HeadlessClock();
  let runtime: GameRuntime;
  try {
    runtime = createGameRuntime({
      scenes: content.scenes,
      items: content.items,
      ...(content.dialogues ? { dialogues: content.dialogues } : {}),
      ...(content.dialogKeys ? { dialogKeys: content.dialogKeys } : {}),
      ...(content.verbs ? { verbs: content.verbs } : {}),
      ...(content.players ? { players: content.players } : {}),
      ...(handlerNames ? { handlerNames } : {}),
      storage: memoryStorage(),
      clock,
      instantWalk: true,
      ...(opts.seed === undefined ? {} : { random: seededRandom(opts.seed) }),
      validate: "throw",
    });
  } catch (error) {
    resetGlobalState();
    setSceneStoreLogger(null);
    throw error;
  }
  for (const [name, fn] of Object.entries(opts.handlers ?? {})) runtime.registerHandler(name, fn);
  opts.onRuntime?.(runtime);

  // --- scripts under way --------------------------------------------------------------
  let running = 0;
  let restoring = false;
  let disposed = false;
  const offs: Array<() => void> = [
    runtime.on("script:started", (event) => { if (!event.lane) running++; }),
    runtime.on("script:finished", (event) => { if (!event.lane) running--; }),
    // What the renderer does on entering a scene: seeds items and runs `onEnter`.
    runtime.on("scene:changed", (event) => {
      if (restoring) return;
      enterScene(event.sceneId);
    }),
  ];

  function enterScene(sceneId: string): void {
    const placed = getPlacedItemsState();
    const declared = getDeclaredScene(sceneId)?.initialItems;
    if (Array.isArray(declared) && !placed.isSceneSeeded(sceneId)) {
      const added = resolveInitialItems(sceneId, declared, getSceneRuleContext(sceneId, placed.items));
      if (added && added.length > 0) placed.setItems([...placed.items, ...added]);
      placed.markSceneSeeded(sceneId);
    }
    const script = resolveEnterScript(getDeclaredScene(sceneId)?.onEnter, getSceneRuleContext(sceneId));
    if (script) runtime.runScript(script);
  }

  const stepMs = opts.stepMs ?? SETTLE_STEP_MS;
  const maxSteps = Math.ceil((SETTLE_MAX_ITERATIONS * SETTLE_STEP_MS) / stepMs);
  async function settle(): Promise<void> {
    for (let i = 0; i < maxSteps; i++) {
      await flushMicrotasks();
      if (useSpeechStore.getState().visible) {
        for (let left = opts.speechMs ?? 0; left > 0; left -= stepMs) {
          clock.advance(Math.min(left, stepMs));
          await flushMicrotasks();
        }
        runtime.executeCommand({ type: "dialog:dismiss" });
        continue;
      }
      if (running <= 0) return;
      // A conversation waiting for a choice does not go on without the player: it is a resting point.
      if (getDialogueState().choices.length > 0) return;
      clock.advance(stepMs);
    }
    const { activeDialogueId, nodeId } = getDialogueState();
    throw new Error(
      `[playthrough] settle() does not converge after ${maxSteps} turns ` +
        `(${stepMs} virtual ms each): scripts under way=${running}, ` +
        `timers pending=${clock.pending()}, ` +
        `conversation=${activeDialogueId ?? "none"}${nodeId ? `/${nodeId}` : ""}`,
    );
  }

  async function interact(verb: Verb, id: string, itemId?: string): Promise<void> {
    runtime.executeCommand({
      type: "hotspot:interact",
      hotspotId: id,
      verb,
      ...(itemId !== undefined ? { itemId } : {}),
    });
    await settle();
  }

  // --- initial state ---------------------------------------------------------------------
  if (opts.snapshot) {
    restoring = true;
    let applied = false;
    try {
      applied = applySnapshot(opts.snapshot);
    } finally {
      restoring = false;
    }
    if (!applied) {
      runtime.dispose();
      resetGlobalState();
      setSceneStoreLogger(null);
      throw new Error(`[playthrough] the scene of the saved game does not exist: "${opts.snapshot.sceneId}"`);
    }
  } else {
    runtime.executeCommand({ type: "scene:set", sceneId: initialSceneId! });
  }

  const playthrough: Playthrough = {
    runtime,
    clock,
    look: (id) => interact("look", id),
    use: (id) => interact("use", id),
    talk: (id) => interact("talk", id),
    interact,
    async interactItem(verb, itemId) {
      runtime.executeCommand({ type: "inventory:interact", verb, itemId });
      await settle();
    },
    useItemOn: (itemId, id) => interact("useItem", id, itemId),
    async combine(a, b) {
      runtime.executeCommand({ type: "inventory:combine", itemId: a, withItemId: b });
      await settle();
    },
    async pickUp(placedItemId) {
      const sceneId = getSceneState().sceneId;
      const placed = getPlacedItemsState().items.find((p) => p.id === placedItemId);
      // The command searches by id in EVERY scene: here only what is in the active one is within reach.
      if (placed && placed.sceneId === sceneId) {
        runtime.executeCommand({ type: "inventory:pickup", itemId: placed.itemId, placedItemId });
      } else {
        runtime.emit({ type: "inventory:pickupFailed", itemId: placedItemId, reason: "not-found" });
      }
      await settle();
    },
    async choose(index) {
      if (!getDialogueState().choices.some((c) => c.index === index)) {
        const available = getDialogueState().choices.map((c) => c.index).join(", ") || "none";
        throw new Error(`[playthrough] choose(${index}): choice not available (available: ${available})`);
      }
      runtime.executeCommand({ type: "dialogue:choose", index });
      await settle();
    },
    async goThrough(transitionId) {
      const { sceneId, scene } = getSceneState();
      const transition = scene.transitions?.find((t) => t.id === transitionId);
      if (!transition) {
        throw new Error(`[playthrough] goThrough: the scene "${sceneId}" has no exit "${transitionId}"`);
      }
      const gate = evaluateTransitionGate(transition, getSceneRuleContext(sceneId));
      if (!gate.allowed) {
        if (gate.blocked.length > 0) runtime.runScript(gate.blocked);
      } else {
        runtime.executeCommand({ type: "transition:activate", transitionId });
      }
      await settle();
    },
    settle,
    state() {
      return {
        sceneId: getSceneState().sceneId,
        inventory: getInventoryState().slots.flatMap((s) =>
          s ? Array.from({ length: s.quantity }, () => s.id) : [],
        ),
        flags: { ...getWorldState().flags },
        dialogueActive: getDialogueState().activeDialogueId !== null,
      };
    },
    save: () => captureSnapshot(),
    async restore(snapshot) {
      runtime.executeCommand({ type: "script:cancelAll" });
      runtime.executeCommand({ type: "dialog:dismiss" });
      await flushMicrotasks();
      useDialogueStore.getState().clear();
      useInputLockStore.setState({ inputLocked: false });
      running = 0;
      restoring = true;
      try {
        if (!applySnapshot(snapshot)) throw new Error(`[playthrough] the scene of the saved game does not exist: "${snapshot.sceneId}"`);
      } finally {
        restoring = false;
      }
      await flushMicrotasks();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const off of offs) off();
      runtime.dispose();
      resetGlobalState();
      setSceneStoreLogger(null);
    },
  };
  return playthrough;
}

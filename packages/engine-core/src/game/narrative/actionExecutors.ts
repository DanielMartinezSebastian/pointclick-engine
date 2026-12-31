import { chance } from "../logic/chance";
import type { ClockPort } from "../../ports/clock";
import type { GameCommand } from "../commands/types";
import type { GameEvent, GameEventHandler, GameEventType } from "../events/types";
import type { ScriptHandler } from "../runtime/types";
import {
  getInputLockState,
  getInventoryState,
  getSceneState,
  getWorldState,
  usePlacedItemsStateStore,
} from "../state";
import { currentFocus, useCameraFocusStore } from "../state/cameraFocusStore";
import { getCameraLookState } from "../state/cameraLookStore";
import { getCurtainState, useCurtainStore, type CurtainStoreState, type SceneTransitionKind } from "../state/curtainStore";
import { getSceneAnimationState, useSceneAnimationStore } from "../state/sceneAnimationStore";
import type { FocusRadii, GameVec2, GameVec3, NpcFacing } from "../types";
import type { Action, Script } from "./actions";
import type { NpcMotionController } from "./npcMotion";
import { getConditionContext, evaluateCondition, type Condition } from "./conditions";
import { pickBranch } from "./branches";
import type { Branch } from "./actions";

/** What the sequencer needs from the runtime (all injected, so that it does not depend on it). */
export interface SequencerEnv {
  execute(cmd: GameCommand): void;
  emit(event: GameEvent): void;
  on<T extends GameEventType>(type: T, handler: GameEventHandler<T>): () => void;
  clock: ClockPort;
  instantWalk: boolean;
  getItem(id: string): { name: string; spriteUrl: string } | undefined;
  getHandler(name: string): ScriptHandler | undefined;
  npcMotion?: NpcMotionController;
  /** Goes back to the scope of this game: another one may have run after an `await`. */
  enter?: () => void;
  /** Chance for `setRandom`, in [0, 1); `Math.random` by default. */
  random?: () => number;
}

/** Context of the current action. Anything that waits has to go through `wait`. */
export interface ActionContext {
  env: SequencerEnv;
  /** true if the script was cancelled: check it after any wait, before acting. */
  isCancelled(): boolean;
  /**
   * Waits until `arm` calls its `resolve`. `arm` returns the clean-up (removing a subscription / timer), which runs on resolving or on cancelling.
   */
  wait(arm: (resolve: () => void) => () => void): Promise<void>;
  /** Sets the input lock; emits `input:lockChanged` only if it changes. */
  setInputLock(locked: boolean): void;
  /** This script has given the camera the order `look` (`CameraLook.id`), or has let go of it (`null`). What it still holds goes back when it ends. */
  holdCamera(look: number | null): void;
  /**
   * Runs a sub-script "inline": the same loop and the same cancellation as the current script, without `script:started`/`finished` and without
   * touching the queue. It resolves when the actions end or the script is cancelled. Safe to call from an executor. `slot` tells which of the
   * sub-scripts of the action it is (the chosen branch).
   */
  runInline(script: Script, slot?: number): Promise<void>;
  /** When a saved script resumes, the branch where the current action was; `undefined` if it starts from scratch. */
  resumeSlot(): number | undefined;
  /** Pending jump of `leave`: the following actions are skipped until a `loop` picks it up. */
  jump: { to: string | true; again: boolean } | null;
}

/**
 * Executor of an action. It is registered by key (`say`, `walkTo`...) with `Sequencer.registerExecutor`; the loop of the sequencer knows nothing
 * about each action.
 */
export type ActionExecutor = (action: Action, ctx: ActionContext) => void | Promise<void>;

const noop = () => {};

function field<T>(action: Action, key: string): T {
  return (action as unknown as Record<string, unknown>)[key] as T;
}

function sayExecutor(action: Action, ctx: ActionContext): Promise<void> {
  const speaker = field<string | undefined>(action, "speaker"), voice = field<string | undefined>(action, "voice"), ms = field<number | undefined>(action, "ms");
  return ctx.wait((resolve) => {
    // Subscribe before dispatching: it could close synchronously.
    const off = ctx.env.on("dialog:dismissed", () => resolve());
    ctx.env.execute({
      type: "dialog:trigger",
      dialogKey: field<string>(action, "say"),
      ...(speaker !== undefined ? { speaker } : {}),
      ...(voice !== undefined ? { voice } : {}),
      ...(ms !== undefined ? { ms } : {}),
    });
    return off;
  });
}

/**
 * walkTo: dispatches `player:walkTo` and waits for `player:walkCompleted` or `player:walkAborted`. If it is aborted (an unreachable destination, for
 * example) the action ends and the script GOES ON. If it replaces another walk under way, that one's notice arrives later (the renderer gives it) and
 * does not count. With `instantWalk` the sequencer itself places the player and emits `walkCompleted`.
 */
function walkToExecutor(action: Action, ctx: ActionContext): Promise<void> {
  const position = field<GameVec3>(action, "walkTo");
  let replaces = getSceneState().playerWalkingState?.isActive ?? false;
  return ctx.wait((resolve) => {
    let settled = false;
    const aborted = () => {
      const walking = getSceneState().playerWalkingState;
      if (replaces && walking?.isActive && walking.targetPosition === position) replaces = false;
      else end();
    };
    const end = () => {
      settled = true;
      resolve();
    };
    const offs = [
      ctx.env.on("player:walkCompleted", end),
      ctx.env.on("player:walkAborted", aborted),
    ];
    const pace = field<number | undefined>(action, "pace");
    ctx.env.execute({ type: "player:walkTo", position, ...(field<boolean | undefined>(action, "through") ? { through: true } : {}), ...(field<boolean | undefined>(action, "straight") ? { straight: true } : {}), ...(pace === undefined ? {} : { pace }) });
    if (!settled && ctx.env.instantWalk) {
      const scene = getSceneState();
      scene.setPlayerPosition(position);
      scene.setPlayerWalkingState(null);
      ctx.env.emit({ type: "player:walkCompleted", position });
    }
    return () => offs.forEach((off) => off());
  });
}

function giveItemExecutor(action: Action, ctx: ActionContext): void {
  const itemId = field<string>(action, "giveItem");
  const item = ctx.env.getItem(itemId);
  if (!item) {
    console.warn(`[sequencer] giveItem: item not registered: ${itemId}`);
    return;
  }
  const added = getInventoryState().addItem({
    id: itemId,
    name: item.name,
    spriteUrl: item.spriteUrl,
  });
  if (added) {
    ctx.env.emit({ type: "item:pickedUp", itemId, quantity: 1 });
  } else {
    console.warn(`[sequencer] giveItem: inventario lleno, no cabe: ${itemId}`);
    ctx.env.emit({ type: "inventory:full", itemId });
  }
}

function removeItemExecutor(action: Action, ctx: ActionContext): void {
  const itemId = field<string>(action, "removeItem");
  const inv = getInventoryState();
  const index = inv.slots.findIndex((s) => s !== null && s.id === itemId);
  if (index < 0) {
    console.warn(`[sequencer] removeItem: the inventory does not have: ${itemId}`);
    return;
  }
  inv.removeOne(index);
  ctx.env.emit({ type: "item:removed", itemId });
}

async function callExecutor(action: Action, ctx: ActionContext): Promise<void> {
  const name = field<string>(action, "call");
  const handler = ctx.env.getHandler(name);
  if (!handler) {
    console.warn(`[sequencer] call: no handler registered: ${name}`);
    return;
  }
  let result: void | Promise<void>;
  try {
    result = handler(field<unknown>(action, "args"));
  } catch (error) {
    console.error(`[sequencer] call: the handler "${name}" lanzo:`, error);
    return;
  }
  if (result && typeof (result as Promise<void>).then === "function") {
    const pending = result as Promise<void>;
    await ctx.wait((resolve) => {
      pending.then(
        () => resolve(),
        (error) => {
          console.error(`[sequencer] call: the handler "${name}" rechazo:`, error);
          resolve();
        },
      );
      return noop;
    });
  }
}

/**
 * focus: animates the layered focus from the current one to the given radii (missing ones do not change) in `ms`, and waits for it to end. The
 * animation is for the current scene.
 */
function focusExecutor(action: Action, ctx: ActionContext): Promise<void> | void {
  const radii = field<FocusRadii>(action, "focus") ?? {};
  const raw = field<number | undefined>(action, "ms");
  const ms = typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : 0;
  const { sceneId, scene } = getSceneState();
  const now = ctx.env.clock.now();
  const store = useCameraFocusStore.getState();
  const from = currentFocus(scene, sceneId, store.animation, now);
  const pick = (k: keyof FocusRadii) => {
    const v = radii[k];
    return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : from[k];
  };
  const to = { background: pick("background"), foreground: pick("foreground"), sprites: pick("sprites") };
  store.setAnimation({ sceneId, from, to, startMs: now, durationMs: ms });
  if (ms === 0) return;
  return ctx.wait((resolve) => ctx.env.clock.setTimeout(resolve, ms));
}

/** How long the camera takes to go somewhere, and back, if nothing is said (ms). */
export const LOOK_MS = 800;

/** lookAt and lookBack: they write the order down for the camera of the renderer, and wait for as long as it takes to get there. */
function lookExecutor(action: Action, ctx: ActionContext): Promise<void> | void {
  const at = field<string | GameVec2 | undefined>(action, "lookAt") ?? null, raw = field<number | undefined>(action, "ms");
  const ms = typeof raw === "number" && Number.isFinite(raw) ? Math.max(0, raw) : LOOK_MS;
  const depth = field<number | undefined>(action, "depth"), zoom = field<number | undefined>(action, "zoom");
  const id = getCameraLookState().order({ sceneId: getSceneState().sceneId, at, ms, ...(depth === undefined ? {} : { depth }), ...(zoom === undefined ? {} : { zoom }) });
  ctx.holdCamera(at === null ? null : id);
  if (ms === 0 || field<boolean | undefined>(action, "wait") === false) return;
  return ctx.wait((resolve) => ctx.env.clock.setTimeout(resolve, ms));
}

/** startDialogue: the dialogue engine replaces it with `registerExecutor("startDialogue", ...)`. */
function startDialogueFallback(action: Action): void {
  console.warn(
    `[sequencer] startDialogue: no dialogue executor registered: ${field<string>(action, "startDialogue")}`,
  );
}

/**
 * animate: writes the request down in `sceneAnimationStore`; with `wait`, it waits for the renderer to mark it as finished. Without a renderer (test
 * games, `instantWalk`) nobody would play it: it ends at once.
 */
function animateExecutor(action: Action, ctx: ActionContext): void | Promise<void> {
  const target = field<string>(action, "animate");
  const sceneId = field<string | undefined>(action, "sceneId");
  if (sceneId && ctx.env.npcMotion) {
    const operation = ctx.env.npcMotion.animate(sceneId, target, field<string>(action, "animation"), field<number>(action, "durationMs"));
    if (field<boolean>(action, "wait")) return ctx.wait((resolve) => { void operation.done.then(resolve); return operation.cancel; });
    return;
  }
  const seq = getSceneAnimationState().play(target, field<string>(action, "animation"));
  if (!field<boolean | undefined>(action, "wait") || ctx.env.instantWalk) return;
  return ctx.wait((resolve) => {
    const isDone = () => {
      const request = getSceneAnimationState().requests[target];
      // Finished, or replaced by another request for the same target.
      return !request || request.seq !== seq || request.done;
    };
    if (isDone()) {
      resolve();
      return noop;
    }
    return useSceneAnimationStore.subscribe(() => {
      if (isDone()) resolve();
    });
  });
}

/**
 * npcWalkTo: writes the destination down in `sceneAnimationStore`; with `wait`, it waits for the renderer to mark the arrival. Without a renderer
 * (`instantWalk`) or with null (following again) there is no wait.
 */
function npcWalkToExecutor(action: Action, ctx: ActionContext): void | Promise<void> {
  const id = field<string>(action, "npcWalkTo");
  const position = field<GameVec3 | null>(action, "position");
  const sceneId = field<string | undefined>(action, "sceneId");
  if (position === null) ctx.env.npcMotion?.release(sceneId ?? getSceneState().sceneId, id);
  if (sceneId && position && ctx.env.npcMotion) {
    const operation = ctx.env.npcMotion.walk(sceneId, id, position, field<GameVec3 | undefined>(action, "from"), field<number | undefined>(action, "speed"),
      field<NpcFacing | undefined>(action, "facing"));
    if (field<boolean>(action, "wait")) return ctx.wait((resolve) => { void operation.done.then(resolve); return operation.cancel; });
    return;
  }
  const seq = getSceneAnimationState().walkNpc(id, position);
  if (!field<boolean | undefined>(action, "wait") || position === null || ctx.env.instantWalk) return;
  return ctx.wait((resolve) => {
    const isDone = () => {
      const walk = getSceneAnimationState().walks[id];
      return !walk || walk.seq !== seq || walk.done;
    };
    if (isDone()) {
      resolve();
      return noop;
    }
    return useSceneAnimationStore.subscribe(() => {
      if (isDone()) resolve();
    });
  });
}

/** face: writes the facing down in `sceneAnimationStore`; the renderer turns the player. It does not wait. */
function faceExecutor(action: Action): void {
  getSceneAnimationState().facePlayer(field<NpcFacing>(action, "face"));
}

/** Waits for the curtain to reach `phase`. */
const curtainAt = (ctx: ActionContext, phase: CurtainStoreState["phase"]) => ctx.wait((resolve) => {
  if (getCurtainState().phase === phase) { resolve(); return noop; }
  return useCurtainStore.subscribe((s) => { if (s.phase === phase) resolve(); });
});
function coverExecutor(action: Action, ctx: ActionContext): Promise<void> {
  getCurtainState().close(field<SceneTransitionKind>(action, "cover"), field<number | undefined>(action, "ms"), ctx.isCancelled);
  return curtainAt(ctx, "closed");
}
function uncoverExecutor(_action: Action, ctx: ActionContext): Promise<void> {
  getCurtainState().open();
  return curtainAt(ctx, "open");
}

async function loopExecutor(action: Action, ctx: ActionContext): Promise<void> {
  const label = field<string | undefined>(action, "label");
  const condition = field<Condition | undefined>(action, "while");
  for (;;) {
    const started = ctx.env.clock.now();
    await ctx.runInline(field<Script>(action, "loop"));
    ctx.env.enter?.();
    if (ctx.isCancelled()) return;
    const { jump } = ctx;
    if (jump) {
      if (jump.to !== true && jump.to !== label) return; // It belongs to an outer loop.
      ctx.jump = null;
      if (!jump.again) return;
    } else if (condition !== undefined && !evaluateCondition(condition, getConditionContext())) return;
    // Without a wait in between, a loop would hang the thread.
    if (ctx.env.clock.now() === started) await ctx.wait((resolve) => ctx.env.clock.setTimeout(resolve, 16));
    if (ctx.isCancelled()) return;
  }
}

/** Default executors, by action key. */
export function createDefaultExecutors(): Map<string, ActionExecutor> {
  return new Map<string, ActionExecutor>([
    ["branch", (action, ctx) => {
      const branches = field<Branch[]>(action, "branch");
      const script = pickBranch(branches, getConditionContext());
      const slot = ctx.resumeSlot() ?? branches.findIndex((b) => b.do === script);
      return ctx.runInline(branches[slot]?.do ?? [], slot);
    }],
    ["waitForFlag", (action, ctx) => ctx.wait((resolve) => {
      const name = field<string>(action, "waitForFlag");
      const ready = () => evaluateCondition({ flag: name, equals: field(action, "equals") ?? true }, getConditionContext());
      if (ready()) { resolve(); return noop; }
      return ctx.env.on("state:flagChanged", () => { if (ready()) resolve(); });
    })],
    ["waitUntil", (action, ctx) => ctx.wait((resolve) => {
      const check = () => { if (evaluateCondition(field<Condition>(action, "waitUntil"), getConditionContext())) resolve(); };
      const offs = (["state:flagChanged", "scene:changed", "item:pickedUp", "item:removed"] as const).map((type) => ctx.env.on(type, check));
      check();
      return () => offs.forEach((off) => off());
    })],
    ["addFlag", (action, ctx) => {
      const name = field<string>(action, "addFlag");
      const now = getWorldState().flags[name];
      ctx.env.execute({ type: "state:setFlag", name, value: (typeof now === "number" ? now : 0) + field<number>(action, "by") });
    }],
    ["setRandom", (action, ctx) => ctx.env.execute({ type: "state:setFlag", name: field<string>(action, "setRandom"),
      value: Math.floor((ctx.env.random ?? chance)() * (field<number>(action, "max") + 1)) })],
    ["loop", loopExecutor],
    ["leave", (action, ctx) => { ctx.jump = { to: field<string | true>(action, "leave"), again: field<boolean | undefined>(action, "again") === true }; }],
    ["say", sayExecutor],
    ["walkTo", walkToExecutor],
    ["placePlayer", (action, ctx) => ctx.env.execute({ type: "player:place", position: field<GameVec3>(action, "placePlayer") })],
    ["playAs", (action, ctx) => ctx.env.execute({ type: "player:switch", playerId: field<string>(action, "playAs") })],
    ["giveItem", giveItemExecutor],
    ["removeItem", removeItemExecutor],
    ["call", callExecutor],
    ["startDialogue", startDialogueFallback],
    ["focus", focusExecutor],
    ["lookAt", lookExecutor],
    ["lookBack", lookExecutor],
    ["animate", animateExecutor],
    ["npcWalkTo", npcWalkToExecutor],
    ["face", faceExecutor],
    ["cover", coverExecutor],
    ["uncover", uncoverExecutor],
    [
      "setFlag",
      (a, ctx) =>
        ctx.env.execute({
          type: "state:setFlag",
          name: field<string>(a, "setFlag"),
          value: field<boolean | number | string | undefined>(a, "value") ?? true,
        }),
    ],
    [
      "changeScene",
      (a, ctx) => {
        const { transition, ms, ...plain } = a as Extract<Action, { changeScene: string }>;
        if (transition) return ctx.runInline([{ cover: transition, ...(ms === undefined ? {} : { ms }) }, plain, { uncover: true }]);
        const spawnPosition = field<GameVec3 | undefined>(a, "spawnPosition");
        ctx.env.execute({
          type: "scene:set",
          sceneId: field<string>(a, "changeScene"),
          ...(spawnPosition ? { spawnPosition } : {}),
        });
      },
    ],
    ["placeItem", (a) => usePlacedItemsStateStore.getState().addItem(field(a, "placeItem"))],
    [
      "removePlacedItem",
      (a) => usePlacedItemsStateStore.getState().removeItem(field<string>(a, "removePlacedItem")),
    ],
    [
      "wait",
      (a, ctx) => {
        const ms = field<number>(a, "wait");
        const delay = typeof ms === "number" && Number.isFinite(ms) && ms > 0 ? ms : 0;
        return ctx.wait((resolve) => ctx.env.clock.setTimeout(resolve, delay));
      },
    ],
    [
      "playSfx",
      (a, ctx) => ctx.env.execute({ type: "audio:playSfx", soundUrl: field<string>(a, "playSfx") }),
    ],
    ["lockInput", (a, ctx) => ctx.setInputLock(field<boolean>(a, "lockInput") === true)],
    [
      "emit",
      (a, ctx) => {
        const payload = field<unknown>(a, "payload");
        ctx.env.emit({
          type: "custom",
          name: field<string>(a, "emit"),
          ...(payload !== undefined ? { payload } : {}),
        });
      },
    ],
  ]);
}

/** Applies the lock to the store and emits the event only if it changes. */
export function applyInputLock(env: SequencerEnv, locked: boolean): void {
  const lock = getInputLockState();
  if (lock.inputLocked === locked) return;
  lock.setInputLocked(locked);
  env.emit({ type: "input:lockChanged", locked });
}

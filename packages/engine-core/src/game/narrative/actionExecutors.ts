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
import { getCurtainState, useCurtainStore, type CurtainStoreState, type SceneTransitionKind } from "../state/curtainStore";
import { getSceneAnimationState, useSceneAnimationStore } from "../state/sceneAnimationStore";
import type { FocusRadii, GameVec3, NpcFacing } from "../types";
import type { Action, Script } from "./actions";
import type { NpcMotionController } from "./npcMotion";
import { getConditionContext, evaluateCondition, type Condition } from "./conditions";
import { pickBranch } from "./branches";
import type { Branch } from "./actions";

/** Lo que el secuenciador necesita del runtime (todo inyectado: sin acoplarse a el). */
export interface SequencerEnv {
  execute(cmd: GameCommand): void;
  emit(event: GameEvent): void;
  on<T extends GameEventType>(type: T, handler: GameEventHandler<T>): () => void;
  clock: ClockPort;
  instantWalk: boolean;
  getItem(id: string): { name: string; spriteUrl: string } | undefined;
  getHandler(name: string): ScriptHandler | undefined;
  npcMotion?: NpcMotionController;
  /** Vuelve al ámbito de este juego: tras un `await` puede haber corrido otro. */
  enter?: () => void;
  /** Azar de `setRandom`, en [0, 1); por defecto `Math.random`. */
  random?: () => number;
}

/** Contexto de la accion en curso. Todo lo que espere debe pasar por `wait`. */
export interface ActionContext {
  env: SequencerEnv;
  /** true si el guion fue cancelado: tras cualquier espera, comprobarlo antes de actuar. */
  isCancelled(): boolean;
  /**
   * Espera hasta que `arm` llame a su `resolve`. `arm` devuelve la limpieza
   * (quitar suscripcion / temporizador), que se ejecuta al resolver o al cancelar.
   */
  wait(arm: (resolve: () => void) => () => void): Promise<void>;
  /** Fija el bloqueo de entrada; emite `input:lockChanged` solo si cambia. */
  setInputLock(locked: boolean): void;
  /**
   * Ejecuta un sub-guion "en linea": mismo bucle y misma cancelacion que el guion en
   * curso, sin `script:started`/`finished` ni tocar la cola. Se resuelve al terminar
   * las acciones o al cancelarse el guion. Seguro de llamar desde un ejecutor. `slot`
   * distingue a cual de los sub-guiones de la accion pertenece (la rama elegida).
   */
  runInline(script: Script, slot?: number): Promise<void>;
  /** Al reanudar un guion guardado, la rama en la que estaba la accion en curso; `undefined` si se ejecuta de cero. */
  resumeSlot(): number | undefined;
  /** Salto pendiente de `leave`: las acciones siguientes se saltan hasta que un `loop` lo recoja. */
  jump: { to: string | true; again: boolean } | null;
}

/**
 * Ejecutor de una accion. Se registra por clave (`say`, `walkTo`...) con
 * `Sequencer.registerExecutor`; el bucle del secuenciador no sabe nada de cada accion.
 */
export type ActionExecutor = (action: Action, ctx: ActionContext) => void | Promise<void>;

const noop = () => {};

function field<T>(action: Action, key: string): T {
  return (action as unknown as Record<string, unknown>)[key] as T;
}

function sayExecutor(action: Action, ctx: ActionContext): Promise<void> {
  const speaker = field<string | undefined>(action, "speaker"), voice = field<string | undefined>(action, "voice"), ms = field<number | undefined>(action, "ms");
  return ctx.wait((resolve) => {
    // Suscribir antes de despachar: el cierre podria ser sincrono.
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
 * walkTo: despacha `player:walkTo` y espera `player:walkCompleted` o `player:walkAborted`.
 * Si se aborta (p. ej. destino inalcanzable) la accion termina y el guion CONTINUA.
 * Si sustituye a otro paseo en curso, el aviso de aquel llega despues (lo da el renderer) y no cuenta.
 * Con `instantWalk` el propio secuenciador coloca al jugador y emite `walkCompleted`.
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
    ctx.env.execute({ type: "player:walkTo", position, ...(field<boolean | undefined>(action, "through") ? { through: true } : {}), ...(field<boolean | undefined>(action, "straight") ? { straight: true } : {}) });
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
    console.warn(`[sequencer] giveItem: item no registrado: ${itemId}`);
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
    console.warn(`[sequencer] removeItem: el inventario no tiene: ${itemId}`);
    return;
  }
  inv.removeOne(index);
  ctx.env.emit({ type: "item:removed", itemId });
}

async function callExecutor(action: Action, ctx: ActionContext): Promise<void> {
  const name = field<string>(action, "call");
  const handler = ctx.env.getHandler(name);
  if (!handler) {
    console.warn(`[sequencer] call: sin manejador registrado: ${name}`);
    return;
  }
  let result: void | Promise<void>;
  try {
    result = handler(field<unknown>(action, "args"));
  } catch (error) {
    console.error(`[sequencer] call: el manejador "${name}" lanzo:`, error);
    return;
  }
  if (result && typeof (result as Promise<void>).then === "function") {
    const pending = result as Promise<void>;
    await ctx.wait((resolve) => {
      pending.then(
        () => resolve(),
        (error) => {
          console.error(`[sequencer] call: el manejador "${name}" rechazo:`, error);
          resolve();
        },
      );
      return noop;
    });
  }
}

/**
 * focus: anima el foco por capas desde el vigente hasta los radios pedidos (los que falten no
 * cambian) en `ms`, y espera a que termine. La animacion vale para la escena actual.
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

/** startDialogue: la tarea 07 lo sustituye con `registerExecutor("startDialogue", ...)`. */
function startDialogueFallback(action: Action): void {
  console.warn(
    `[sequencer] startDialogue: no hay ejecutor de dialogos registrado: ${field<string>(action, "startDialogue")}`,
  );
}

/**
 * animate: anota la petición en `sceneAnimationStore`; con `wait`, espera a que el renderer la marque como
 * terminada. Sin renderer (partidas de prueba, `instantWalk`) no hay quien la reproduzca: termina al momento.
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
      // Terminada, o sustituida por otra petición del mismo objetivo.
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
 * npcWalkTo: anota el destino en `sceneAnimationStore`; con `wait`, espera a que el renderer lo marque llegado.
 * Sin renderer (`instantWalk`) o con null (volver a seguir) no hay espera.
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

/** face: anota la orientación en `sceneAnimationStore`; el renderer gira al jugador. No espera. */
function faceExecutor(action: Action): void {
  getSceneAnimationState().facePlayer(field<NpcFacing>(action, "face"));
}

/** Espera a que el telón llegue a `phase`. */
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
      if (jump.to !== true && jump.to !== label) return; // Es de un bucle de fuera.
      ctx.jump = null;
      if (!jump.again) return;
    } else if (condition !== undefined && !evaluateCondition(condition, getConditionContext())) return;
    // Sin una espera por medio, un bucle dejaria colgado el hilo.
    if (ctx.env.clock.now() === started) await ctx.wait((resolve) => ctx.env.clock.setTimeout(resolve, 16));
    if (ctx.isCancelled()) return;
  }
}

/** Ejecutores por defecto, por clave de accion. */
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
      value: Math.floor((ctx.env.random ?? Math.random)() * (field<number>(action, "max") + 1)) })],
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

/** Aplica el bloqueo al store y emite el evento solo si cambia. */
export function applyInputLock(env: SequencerEnv, locked: boolean): void {
  const lock = getInputLockState();
  if (lock.inputLocked === locked) return;
  lock.setInputLocked(locked);
  env.emit({ type: "input:lockChanged", locked });
}

import type { ScriptHandler } from "../runtime/types";
import type { Action, Script, ScriptRun } from "./actions";
import { getCameraLookState } from "../state/cameraLookStore";
import {
  LOOK_MS,
  applyInputLock,
  createDefaultExecutors,
  type ActionContext,
  type ActionExecutor,
  type SequencerEnv,
} from "./actionExecutors";

type Result = "finished" | "cancelled";
export interface ScriptOptions { interrupt?: boolean; lane?: string; /** Resume from a stored `position()`. */ from?: number[] }

interface Entry {
  id: number;
  lane: string;
  script: Script;
  started: boolean;
  settled: boolean;
  cancelled: boolean;
  /** Pairs [sub-script, index] from the root to the current action. */
  path: number[];
  /** What is left to go of the stored path. */
  resuming: number[];
  /** Paused: what to call to go on. */
  paused: { waiting: Set<() => void> } | null;
  /** true if this script left the input locked. */
  lockedByMe: boolean;
  /** The last order this script has given the camera, if it has not let go of it. */
  look: number | null;
  /** Pending waits of the current action; cancelling resolves them and cleans up. */
  aborts: Set<() => void>;
  resolve: (result: Result) => void;
}

export type SequencerEnvInput = Omit<SequencerEnv, "getHandler">;

export interface Sequencer {
  /** Runs a script: one at a time, the rest in a FIFO queue. */
  run(script: Script, opts?: ScriptOptions): ScriptRun;
  /** Cancels the current script and empties the queue. */
  cancelAll(lane?: string): void;
  /** Extension point: registers (or replaces) the executor of an action key. Returns the function that puts the previous one back. */
  registerExecutor(key: string, executor: ActionExecutor): () => void;
  /** Handlers of the action `call`. Returns the function that removes it. */
  registerHandler(name: string, fn: ScriptHandler): () => void;
  /** Cancels everything and takes no more scripts. */
  dispose(): void;
}

export function createSequencer(input: SequencerEnvInput): Sequencer {
  const handlers = new Map<string, ScriptHandler>();
  const executors = createDefaultExecutors();
  const env: SequencerEnv = { ...input, getHandler: (name) => handlers.get(name) };
  const queue: Entry[] = [];
  const warnedShapes = new Set<string>();
  const current = new Map<string, Entry>();
  let nextId = 1;
  let disposed = false;

  function settle(entry: Entry, result: Result): void {
    if (entry.settled) return;
    entry.settled = true;
    if (result === "cancelled") {
      entry.cancelled = true;
      for (const abort of [...entry.aborts]) abort();
    }
    if (entry.lockedByMe) {
      entry.lockedByMe = false;
      applyInputLock(env, [...current.values()].some((other) => other !== entry && other.lockedByMe));
    }
    // The camera goes back to whoever it was following, unless another script has it by now.
    const { look, order } = getCameraLookState();
    if (entry.look !== null && look?.id === entry.look) order({ sceneId: look.sceneId, at: null, ms: LOOK_MS });
    entry.look = null;
    if (current.get(entry.lane) === entry) current.delete(entry.lane);
    if (entry.started) env.emit({ type: "script:finished", id: entry.id, result, ...(entry.lane ? { lane: entry.lane } : {}) });
    entry.resolve(result);
    pump();
  }

  function makeContext(entry: Entry): ActionContext {
    const ctx: ActionContext = {
      env,
      jump: null,
      isCancelled: () => entry.cancelled,
      setInputLock: (locked) => {
        if (entry.cancelled) return;
        entry.lockedByMe = locked;
        applyInputLock(env, [...current.values()].some((other) => other.lockedByMe));
      },
      holdCamera: (look) => { entry.look = look; },
      wait: (arm) =>
        new Promise<void>((resolve) => {
          if (entry.cancelled) return resolve();
          let done = false;
          let cleanup: (() => void) | null = null;
          const finish = () => {
            if (done) return;
            done = true;
            entry.aborts.delete(finish);
            cleanup?.();
            resolve();
          };
          entry.aborts.add(finish);
          cleanup = arm(finish);
          if (done) cleanup();
        }),
      resumeSlot: () => entry.resuming[0],
      runInline: async (script, slot = 0) => {
        const list = Array.isArray(script) ? script : [];
        const depth = entry.path.length;
        const [, first = 0] = entry.resuming.splice(0, 2);
        for (let index = first; index < list.length; index++) {
          const action = list[index]!;
          entry.path.length = depth;
          entry.path.push(slot, index);
          if (entry.cancelled) return;
          if (ctx.jump) break;
          while (entry.paused && !entry.cancelled) {
            const { waiting } = entry.paused;
            await ctx.wait((resolve) => { waiting.add(resolve); return () => waiting.delete(resolve); });
            env.enter?.();
          }
          if (entry.cancelled) return;
          await runAction(action, ctx);
          env.enter?.();
        }
        entry.path.length = depth;
      },
    };
    return ctx;
  }

  async function runAction(action: Action, ctx: ActionContext): Promise<void> {
    const shape =
      action !== null && typeof action === "object"
        ? Object.keys(action).find((k) => executors.has(k))
        : undefined;
    if (shape === undefined) {
      const label =
        action !== null && typeof action === "object" ? Object.keys(action).sort().join(",") : String(action);
      if (!warnedShapes.has(label)) {
        warnedShapes.add(label);
        console.warn("[sequencer] Action with an unknown shape, skipped:", action);
      }
      return;
    }
    try {
      await executors.get(shape)!(action, ctx);
    } catch (error) {
      console.error(`[sequencer] the action "${shape}" failed, the script goes on:`, error);
    }
  }

  async function loop(entry: Entry): Promise<void> {
    const ctx = makeContext(entry);
    await ctx.runInline(entry.script);
    env.enter?.();
    if (entry.cancelled) return;
    settle(entry, "finished");
  }

  function pump(): void {
    if (disposed) return;
    for (const next of [...queue]) {
      if (current.has(next.lane)) continue;
      queue.splice(queue.indexOf(next), 1);
      current.set(next.lane, next);
      next.started = true;
      env.emit({ type: "script:started", id: next.id, ...(next.lane ? { lane: next.lane } : {}) });
      void loop(next);
    }
  }

  function cancelAll(lane?: string): void {
    const pending = queue.filter((entry) => lane === undefined || entry.lane === lane);
    for (const entry of pending) queue.splice(queue.indexOf(entry), 1);
    const active = [...current.values()].filter((entry) => lane === undefined || entry.lane === lane);
    for (const entry of pending) settle(entry, "cancelled");
    for (const entry of active) settle(entry, "cancelled");
  }

  function run(script: Script, opts?: ScriptOptions): ScriptRun {
    if (disposed) return { done: Promise.resolve("cancelled"), cancel: () => {}, pause: () => {}, resume: () => {}, position: () => null };
    let resolve!: (r: Result) => void;
    const done = new Promise<Result>((r) => (resolve = r));
    const entry: Entry = {
      id: nextId++,
      lane: opts?.lane ?? "",
      script,
      started: false,
      settled: false,
      cancelled: false,
      paused: null,
      path: [],
      resuming: [...(opts?.from ?? [])],
      lockedByMe: false,
      look: null,
      aborts: new Set(),
      resolve,
    };
    // Interrupt before queueing: the new one must not cancel itself.
    if (opts?.interrupt) cancelAll(opts.lane ?? "");
    queue.push(entry);
    pump();
    return {
      done,
      cancel: () => {
        const i = queue.indexOf(entry);
        if (i >= 0) queue.splice(i, 1);
        settle(entry, "cancelled");
      },
      position: () => (entry.started && !entry.settled ? [...entry.path] : null),
      pause: () => { entry.paused ??= { waiting: new Set() }; },
      resume: () => {
        const waiting = [...(entry.paused?.waiting ?? [])];
        entry.paused = null;
        waiting.forEach((resume) => resume());
      },
    };
  }

  return {
    run,
    cancelAll,
    registerExecutor(key, executor) {
      const previous = executors.get(key);
      executors.set(key, executor);
      return () => {
        if (executors.get(key) !== executor) return;
        if (previous) executors.set(key, previous);
        else executors.delete(key);
      };
    },
    registerHandler(name, fn) {
      handlers.set(name, fn);
      return () => {
        if (handlers.get(name) === fn) handlers.delete(name);
      };
    },
    dispose() {
      disposed = true;
      cancelAll();
      handlers.clear();
    },
  };
}

import type { GameEvent } from "../events/types";
import { getDialogueState } from "./dialogueStore";
import { getInputLockState } from "./inputLockStore";

/** What it needs from a runtime. */
export interface SaveGuardRuntime {
  on<T extends GameEvent["type"]>(type: T, handler: (event: Extract<GameEvent, { type: T }>) => void): () => void;
}
export interface SaveGuard {
  /** Saving now would not leave the game halfway through something. */
  ready(): boolean;
  dispose(): void;
}

/**
 * Watches when the game can be saved. A saved game does not keep the script under way, so it would limp if saved in the middle of a scene, of a
 * conversation or with the input locked. Scripts with a queue of their own (`lane`: background rounds) do not count: their game builds them again.
 * `blocked` adds what only the game knows (an open terminal, a lost game).
 */
export function createSaveGuard(runtime: SaveGuardRuntime, blocked: () => boolean = () => false): SaveGuard {
  const scripts = new Set<number>();
  const offs = [
    runtime.on("script:started", ({ id, lane }) => { if (!lane) scripts.add(id); }),
    runtime.on("script:finished", ({ id }) => { scripts.delete(id); }),
  ];
  return {
    ready: () => scripts.size === 0 && !getInputLockState().inputLocked && !getDialogueState().activeDialogueId && !blocked(),
    dispose: () => offs.forEach((off) => off()),
  };
}

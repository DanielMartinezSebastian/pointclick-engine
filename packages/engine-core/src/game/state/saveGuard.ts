import type { GameEvent } from "../events/types";
import { getDialogueState } from "./dialogueStore";
import { getInputLockState } from "./inputLockStore";

/** Lo que necesita de un runtime. */
export interface SaveGuardRuntime {
  on<T extends GameEvent["type"]>(type: T, handler: (event: Extract<GameEvent, { type: T }>) => void): () => void;
}
export interface SaveGuard {
  /** Se puede guardar ahora sin dejar la partida a medias. */
  ready(): boolean;
  dispose(): void;
}

/**
 * Vigila cuándo se puede guardar. Una partida no conserva el guion en curso, así que a mitad de una escena, de una
 * conversación o con la entrada bloqueada quedaría coja. Los guiones con cola propia (`lane`: rutinas de fondo) no
 * cuentan: su juego las reconstruye. `blocked` añade lo que solo sabe el juego (un terminal abierto, una partida perdida).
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

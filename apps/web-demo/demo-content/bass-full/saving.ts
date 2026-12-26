// Cuándo se puede guardar: las rutinas de los personajes se apuntan y se retoman, pero el guion principal (el de Foster)
// no. A mitad de una escena, de una conversación, de un terminal o mirando por una rejilla, la partida quedaría coja.
import { getDialogueState, getInputLockState, getWorldState, type GameRuntime } from "@pointclick-engine/engine-core";
import { lincTerminal } from "./sky/terminal";

export function watchSaving(runtime: GameRuntime): { ready: () => boolean; dispose: () => void } {
  const scripts = new Set<number>();
  const offs = [
    runtime.on("script:started", ({ id, lane }) => { if (!lane) scripts.add(id); }),
    runtime.on("script:finished", ({ id }) => { scripts.delete(id); }),
  ];
  return {
    ready: () => !scripts.size && !getInputLockState().inputLocked && !getDialogueState().activeDialogueId && !lincTerminal.get().open && !lincTerminal.get().back && !getWorldState().flags["opening.failed"],
    dispose: () => offs.forEach((off) => off()),
  };
}

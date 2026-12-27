// Cuándo se puede guardar: las rutinas de los personajes se apuntan y se retoman, pero en un terminal o mirando por una
// rejilla la partida quedaría coja.
import { createSaveGuard, getWorldState, type GameRuntime } from "@pointclick-engine/engine-core";
import { lincTerminal } from "./sky/terminal";

export const watchSaving = (runtime: GameRuntime) => createSaveGuard(runtime, () => lincTerminal.get().open || Boolean(lincTerminal.get().back) || Boolean(getWorldState().flags["opening.failed"]));

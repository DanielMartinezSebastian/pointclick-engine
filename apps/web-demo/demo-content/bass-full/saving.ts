// When the game can be saved: the characters' routines are written down and taken up again, but at a terminal or looking through a grille the saved
// game would limp.
import { createSaveGuard, getWorldState, type GameRuntime } from "@pointclick-engine/engine-core";
import { lincTerminal } from "./sky/terminal";

export const watchSaving = (runtime: GameRuntime) => createSaveGuard(runtime, () => lincTerminal.get().open || Boolean(lincTerminal.get().back) || Boolean(getWorldState().flags["opening.failed"]));

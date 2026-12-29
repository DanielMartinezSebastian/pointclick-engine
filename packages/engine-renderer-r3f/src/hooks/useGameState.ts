import { useSceneStore, type GameState } from "@pointclick-engine/engine-core";
import { toGameState } from "@pointclick-engine/engine-core/advanced";

/** Selects state of the game from the public API. */
export function useGameState<T>(selector: (state: GameState) => T): T {
  return useSceneStore((state) => selector(toGameState(state)));
}

import { useSceneStore, type GameState } from "@pointclick-engine/engine-core";
import { toGameState } from "@pointclick-engine/engine-core/advanced";

/** Hook para seleccionar estado de juego desde la API pública. */
export function useGameState<T>(selector: (state: GameState) => T): T {
  return useSceneStore((state) => selector(toGameState(state)));
}

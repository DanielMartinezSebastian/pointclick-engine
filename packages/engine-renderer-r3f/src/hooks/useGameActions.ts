import { useShallow } from "zustand/react/shallow";
import { useSceneStore, type GameActions } from "@pointclick-engine/engine-core";
import { toGameActions } from "@pointclick-engine/engine-core/advanced";

/** Hook para obtener acciones públicas con referencia estable. */
export function useGameActions(): GameActions {
  return useSceneStore(useShallow((state) => toGameActions(state)));
}

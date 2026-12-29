import { useShallow } from "zustand/react/shallow";
import { useSceneStore, type GameActions } from "@pointclick-engine/engine-core";
import { toGameActions } from "@pointclick-engine/engine-core/advanced";

/** The public actions, with a stable reference. */
export function useGameActions(): GameActions {
  return useSceneStore(useShallow((state) => toGameActions(state)));
}

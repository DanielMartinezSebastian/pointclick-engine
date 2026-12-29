import { enterGame, setStoreHook } from "@pointclick-engine/engine-core/advanced";
import { useStore } from "zustand";

import { useGameScope } from "./game";

// The stores of the core do not know React: here they are tied so that they can be used as hooks. Each component reads those of its game, and
// whatever it reads while rendering without hooks (`getSceneState()`) is its game's too.
setStoreHook((store, selector) => {
  const scope = useGameScope();
  enterGame(scope);
  return useStore(store.in(scope), selector);
});

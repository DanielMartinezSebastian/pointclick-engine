import { enterGame, setStoreHook } from "@pointclick-engine/engine-core/advanced";
import { useStore } from "zustand";

import { useGameScope } from "./game";

// Los stores del core no conocen React: aquí se enlazan para poder usarlos como hooks. Cada componente lee los de su juego, y lo que lea al
// pintarse sin hooks (`getSceneState()`) es también del suyo.
setStoreHook((store, selector) => {
  const scope = useGameScope();
  enterGame(scope);
  return useStore(store.in(scope), selector);
});

import { setStoreHook } from "@pointclick-engine/engine-core";
import { useStore } from "zustand";

// Los stores del core no conocen React: aquí se enlazan para poder usarlos como hooks.
setStoreHook(useStore);

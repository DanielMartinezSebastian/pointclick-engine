import { createStore as createVanilla, type StateCreator, type StoreApi } from "zustand/vanilla";

/** Un store que además se puede llamar como hook con un selector (`useSceneStore((s) => s.sceneId)`). */
export type BoundStore<T> = { (): T; <U>(selector: (state: T) => U): U } & StoreApi<T>;

/** Lee un store desde un componente y lo vuelve a pintar al cambiar: `useStore` de zustand cumple esta firma. */
export type StoreHook = <T, U>(store: StoreApi<T>, selector: (state: T) => U) => U;

let hook: StoreHook | null = null;

/** Conecta los stores con la librería de vistas. El renderer R3F lo hace al importarse; el core no depende de React. */
export function setStoreHook(next: StoreHook | null): void {
  hook = next;
}

export function create<T>(initializer: StateCreator<T>): BoundStore<T> {
  const store = createVanilla<T>(initializer);
  const useBound = (selector: (state: T) => unknown = (state) => state) => {
    if (!hook) throw new Error("[engine-core] los stores solo se usan como hook con un renderer: importa engine-renderer-r3f o llama a setStoreHook(useStore)");
    return hook(store, selector);
  };
  return Object.assign(useBound, store) as BoundStore<T>;
}

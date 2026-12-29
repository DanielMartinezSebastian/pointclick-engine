import { createStore as createVanilla, type StateCreator, type StoreApi } from "zustand/vanilla";

import { scoped, type GameScope } from "../runtime/gameScope";

/** Un store que además se puede llamar como hook con un selector (`useSceneStore((s) => s.sceneId)`). */
export type BoundStore<T> = { (): T; <U>(selector: (state: T) => U): U; /** El de un juego concreto; sin decirlo, el del que está en curso. */ in(scope: GameScope): StoreApi<T> } & StoreApi<T>;

/** Lee un store desde un componente y lo vuelve a pintar al cambiar: `useStore` de zustand cumple esta firma. */
export type StoreHook = <T, U>(store: BoundStore<T>, selector: (state: T) => U) => U;

let hook: StoreHook | null = null;

/** Conecta los stores con la librería de vistas. El renderer R3F lo hace al importarse; el core no depende de React. */
export function setStoreHook(next: StoreHook | null): void {
  hook = next;
}

export function create<T>(initializer: StateCreator<T>): BoundStore<T> {
  const stores = scoped(() => createVanilla<T>(initializer));
  const api = {
    getState: () => stores.get().getState(),
    getInitialState: () => stores.get().getInitialState(),
    setState: ((...args: Parameters<StoreApi<T>["setState"]>) => stores.get().setState(...args)) as StoreApi<T>["setState"],
    subscribe: (listener: Parameters<StoreApi<T>["subscribe"]>[0]) => stores.get().subscribe(listener),
    in: stores.in,
  };
  const useBound = (selector: (state: T) => unknown = (state) => state) => {
    if (!hook) throw new Error("[engine-core] los stores solo se usan como hook con un renderer: importa engine-renderer-r3f o llama a setStoreHook(useStore)");
    return hook(bound, selector);
  };
  const bound = Object.assign(useBound, api) as BoundStore<T>;
  return bound;
}

import type { KeyValueStoragePort } from "@pointclick-engine/engine-core";

function store(): Storage | null {
  try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; }
}

/** Guardado en `localStorage`. En el servidor o con el almacenamiento bloqueado no falla al leer: no hay nada guardado. */
export const webStorage: Required<KeyValueStoragePort> = {
  getItem: (key) => store()?.getItem(key) ?? null,
  setItem: (key, value) => { store()?.setItem(key, value); },
  removeItem: (key) => { store()?.removeItem(key); },
};

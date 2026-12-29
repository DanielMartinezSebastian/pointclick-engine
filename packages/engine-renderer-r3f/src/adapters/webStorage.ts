import type { KeyValueStoragePort } from "@pointclick-engine/engine-core";

function store(): Storage | null {
  try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; }
}

/** Storage in `localStorage`. On the server, or with storage blocked, reading does not fail: there is nothing stored. */
export const webStorage: Required<KeyValueStoragePort> = {
  getItem: (key) => store()?.getItem(key) ?? null,
  setItem: (key, value) => { store()?.setItem(key, value); },
  removeItem: (key) => { store()?.removeItem(key); },
};

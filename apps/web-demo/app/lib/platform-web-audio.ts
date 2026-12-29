import type { AudioSettingsStore } from "@pointclick-engine/engine-core";
import { bindAudioPersistence as bindTo, WebAudioAdapter } from "@pointclick-engine/engine-renderer-r3f";
import { localStorageAdapter } from "./platform-web";

// The adapter lives in the renderer; here, this demo's.
export { WebAudioAdapter };
export const webAudioAdapter = new WebAudioAdapter();
export const bindAudioPersistence = (store: AudioSettingsStore) => bindTo(store, localStorageAdapter);

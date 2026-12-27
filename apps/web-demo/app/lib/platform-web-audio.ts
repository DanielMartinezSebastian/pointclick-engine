import type { AudioSettingsStore } from "@pointclick-engine/engine-core";
import { bindAudioPersistence as bindTo, WebAudioAdapter } from "@pointclick-engine/engine-renderer-r3f";
import { localStorageAdapter } from "./platform-web";

// El adaptador vive en el renderer; aquí, el de esta demo.
export { WebAudioAdapter };
export const webAudioAdapter = new WebAudioAdapter();
export const bindAudioPersistence = (store: AudioSettingsStore) => bindTo(store, localStorageAdapter);

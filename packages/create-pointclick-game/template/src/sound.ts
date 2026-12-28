// Volumes, and where the voices are.
import { createAudioSettingsStore } from "@pointclick-engine/engine-core";
import { bindAudioPersistence, createSpeechVoice, voiceFiles, WebAudioAdapter, webStorage } from "@pointclick-engine/engine-renderer-r3f";

const volumes = createAudioSettingsStore();
bindAudioPersistence(volumes, webStorage);
export const settings = { volumes, port: new WebAudioAdapter() };

/**
 * One recording per line, named after its key: put `hall.crate.look.mp3` in `public/voices` and add its key here. The line then lasts as
 * long as the recording. Lines without one last as long as it takes to read them.
 */
const RECORDED = new Set<string>([]);
export const voice = createSpeechVoice(volumes, voiceFiles(`${import.meta.env.BASE_URL}voices`, { known: RECORDED }));

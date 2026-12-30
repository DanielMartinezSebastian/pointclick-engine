// What the player can adjust, and where the voices are. Everything is kept in the browser, apart from the saved games.
import { createGameSettings } from "@pointclick-engine/engine-core";
import { LANGUAGES } from "./game/texts";
import { createSpeechVoice, voiceFiles, WebAudioAdapter, webLanguages, webStorage } from "@pointclick-engine/engine-renderer-r3f";

/** Volumes, language and subtitles come with it; `defaults` are yours. The languages are those of `texts.ts`. */
export const settings = createGameSettings(webStorage, {
  key: "my-adventure:settings", languages: LANGUAGES, preferred: webLanguages, defaults: { textScale: 1, eightVerbs: false },
});
export const audioPort = new WebAudioAdapter();

/**
 * One recording per line, named after its key: put `miro.hello.mp3` in `public/voices` and add its key here. The line then lasts as
 * long as the recording. Lines without one last as long as it takes to read them.
 */
const RECORDED = new Set<string>([]);
export const voice = createSpeechVoice(settings.volumes, voiceFiles(`${import.meta.env.BASE_URL}voices`, { known: RECORDED }));

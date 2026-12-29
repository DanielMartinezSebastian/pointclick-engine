// Content of the adventure "No es un bug, es una feature". Everything is data: the headless test `adventure.playthrough.test.ts` solves it, and the
// route `/adventure` mounts it. Content of the adventure, NOT of the engine.
import type { GameContent } from "@pointclick-engine/engine-core";

import { flashlightPlayerLight } from "./flashlight";
import { adventureDialogues } from "./dialogues";
import { adventureItems } from "./items";
import { adventureScenes } from "./scenes";
import { ADVENTURE_DIALOG_KEYS, adventureDictionaries } from "./texts";

export { ADVENTURE_CHARACTERS, GLITCH } from "./characters";
export { ADVENTURE_INITIAL_SCENE_ID, adventureScenes } from "./scenes";
export { adventureItems } from "./items";
export { adventureDialogues } from "./dialogues";
export { ADVENTURE_DIALOG_KEYS, adventureDictionaries } from "./texts";

/** Names of the `call` handlers the host has to register. */
export const ADVENTURE_HANDLERS: ReadonlySet<string> = new Set(["credits"]);

/** Dictionaries by language (`es`, `en`). */
export const ADVENTURE_ES = adventureDictionaries.es;
export const ADVENTURE_EN = adventureDictionaries.en;

/** Scenes, items, dialogues, text keys and handlers, just as `validateContent` takes them. */
export const ADVENTURE_CONTENT: GameContent = {
  scenes: adventureScenes,
  items: adventureItems,
  dialogues: adventureDialogues,
  dialogKeys: ADVENTURE_DIALOG_KEYS,
  handlers: ADVENTURE_HANDLERS,
  playerLight: flashlightPlayerLight,
  // The night and the fog outside, that the owner tries from /lab/exterior.
  externalFlags: new Set(["exterior.night", "exterior.fog"]),
};


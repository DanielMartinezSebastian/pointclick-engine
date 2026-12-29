// The guide of `town`: it reuses David's sprite with another character id. Demo content: NOT part of the engine packages.
import type { CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";

import { DAVID } from "./david";
import { HELIX } from "./helix";

/** Characters of the demo's NPCs by `characterId` (the viewport's `characters` prop). */
export const GUIDE: CharacterDefinition = { ...DAVID, id: "guide" };

export const DEMO_NPC_CHARACTERS: Record<string, CharacterDefinition> = {
  [GUIDE.id]: GUIDE,
  [HELIX.id]: HELIX,
};

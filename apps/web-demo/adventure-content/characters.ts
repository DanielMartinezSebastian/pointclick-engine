// Characters of the NPCs of the adventure by `characterId` (the viewport's `characters` prop).
//
// - `glitch`: David's corrupt copy. A common canvas of 97x257 with the feet aligned and the same scale as David, so it uses his size. It does not
//   walk: its walking clips are the resting one.
// - `imported`: the imported hero "HERO_01" (NPC `helix`). The same canvas as David (97x256, with the health bar and the label on top), so it uses
//   the same size. Without walking clips: it does not walk.
// - `programmer`: WITHOUT a sprite on purpose (only a voice). An NPC with an unregistered `characterId` warns once on the console and paints no
//   sprite, but its bubble is painted: see NpcSprite.tsx.
import { buildFrameUrls, type CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";

const GLITCH_ROOT = "/assets/adventure/sprites/glitch";
const glitchIdle = { frames: [`${GLITCH_ROOT}/glitch_idle.png`], fps: 1, loop: true };

export const GLITCH: CharacterDefinition = {
  id: "glitch",
  clips: { idle: glitchIdle, north: glitchIdle, south: glitchIdle, west: glitchIdle, east: glitchIdle },
  speaking: { frames: buildFrameUrls(GLITCH_ROOT, "glitch_speaking", 4), fps: 6, loop: true },
  size: [1.4, 2.94],
};

const IMPORTED_ROOT = "/assets/adventure/sprites/imported";
const importedIdle = { frames: [`${IMPORTED_ROOT}/imported_idle.png`], fps: 1, loop: true };

export const IMPORTED: CharacterDefinition = {
  id: "imported",
  clips: { idle: importedIdle, north: importedIdle, south: importedIdle, west: importedIdle, east: importedIdle },
  speaking: { frames: buildFrameUrls(IMPORTED_ROOT, "imported_speaking", 4), fps: 6, loop: true },
  size: [1.4, 2.94],
};

export const ADVENTURE_CHARACTERS: Record<string, CharacterDefinition> = {
  [GLITCH.id]: GLITCH,
  [IMPORTED.id]: IMPORTED,
};

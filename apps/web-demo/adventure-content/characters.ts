// Personajes de los NPCs de la aventura por `characterId` (prop `characters` del viewport).
//
// - `glitch`: la copia corrupta de David. Lienzo comun de 97x257 con los pies alineados y la misma
//   escala que David, asi que usa su tamano. No camina: los clips de paseo son el reposo.
// - `imported`: el heroe importado "HERO_01" (NPC `helix`). Mismo lienzo que David (97x256, con la
//   barra de vida y la etiqueta encima), asi que usa el mismo tamano. Sin clips de caminar: no anda.
// - `programmer`: SIN sprite a proposito (solo voz). Un NPC con `characterId` sin registrar avisa
//   una vez por consola y no pinta sprite, pero su bocadillo si se pinta: ver NpcSprite.tsx.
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

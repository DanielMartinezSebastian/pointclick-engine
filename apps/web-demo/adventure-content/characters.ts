// Personajes de los NPCs de la aventura por `characterId` (prop `characters` del viewport).
//
// - `glitch`: la copia de David (mismos nombres de frame que `sprites/david`). Provisional hasta
//   que llegue su arte nuevo.
// - `imported`: el heroe importado "HERO_01" (NPC `helix`). Mismo lienzo que David (97x256, con la
//   barra de vida y la etiqueta encima), asi que usa el mismo tamano. Sin clips de caminar: no anda.
// - `programmer`: SIN sprite a proposito (solo voz). Un NPC con `characterId` sin registrar avisa
//   una vez por consola y no pinta sprite, pero su bocadillo si se pinta: ver NpcSprite.tsx.
import { buildFrameUrls, type CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";

const ROOT = "/assets/sprites/david-glitch";

export const GLITCH: CharacterDefinition = {
  id: "glitch",
  clips: {
    idle: { frames: [`${ROOT}/david_idle.png`], fps: 1, loop: true },
    north: { frames: buildFrameUrls(ROOT, "david-walk-north", 9).reverse(), fps: 16, loop: true },
    south: { frames: buildFrameUrls(ROOT, "david-walk-south", 8, 3), fps: 16, loop: true },
    west: { frames: buildFrameUrls(ROOT, "david-walk-west", 9).reverse(), fps: 16, loop: true, mirror: true },
    east: { frames: buildFrameUrls(ROOT, "david-walk-west", 9).reverse(), fps: 16, loop: true },
  },
  speaking: { frames: buildFrameUrls(ROOT, "david_speaking", 8), fps: 8, loop: true },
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

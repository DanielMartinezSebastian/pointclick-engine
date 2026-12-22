import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import { DAVID } from "./david";

/** Variante optativa; conserva el orden (incluidas las secuencias inversas) y el espejo. */
const withNormals = (clip: CharacterClip): CharacterClip => ({
  ...clip,
  normalFrames: clip.frames.map((url) => url.replace("/david/", "/david-normals/").replace(/\.png$/, "_n.png")),
  normalStrength: 1,
});

export const DAVID_WITH_NORMALS: CharacterDefinition = {
  ...DAVID,
  clips: {
    idle: withNormals(DAVID.clips.idle), north: withNormals(DAVID.clips.north),
    south: withNormals(DAVID.clips.south), west: withNormals(DAVID.clips.west), east: withNormals(DAVID.clips.east),
  },
  speaking: DAVID.speaking ? withNormals(DAVID.speaking) : undefined,
};

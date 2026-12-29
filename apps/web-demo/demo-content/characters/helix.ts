// Helix: NPC of the test scene `sciFiLab`. Art: "8 Directional 2D Point and Click Male Character", by DeMoNiCaTeD (CC-BY-SA 4.0). Frames cut out and
// scaled x4 from the original sheet; see `public/assets/LICENSES-art.md`. Demo content: NOT part of the engine packages.
import {
  buildFrameUrls,
  type CharacterDefinition,
} from "@pointclick-engine/engine-renderer-r3f";

const ROOT = "/assets/sprites/helix";

export const HELIX: CharacterDefinition = {
  id: "helix",
  clips: {
    idle: { frames: [`${ROOT}/helix_idle.png`], fps: 1, loop: true },
    north: { frames: buildFrameUrls(ROOT, "helix-walk-north", 8), fps: 10, loop: true },
    south: { frames: buildFrameUrls(ROOT, "helix-walk-south", 8), fps: 10, loop: true },
    west: { frames: buildFrameUrls(ROOT, "helix-walk-east", 8), fps: 10, loop: true, mirror: true },
    east: { frames: buildFrameUrls(ROOT, "helix-walk-east", 8), fps: 10, loop: true },
  },
  // The sheet has no talking clip: while talking they stay at rest.
  size: [1.4, 2.94],
};

import { collectImageUrls } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { CROUCHED_PLAYER_CHARACTERS, OPENING_CHARACTERS, OPENING_PLAYER_CHARACTERS } from "../bass-opening/visuals";
import { FURNACE_PLAYER_CHARACTERS, MACHINE_CHARACTERS } from "./machineVisuals";
import { SKY_CHARACTERS, SKY_PLAYER_SETS } from "./sky";
import { WORKSHOP_JOBSWORTH, WORKSHOP_PLAYER_CHARACTERS } from "./visuals";
import { BASS_FULL_CONTENT } from "./index";

/** The images each room, each character and each look of Foster's use: that is, those needed at once. */
export function bassImageUsers(): Set<string>[] {
  const players = [OPENING_PLAYER_CHARACTERS, CROUCHED_PLAYER_CHARACTERS, WORKSHOP_PLAYER_CHARACTERS, FURNACE_PLAYER_CHARACTERS, ...Object.values(SKY_PLAYER_SETS)];
  const characters = [OPENING_CHARACTERS, MACHINE_CHARACTERS, SKY_CHARACTERS, ...players].flatMap((all): object[] => Object.values(all));
  return [...new Set([...BASS_FULL_CONTENT.scenes, ...characters, WORKSHOP_JOBSWORTH])].map((user) => collectImageUrls(user));
}

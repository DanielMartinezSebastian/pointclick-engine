import { QUALITY_LIGHT_COUNT } from "@pointclick-engine/engine-renderer-r3f/advanced";
import type { Quality } from "./model";
type Light = { id: string; intensity: number; radius: number };
/** The renderer limits the list by quality, and then closes the gaps of the lights that are off on packing them. */
export function lightSlots(player: Light | undefined, scene: readonly Light[], quality: Quality): string[] {
  return [...(player ? [player] : []), ...scene].slice(0, QUALITY_LIGHT_COUNT[quality]).filter((light) => light.intensity > 0 && light.radius > 0).map((light) => light.id);
}

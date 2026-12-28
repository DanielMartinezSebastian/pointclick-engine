import { QUALITY_LIGHT_COUNT } from "@pointclick-engine/engine-renderer-r3f/advanced";
import type { Quality } from "./model";
type Light = { id: string; intensity: number; radius: number };
/** El renderer limita la lista por calidad y luego compacta las luces apagadas al empaquetar. */
export function lightSlots(player: Light | undefined, scene: readonly Light[], quality: Quality): string[] {
  return [...(player ? [player] : []), ...scene].slice(0, QUALITY_LIGHT_COUNT[quality]).filter((light) => light.intensity > 0 && light.radius > 0).map((light) => light.id);
}

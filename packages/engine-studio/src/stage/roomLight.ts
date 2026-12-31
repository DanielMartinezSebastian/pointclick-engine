// The light of a room on what is put in it: the same sum as for a character. Pure.
import { evaluateCondition, type GameScene, type GameVec3 } from "@pointclick-engine/engine-core";
import { evaluateLight, getConditionContext, lightAffects } from "@pointclick-engine/engine-core/advanced";

/** What each channel is multiplied by at a place of the room; `null`, the room has no light. Lightning does not count: a drawing cannot keep it. */
export function roomLightAt(lighting: GameScene["lighting"], place: GameVec3, context: ReturnType<typeof getConditionContext>): [number, number, number] | null {
  if (!lighting) return null;
  const lights = (lighting.lights ?? []).filter((light) => light.profile !== "storm" && lightAffects(light, "items") && evaluateCondition(light.when, context)), { color, intensity } = evaluateLight(lights, place, lighting.ambient);
  return color.map((channel) => Math.round(channel * intensity * 1000) / 1000) as [number, number, number];
}

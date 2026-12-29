import { scoped } from "@pointclick-engine/engine-core/advanced";
import type { SceneLight } from "@pointclick-engine/engine-core";

// Lights the host moves on every frame (ADR-0022): the headlights of a car in a cinematic. They join those of the scene and the player's in
// `lightsForFrame`, so they light the background, the planes and the sprites, and the planes with shadows cover them like any other. In coordinates
// of the scene.
const runtimeLights = scoped<readonly SceneLight[]>(() => []);

/** Replaces the host's lights (an empty list removes them). Call it with a new array when they change. */
export function setRuntimeLights(lights: readonly SceneLight[]): void {
  runtimeLights.set(lights);
}

export function getRuntimeLights(): readonly SceneLight[] {
  return runtimeLights.get();
}

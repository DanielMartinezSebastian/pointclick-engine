"use client";

import type { RefObject } from "react";
import { Vector3, type IUniform, type Material } from "three";
import { useSceneStore, type GameVec3 } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA, sceneProjection, toneAt } from "@pointclick-engine/engine-core/advanced";
import { useFrame } from "../game";

const DECLARATIONS = /* glsl */ `
uniform vec3 uSpriteTone;
vec3 toneToScreen(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 toneToLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
void main() {`;
const FRAGMENT = /* glsl */ `
#include <color_fragment>
if (uSpriteTone != vec3(0.0)) diffuseColor.rgb = toneToLinear(clamp(toneToScreen(diffuseColor.rgb) + uSpriteTone, 0.0, 1.0));
`;

const patched = new WeakMap<Material, IUniform<Vector3>>();

/** Adds `tone` (from -255 to 255 per channel) to the colours of the material as they are seen on the screen. It is patched only if needed. */
export function setSpriteTone(material: Material, tone: readonly [number, number, number] | null | undefined): void {
  let uniform = patched.get(material);
  if (!uniform) {
    if (!tone) return;
    const own: IUniform<Vector3> = (uniform = { value: new Vector3() });
    const previousCompile = material.onBeforeCompile;
    const previousKey = material.customProgramCacheKey();
    material.onBeforeCompile = function (shader, renderer) {
      previousCompile.call(this, shader, renderer);
      shader.uniforms.uSpriteTone = own;
      shader.fragmentShader = shader.fragmentShader.replace("void main() {", DECLARATIONS).replace("#include <color_fragment>", FRAGMENT);
    };
    material.customProgramCacheKey = () => `${previousKey}|pointclick-sprite-tone`;
    material.needsUpdate = true;
    patched.set(material, uniform);
  }
  if (tone) uniform.value.set(tone[0] / 255, tone[1] / 255, tone[2] / 255);
  else uniform.value.set(0, 0, 0);
}

/** No change, but with the material already prepared: so it does not compile again halfway through a walk. */
const NONE = [0, 0, 0] as const;

/** Gives the player the tone of the floor they tread (`pixelArt.playerTones`). */
export function usePlayerTone(meshRef: RefObject<{ material: unknown } | null>, getFeet: () => GameVec3): void {
  useFrame(() => {
    const material = meshRef.current?.material as Material | undefined;
    if (!material) return;
    const { pixelArt } = useSceneStore.getState().scene;
    if (!pixelArt?.playerTones) return setSpriteTone(material, null);
    const [x, y] = sceneProjection({ ...DEFAULT_SCENE_CAMERA, frame: pixelArt.frame }).worldToPixel(getFeet());
    setSpriteTone(material, toneAt(pixelArt.playerTones, x / pixelArt.scale[0], y / pixelArt.scale[1]) ?? NONE);
  });
}

"use client";

import type { RefObject } from "react";
import { Vector2, type IUniform, type Material } from "three";
import { useFrame } from "../game";

import { MAX_BLUR_TAPS, spriteBlurUv } from "./cameraEffects";
import { readFocus, useFocusActive } from "./useCameraFocus";

/** Reads `map` with a disc blur (a golden spiral); with `uSpriteBlur` at 0, the usual reading. */
const BLURRED_MAP_FRAGMENT = /* glsl */ `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  if ( uSpriteBlur.x > 0.0 || uSpriteBlur.y > 0.0 ) {
    vec4 acc = sampledDiffuseColor;
    for ( int i = 0; i < ${MAX_BLUR_TAPS}; i ++ ) {
      float fi = float( i );
      float r = sqrt( ( fi + 0.5 ) / ${MAX_BLUR_TAPS}.0 );
      float a = fi * 2.39996323;
      acc += texture2D( map, vMapUv + vec2( cos( a ), sin( a ) ) * r * uSpriteBlur );
    }
    sampledDiffuseColor = acc / ${MAX_BLUR_TAPS + 1}.0;
  }
  diffuseColor *= sampledDiffuseColor;
#endif
`;

const patched = new WeakMap<Material, IUniform<Vector2>>();

/**
 * Prepares the material of a sprite (`MeshBasicMaterial` or `SpriteMaterial`) to be blurred, and returns its radius uniform (UV). It is patched only
 * once, and only when needed.
 */
export function ensureSpriteBlur(material: Material): IUniform<Vector2> {
  const existing = patched.get(material);
  if (existing) return existing;
  const uniform: IUniform<Vector2> = { value: new Vector2(0, 0) };
  const previousCompile = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    previousCompile.call(this, shader, renderer);
    shader.uniforms.uSpriteBlur = uniform;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec2 uSpriteBlur;\nvoid main() {")
      .replace("#include <map_fragment>", BLURRED_MAP_FRAGMENT);
  };
  material.customProgramCacheKey = () => `${previousKey}|pointclick-sprite-blur`;
  material.needsUpdate = true;
  patched.set(material, uniform);
  return uniform;
}

/** A mesh or a `Sprite`: its geometry (a plane of `width` x `height`, or 1 x 1) and its scale. */
type Blurrable = { material: unknown; scale: { x: number; y: number }; geometry?: unknown };

function planeSize(geometry: unknown): { width: number; height: number } {
  const p = (geometry as { parameters?: { width?: number; height?: number } } | undefined)?.parameters;
  return { width: p?.width ?? 1, height: p?.height ?? 1 };
}

/** Blurs the sprite of `objRef` on every frame with the radius `sprites` of the layered focus. */
export function useSpriteFocusBlur(objRef: RefObject<Blurrable | null>): void {
  const focusActive = useFocusActive();
  useFrame(() => {
    const obj = objRef.current;
    const material = obj?.material as Material | undefined;
    if (!obj || !material) return;
    const radius = focusActive ? readFocus().sprites : 0;
    const uniform = patched.get(material);
    if (radius <= 0) {
      uniform?.value.set(0, 0);
      return;
    }
    const [u, v] = spriteBlurUv(radius, planeSize(obj.geometry), obj.scale);
    (uniform ?? ensureSpriteBlur(material)).value.set(u, v);
  });
}

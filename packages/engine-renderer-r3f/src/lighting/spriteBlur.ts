"use client";

import type { RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector2, type IUniform, type Material } from "three";

import { MAX_BLUR_TAPS, spriteBlurUv } from "./cameraEffects";
import { readFocus, useFocusActive } from "./useCameraFocus";

/** Lectura del `map` con desenfoque de disco (espiral aurea); con `uSpriteBlur` a 0, la de siempre. */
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
 * Prepara el material de un sprite (`MeshBasicMaterial` o `SpriteMaterial`) para desenfocarse y
 * devuelve su uniforme de radio (UV). Solo se parchea una vez, y solo cuando hace falta.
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

/** Malla o `Sprite`: su geometria (plano de `width` x `height`, o 1 x 1) y su escala. */
type Blurrable = { material: unknown; scale: { x: number; y: number }; geometry?: unknown };

function planeSize(geometry: unknown): { width: number; height: number } {
  const p = (geometry as { parameters?: { width?: number; height?: number } } | undefined)?.parameters;
  return { width: p?.width ?? 1, height: p?.height ?? 1 };
}

/** Desenfoca cada frame el sprite de `objRef` con el radio `sprites` del foco por capas. */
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

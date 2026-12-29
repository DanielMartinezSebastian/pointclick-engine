"use client";

import { useMemo, useRef, type RefObject } from "react";
import { AddEquation, Color, CustomBlending, Matrix4, Mesh, OneFactor, Quaternion, ShaderMaterial, Vector2, Vector3, Vector4, ZeroFactor, type MeshBasicMaterial } from "three";
import { type SceneLight } from "@pointclick-engine/engine-core";
import { DEFAULT_SPOT_ANGLE, DEFAULT_SPOT_SOFTNESS } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";
import type { SharedLightingUniforms } from "./lightingMaterial";

/** Occluders of the scene that clip the halo pixel by pixel: their uniforms and which of them cover this light. */
export type HaloSceneOcclusion = { uniforms: SharedLightingUniforms; mask: readonly [number, number, number, number] };

export interface SpriteLightHaloProps {
  /** Source in world coordinates, already filtered and animated by the caller. */
  light: SceneLight | (() => SceneLight | null);
  /** The current color frame and its world transform supply the silhouette. */
  occluder: RefObject<Mesh | null>;
  strength?: number;
  /** World-space radius of the visible glow. */
  radius?: number;
  /** Restrict to sources behind the sprite. Defaults to true. */
  onlyBehind?: boolean;
  /** Multiplies the radius of the halo (the player's flashlight shrinks with them as they move away). 1 by default. */
  radiusScale?: (light: SceneLight) => number;
  /** Whether the silhouette of the sprite covers this light (on by default). The flashlight in the hand, only seen from behind. */
  occludedByActor?: (light: SceneLight) => boolean;
  /** Transmission through scene occluders along the source-to-camera ray. */
  getTransmission?: (light: SceneLight, towardCamera: Vector3) => number;
  /**
   * Pieces of the scene that cast a shadow (those of the background): each pixel of the halo behind an opaque part is covered. With it,
   * `getTransmission` does not apply (it would cover the whole halo by its centre).
   */
  getSceneOcclusion?: (light: SceneLight) => HaloSceneOcclusion | null;
}

/** Direction-only source visibility; distance falloff belongs to scene illumination. */
export function haloConeVisibility(light: SceneLight, towardCamera: Vector3): number {
  if (light.kind !== "spot" || !light.direction) return 1;
  const [x, y, z] = light.direction;
  const length = Math.hypot(x, y, z);
  if (!length) return 1;
  const theta = Math.acos(Math.max(-1, Math.min(1, (x * towardCamera.x + y * towardCamera.y + z * towardCamera.z) / length)));
  const outer = (light.angle ?? DEFAULT_SPOT_ANGLE) / 2;
  const inner = outer * (1 - Math.min(1, Math.max(0, light.softness ?? DEFAULT_SPOT_SOFTNESS)));
  if (inner === outer) return theta <= outer ? 1 : 0;
  const t = Math.min(1, Math.max(0, (theta - outer) / (inner - outer)));
  return t * t * (3 - 2 * t);
}

const VERTEX = /* glsl */ `
varying vec2 vHaloUv;
varying vec3 vHaloWorld;
void main() {
  vHaloUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vHaloWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uAlpha;
// The atlas cell the sprite shows (offset.xy, repeat.zw of its texture): the silhouette is that of the cell.
uniform vec4 uAlphaRect;
uniform mat4 uInverse;
uniform vec4 uPlane;
uniform vec2 uSpriteSize;
uniform vec3 uCameraPosition;
uniform vec3 uTowardCamera;
uniform float uPerspective;
uniform vec3 uColor;
uniform float uStrength;
uniform sampler2D uOccMap0;
uniform sampler2D uOccMap1;
uniform sampler2D uOccMap2;
uniform sampler2D uOccMap3;
uniform vec4 uOccRect[4];
uniform vec4 uOccParams[4];
uniform vec4 uShadowView;
uniform vec3 uShadowCamera;
uniform vec2 uSize;
uniform vec4 uHaloOcc;
uniform float uActorOcclusion;
varying vec2 vHaloUv;
varying vec3 vHaloWorld;
// How much piece k lets the point p of the halo be seen: the ray to the camera crosses its plane (z = floor
// line) if p is behind; the frame of that crossing, with the camera at rest, gives its alpha (as for shadows).
float occluderVisibility(sampler2D map, int k, vec3 p, vec3 ray) {
  vec4 prm = uOccParams[k];
  if (prm.y <= 0.0 || p.z >= prm.x || abs(ray.z) < 0.00001) return 1.0;
  vec3 q = p + ray * ((prm.x - p.z) / ray.z);
  float c = cos(uShadowCamera.z);
  float s = sin(uShadowCamera.z);
  vec2 frame = vec2((q.x - uShadowView.x) / uSize.x + 0.5, 0.5 - ((q.y - uShadowCamera.x) * c + (q.z - uShadowCamera.y) * s) / uSize.y);
  vec4 rect = uOccRect[k];
  vec2 uv = (frame - rect.xy) / rect.zw;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 1.0;
  vec4 texel = texture2D(map, vec2(uv.x, 1.0 - uv.y));
  return 1.0 - prm.y * (prm.w > 0.5 ? texel.r : texel.a);
}
void main() {
  float r = length(vHaloUv - 0.5) * 2.0;
  if (r >= 1.0) discard;
  vec3 ray = uPerspective > 0.5 ? normalize(uCameraPosition - vHaloWorld) : uTowardCamera;
  float denominator = dot(uPlane.xyz, ray);
  float visibility = 1.0;
  if (uActorOcclusion > 0.5 && abs(denominator) > 0.00001) {
    float t = (uPlane.w - dot(uPlane.xyz, vHaloWorld)) / denominator;
    float beforeCamera = uPerspective > 0.5 ? length(uCameraPosition - vHaloWorld) : 1e10;
    if (t > 0.0 && t < beforeCamera) {
      vec3 local = (uInverse * vec4(vHaloWorld + ray * t, 1.0)).xyz;
      vec2 uv = local.xy / uSpriteSize + 0.5;
      if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
        visibility = 1.0 - texture2D(uAlpha, uAlphaRect.xy + uv * uAlphaRect.zw).a;
      }
    }
  }
  if (uHaloOcc.x > 0.5) visibility *= occluderVisibility(uOccMap0, 0, vHaloWorld, ray);
  if (uHaloOcc.y > 0.5) visibility *= occluderVisibility(uOccMap1, 1, vHaloWorld, ray);
  if (uHaloOcc.z > 0.5) visibility *= occluderVisibility(uOccMap2, 2, vHaloWorld, ray);
  if (uHaloOcc.w > 0.5) visibility *= occluderVisibility(uOccMap3, 3, vHaloWorld, ray);
  float glow = exp(-r * r * 5.0) * (1.0 - smoothstep(0.75, 1.0, r));
  float core = exp(-r * r * 750.0) * 1.5;
  gl_FragColor = vec4(uColor * (glow + core) * uStrength * visibility, 0.0);
  #include <colorspace_fragment>
}`;

/** Visible light behind a sprite; the alpha silhouette blocks each glow pixel. */
export function SpriteLightHalo({ light: source, occluder, strength, radius, onlyBehind = true, getTransmission, getSceneOcclusion, occludedByActor, radiusScale }: SpriteLightHaloProps) {
  const mesh = useRef<Mesh>(null);
  const scratch = useMemo(() => ({ center: new Vector3(), normal: new Vector3(), camera: new Vector3(), toward: new Vector3(), source: new Vector3(), delta: new Vector3(), scale: new Vector3(), rotation: new Quaternion(), inverseParent: new Matrix4() }), []);
  const material = useMemo(() => new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
    blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    uniforms: {
      uAlpha: { value: null }, uAlphaRect: { value: new Vector4(0, 0, 1, 1) }, uInverse: { value: new Matrix4() }, uPlane: { value: new Vector4() },
      uSpriteSize: { value: new Vector2(1, 1) }, uCameraPosition: { value: new Vector3() },
      uTowardCamera: { value: new Vector3() }, uPerspective: { value: 0 },
      uColor: { value: new Color() }, uStrength: { value: 0 },
      uOccMap0: { value: null }, uOccMap1: { value: null }, uOccMap2: { value: null }, uOccMap3: { value: null },
      uOccRect: { value: new Float32Array(16) }, uOccParams: { value: new Float32Array(16) },
      uShadowView: { value: new Vector4() }, uShadowCamera: { value: new Vector3() }, uSize: { value: new Vector2(1, 1) },
      uHaloOcc: { value: new Vector4() }, uActorOcclusion: { value: 1 },
    }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
  }), []);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ camera }) => {
    const light = typeof source === "function" ? source() : source;
    const glowStrength = strength ?? light?.halo?.strength ?? 0.55;
    const glowRadius = (radius ?? light?.halo?.radius ?? 1.3) * (light && radiusScale ? radiusScale(light) : 1);
    const halo = mesh.current, actor = occluder.current;
    if (!halo) return;
    const colorMap = (actor?.material as MeshBasicMaterial | undefined)?.map;
    halo.visible = Boolean(light && actor && colorMap && light.intensity > 0 && light.radius > 0 && glowStrength > 0 && glowRadius > 0);
    if (!halo.visible || !actor || !colorMap || !light) return;
    actor.updateWorldMatrix(true, false);
    scratch.center.setFromMatrixPosition(actor.matrixWorld);
    scratch.normal.setFromMatrixColumn(actor.matrixWorld, 2).normalize();
    scratch.source.set(...light.position);
    camera.getWorldPosition(scratch.camera);
    camera.getWorldDirection(scratch.toward).negate();
    const perspective = (camera as typeof camera & { isPerspectiveCamera?: boolean }).isPerspectiveCamera;
    if (perspective) scratch.toward.copy(scratch.camera).sub(scratch.source).normalize();
    if (onlyBehind && scratch.delta.copy(scratch.source).sub(scratch.center).dot(scratch.toward) >= 0) { halo.visible = false; return; }
    const cone = light.halo?.omnidirectional ? 1 : haloConeVisibility(light, scratch.toward);
    if (cone <= 0) { halo.visible = false; return; }

    // Sources are world-space even when the component is mounted below an actor group.
    halo.parent?.updateWorldMatrix(true, false);
    camera.getWorldQuaternion(scratch.rotation);
    halo.matrix.compose(scratch.source, scratch.rotation, scratch.scale.setScalar(glowRadius));
    if (halo.parent) halo.matrix.premultiply(scratch.inverseParent.copy(halo.parent.matrixWorld).invert());
    halo.matrixWorldNeedsUpdate = true;
    halo.renderOrder = actor.renderOrder + 1;
    const u = material.uniforms;
    u.uAlpha.value = colorMap;
    u.uAlphaRect.value.set(colorMap.offset.x, colorMap.offset.y, colorMap.repeat.x, colorMap.repeat.y);
    u.uInverse.value.copy(actor.matrixWorld).invert();
    u.uPlane.value.set(scratch.normal.x, scratch.normal.y, scratch.normal.z, scratch.normal.dot(scratch.center));
    const size = (actor.geometry as { parameters?: { width?: number; height?: number } }).parameters;
    u.uSpriteSize.value.set(size?.width ?? 1, size?.height ?? 1);
    u.uCameraPosition.value.copy(scratch.camera);
    u.uTowardCamera.value.copy(scratch.toward);
    u.uPerspective.value = perspective ? 1 : 0;
    u.uColor.value.set(light.color);
    u.uActorOcclusion.value = occludedByActor && !occludedByActor(light) ? 0 : 1;
    const scene = getSceneOcclusion?.(light) ?? null;
    u.uHaloOcc.value.set(...(scene?.mask ?? [0, 0, 0, 0]));
    if (scene) {
      const shared = scene.uniforms;
      u.uOccMap0.value = shared.uOccMap0.value; u.uOccMap1.value = shared.uOccMap1.value;
      u.uOccMap2.value = shared.uOccMap2.value; u.uOccMap3.value = shared.uOccMap3.value;
      u.uOccRect.value = shared.uOccRect.value; u.uOccParams.value = shared.uOccParams.value;
      u.uShadowView.value.copy(shared.uShadowView.value); u.uShadowCamera.value.copy(shared.uShadowCamera.value);
      u.uSize.value.copy(shared.uSize.value);
    }
    const transmission = scene ? 1 : Math.max(0, Math.min(1, getTransmission?.(light, scratch.toward) ?? 1));
    u.uStrength.value = Math.max(0, light.intensity) * Math.max(0, glowStrength) * cone * transmission;
  });
  return <mesh ref={mesh} visible={false} matrixAutoUpdate={false} raycast={() => null}>
    <planeGeometry args={[2, 2]} />
    <primitive attach="material" object={material} />
  </mesh>;
}

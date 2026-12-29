"use client";

import { useMemo, useRef, type RefObject } from "react";
import { createPortal, useThree } from "@react-three/fiber";
import { AddEquation, CustomBlending, Mesh, OneFactor, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, ZeroFactor } from "three";
import { getGameRuntime, useSceneStore } from "@pointclick-engine/engine-core";
import { lightTransmission } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";
import { radiusDepthFactor } from "./backgroundLights";
import { getFrameShadows } from "./planeShadows";
import { spriteSourceVisibility } from "./spriteSourceVisibility";

import type { LightingQuality } from "./backgroundLights";
import { getActivePlayerLights, getHeldItemPose, getPlayerLightAngle, ownLightFactor, bodyHidesHeldLight } from "./playerLight";

// Lens flare of the player's light: when the beam points at the camera, a halo and three reflections in line with the middle of the screen. It is
// painted additively over everything. Only with `PlayerLight.flare`, on, and at medium or high quality.

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Strength of the flare: it depends on how directly it points at the camera (`alignment` in [0, 1]) and on the quality. */
export function lensFlareStrength(quality: LightingQuality, intensity: number, alignment: number): number {
  return quality === "low" ? 0 : Math.min(1.5, Math.max(0, intensity)) * (quality === "medium" ? 0.7 : 1) * smooth(0.84, 0.99, alignment);
}

/** Positions of the reflections on the line from the source to the middle of the screen, in NDC. */
export const FLARE_GHOSTS = [0, 0.55, 1.05, 1.5] as const;
const GHOST_SIZES = [140, 54, 30, 88]; // px at a height of 720
// All of them somewhat filled: a wide, empty ring over the dark background of the mine looked like a black hole with a halo.
const GHOST_STYLES: { color: [number, number, number]; glow: number; ring: [number, number, number] }[] = [
  { color: [1, 0.86, 0.56], glow: 0.95, ring: [0, 0, 0] },
  { color: [1, 0.72, 0.46], glow: 0.28, ring: [0.62, 0.8, 0.22] },
  { color: [0.52, 0.95, 0.89], glow: 0.4, ring: [0, 0, 0] },
  { color: [0.62, 0.71, 1], glow: 0.2, ring: [0.66, 0.82, 0.12] },
];

const VERTEX = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const FRAGMENT = `uniform vec3 uColor; uniform float uGlow; uniform vec3 uRing; uniform float uOpacity; varying vec2 vUv;
  void main(){
    float t = length(vUv - 0.5) * 2.0;
    if (t >= 1.0) discard;
    float a = uGlow * pow(1.0 - t, 1.8);
    // Without a ring it is not evaluated: smoothstep with both edges the same is not defined (NaN on some
    // GPUs, and NaN * 0 is still NaN: a black disc came out).
    if (uRing.z > 0.001) a += uRing.z * smoothstep(uRing.x, uRing.y, t) * (1.0 - smoothstep(uRing.y, 0.95, t));
    gl_FragColor = vec4(uColor * a * uOpacity, 1.0);
  }`;

// The visible beam: a soft cone from the tip, in the direction the light points on the screen, and a glint on the lens. They are seen whenever it is
// on (sideways too), not only from the front. u goes along the beam, v across it.
const BEAM_FRAGMENT = `uniform float uOpacity; varying vec2 vUv;
  void main(){
    float u = vUv.x, v = (vUv.y - 0.5) * 2.0;
    float spread = 0.06 + 0.5 * u;
    float across = 1.0 - smoothstep(0.0, spread, abs(v) * 0.5);
    float a = pow(1.0 - u, 1.6) * across * 0.22 * smoothstep(0.0, 0.04, u);
    gl_FragColor = vec4(vec3(1.0, 0.9, 0.62) * a * uOpacity, 1.0);
  }`;
// Adds only the colour: AdditiveBlending also added the alpha, which in the buffer of the camera effects (floating point, without a limit) went from
// 1 to 2 inside the reflection, and on composing the image darkened that circle (a black disc came out, with its halo on top).
const ADD_COLOR_ONLY = {
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const;
const BEAM_LENGTH = 300; // px at a height of 720
const TIP_GLOW_SIZE = 46;

export function LensFlare({ quality, occluder }: { quality: LightingQuality; occluder?: RefObject<Mesh | null> }) {
  const size = useThree((state) => state.size);
  const scene = useThree((state) => state.scene);
  const meshes = useRef<(Mesh | null)[]>([]);
  const memory = useRef(0);
  const beam = useRef<Mesh>(null);
  const tipGlow = useRef<Mesh>(null);
  const lit = useRef(0);
  const tools = useMemo(() => ({ point: new Vector3(), toward: new Vector3(), center: new Vector3(), roll: new Quaternion(), axis: new Vector3(0, 0, 1) }), []);
  const resources = useMemo(() => ({
    geometry: new PlaneGeometry(1, 1),
    tipMaterial: new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, ...ADD_COLOR_ONLY,
      uniforms: { uColor: { value: new Vector3(1, 0.86, 0.56) }, uGlow: { value: 0.95 }, uRing: { value: new Vector3(0, 0, 0) }, uOpacity: { value: 0 } },
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
    }),
    beamMaterial: new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, ...ADD_COLOR_ONLY,
      uniforms: { uOpacity: { value: 0 } }, vertexShader: VERTEX, fragmentShader: BEAM_FRAGMENT,
    }),
    materials: GHOST_STYLES.map((style) => new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false, ...ADD_COLOR_ONLY,
      uniforms: { uColor: { value: new Vector3(...style.color) }, uGlow: { value: style.glow }, uRing: { value: new Vector3(...style.ring) }, uOpacity: { value: 0 } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    })),
  }), []);
  useEffect(() => () => {
    resources.geometry.dispose();
    resources.beamMaterial.dispose();
    resources.tipMaterial.dispose();
    for (const material of resources.materials) material.dispose();
  }, [resources]);

  useFrame(({ camera }, delta) => {
    const light = getGameRuntime()?.getPlayerLight();
    const pose = getHeldItemPose();
    const on = Boolean(light?.flare) && getActivePlayerLights().length > 0 && Boolean(pose) && quality !== "low";
    const angle = getPlayerLightAngle();
    camera.getWorldDirection(tools.toward).negate();
    const source = getActivePlayerLights()[0];
    const shadows = getFrameShadows();
    // The body only covers the tip when the flashlight goes behind it (seen from behind).
    const visibility = source && pose ? (bodyHidesHeldLight(pose) ? spriteSourceVisibility(occluder?.current, source.position, tools.toward) : 1)
      * (shadows ? lightTransmission(source, [source.position[0] + tools.toward.x * 200, source.position[1] + tools.toward.y * 200,
        source.position[2] + tools.toward.z * 200], shadows.occluders, shadows.view) : 1) : 0;
    let target = 0;
    if (on && light) {
      camera.getWorldDirection(tools.toward).negate();
      // How much it points at the camera, with the live angle: turning from side to side it goes past the front.
      const alignment = Math.max(0, Math.sin(angle) * tools.toward.x + Math.cos(angle) * tools.toward.z);
      target = lensFlareStrength(quality, light.intensity, alignment);
    }
    memory.current += (target - memory.current) * Math.min(1, delta * 8);
    // Towards the back the beam is behind the player: the additive glint and cone would cover their arm.
    lit.current += ((on ? ownLightFactor(angle) : 0) - lit.current) * Math.min(1, delta * 10);
    // Occlusion and switch-off apply immediately; smoothing must not leave a ghost over David.
    const strength = on ? memory.current * visibility : 0;
    const ndc = tools.point.set(...(pose?.tip ?? [0, 0, 0])).project(camera);
    const inFrame = Boolean(pose) && ndc.z > -1 && ndc.z < 1;
    // The sizes are for a character on the near row: they shrink with the player as they move away.
    const pxScale = (size.height / 720) * (source ? radiusDepthFactor(source.position[2], useSceneStore.getState().scene.depthScale) : 1);
    // screen px -> world units (orthographic camera): visible height / height in px.
    const ortho = camera as typeof camera & { top?: number; bottom?: number; zoom?: number };
    const unitsPerPx = ortho.top !== undefined && ortho.bottom !== undefined ? (ortho.top - ortho.bottom) / (ortho.zoom ?? 1) / size.height : 0.02;
    FLARE_GHOSTS.forEach((t, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      mesh.visible = inFrame && strength > 0.01;
      if (!mesh.visible) return;
      const x = ndc.x * (1 - t), y = ndc.y * (1 - t);
      mesh.position.set(x, y, 0).unproject(camera);
      mesh.quaternion.copy(camera.quaternion);
      const s = GHOST_SIZES[i]! * pxScale * unitsPerPx;
      mesh.scale.set(s, s, 1);
      resources.materials[i]!.uniforms.uOpacity!.value = strength;
    });
    // Glint on the lens and soft beam, sideways too.
    const glow = tipGlow.current;
    if (glow) {
      glow.visible = !light?.halo && on && inFrame && lit.current * visibility > 0.01;
      if (glow.visible) {
        glow.position.set(ndc.x, ndc.y, 0).unproject(camera);
        glow.quaternion.copy(camera.quaternion);
        const s = TIP_GLOW_SIZE * pxScale * unitsPerPx;
        glow.scale.set(s, s, 1);
        resources.tipMaterial.uniforms.uOpacity!.value = lit.current * 0.55 * visibility;
      }
    }
    const cone = beam.current;
    if (cone) {
      // Heading on the screen (px, y downwards): east = right, south = towards the camera = down, north = up.
      const dx = Math.sin(angle), dy = Math.cos(angle);
      // From the front the beam points at the camera and hardly shows on the plane: it goes out with the flare.
      const side = lit.current * (1 - 0.8 * Math.max(0, Math.cos(angle)));
      cone.visible = !light?.halo && on && inFrame && side * visibility > 0.01;
      if (cone.visible) {
        const length = BEAM_LENGTH * pxScale;
        tools.center.set(ndc.x + (dx * length * 0.5) / (size.width / 2), ndc.y - (dy * length * 0.5) / (size.height / 2), 0).unproject(camera);
        cone.position.copy(tools.center);
        tools.roll.setFromAxisAngle(tools.axis, Math.atan2(-dy, dx));
        cone.quaternion.copy(camera.quaternion).multiply(tools.roll);
        cone.scale.set(length * unitsPerPx, length * 0.9 * unitsPerPx, 1);
        resources.beamMaterial.uniforms.uOpacity!.value = side * visibility;
      }
    }
  });

  // It hangs from the scene, not from the player: positions are worked out in the world.
  return createPortal(
    <>
      {FLARE_GHOSTS.map((_, i) => (
        <mesh
          key={i}
          name={`pointclick-flare-${i}`}
          ref={(mesh) => { meshes.current[i] = mesh; }}
          geometry={resources.geometry}
          material={resources.materials[i]}
          renderOrder={10000}
          frustumCulled={false}
          raycast={() => null}
          visible={false}
        />
      ))}
      <mesh ref={tipGlow} geometry={resources.geometry} material={resources.tipMaterial} renderOrder={10000} frustumCulled={false} raycast={() => null} visible={false} />
      <mesh ref={beam} geometry={resources.geometry} material={resources.beamMaterial} renderOrder={9999} frustumCulled={false} raycast={() => null} visible={false} />
    </>,
    scene,
  );
}

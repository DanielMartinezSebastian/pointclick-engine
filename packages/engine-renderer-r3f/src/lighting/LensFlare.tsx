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

// Destello de lente de la luz del jugador (20.21; el prototipo de Codex en /lab/flashlight lo hacía
// con DOM): cuando el foco apunta a la cámara, un halo y tres reflejos alineados con el centro de
// la pantalla. Se pinta aditivo sobre todo. Solo con `PlayerLight.flare`, encendida y en calidad
// media o alta.

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Fuerza del destello: depende de lo de frente que apunte a la cámara (`alignment` en [0, 1]) y de la calidad. */
export function lensFlareStrength(quality: LightingQuality, intensity: number, alignment: number): number {
  return quality === "low" ? 0 : Math.min(1.5, Math.max(0, intensity)) * (quality === "medium" ? 0.7 : 1) * smooth(0.84, 0.99, alignment);
}

/** Posiciones de los reflejos sobre la línea fuente → centro de pantalla, en NDC. */
export const FLARE_GHOSTS = [0, 0.55, 1.05, 1.5] as const;
const GHOST_SIZES = [140, 54, 30, 88]; // px a 720 de alto
// Todos con algo de relleno: un anillo ancho sin relleno, sobre el fondo oscuro de la mina, se leia
// como un agujero negro con halo.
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
    // Sin anillo no se evalua: smoothstep con bordes iguales no esta definido (NaN en algunas GPU,
    // y NaN * 0 sigue siendo NaN: salia un disco negro).
    if (uRing.z > 0.001) a += uRing.z * smoothstep(uRing.x, uRing.y, t) * (1.0 - smoothstep(uRing.y, 0.95, t));
    gl_FragColor = vec4(uColor * a * uOpacity, 1.0);
  }`;

// El haz visible (20.21): un cono suave desde la punta, en la dirección con que apunta la luz en
// pantalla, y un brillo en la lente. Se ven siempre que está encendida (de lado también), no solo
// de frente. u va a lo largo del haz, v a lo ancho.
const BEAM_FRAGMENT = `uniform float uOpacity; varying vec2 vUv;
  void main(){
    float u = vUv.x, v = (vUv.y - 0.5) * 2.0;
    float spread = 0.06 + 0.5 * u;
    float across = 1.0 - smoothstep(0.0, spread, abs(v) * 0.5);
    float a = pow(1.0 - u, 1.6) * across * 0.22 * smoothstep(0.0, 0.04, u);
    gl_FragColor = vec4(vec3(1.0, 0.9, 0.62) * a * uOpacity, 1.0);
  }`;
// Suma solo el color: con AdditiveBlending tambien se sumaba el alfa, que en el bufer de los efectos
// de camara (coma flotante, sin tope) pasaba de 1 a 2 dentro del reflejo y al componer la imagen
// oscurecia ese circulo (salia un disco negro con su halo encima).
const ADD_COLOR_ONLY = {
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const;
const BEAM_LENGTH = 300; // px a 720 de alto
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
    // El cuerpo solo tapa la punta cuando la linterna va detrás de él (de espaldas).
    const visibility = source && pose ? (bodyHidesHeldLight(pose) ? spriteSourceVisibility(occluder?.current, source.position, tools.toward) : 1)
      * (shadows ? lightTransmission(source, [source.position[0] + tools.toward.x * 200, source.position[1] + tools.toward.y * 200,
        source.position[2] + tools.toward.z * 200], shadows.occluders, shadows.view) : 1) : 0;
    let target = 0;
    if (on && light) {
      camera.getWorldDirection(tools.toward).negate();
      // Cuánto apunta a la cámara, con el ángulo vivo: durante un giro de lado a lado pasa por delante.
      const alignment = Math.max(0, Math.sin(angle) * tools.toward.x + Math.cos(angle) * tools.toward.z);
      target = lensFlareStrength(quality, light.intensity, alignment);
    }
    memory.current += (target - memory.current) * Math.min(1, delta * 8);
    // Hacia el fondo el haz queda detrás del jugador: el brillo y el cono aditivos taparían su brazo.
    lit.current += ((on ? ownLightFactor(angle) : 0) - lit.current) * Math.min(1, delta * 10);
    // Occlusion and switch-off apply immediately; smoothing must not leave a ghost over David.
    const strength = on ? memory.current * visibility : 0;
    const ndc = tools.point.set(...(pose?.tip ?? [0, 0, 0])).project(camera);
    const inFrame = Boolean(pose) && ndc.z > -1 && ndc.z < 1;
    // Los tamaños son para un personaje en la fila cercana: encogen con David al alejarse.
    const pxScale = (size.height / 720) * (source ? radiusDepthFactor(source.position[2], useSceneStore.getState().scene.depthScale) : 1);
    // px de pantalla -> unidades del mundo (cámara ortográfica): alto visible / alto en px.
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
    // Brillo en la lente y haz suave, también de lado.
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
      // Rumbo en pantalla (px, y hacia abajo): este = derecha, sur = hacia la cámara = abajo, norte = arriba.
      const dx = Math.sin(angle), dy = Math.cos(angle);
      // De frente el haz apunta a la cámara y casi no se ve en el plano: se apaga con el destello.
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

  // Cuelga de la escena, no del jugador: las posiciones se calculan en el mundo.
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

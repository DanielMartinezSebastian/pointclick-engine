"use client";

import { useMemo, useRef, type RefObject } from "react";
import { createPortal, useThree } from "@react-three/fiber";
import {
  Box3, DoubleSide, type Group, type Material, Matrix3, type Mesh, type Object3D, PlaneGeometry, ShaderMaterial, Texture,
} from "three";
import { useSceneStore, type GameVec3 } from "@pointclick-engine/engine-core";
import {
  getConditionContext,
  spriteShadowCasts,
  SPRITE_SHADOW_DEFAULTS,
} from "@pointclick-engine/engine-core/advanced";
import { useFrame } from "../game";

import type { LightingQuality } from "./backgroundLights";
import { getStudioOverrides } from "../viewport/studioOverrides";
import { lightsForFrame } from "./frameLights";
import { getActivePlayerLights } from "./playerLight";
import { getCameraFollowOffset } from "../scene/cameraFollow";
import { getLivingTime } from "../scene/livingClock";
import { FRAME_PHASE } from "./framePhases";
import type { StandingPlace } from "./standingPlace";

const MAX_CASTS = 3;

/** The silhouette of the sprite in black, lying on the floor and fading towards the tip. */
function shadowMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: DoubleSide,
    uniforms: {
      uMap: { value: null as Texture | null },
      uMapTransform: { value: new Matrix3() },
      uOpacity: { value: 0 },
      uSoftness: { value: 0.6 },
      uFlip: { value: 0 },
    },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform mat3 uMapTransform; uniform float uOpacity; uniform float uSoftness; uniform float uFlip;
      varying vec2 vUv;
      void main() {
        vec2 uv = vec2(uFlip > 0.5 ? 1.0 - vUv.x : vUv.x, vUv.y);
        float a = texture2D(uMap, (uMapTransform * vec3(uv, 1.0)).xy).a;
        gl_FragColor = vec4(0.0, 0.0, 0.0, a * uOpacity * (1.0 - uSoftness * vUv.y));
      }`,
  });
}

/** Contact shadow: a radial gradient worked out in the shader (without a texture). */
function contactMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: DoubleSide,
    uniforms: { uOpacity: { value: 0 }, uSoftness: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uOpacity; uniform float uSoftness; varying vec2 vUv;
      void main() {
        float r = clamp(length(vUv * 2.0 - 1.0), 0.0, 1.0);
        gl_FragColor = vec4(0.0, 0.0, 0.0, uOpacity * mix(pow(1.0 - r, 0.6), pow(1.0 - r * r, 2.0), uSoftness));
      }`,
  });
}

const box = new Box3();

/**
 * Shadows of a sprite (ADR-0020): with `lighting.spriteShadows` in the scene, the lights that give it the most cast its silhouette on the floor, away
 * from the light (`spriteShadowCasts` of the core), and there is a contact shadow under the feet. They are painted right before the sprite (the
 * planes in front cover them). Without settings in the scene, or with a false `enabled`, there is nothing. At low quality, only the contact one.
 */
export function SpriteShadows({ meshRef, getFeet, enabled = true, quality = "medium", ownLights = false, target = "characters", getPlace }: {
  meshRef: RefObject<Mesh | null>;
  getFeet: () => GameVec3;
  enabled?: boolean;
  quality?: LightingQuality;
  /** It is the player: their own light (the flashlight in the hand) casts no shadow of them. */
  ownLights?: boolean;
  /** What it is: only the lights that light it cast one (`SceneLight.affects`). */
  target?: "characters" | "items";
  /** Where it stands, if that is not where its mesh is (`standingPlace`). */
  getPlace?: () => StandingPlace;
}) {
  const scene = useThree((s) => s.scene);
  const materials = useMemo(() => Array.from({ length: MAX_CASTS }, shadowMaterial), []);
  // With the foot at the origin: once lying down, the head points away from the light.
  const footed = useMemo(() => new PlaneGeometry(1, 1).translate(0, 0.5, 0), []);
  const contactShader = useMemo(contactMaterial, []);
  const casts = useRef<(Group | null)[]>([]);
  const contact = useRef<Mesh | null>(null);

  useFrame(() => {
    const mesh = meshRef.current;
    const { scene: current } = useSceneStore.getState();
    const settings = current.lighting?.spriteShadows;
    const hide = () => {
      casts.current.forEach((g) => { if (g) g.visible = false; });
      if (contact.current) contact.current.visible = false;
    };
    if (!enabled || !mesh || !mesh.visible || !settings || !current.lighting || !getStudioOverrides().shadows || !getStudioOverrides().lights) return hide();
    const map = (mesh.material as Material & { map?: Texture | null }).map;
    if (!map) return hide();
    const place = getPlace?.(), across = place?.matrix.elements[0];
    if (place) { const wide = Math.abs(across!) / 2, [x, y, z] = place.feet; box.min.set(x - wide, y, z); box.max.set(x + wide, y + place.matrix.elements[5]!, z); }
    else { mesh.updateWorldMatrix(true, false); box.setFromObject(mesh); }
    const height = Math.max(0.1, box.max.y - box.min.y), width = Math.max(0.1, box.max.x - box.min.x);
    // The foot is the lower edge of the drawing: an item on top of something leaves its shadow on top of it.
    const [fx, , fz] = getFeet();
    const feet: GameVec3 = [fx, box.min.y, fz];
    const order = mesh.renderOrder - 0.01;
    const floorY = feet[1] + 0.02;

    const contactOpacity = settings.contact ?? SPRITE_SHADOW_DEFAULTS.contact;
    if (contact.current) {
      contact.current.visible = contactOpacity > 0;
      contact.current.position.set(feet[0], floorY, feet[2]);
      // The camera looks almost from the front: the floor looks very squashed, so the spot is almost round in the world.
      const size = width * (settings.contactSize ?? 1);
      contact.current.scale.set(size * 0.9, size * 1.1, 1);
      contact.current.renderOrder = order;
      contactShader.uniforms.uOpacity!.value = contactOpacity;
      contactShader.uniforms.uSoftness!.value = settings.contactSoftness ?? 0;
    }

    const playerLights = getActivePlayerLights();
    const own = ownLights ? new Set(playerLights.map((l) => l.id)) : null;
    const all = quality === "low" ? [] : lightsForFrame(current.lighting, current, getConditionContext(), quality,
      playerLights, getLivingTime(), getCameraFollowOffset());
    const lights = own ? all.filter((l) => !own.has(l.id)) : all;
    const list = spriteShadowCasts(lights, feet, height, current.lighting.ambient, settings, target);
    const flip = (across ?? mesh.matrixWorld.elements[0]!) < 0 ? 1 : 0;
    map.updateMatrix();
    for (let i = 0; i < MAX_CASTS; i++) {
      const group = casts.current[i];
      if (!group) continue;
      const cast = list[i];
      group.visible = cast !== undefined;
      if (!cast) continue;
      group.position.set(feet[0], floorY, feet[2]);
      group.rotation.set(0, Math.atan2(-cast.direction[0], -cast.direction[1]), 0);
      const plane = group.children[0] as Object3D;
      plane.scale.set(width, cast.length, 1);
      plane.renderOrder = order;
      const u = materials[i]!.uniforms;
      u.uMap!.value = map;
      u.uMapTransform!.value.copy(map.matrix);
      u.uOpacity!.value = cast.opacity;
      u.uSoftness!.value = settings.softness ?? SPRITE_SHADOW_DEFAULTS.softness;
      u.uFlip!.value = flip;
    }
  }, FRAME_PHASE.spriteLight);

  return createPortal(
    <>
      {materials.map((material, i) => (
        <group key={i} ref={(g) => { casts.current[i] = g; }} visible={false}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} geometry={footed} material={material} raycast={() => null} />
        </group>
      ))}
      <mesh ref={contact} rotation={[-Math.PI / 2, 0, 0]} visible={false} material={contactShader} raycast={() => null}>
        <planeGeometry args={[1, 1]} />
      </mesh>
    </>,
    scene,
  );
}

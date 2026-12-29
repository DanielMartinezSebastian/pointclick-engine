"use client";

import { useMemo, useRef, useState, type RefObject } from "react";
import { createPortal, useLoader } from "@react-three/fiber";
import {
  Color,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  NoColorSpace,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";
import { evaluateCondition, type Condition, type GameVec3, type NpcFacing } from "@pointclick-engine/engine-core";
import { getConditionContext } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";

import { PackedTextureLoader } from "../scene/imagePacks";
import { setHeldItemPose } from "../lighting/playerLight";
import { FRAME_PHASE } from "../lighting/framePhases";
import { setSpriteNormalFrame } from "../lighting/spriteVolume";
import { useSpriteLightTint } from "../lighting/spriteTint";
import type { LightingQuality } from "../lighting/backgroundLights";
import { createHeldFingerMaterial, updateHeldItemTint } from "./heldItemMaterial";

// An object in the player's hand: one image per direction, stuck to the hand of each frame of the character, with the fingers on top, and behind the
// body when they look north. It publishes the hand and the tip in the world (`setHeldItemPose`) for the player's light (`PlayerLight.from:
// "held-tip"`).

/** A view of the object: its image (a square canvas with the grip in the middle) and its tip. */
export interface HeldItemView {
  image: string;
  normal?: string;
  /** Tip relative to the grip, in px of the image (x to the right, y downwards). */
  tip: [number, number];
}

/** The hand on a frame of the character: its box in px of the frame, and whether it can be seen. */
export interface HeldItemHand {
  box: number[];
  visible: boolean;
}

/** Anchors of a frame of the character (by file name). */
export interface HeldItemFrameAnchors {
  width: number;
  height: number;
  left: HeldItemHand | null;
  right: HeldItemHand | null;
}

export interface HeldItemConfig {
  /** It is held while this holds (having the item, for example). Without it, always. */
  when?: Condition;
  /** Keeps the lighting of the scene; if it does not hold, it dims the object a little. */
  litWhen?: Condition;
  views: Record<NpcFacing, HeldItemView>;
  /** Side of the canvas of each view, in px. */
  canvas: number;
  /** Size of one px of the view in the local space of the character's sprite (which is 2 tall). */
  pixelScale: number;
  normalStrength?: number;
  /** Anchors of the hand by frame of the character (file name, `david-walk-north_0001.png` for example). */
  anchors: Record<string, HeldItemFrameAnchors>;
  /** Hand by direction; by default the right one to the north and the left one elsewhere. */
  hands?: Partial<Record<NpcFacing, "left" | "right">>;
}

const DIRECTIONS: NpcFacing[] = ["east", "west", "south", "north"];

/**
 * Which way the character looks on a frame, if the name says so: the still pose, when talking or getting angry, looks to the front (south) even if
 * they were walking another way. `null`: the current direction.
 */
export function frameFacing(frame: string): NpcFacing | null {
  return /^david_(idle|speaking|angry)|-speaking_/.test(frame) ? "south" : null;
}

/** The hand on a frame: its centre in UV of the frame and its box in UV, or `null`. Pure. */
export function heldItemGrip(config: HeldItemConfig, frame: string, facing: NpcFacing) {
  const anchors = config.anchors[frame];
  if (!anchors) return null;
  const side = config.hands?.[facing] ?? (facing === "north" ? "right" : "left");
  const hand = anchors[side];
  if (!hand) return null;
  const [x0, y0, x1, y1] = hand.box as [number, number, number, number];
  return {
    anchors,
    visible: hand.visible,
    uv: [(x0 + x1) / (2 * anchors.width), (y0 + y1) / (2 * anchors.height)] as const,
    box: [x0 / anchors.width, y0 / anchors.height, x1 / anchors.width, y1 / anchors.height] as const,
  };
}

/** Point of the local space of the sprite (2 tall, centred on 0) of some UV of the frame. Pure. */
export function heldItemLocal(uv: readonly number[], aspect: number): [number, number, number] {
  return [(uv[0]! - 0.5) * 2 * aspect, (0.5 - uv[1]!) * 2, 0];
}

export function HeldItem({
  config,
  meshRef,
  getFacing,
  quality = "medium",
}: {
  config: HeldItemConfig;
  /** The mesh of the player's sprite (the object goes as its child and shares its matrix). */
  meshRef: RefObject<Mesh | null>;
  getFacing: () => NpcFacing;
  quality?: LightingQuality;
}) {
  const [actor, setActor] = useState<Mesh | null>(null);
  const object = useRef<Mesh>(null);
  const fingers = useRef<Mesh>(null);
  const sources = useLoader(PackedTextureLoader, DIRECTIONS.map((d) => config.views[d].image));
  const normalUrls = useMemo(() => DIRECTIONS.flatMap((d) => config.views[d].normal ? [config.views[d].normal!] : []), [config.views]);
  const normalSources = useLoader(PackedTextureLoader, normalUrls);
  const resources = useMemo(() => {
    const views = Object.fromEntries(DIRECTIONS.map((d, i) => {
      const texture = sources[i]!.clone();
      texture.magFilter = texture.minFilter = NearestFilter;
      texture.colorSpace = SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.needsUpdate = true;
      return [d, texture];
    })) as Record<NpcFacing, (typeof sources)[number]>;
    const normals = Object.fromEntries(normalUrls.map((url, i) => {
      const texture = normalSources[i]!.clone();
      texture.colorSpace = NoColorSpace; texture.magFilter = texture.minFilter = NearestFilter;
      texture.generateMipmaps = false; texture.needsUpdate = true;
      return [url, texture];
    }));
    // The character's fingers, cut out of their own frame, on top of the object.
    const fingerSurface = createHeldFingerMaterial();
    return {
      views,
      normals,
      material: new MeshBasicMaterial({ map: views.south, transparent: true, alphaTest: 0.05, depthTest: false, depthWrite: false, toneMapped: false }),
      fingerMaterial: fingerSurface.material,
      fingerSurface,
      objectTint: new Color(),
      objectGeometry: new PlaneGeometry(config.canvas * config.pixelScale, config.canvas * config.pixelScale),
      fingerGeometry: new PlaneGeometry(1, 1),
      point: new Vector3(),
    };
  }, [sources, normalSources, normalUrls, config.canvas, config.pixelScale]);
  useEffect(() => () => {
    for (const view of Object.values(resources.views)) view.dispose();
    for (const normal of Object.values(resources.normals)) normal.dispose();
    resources.material.dispose();
    resources.fingerMaterial.dispose();
    resources.objectGeometry.dispose();
    resources.fingerGeometry.dispose();
  }, [resources]);
  useEffect(() => () => setHeldItemPose(null), []);

  // The mesh of the player appears when the sprite is mounted.
  useFrame(() => {
    if (meshRef.current !== actor) setActor(meshRef.current);
  }, FRAME_PHASE.heldItem - 0.1);

  // The painting order follows that of the character (three reads it when it builds its list): in front of them except to the north, and the fingers
  // always on top.
  useEffect(() => {
    if (!actor || !object.current || !fingers.current) return;
    Object.defineProperty(object.current, "renderOrder", { configurable: true, get: () => actor.renderOrder + (getFacing() === "north" ? -0.002 : 0.002) });
    Object.defineProperty(fingers.current, "renderOrder", { configurable: true, get: () => actor.renderOrder + 0.004 });
  }, [actor, getFacing]);

  const held = () => evaluateCondition(config.when, getConditionContext());
  const current = () => {
    const material = actor?.material as MeshBasicMaterial | undefined;
    const image = material?.map?.image as HTMLImageElement | undefined;
    const frame = image?.src?.split("/").at(-1)?.split("?")[0];
    // The direction comes from the frame on the screen (when talking it is the front, even if they walk another way).
    const facing = (frame && frameFacing(frame)) || getFacing();
    const grip = frame ? heldItemGrip(config, frame, facing) : null;
    return actor && material?.map && grip ? { actor, material, grip, facing } : null;
  };

  // On drawing, after the runtime has chosen the frame and moved the character.
  const positionObject = () => {
    const mesh = object.current;
    const state = held() ? current() : null;
    if (!mesh) return;
    if (!state) {
      // Without an object: scale 0. With `visible = false` three would not call onBeforeRender again.
      mesh.scale.set(0, 0, 0);
      setHeldItemPose(null);
      return;
    }
    const { actor: parent, grip, facing } = state;
    const view = config.views[facing];
    // The character is mirrored by its scale; the object already has its own view to the west.
    const flip = parent.scale.x < 0 ? -1 : 1;
    const local = heldItemLocal(grip.uv, grip.anchors.width / grip.anchors.height);
    const paint = mesh.material as MeshBasicMaterial;
    paint.map = resources.views[facing];
    paint.opacity = grip.visible || facing !== "north" ? 1 : 0;
    const normal = view.normal ? resources.normals[view.normal] : null;
    setSpriteNormalFrame(paint, normal ?? null, config.normalStrength ?? 1);
    mesh.position.set(local[0], local[1], facing === "north" ? -0.02 : 0.02);
    mesh.scale.set(flip, 1, 1);
    mesh.updateWorldMatrix(true, false);
    const hand = resources.point.set(...local).applyMatrix4(parent.matrixWorld).toArray() as GameVec3;
    const tip = resources.point
      .set(local[0] + view.tip[0] * config.pixelScale * flip, local[1] - view.tip[1] * config.pixelScale, mesh.position.z)
      .applyMatrix4(parent.matrixWorld)
      .toArray() as GameVec3;
    setHeldItemPose({ hand, tip, facing });
  };
  const positionFingers = () => {
    const mesh = fingers.current;
    const state = held() ? current() : null;
    if (!mesh) return;
    if (!state) {
      // Without an object: scale 0. With `visible = false` three would not call onBeforeRender again.
      mesh.scale.set(0, 0, 0);
      return;
    }
    const { actor: parent, grip, material, facing } = state;
    resources.fingerSurface.sync(material, grip.box);
    resources.fingerMaterial.opacity = grip.visible && facing !== "north" ? 1 : 0;
    const geometry = parent.geometry as PlaneGeometry;
    mesh.scale.set(geometry.parameters.width, geometry.parameters.height, 1);
    mesh.updateWorldMatrix(true, false);
  };

  // Publish this frame's anchors before lighting/halos, not first in onBeforeRender.
  // Drawing must not replace the independently computed light with the actor's base color.
  useFrame(() => positionObject(), FRAME_PHASE.heldItem);
  useSpriteLightTint(object, () => {
    object.current?.updateWorldMatrix(true, false);
    return object.current ? resources.point.setFromMatrixPosition(object.current.matrixWorld).toArray() as GameVec3 : [0, 0, 0];
  }, quality);
  useFrame(() => { resources.objectTint.copy(resources.material.color); }, FRAME_PHASE.spriteLight + 0.01);
  const drawObject = () => {
    positionObject();
    const lit = config.litWhen === undefined || evaluateCondition(config.litWhen, getConditionContext());
    // Reset from this frame's lighting on every pass; never accumulate the dim factor.
    updateHeldItemTint(resources.material, resources.objectTint, lit);
  };

  return actor
    ? createPortal(
        <>
          <mesh ref={object} name="pointclick-held-item" geometry={resources.objectGeometry} material={resources.material} frustumCulled={false} dispose={null}
            raycast={() => null} onBeforeRender={drawObject} />
          <mesh ref={fingers} geometry={resources.fingerGeometry} material={resources.fingerMaterial} frustumCulled={false} dispose={null}
            raycast={() => null} onBeforeRender={positionFingers} />
        </>,
        actor,
      )
    : null;
}

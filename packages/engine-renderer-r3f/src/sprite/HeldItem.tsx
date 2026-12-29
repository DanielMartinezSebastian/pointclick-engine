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

// Un objeto en la mano del jugador (20.21; generaliza el prototipo de Codex en /lab/flashlight):
// una imagen por dirección, pegada a la mano de cada fotograma del personaje, con los dedos por
// encima y detrás del cuerpo cuando mira al norte. Publica la mano y la punta en el mundo
// (`setHeldItemPose`) para la luz del jugador (`PlayerLight.from: "held-tip"`).

/** Una vista del objeto: su imagen (lienzo cuadrado con el agarre en el centro) y su punta. */
export interface HeldItemView {
  image: string;
  normal?: string;
  /** Punta respecto al agarre, en px de la imagen (x a la derecha, y hacia abajo). */
  tip: [number, number];
}

/** La mano en un fotograma del personaje: su caja en px del fotograma y si se ve. */
export interface HeldItemHand {
  box: number[];
  visible: boolean;
}

/** Anclajes de un fotograma del personaje (por nombre de archivo). */
export interface HeldItemFrameAnchors {
  width: number;
  height: number;
  left: HeldItemHand | null;
  right: HeldItemHand | null;
}

export interface HeldItemConfig {
  /** Se lleva en la mano mientras se cumple (p. ej. tener el ítem). Sin él, siempre. */
  when?: Condition;
  /** Conserva la iluminación de la escena; si no se cumple, atenúa un poco el objeto. */
  litWhen?: Condition;
  views: Record<NpcFacing, HeldItemView>;
  /** Lado del lienzo de cada vista, en px. */
  canvas: number;
  /** Tamaño de un px de la vista en el espacio local del sprite del personaje (que mide 2 de alto). */
  pixelScale: number;
  normalStrength?: number;
  /** Anclajes de la mano por fotograma del personaje (nombre de archivo, p. ej. `david-walk-north_0001.png`). */
  anchors: Record<string, HeldItemFrameAnchors>;
  /** Mano por dirección; por defecto la derecha al norte y la izquierda en las demás. */
  hands?: Partial<Record<NpcFacing, "left" | "right">>;
}

const DIRECTIONS: NpcFacing[] = ["east", "west", "south", "north"];

/**
 * Hacia dónde mira el personaje en un fotograma, si el nombre lo dice: la pose quieta, al hablar y
 * al enfadarse miran de frente (sur) aunque antes caminara hacia otro lado. `null`: la dirección en curso.
 */
export function frameFacing(frame: string): NpcFacing | null {
  return /^david_(idle|speaking|angry)|-speaking_/.test(frame) ? "south" : null;
}

/** La mano en un fotograma: su centro en UV del fotograma y su caja en UV, o `null`. Puro. */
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

/** Punto del espacio local del sprite (alto 2, centro en 0) de unas UV del fotograma. Puro. */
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
  /** La malla del sprite del jugador (el objeto va como hijo suyo y comparte su matriz). */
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
    // Los dedos del personaje, recortados de su propio fotograma, por encima del objeto.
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

  // La malla del jugador aparece cuando el sprite se monta.
  useFrame(() => {
    if (meshRef.current !== actor) setActor(meshRef.current);
  }, FRAME_PHASE.heldItem - 0.1);

  // El orden de pintado sigue al del personaje (lo lee three al construir su lista): delante de
  // él salvo al norte, y los dedos siempre encima.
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
    // La dirección sale del fotograma que se ve (al hablar es de frente aunque se camine hacia otro lado).
    const facing = (frame && frameFacing(frame)) || getFacing();
    const grip = frame ? heldItemGrip(config, frame, facing) : null;
    return actor && material?.map && grip ? { actor, material, grip, facing } : null;
  };

  // Al dibujar, tras elegir el runtime el fotograma y mover al personaje.
  const positionObject = () => {
    const mesh = object.current;
    const state = held() ? current() : null;
    if (!mesh) return;
    if (!state) {
      // Sin objeto: escala 0. Con `visible = false` three no volvería a llamar a onBeforeRender.
      mesh.scale.set(0, 0, 0);
      setHeldItemPose(null);
      return;
    }
    const { actor: parent, grip, facing } = state;
    const view = config.views[facing];
    // El personaje se refleja con su escala; el objeto ya tiene su propia vista al oeste.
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
      // Sin objeto: escala 0. Con `visible = false` three no volvería a llamar a onBeforeRender.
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

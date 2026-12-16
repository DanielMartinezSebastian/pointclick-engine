"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createPortal, useFrame, useLoader } from "@react-three/fiber";
import {
  Color,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  Vector4,
} from "three";
import { evaluateCondition, getConditionContext, type Condition, type GameVec3, type NpcFacing } from "@pointclick-engine/engine-core";

import { setHeldItemPose } from "../lighting/playerLight";

// Un objeto en la mano del jugador (20.21; generaliza el prototipo de Codex en /lab/flashlight):
// una imagen por dirección, pegada a la mano de cada fotograma del personaje, con los dedos por
// encima y detrás del cuerpo cuando mira al norte. Publica la mano y la punta en el mundo
// (`setHeldItemPose`) para la luz del jugador (`PlayerLight.from: "held-tip"`).

/** Una vista del objeto: su imagen (lienzo cuadrado con el agarre en el centro) y su punta. */
export interface HeldItemView {
  image: string;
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
  /** Con esto, el objeto se ve a plena luz; si no, algo apagado (p. ej. la linterna encendida). */
  litWhen?: Condition;
  views: Record<NpcFacing, HeldItemView>;
  /** Lado del lienzo de cada vista, en px. */
  canvas: number;
  /** Tamaño de un px de la vista en el espacio local del sprite del personaje (que mide 2 de alto). */
  pixelScale: number;
  /** Anclajes de la mano por fotograma del personaje (nombre de archivo, p. ej. `david-walk-north_0001.png`). */
  anchors: Record<string, HeldItemFrameAnchors>;
  /** Mano por dirección; por defecto la derecha al norte y la izquierda en las demás. */
  hands?: Partial<Record<NpcFacing, "left" | "right">>;
}

const DIRECTIONS: NpcFacing[] = ["east", "west", "south", "north"];
const DIM = 0.72;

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
}: {
  config: HeldItemConfig;
  /** La malla del sprite del jugador (el objeto va como hijo suyo y comparte su matriz). */
  meshRef: RefObject<Mesh | null>;
  getFacing: () => NpcFacing;
}) {
  const [actor, setActor] = useState<Mesh | null>(null);
  const object = useRef<Mesh>(null);
  const fingers = useRef<Mesh>(null);
  const sources = useLoader(TextureLoader, DIRECTIONS.map((d) => config.views[d].image));
  const resources = useMemo(() => {
    const views = Object.fromEntries(DIRECTIONS.map((d, i) => {
      const texture = sources[i]!.clone();
      texture.magFilter = texture.minFilter = NearestFilter;
      texture.colorSpace = SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.needsUpdate = true;
      return [d, texture];
    })) as Record<NpcFacing, (typeof sources)[number]>;
    // Los dedos del personaje, recortados de su propio fotograma, por encima del objeto.
    const fingerMaterial = new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { uMap: { value: null }, uTint: { value: new Color() }, uBox: { value: new Vector4() }, uOpacity: { value: 1 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uTint; uniform vec4 uBox; uniform float uOpacity; varying vec2 vUv;
        void main(){
          if (vUv.x < uBox.x || vUv.y < uBox.y || vUv.x > uBox.z || vUv.y > uBox.w) discard;
          vec4 c = texture2D(uMap, vUv);
          if (c.a * uOpacity < 0.05) discard;
          gl_FragColor = vec4(c.rgb * uTint, c.a * uOpacity);
          #include <colorspace_fragment>
        }`,
    });
    return {
      views,
      material: new MeshBasicMaterial({ map: views.south, transparent: true, alphaTest: 0.05, depthTest: false, depthWrite: false, toneMapped: false }),
      fingerMaterial,
      objectGeometry: new PlaneGeometry(config.canvas * config.pixelScale, config.canvas * config.pixelScale),
      fingerGeometry: new PlaneGeometry(1, 1),
      point: new Vector3(),
    };
  }, [sources, config.canvas, config.pixelScale]);
  useEffect(() => () => {
    for (const view of Object.values(resources.views)) view.dispose();
    resources.material.dispose();
    resources.fingerMaterial.dispose();
    resources.objectGeometry.dispose();
    resources.fingerGeometry.dispose();
  }, [resources]);
  useEffect(() => () => setHeldItemPose(null), []);

  // La malla del jugador aparece cuando el sprite se monta.
  useFrame(() => {
    if (meshRef.current !== actor) setActor(meshRef.current);
  });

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
    const { actor: parent, material, grip, facing } = state;
    const view = config.views[facing];
    // El personaje se refleja con su escala; el objeto ya tiene su propia vista al oeste.
    const flip = parent.scale.x < 0 ? -1 : 1;
    const local = heldItemLocal(grip.uv, grip.anchors.width / grip.anchors.height);
    const paint = mesh.material as MeshBasicMaterial;
    paint.map = resources.views[facing];
    paint.opacity = grip.visible || facing !== "north" ? 1 : 0;
    paint.color.copy(material.color).multiplyScalar(config.litWhen === undefined || evaluateCondition(config.litWhen, getConditionContext()) ? 1 : DIM);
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
    const [x0, y0, x1, y1] = grip.box;
    const paint = mesh.material as ShaderMaterial;
    paint.uniforms.uBox!.value.set(x0, 1 - y1, x1, 1 - y0);
    paint.uniforms.uMap!.value = material.map;
    paint.uniforms.uTint!.value.copy(material.color);
    paint.uniforms.uOpacity!.value = grip.visible && facing !== "north" ? 1 : 0;
    const geometry = parent.geometry as PlaneGeometry;
    mesh.scale.set(geometry.parameters.width, geometry.parameters.height, 1);
    mesh.updateWorldMatrix(true, false);
  };

  return actor
    ? createPortal(
        <>
          <mesh ref={object} geometry={resources.objectGeometry} material={resources.material} frustumCulled={false} dispose={null}
            raycast={() => null} onBeforeRender={positionObject} />
          <mesh ref={fingers} geometry={resources.fingerGeometry} material={resources.fingerMaterial} frustumCulled={false} dispose={null}
            raycast={() => null} onBeforeRender={positionFingers} />
        </>,
        actor,
      )
    : null;
}

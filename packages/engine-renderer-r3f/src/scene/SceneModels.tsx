"use client";

import { useMemo, useRef, useState } from "react";
import { AnimationMixer, MathUtils, Mesh, type Object3D } from "three";
import { evaluateCondition, useInventoryStateStore, usePlacedItemsStateStore, useSceneStore, useWorldStateStore, type GameVec3, type SceneModel } from "@pointclick-engine/engine-core";
import { useEffect, useFrame } from "../game";
import { loadSceneModel, type LoadedSceneModel } from "./modelLoader";
import { amongPlanes, isPainted, setOrder } from "./paintedOrder";
import { actorRenderOrder } from "./cameraFollow";
import { shapeGeometry } from "./shapeGeometry";

const NONE: readonly SceneModel[] = [], ONE: GameVec3 = [1, 1, 1], PLAIN = "#8b93a8";

/** The models of the scene whose `when` holds; worked out again when the state changes. */
function useVisibleModels(): readonly SceneModel[] {
  const models = useSceneStore((s) => s.scene.models), sceneId = useSceneStore((s) => s.sceneId), flags = useWorldStateStore((s) => s.flags), visitedSceneIds = useWorldStateStore((s) => s.visitedSceneIds);
  const inventory = useInventoryStateStore((s) => s.slots), placedItems = usePlacedItemsStateStore((s) => s.items);
  return useMemo(() => (models?.some(({ when }) => when !== undefined) ? models.filter(({ when }) => evaluateCondition(when, { flags, inventory, placedItems, sceneId, visitedSceneIds })) : models ?? NONE), [models, flags, inventory, placedItems, sceneId, visitedSceneIds]);
}

/** Who casts a shadow and who receives it, all through. */
const shade = (object: Object3D, cast: boolean, receive: boolean) => object.traverse((node) => { if (node instanceof Mesh) { node.castShadow = cast; node.receiveShadow = receive; } });

/** `order`: its turn among the painted planes; `null`, the room is not painted. */
function Brought({ src, animation, cast, receive, order }: { src: string; animation?: string; cast: boolean; receive: boolean; order: number | null }) {
  const [model, setModel] = useState<LoadedSceneModel | null>(null), object = useMemo(() => model?.copy() ?? null, [model]), mixer = useRef<AnimationMixer | null>(null);
  useEffect(() => { let gone = false; loadSceneModel(src).then((made) => { if (!gone) setModel(made); }, (error: unknown) => console.warn(`[models] ${src}`, error)); return () => { gone = true; }; }, [src]);
  useEffect(() => { if (object) shade(object, cast, receive); }, [object, cast, receive]);
  const painted = order !== null; useEffect(() => (object && painted ? amongPlanes(object) : undefined), [object, painted]); useEffect(() => { if (object && order !== null) setOrder(object, order); }, [object, order]);
  useEffect(() => {
    const clip = object && animation !== undefined ? model?.clips.find(({ name }) => name === animation) : undefined; if (!object || !clip) return;
    const player = mixer.current = new AnimationMixer(object); player.clipAction(clip).play(); return () => { player.stopAllAction(); mixer.current = null; };
  }, [object, model, animation]);
  useFrame((_, delta) => { mixer.current?.update(delta); });
  return object && <primitive object={object} />;
}

function Shape({ model: { shape = "box", size = ONE, color = PLAIN }, cast, receive, order }: { model: SceneModel; cast: boolean; receive: boolean; order: number | null }) {
  const [width, height, depth] = size, geometry = useMemo(() => shapeGeometry(shape, [width, height, depth]), [shape, width, height, depth]); useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} castShadow={cast} receiveShadow={receive} renderOrder={order ?? 0}><meshStandardMaterial key={String(order === null)} transparent={order !== null} color={color} roughness={0.9} flatShading={shape !== "cylinder"} /></mesh>;
}

/** What the scene has with volume (`GameScene.models`). Each one is a group called `model:<id>`. */
export function SceneModels() {
  const models = useVisibleModels(), scene = useSceneStore((s) => s.scene), painted = isPainted(scene);
  return <>{models.map((model) => {
    const { id, position, rotation, scale = 1, src, animation, castShadow = true, receiveShadow = true } = model, order = painted ? actorRenderOrder(scene, position[2]) : null;
    return <group key={`${id} ${src ?? ""}`} name={`model:${id}`} position={position} rotation={rotation ? (rotation.map((degrees) => MathUtils.degToRad(degrees)) as GameVec3) : [0, 0, 0]} scale={scale}>
      {src ? <Brought src={src} animation={animation} cast={castShadow} receive={receiveShadow} order={order} /> : <Shape model={model} cast={castShadow} receive={receiveShadow} order={order} />}
    </group>;
  })}</>;
}

import { Box3, Group, Vector3, type AnimationClip, type Object3D } from "three";
import type { GameScene, GameVec3 } from "@pointclick-engine/engine-core";

/** A GLB that has been opened: its foot is at the origin, in the middle. */
export interface LoadedSceneModel { scene: Group; clips: readonly AnimationClip[]; /** What it measures. */ size: GameVec3; /** One more, that moves on its own. */ copy: () => Object3D }

const opened = new Map<string, Promise<LoadedSceneModel>>();
async function open(src: string): Promise<LoadedSceneModel> {
  // Only a game with models downloads what opens them.
  const [{ GLTFLoader }, { MeshoptDecoder }, { clone }] = await Promise.all([import("three/examples/jsm/loaders/GLTFLoader.js"), import("three/examples/jsm/libs/meshopt_decoder.module.js"), import("three/examples/jsm/utils/SkeletonUtils.js")]);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(src), scene = new Group(); scene.add(gltf.scene);
  const box = new Box3().setFromObject(gltf.scene, true), size = box.getSize(new Vector3()), middle = box.getCenter(new Vector3());
  gltf.scene.position.sub(new Vector3(middle.x, box.min.y, middle.z));
  return { scene, clips: gltf.animations, size: size.toArray() as GameVec3, copy: () => clone(scene) };
}
/** Opens a GLB once: whoever asks for it again has the same one. One that fails can be asked for again. */
export function loadSceneModel(src: string): Promise<LoadedSceneModel> {
  let one = opened.get(src);
  if (!one) { one = open(src); opened.set(src, one); one.catch(() => opened.delete(src)); }
  return one;
}
/** Those files, ready. Never rejects: one that is missing does not stop the scene. */
export const preloadFiles = (files: readonly string[]): Promise<void> => Promise.all([...new Set(files)].map((src) => loadSceneModel(src).catch((error: unknown) => { console.warn(`[models] ${src}`, error); }))).then(() => undefined);
/** Every model of a scene, ready. */
export const preloadModels = (scene: Pick<GameScene, "models">): Promise<void> => preloadFiles((scene.models ?? []).flatMap(({ src }) => (src ? [src] : [])));

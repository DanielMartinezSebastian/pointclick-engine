import { Mesh, type Material, type Object3D } from "three";
import type { GameScene } from "@pointclick-engine/engine-core";

/** Whether the room is a painted one, where each thing covers another by its order and not by its distance. */
export const isPainted = (scene: Pick<GameScene, "background" | "camera">): boolean => Boolean(scene.background) && !scene.camera?.view;

const each = (object: Object3D, what: (mesh: Mesh) => void) => object.traverse((node) => { if (node instanceof Mesh) what(node); });
/** Lets its meshes take their turn among the painted planes: three draws what is opaque before all of them. Its materials are its own from then on; what it returns gives them back. */
export function amongPlanes(object: Object3D): () => void {
  const own = new Map<Material, Material>(), before: [Mesh, Material | Material[]][] = [];
  const through = (material: Material) => { let made = own.get(material); if (!made) { made = material.clone(); made.transparent = true; made.depthWrite = true; own.set(material, made); } return made; };
  each(object, (mesh) => { const material = mesh.material as Material | Material[]; before.push([mesh, material]); mesh.material = Array.isArray(material) ? material.map(through) : through(material); });
  return () => { for (const [mesh, material] of before) { mesh.material = material; mesh.renderOrder = 0; } own.forEach((material) => material.dispose()); };
}
export const setOrder = (object: Object3D, order: number): void => each(object, (mesh) => { mesh.renderOrder = order; });

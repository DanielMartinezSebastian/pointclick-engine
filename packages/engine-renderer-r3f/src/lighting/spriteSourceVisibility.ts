import { Matrix4, Vector3, type Mesh, type MeshBasicMaterial, type PlaneGeometry, type Texture } from "three";
import type { GameVec3 } from "@pointclick-engine/engine-core";

const pixels = new WeakMap<Texture, ImageData>();
const normal = new Vector3(), center = new Vector3(), local = new Vector3(), inverse = new Matrix4();
/** Visibility of a source through the current actor alpha, not through its rectangular canvas. */
export function spriteSourceVisibility(actor: Mesh | null | undefined, source: GameVec3, towardCamera: Vector3): number {
  if (!actor) return 1;
  actor.updateWorldMatrix(true, false);
  normal.setFromMatrixColumn(actor.matrixWorld, 2).normalize(); center.setFromMatrixPosition(actor.matrixWorld);
  const denominator = normal.dot(towardCamera);
  if (Math.abs(denominator) < 1e-6) return 1;
  const distance = normal.dot(center.sub(local.set(...source))) / denominator;
  if (distance <= 0) return 1;
  local.set(...source).addScaledVector(towardCamera, distance).applyMatrix4(inverse.copy(actor.matrixWorld).invert());
  const geometry = actor.geometry as PlaneGeometry, { width = 1, height = 1 } = geometry.parameters ?? {};
  const u = local.x / width + 0.5, v = local.y / height + 0.5;
  if (u < 0 || u > 1 || v < 0 || v > 1) return 1;
  const map = (actor.material as MeshBasicMaterial).map;
  if (!map?.image || typeof document === "undefined") return 1;
  let data = pixels.get(map);
  if (!data) {
    try {
      const image = map.image as HTMLImageElement, canvas = document.createElement("canvas");
      canvas.width = image.width; canvas.height = image.height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return 1;
      context.drawImage(image, 0, 0); data = context.getImageData(0, 0, canvas.width, canvas.height); pixels.set(map, data);
    } catch { return 1; }
  }
  const x = Math.min(data.width - 1, Math.floor(u * data.width)), y = Math.min(data.height - 1, Math.floor((1 - v) * data.height));
  return 1 - data.data[(y * data.width + x) * 4 + 3]! / 255;
}

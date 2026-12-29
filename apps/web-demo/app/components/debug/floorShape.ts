import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from "three";
import type { GameVec2 } from "@pointclick-engine/engine-core";

const points = (rings: readonly (readonly GameVec2[])[]) => new BufferAttribute(new Float32Array(rings.flat().flatMap(([x, z]) => [x, 0, z])), 3);
/** A piece of floor, flat, without its holes. */
export function floorFill(outline: readonly GameVec2[], holes: readonly (readonly GameVec2[])[] = []): BufferGeometry {
  const flat = (ring: readonly GameVec2[]) => ring.map(([x, z]) => new Vector2(x, z));
  return new BufferGeometry().setAttribute("position", points([outline, ...holes])).setIndex(ShapeUtils.triangulateShape(flat(outline), holes.map(flat)).flat());
}
/** The edges of those pieces, two points for each one. */
export const floorEdges = (rings: readonly (readonly GameVec2[])[]): BufferGeometry =>
  new BufferGeometry().setAttribute("position", points(rings.map((ring) => ring.flatMap((point, i) => [point, ring[(i + 1) % ring.length]!]))));

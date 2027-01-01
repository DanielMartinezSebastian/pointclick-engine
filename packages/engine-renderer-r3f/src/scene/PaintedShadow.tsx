"use client";

import { useMemo } from "react";
import { Path, Shape, ShapeGeometry, Vector2 } from "three";
import { useSceneStore, type GameVec2 } from "@pointclick-engine/engine-core";
import { useEffect } from "../game";
import { isPainted } from "./paintedOrder";

/** Over the background and the planes that are behind everything, where the floor may be painted, and under whoever walks and the planes among them. */
const ORDER = -99.5;
/** As it is laid: a shape is drawn standing, and goes down on its back. */
const laid = (points: readonly GameVec2[]) => points.map(([x, z]) => new Vector2(x, -z));
/** The floor of a painted room, only for the shadow of whoever has volume: as far as one walks, and no further. */
export function PaintedShadow() {
  const painted = useSceneStore((s) => isPainted(s.scene)), ground = useSceneStore((s) => s.scene.ground), { walkable, minX, maxX, minZ, maxZ, y } = ground;
  const geometry = useMemo(() => {
    const shape = new Shape(laid(walkable?.outline ?? [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]])); for (const hole of walkable?.holes ?? []) shape.holes.push(new Path(laid(hole)));
    return new ShapeGeometry(shape);
  }, [walkable, minX, maxX, minZ, maxZ]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return painted && (
    <mesh name="painted-shadow" geometry={geometry} position={[0, y + 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={ORDER} receiveShadow raycast={() => null}>
      <shadowMaterial transparent opacity={0.4} depthWrite={false} depthTest={false} />
    </mesh>
  );
}

"use client";

import { CylinderCollider, RigidBody } from "@react-three/rapier";

const SPOTS: [number, number, number][] = [[-1.6, 1, 0.6], [-0.7, 1, 0.2], [-1.2, 2.4, 0.4], [1.4, 1, 2.6]];

/** Barrels with weight: only with `rapierPhysics`, and that is why they have a file of their own, downloaded when they are asked for. */
export function Barrels() {
  return SPOTS.map((at, i) => (
    <RigidBody key={i} position={at} colliders={false} linearDamping={0.6} angularDamping={0.6}>
      <CylinderCollider args={[0.5, 0.4]} density={0.06} friction={0.6} />
      <mesh castShadow receiveShadow><cylinderGeometry args={[0.4, 0.4, 1, 24]} /><meshStandardMaterial color={i % 2 ? "#b0552f" : "#8a5f3c"} roughness={0.7} /></mesh>
    </RigidBody>
  ));
}
export { rapierPhysics } from "@pointclick-engine/engine-renderer-r3f/physics";

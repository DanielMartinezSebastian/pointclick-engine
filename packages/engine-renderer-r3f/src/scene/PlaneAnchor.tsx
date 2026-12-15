"use client";

import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useSceneStore, type GameVec3 } from "@pointclick-engine/engine-core";

import { getCameraFollowOffset, planeWorldOffset } from "./cameraFollow";

/**
 * Grupo en `position` que, si `plane` es un plano de la escena, se desplaza cada frame con su
 * parallax (`planeWorldOffset`). Asi un hotspot o un item de un plano sigue a su imagen y el
 * clic cae donde se ve. Sin `plane`, un grupo quieto.
 */
export function PlaneAnchor({
  plane,
  position = [0, 0, 0],
  rotation,
  children,
}: {
  plane?: string;
  position?: GameVec3;
  rotation?: [number, number, number];
  children: ReactNode;
}) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    if (!plane || !ref.current) return;
    const o = planeWorldOffset(useSceneStore.getState().scene.planes, plane, getCameraFollowOffset());
    ref.current.position.set(position[0] + o[0], position[1] + o[1], position[2] + o[2]);
  });
  return (
    <group ref={ref} position={position} rotation={rotation}>
      {children}
    </group>
  );
}

"use client";

import { useRef, type ReactNode } from "react";
import type { Group } from "three";
import { useSceneStore, type GameVec3 } from "@pointclick-engine/engine-core";
import { useFrame } from "../game";

import { getCameraFollowOffset, planeWorldOffset } from "./cameraFollow";

/**
 * A group at `position` that, if `plane` is a plane of the scene, shifts on every frame with its parallax (`planeWorldOffset`). That way a hotspot or
 * an item of a plane follows its image, and the click falls where it is seen. Without `plane`, a still group.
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

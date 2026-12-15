"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useSceneStore } from "@pointclick-engine/engine-core";
import type {
  GameSceneTransition,
  GameSceneTransitionOnCollision,
} from "@pointclick-engine/engine-core";

import { getCameraFollowOffset, planeWorldOffset } from "./cameraFollow";

const EMPTY_TRANSITIONS: GameSceneTransition[] = [];

function CollisionZone({
  transition,
  onActivate,
  debug,
}: {
  transition: GameSceneTransitionOnCollision;
  onActivate: () => void;
  debug: boolean;
}) {
  const insideRef = useRef(false);

  useFrame(() => {
    const { playerPosition, scene } = useSceneStore.getState();
    const [px, , pz] = playerPosition;
    // Una zona de un plano se desplaza con el (`planeWorldOffset`).
    const [ox, , oz] = planeWorldOffset(scene.planes, transition.plane, getCameraFollowOffset());
    const tx = transition.position[0] + ox;
    const tz = transition.position[2] + oz;
    const [hx, , hz] = transition.halfSize;

    const inside = Math.abs(px - tx) <= hx && Math.abs(pz - tz) <= hz;

    if (inside && !insideRef.current) {
      insideRef.current = true;
      onActivate();
    } else if (!inside) {
      insideRef.current = false;
    }
  });

  const [x, y, z] = transition.position;
  const [hx, hy, hz] = transition.halfSize;

  return (
    <>
      {/* Invisible but clickable collider (always rendered for click detection) */}
      <mesh position={[x, y, z]} raycast={() => null}>
        <boxGeometry args={[hx * 2, hy * 2, hz * 2]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* Debug visualization */}
      {debug && (
        <mesh position={[x, y, z]} raycast={() => null}>
          <boxGeometry args={[hx * 2, hy * 2, hz * 2]} />
          <meshBasicMaterial color="#00ff88" wireframe transparent opacity={0.5} depthWrite={false} />
        </mesh>
      )}
    </>
  );
}

export function SceneTransitions({
  debug = false,
  onTransitionTriggered,
}: {
  debug?: boolean;
  onTransitionTriggered?: (transitionId: string, targetSceneId: string) => void;
}) {
  const transitions = useSceneStore((s) => s.scene.transitions ?? EMPTY_TRANSITIONS);

  return (
    <>
      {transitions.map((transition) => {
        if (transition.kind === "collision") {
          return (
            <CollisionZone
              key={transition.id}
              transition={transition}
              debug={debug}
              onActivate={() =>
                onTransitionTriggered?.(transition.id, transition.targetSceneId)
              }
            />
          );
        }
        return null;
      })}
    </>
  );
}

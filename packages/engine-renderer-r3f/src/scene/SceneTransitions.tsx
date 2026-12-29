"use client";

import { useRef } from "react";
import { useSceneStore } from "@pointclick-engine/engine-core";
import { stepTouchesZone } from "@pointclick-engine/engine-core/advanced";
import type {
  GameSceneTransition,
  GameSceneTransitionOnCollision,
} from "@pointclick-engine/engine-core";
import { useFrame } from "../game";

import { getCameraFollowOffset, planeWorldOffset } from "./cameraFollow";
import { getMoveCommand } from "./moveCommands";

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
  // The movement order it was last tried with: inside the zone, a new order tries again.
  const commandRef = useRef(-1);
  // Where the player was on the previous frame (and with which respawn): the exit is checked with the whole step, not with its end, so that it does
  // not depend on the fps (`stepTouchesZone`).
  const previousRef = useRef<{ x: number; z: number; respawn: number } | null>(null);

  useFrame(() => {
    const { playerPosition, scene, respawnSignal } = useSceneStore.getState();
    const [px, , pz] = playerPosition;
    const previous = previousRef.current;
    // On entering the scene or respawning, the player jumps: that jump is not a step, and only where it lands counts.
    const from: [number, number] = previous && previous.respawn === respawnSignal ? [previous.x, previous.z] : [px, pz];
    previousRef.current = { x: px, z: pz, respawn: respawnSignal };
    // A zone of a plane shifts with it (`planeWorldOffset`).
    const [ox, , oz] = planeWorldOffset(scene.planes, transition.plane, getCameraFollowOffset());
    const tx = transition.position[0] + ox;
    const tz = transition.position[2] + oz;
    const [hx, , hz] = transition.halfSize;

    const inside = stepTouchesZone(from, [px, pz], [tx, tz], [hx, hz]);

    const command = getMoveCommand();
    // On entering, or already inside with a new order (it was closed, and has been opened from the threshold).
    if (inside && (!insideRef.current || command !== commandRef.current)) {
      insideRef.current = true;
      commandRef.current = command;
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

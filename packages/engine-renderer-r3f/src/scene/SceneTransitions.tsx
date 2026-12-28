"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useSceneStore } from "@pointclick-engine/engine-core";
import { stepTouchesZone } from "@pointclick-engine/engine-core/advanced";
import type {
  GameSceneTransition,
  GameSceneTransitionOnCollision,
} from "@pointclick-engine/engine-core";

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
  // La orden de movimiento con la que se intentó por última vez: dentro de la zona, una orden nueva la reintenta.
  const commandRef = useRef(-1);
  // Dónde estaba el jugador en el fotograma anterior (y con qué reaparición): la salida se comprueba con el paso
  // entero, no con el punto final, para que no dependa de los fps (`stepTouchesZone`).
  const previousRef = useRef<{ x: number; z: number; respawn: number } | null>(null);

  useFrame(() => {
    const { playerPosition, scene, respawnSignal } = useSceneStore.getState();
    const [px, , pz] = playerPosition;
    const previous = previousRef.current;
    // Al entrar en la escena o al reaparecer, el jugador salta: ese salto no es un paso y solo cuenta dónde cae.
    const from: [number, number] = previous && previous.respawn === respawnSignal ? [previous.x, previous.z] : [px, pz];
    previousRef.current = { x: px, z: pz, respawn: respawnSignal };
    // Una zona de un plano se desplaza con el (`planeWorldOffset`).
    const [ox, , oz] = planeWorldOffset(scene.planes, transition.plane, getCameraFollowOffset());
    const tx = transition.position[0] + ox;
    const tz = transition.position[2] + oz;
    const [hx, , hz] = transition.halfSize;

    const inside = stepTouchesZone(from, [px, pz], [tx, tz], [hx, hz]);

    const command = getMoveCommand();
    // Al entrar, o ya dentro con una orden nueva (estaba cerrada y se ha abierto desde el umbral).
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

"use client";

import { useImperativeHandle, useRef, type ComponentRef, type ReactNode } from "react";
import { CuboidCollider, Physics, RigidBody, useBeforePhysicsStep, type RapierRigidBody } from "@react-three/rapier";

import { FRAME_PHASE } from "../lighting/framePhases";
import type { PhysicsActorProps, PhysicsBackend, PhysicsBody, PhysicsSolidProps } from "./backend";

const ZERO = { x: 0, y: 0, z: 0 };

function World({ children }: { children: ReactNode }) {
  return <Physics gravity={[0, -20, 0]} updatePriority={FRAME_PHASE.physics}>{children}</Physics>;
}

function Solid({ position, rotation, boxes, friction, children }: PhysicsSolidProps) {
  // `colliders={false}`: without it, Rapier would make every child mesh solid (the debug drawings, the click zones).
  return (
    <RigidBody type="fixed" colliders={false} position={position} rotation={rotation}>
      {boxes.map((box, i) => <CuboidCollider key={i} args={box.halfSize} position={box.position} {...(friction === undefined ? {} : { friction, restitution: 0 })} />)}
      {children}
    </RigidBody>
  );
}

function Actor({ bodyRef, position, box, children }: PhysicsActorProps) {
  const body = useRef<RapierRigidBody>(null), collider = useRef<ComponentRef<typeof CuboidCollider>>(null);
  useImperativeHandle(bodyRef, (): PhysicsBody => ({
    translation: () => body.current?.translation() ?? ZERO,
    linvel: () => body.current?.linvel() ?? ZERO,
    setTranslation: (to) => body.current?.setTranslation(to, true),
    setLinvel: (to) => body.current?.setLinvel(to, true),
    setBox: ({ halfSize: [x, y, z], position: [px, py, pz] = [0, 0, 0] }) => {
      collider.current?.setHalfExtents({ x, y, z });
      collider.current?.setTranslationWrtParent({ x: px, y: py, z: pz });
    },
  }), []);
  return (
    <RigidBody ref={body} type="dynamic" colliders={false} position={position} gravityScale={1.2} linearDamping={7} angularDamping={20} ccd enabledRotations={[false, false, false]}>
      <CuboidCollider ref={collider} args={box.halfSize} position={box.position} friction={0.05} restitution={0} />
      {children}
    </RigidBody>
  );
}

function useBeforeStep(step: (dt: number) => void) {
  useBeforePhysicsStep((world) => step(world.timestep));
}

/**
 * Physics with volume (Rapier): bodies that fall, roll and push each other. It is passed to the viewport with `physics={rapierPhysics}`, and
 * `<RigidBody>` and company work inside too. It needs `@react-three/rapier` installed.
 */
export const rapierPhysics: PhysicsBackend = { World, Solid, Actor, useBeforeStep };

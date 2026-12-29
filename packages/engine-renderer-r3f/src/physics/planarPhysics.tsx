"use client";

import { createContext, useContext, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { Vector3, type Group } from "three";
import { useSceneStore, type GameVec3, type PlanarBody, type PlanarSolid } from "@pointclick-engine/engine-core";
import { activeGroundAreas, BODY_REST_HEIGHT, groundRiseAt, stepPlanarBody } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame, useLayoutEffect } from "../game";

import { FRAME_PHASE } from "../lighting/framePhases";
import type { PhysicsActorProps, PhysicsBackend, PhysicsBody, PhysicsBox, PhysicsSolidProps } from "./backend";

/** The same values it walks with in Rapier: changing the physics does not change the pace. */
const TIMESTEP = 1 / 60;
const LONGEST_FRAME = 0.5;
const GRAVITY = 24;
const DAMPING = 7;
/** Nobody walks further than this in one step: they have been taken there, and are not drawn halfway. */
const JUMP = 1;

type Actor = { body: PlanarBody; previous: { x: number; y: number; z: number }; group: Group | null };
type PlanarWorld = {
  solids: Set<{ group: Group; boxes: readonly PhysicsBox[] }>;
  actors: Set<Actor>;
  beforeStep: Set<{ current: (dt: number) => void }>;
};

const WorldContext = createContext<PlanarWorld | null>(null);
const useWorld = () => useContext(WorldContext)!;
const center = new Vector3();
const ORIGIN: GameVec3 = [0, 0, 0];

/** The boxes in the world, wherever they are now: a solid can hang from something that moves. */
function readSolids(world: PlanarWorld): PlanarSolid[] {
  const out: PlanarSolid[] = [];
  for (const { group, boxes } of world.solids) {
    if (boxes.length === 0) continue;
    group.updateWorldMatrix(true, false);
    const e = group.matrixWorld.elements, rotationY = Math.atan2(-e[2], e[0]);
    for (const { halfSize, position = ORIGIN } of boxes) {
      center.fromArray(position).applyMatrix4(group.matrixWorld);
      out.push({ x: center.x, y: center.y, z: center.z, halfX: halfSize[0], halfY: halfSize[1], halfZ: halfSize[2], rotationY });
    }
  }
  return out;
}

function World({ children }: { children: ReactNode }) {
  const [world] = useState<PlanarWorld>(() => ({ solids: new Set(), actors: new Set(), beforeStep: new Set() }));
  const pending = useRef(0);
  useFrame((_, delta) => {
    if (world.actors.size === 0) return;
    pending.current += Math.min(Math.max(delta, 0), LONGEST_FRAME);
    if (pending.current >= TIMESTEP) {
      const { ground } = useSceneStore.getState().scene, areas = activeGroundAreas(ground), solids = readSolids(world);
      const rest = ground.y + BODY_REST_HEIGHT, restY = (x: number, z: number, y: number) => rest + groundRiseAt(areas, x, z, y - rest);
      while (pending.current >= TIMESTEP) {
        for (const { body, previous } of world.actors) Object.assign(previous, body.position);
        for (const step of world.beforeStep) step.current(TIMESTEP);
        for (const { body } of world.actors) stepPlanarBody(body, solids, { dt: TIMESTEP, restY, gravity: GRAVITY, damping: DAMPING });
        pending.current -= TIMESTEP;
      }
    }
    // Between two steps it is drawn halfway: above 60 frames per second it also walks smoothly.
    const alpha = pending.current / TIMESTEP;
    for (const { body: { position }, previous, group } of world.actors)
      group?.position.set(previous.x + (position.x - previous.x) * alpha, previous.y + (position.y - previous.y) * alpha, previous.z + (position.z - previous.z) * alpha);
  }, FRAME_PHASE.physics);
  return <WorldContext.Provider value={world}>{children}</WorldContext.Provider>;
}

function Solid({ position, rotation, boxes, children }: PhysicsSolidProps) {
  const world = useWorld(), group = useRef<Group>(null);
  useLayoutEffect(() => {
    const solid = { group: group.current!, boxes };
    world.solids.add(solid);
    return () => { world.solids.delete(solid); };
  }, [world, boxes]);
  return <group ref={group} position={position} rotation={rotation}>{children}</group>;
}

function setBox(body: PlanarBody, { halfSize, position }: PhysicsBox) {
  [body.halfX, body.halfY, body.halfZ] = halfSize;
  body.offsetY = position?.[1] ?? 0;
}

function createActor([x, y, z]: PhysicsActorProps["position"], box: PhysicsBox): Actor & { handle: PhysicsBody } {
  const body: PlanarBody = { position: { x, y, z }, velocity: { x: 0, y: 0, z: 0 }, halfX: 0, halfY: 0, halfZ: 0, offsetY: 0 };
  setBox(body, box);
  const previous = { x, y, z };
  return {
    body, previous, group: null,
    handle: {
      translation: () => ({ ...body.position }),
      linvel: () => ({ ...body.velocity }),
      setTranslation: (to) => {
        if (Math.hypot(to.x - body.position.x, to.y - body.position.y, to.z - body.position.z) > JUMP) Object.assign(previous, to);
        Object.assign(body.position, to);
      },
      setLinvel: (to) => { Object.assign(body.velocity, to); },
      setBox: (next) => setBox(body, next),
    },
  };
}

function ActorBody({ bodyRef, position, box, children }: PhysicsActorProps) {
  const world = useWorld(), group = useRef<Group>(null), [actor] = useState(() => createActor(position, box));
  useImperativeHandle(bodyRef, () => actor.handle, [actor]);
  useLayoutEffect(() => {
    const placed = { ...actor, group: group.current };
    world.actors.add(placed);
    return () => { world.actors.delete(placed); };
  }, [world, actor]);
  // Only if it really changes: a Suspense that hides and shows it repeats the effects.
  const [x, y, z] = position, placedAt = useRef(position);
  useLayoutEffect(() => {
    const [px, py, pz] = placedAt.current;
    if (px === x && py === y && pz === z) return;
    placedAt.current = [x, y, z];
    actor.handle.setTranslation({ x, y, z });
  }, [actor, x, y, z]);
  return <group ref={group} position={position}>{children}</group>;
}

function useBeforeStep(step: (dt: number) => void) {
  const world = useWorld(), latest = useRef(step);
  useLayoutEffect(() => { latest.current = step; });
  useEffect(() => {
    world.beforeStep.add(latest);
    return () => { world.beforeStep.delete(latest); };
  }, [world]);
}

/**
 * The default physics: it walks, bumps into boxes and slides along them (`stepPlanarBody`), without downloading an engine. There are no bodies to
 * push or that fall on one another; for that, `rapierPhysics`.
 */
export const planarPhysics: PhysicsBackend = { World, Solid, Actor: ActorBody, useBeforeStep };

"use client";

import { createContext, useContext, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Group } from "three";
import { useSceneStore, type GameVec3, type PlanarBody, type PlanarSolid } from "@pointclick-engine/engine-core";
import { activeGroundAreas, BODY_REST_HEIGHT, groundRiseAt, stepPlanarBody } from "@pointclick-engine/engine-core/advanced";

import { FRAME_PHASE } from "../lighting/framePhases";
import type { PhysicsActorProps, PhysicsBackend, PhysicsBody, PhysicsBox, PhysicsSolidProps } from "./backend";

/** Los mismos valores con los que anda en Rapier: cambiar de física no cambia el paso. */
const TIMESTEP = 1 / 60;
const LONGEST_FRAME = 0.5;
const GRAVITY = 24;
const DAMPING = 7;
/** Más lejos que esto no se anda en un paso: se le ha llevado, y no se dibuja a medio camino. */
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

/** Las cajas en el mundo, donde estén ahora: un sólido puede colgar de algo que se mueve. */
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
    // Entre dos pasos se dibuja a medio camino: a más de 60 fotogramas por segundo también anda seguido.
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
  // Solo si cambia de verdad: un Suspense que lo oculta y lo enseña repite los efectos.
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
 * La física de serie: anda, choca con cajas y resbala por ellas (`stepPlanarBody`), sin descargar un motor. No hay cuerpos
 * que empujar ni que caigan unos sobre otros; para eso, `rapierPhysics`.
 */
export const planarPhysics: PhysicsBackend = { World, Solid, Actor: ActorBody, useBeforeStep };

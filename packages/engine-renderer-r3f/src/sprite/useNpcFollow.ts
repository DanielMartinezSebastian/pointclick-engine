import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Group } from "three";
import { getSceneAnimationState, useSceneStore, type GameSceneNpc, type GameVec3, type NpcFacing } from "@pointclick-engine/engine-core";

import { FRAME_PHASE } from "../lighting/framePhases";
import { stepNpcMotion } from "./npcMotion";

const DEFAULT_DISTANCE = 2.5;
const DEFAULT_SPEED = 4;
/** Distancia a la que un destino de `act.npcWalkTo` cuenta como alcanzado. */
const ARRIVE = 0.08;

export interface NpcMotion {
  moving: boolean;
  facing: NpcFacing;
}

/**
 * Acompañante (`npc.follow`): mueve el grupo del NPC cada fotograma. Si un guion le dio destino
 * (`act.npcWalkTo`), va hasta él, marca la llegada y se queda allí; si no, sigue al jugador hasta quedar a
 * `distance`. Al entrar en una escena aparece junto al jugador. Devuelve si anda y hacia dónde, para su clip.
 * Sin `follow`, no hace nada y el NPC se queda en su `position`.
 */
export function useNpcFollow(npc: GameSceneNpc, groupRef: RefObject<Group | null>): NpcMotion {
  const follow = npc.follow;
  const sceneId = useSceneStore((s) => s.sceneId);
  const position = useRef<GameVec3>([...npc.position]);
  const [motion, setMotion] = useState<NpcMotion>({ moving: false, facing: npc.facing ?? "south" });
  const motionRef = useRef(motion);

  // Al entrar en la escena, junto al jugador (a su izquierda, a la distancia de seguir).
  useEffect(() => {
    if (!follow) return;
    const [x, y, z] = useSceneStore.getState().playerPosition;
    position.current = [x - (follow.distance ?? DEFAULT_DISTANCE) * 0.6, y, z + 0.01];
  }, [follow, sceneId]);

  useFrame((_, delta) => {
    if (!follow || !groupRef.current) return;
    const store = getSceneAnimationState();
    const walk = store.walks[npc.id];
    let target: GameVec3;
    let stopAt: number;
    if (walk && walk.position) {
      target = walk.position;
      stopAt = ARRIVE;
    } else {
      target = useSceneStore.getState().playerPosition;
      stopAt = follow.distance ?? DEFAULT_DISTANCE;
    }
    const next = stepNpcMotion(position.current, target, delta, follow.speed ?? DEFAULT_SPEED, stopAt, motionRef.current.facing);
    position.current = next.position;
    if (next.arrived && walk?.position && !walk.done) {
      store.arrive(npc.id, walk.seq);
    }
    groupRef.current.position.set(...position.current);
    const { moving, facing } = next;
    if (moving !== motionRef.current.moving || facing !== motionRef.current.facing) {
      motionRef.current = { moving, facing };
      setMotion(motionRef.current);
    }
  }, FRAME_PHASE.movement);

  return motion;
}

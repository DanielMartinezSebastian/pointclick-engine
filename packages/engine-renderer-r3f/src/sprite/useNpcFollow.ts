import { useRef, useState, type RefObject } from "react";
import type { Group } from "three";
import { getDialogState, useSceneStore, type GameSceneNpc, type GameVec3, type NpcFacing } from "@pointclick-engine/engine-core";
import { faceToward, getConditionContext, getSceneAnimationState, npcMotionKey, pickParkSpot, shouldRepark, useNpcMotionStore } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";

import { FRAME_PHASE } from "../lighting/framePhases";
import { stepNpcMotion } from "./npcMotion";
import { planNpcPath, throughTo } from "./npcPath";

const DEFAULT_DISTANCE = 2.5;
const DEFAULT_SPEED = 4;
/** Distance at which a destination of `act.npcWalkTo` counts as reached. */
const ARRIVE = 0.08;
const PARK_EVERY_MS = 800;

export interface NpcMotion {
  moving: boolean;
  facing: NpcFacing;
}

/**
 * A companion (`npc.follow`): it moves the group of the NPC on every frame. If a script gave it a destination (`act.npcWalkTo`), it goes there, marks
 * the arrival and stays; if not, it follows the player until it is within `distance`. On entering a scene it appears next to the player. It returns
 * whether it walks and which way, for its clip. Without `follow`, it only moves when it gets `npcWalkTo`; afterwards it keeps its position.
 */
export function useNpcFollow(npc: GameSceneNpc, groupRef: RefObject<Group | null>): NpcMotion {
  const follow = npc.follow;
  const sceneId = useSceneStore((s) => s.sceneId);
  const position = useRef<GameVec3>([...npc.position]);
  const [motion, setMotion] = useState<NpcMotion>({ moving: false, facing: npc.facing ?? "south" });
  const motionRef = useRef(motion);
  const route = useRef<GameVec3[]>([]);
  const routeKey = useRef("");
  const lastTarget = useRef<GameVec3 | null>(null);
  /** `follow.park`: the chosen spot, where the player was when it was chosen, and seconds until it is reconsidered. */
  const park = useRef<{ spot: GameVec3 | null; leader: GameVec3 | null; wait: number }>({ spot: null, leader: null, wait: 0 });

  // On entering the scene, near the player along a walkable route.
  useEffect(() => {
    if (!follow) {
      position.current = [...npc.position];
      route.current = []; routeKey.current = ""; lastTarget.current = null;
      motionRef.current = { moving: false, facing: npc.facing ?? "south" };
      setMotion(motionRef.current);
      return;
    }
    const state = useSceneStore.getState();
    const player = state.playerPosition;
    const beside: GameVec3 = [player[0] - (follow.distance ?? DEFAULT_DISTANCE) * 0.6, player[1], player[2]];
    const spawnPath = planNpcPath(state.scene, getConditionContext(), player, beside, 0);
    position.current = spawnPath.at(-1) ?? [...player];
    park.current = { spot: null, leader: null, wait: 0 };
    route.current = [];
    routeKey.current = "";
    lastTarget.current = null;
  }, [follow, sceneId]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const controlled = useNpcMotionStore.getState().actors[npcMotionKey(sceneId, npc.id)];
    if (controlled) {
      position.current = [...controlled.position];
      groupRef.current.position.set(...controlled.position);
      useSceneStore.getState().setNpcPosition(npc.id, controlled.position);
      if (motionRef.current.moving !== controlled.moving || motionRef.current.facing !== controlled.facing) {
        motionRef.current = { moving: controlled.moving, facing: controlled.facing };
        setMotion(motionRef.current);
      }
      return;
    }
    const store = getSceneAnimationState();
    const walk = store.walks[npc.id];
    if (!follow && (!walk?.position || walk.done)) {
      groupRef.current.position.set(...position.current);
      useSceneStore.getState().setNpcPosition(npc.id, position.current);
      if (motionRef.current.moving) {
        motionRef.current = { ...motionRef.current, moving: false };
        setMotion(motionRef.current);
      }
      return;
    }
    let target: GameVec3;
    let stopAt: number;
    if (walk && walk.position) {
      target = walk.position;
      stopAt = ARRIVE;
    } else if (follow?.park) {
      const leader = useSceneStore.getState().playerPosition;
      park.current.wait -= delta;
      if (park.current.wait <= 0 && !getDialogState().visible) {
        park.current.wait = (follow.park.everyMs ?? PARK_EVERY_MS) / 1000;
        if (shouldRepark(leader, park.current.leader, Math.random)) {
          const spot = pickParkSpot(leader, position.current, follow.park, Math.random);
          if (spot) park.current = { ...park.current, spot, leader: [...leader] };
        }
      }
      target = park.current.spot ?? position.current;
      stopAt = ARRIVE;
    } else if (follow) {
      target = useSceneStore.getState().playerPosition;
      stopAt = follow.distance ?? DEFAULT_DISTANCE;
    } else {
      target = position.current;
      stopAt = 0;
    }
    const scene = useSceneStore.getState().scene;
    const context = getConditionContext();
    const navigationGround = npc.navigationGround ?? scene.ground;
    const key = JSON.stringify([sceneId, walk?.seq, navigationGround, npc.navigationPadding, scene.walls, scene.interactions, context]);
    // A new `park` spot may be very close to the previous one: it is enough that it changes.
    const replan = follow?.park && !walk?.position ? ARRIVE : 0.4;
    const changed = !lastTarget.current || Math.hypot(target[0] - lastTarget.current[0], target[2] - lastTarget.current[2]) > replan;
    if (key !== routeKey.current || changed) {
      route.current = planNpcPath(scene, context, position.current, target, stopAt, navigationGround, npc.navigationPadding);
      if (walk?.position) route.current = throughTo(route.current, position.current, target);
      routeKey.current = key;
      lastTarget.current = [...target];
    }
    const waypoint = getDialogState().visible ? undefined : route.current[0];
    const next = stepNpcMotion(position.current, waypoint ?? position.current, delta, follow?.speed ?? npc.moveSpeed ?? DEFAULT_SPEED, 0, motionRef.current.facing);
    position.current = next.position;
    if (waypoint && next.arrived) route.current.shift();
    if (!route.current.length && walk?.position && !walk.done && Math.hypot(target[0] - position.current[0], target[2] - position.current[2]) <= ARRIVE + 1e-6) {
      store.arrive(npc.id, walk.seq);
    }
    groupRef.current.position.set(...position.current);
    useSceneStore.getState().setNpcPosition(npc.id, position.current);
    const { moving } = next;
    // On reaching its spot it turns towards the player (fnFaceId in the original).
    const facing = follow?.park && !walk?.position && !moving && !route.current.length
      ? faceToward(position.current, useSceneStore.getState().playerPosition, next.facing) : next.facing;
    if (moving !== motionRef.current.moving || facing !== motionRef.current.facing) {
      motionRef.current = { moving, facing };
      setMotion(motionRef.current);
    }
  }, FRAME_PHASE.movement);

  return motion;
}

"use client";

import { useRef } from "react";
import {
  evaluateCondition,
  getGameRuntime,
  useSceneStore,
  type ClockPort,
  type GameVec3,
  type NpcFacing,
} from "@pointclick-engine/engine-core";
import { facingToDirection, getConditionContext } from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";

import {
  directionAngle,
  facingFromAction,
  INITIAL_PLAYER_LIGHT_ANGLE,
  lightingClock,
  playerLightToSceneLight,
  playerFillToSceneLight,
  getHeldItemPose,
  setActivePlayerLight,
  setPlayerLightAngle,
  turnToward,
} from "./playerLight";
import { FRAME_PHASE } from "./framePhases";
import { radiusDepthFactor } from "./backgroundLights";

/**
 * Places the player's light on every frame (`GameRuntime.getPlayerLight()`): at their body plus `offset`, turning towards the direction of their
 * clip, with its flicker, and only if its `when` holds and the scene has `lighting`. It is published with `setActivePlayerLight` for the background
 * and the tints.
 */
export function usePlayerLight(
  getBody: () => GameVec3,
  getAction: () => NpcFacing | "idle",
  clock?: ClockPort,
): void {
  const facingRef = useRef<NpcFacing>("south");
  const angleRef = useRef(INITIAL_PLAYER_LIGHT_ANGLE);

  useEffect(() => () => setActivePlayerLight(null), []);

  useFrame((_, delta) => {
    const light = getGameRuntime()?.getPlayerLight();
    const lighting = useSceneStore.getState().scene.lighting;
    if (!light || !lighting || !evaluateCondition(light.when, getConditionContext())) {
      setActivePlayerLight(null);
      return;
    }
    facingRef.current = facingFromAction(getAction(), facingRef.current);
    // With an object in the hand it points where the frame on the screen looks: when talking, the character faces the front, and so does the beam.
    const pose = light.from === "held-tip" ? getHeldItemPose() : null;
    const target = directionAngle(facingToDirection(pose?.facing ?? facingRef.current));
    angleRef.current = turnToward(angleRef.current, target, delta * 1000);
    // The angle stays in (-pi, pi]: the turn from side to side is decided with it.
    if (angleRef.current > Math.PI) angleRef.current -= 2 * Math.PI;
    else if (angleRef.current <= -Math.PI) angleRef.current += 2 * Math.PI;
    setPlayerLightAngle(angleRef.current);
    const now = (clock ?? lightingClock()).now();
    const body = getBody();
    // From the tip of the object in the hand, if there is one; if not, the body plus `offset`.
    const main = pose
      ? { ...playerLightToSceneLight({ ...light, offset: [0, 0, 0] }, pose.tip, angleRef.current, now) }
      : playerLightToSceneLight(light, body, angleRef.current, now);
    // The warm bounce, next to the hand (or the body): a point light without a profile or flicker.
    const fill = playerFillToSceneLight(light, body, pose, angleRef.current, radiusDepthFactor(body[2], useSceneStore.getState().scene.depthScale));
    setActivePlayerLight(main, fill);
  }, FRAME_PHASE.playerLight);
}

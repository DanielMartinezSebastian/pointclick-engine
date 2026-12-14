"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  evaluateCondition,
  facingToDirection,
  getConditionContext,
  getGameRuntime,
  useSceneStore,
  type ClockPort,
  type GameVec3,
  type NpcFacing,
} from "@pointclick-engine/engine-core";

import {
  directionAngle,
  facingFromAction,
  INITIAL_PLAYER_LIGHT_ANGLE,
  lightingClock,
  playerLightToSceneLight,
  setActivePlayerLight,
  turnToward,
} from "./playerLight";

/**
 * Coloca cada frame la luz del jugador (`GameRuntime.getPlayerLight()`): en su cuerpo mas
 * `offset`, girando hacia la direccion de su clip, con su parpadeo y solo si cumple `when` y la
 * escena tiene `lighting`. La publica con `setActivePlayerLight` para el fondo y los tintes.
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
    const target = directionAngle(facingToDirection(facingRef.current));
    angleRef.current = turnToward(angleRef.current, target, delta * 1000);
    const now = (clock ?? lightingClock()).now();
    setActivePlayerLight(playerLightToSceneLight(light, getBody(), angleRef.current, now));
  });
}

"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  evaluateCondition,
  getGameRuntime,
  useSceneStore,
  type ClockPort,
  type GameVec3,
  type NpcFacing,
} from "@pointclick-engine/engine-core";
import { facingToDirection, getConditionContext } from "@pointclick-engine/engine-core/advanced";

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
    // Con un objeto en la mano apunta hacia donde mira el fotograma que se ve: al hablar el personaje
    // mira de frente y el haz con él.
    const pose = light.from === "held-tip" ? getHeldItemPose() : null;
    const target = directionAngle(facingToDirection(pose?.facing ?? facingRef.current));
    angleRef.current = turnToward(angleRef.current, target, delta * 1000);
    // El ángulo se mantiene en (-pi, pi]: el giro de lado a lado se decide con él.
    if (angleRef.current > Math.PI) angleRef.current -= 2 * Math.PI;
    else if (angleRef.current <= -Math.PI) angleRef.current += 2 * Math.PI;
    setPlayerLightAngle(angleRef.current);
    const now = (clock ?? lightingClock()).now();
    const body = getBody();
    // Desde la punta del objeto en la mano (20.21), si lo hay; si no, el cuerpo más `offset`.
    const main = pose
      ? { ...playerLightToSceneLight({ ...light, offset: [0, 0, 0] }, pose.tip, angleRef.current, now) }
      : playerLightToSceneLight(light, body, angleRef.current, now);
    // El rebote cálido, junto a la mano (o el cuerpo): una puntual sin perfil ni parpadeo.
    const fill = playerFillToSceneLight(light, body, pose, angleRef.current, radiusDepthFactor(body[2], useSceneStore.getState().scene.depthScale));
    setActivePlayerLight(main, fill);
  }, FRAME_PHASE.playerLight);
}

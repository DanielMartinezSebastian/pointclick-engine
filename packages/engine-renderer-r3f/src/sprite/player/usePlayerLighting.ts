"use client";

import { useCallback, type RefObject } from "react";
import type { Mesh } from "three";
import { useSceneStore } from "@pointclick-engine/engine-core";
import type { LightingQuality } from "../../lighting/backgroundLights";
import { getActivePlayerLights, getHeldItemPose, getPlayerLightAngle, ownLightFactor } from "../../lighting/playerLight";
import { useSpriteFocusBlur } from "../../lighting/spriteBlur";
import { useSpriteLightTint } from "../../lighting/spriteTint";
import { usePlayerTone } from "../../lighting/spriteTone";
import { usePlayerLight } from "../../lighting/usePlayerLight";
import type { PhysicsBody } from "../../physics/backend";
import type { MovementAction } from "./heading";

/** The light that reaches the player, and the one they carry. It returns where their feet are. */
export function usePlayerLighting({ meshRef, bodyRef, actionRef, lightingQuality }: { meshRef: RefObject<Mesh | null>; bodyRef: RefObject<PhysicsBody | null>; actionRef: RefObject<MovementAction>; lightingQuality: LightingQuality }) {
  // With light in the scene, the sprite is tinted by the light that reaches its feet.
  const getPlayerFeet = useCallback((): [number, number, number] => {
    const p = bodyRef.current?.translation();
    const pos = p ? [p.x, p.y, p.z] : useSceneStore.getState().playerPosition;
    return [pos[0], pos[1] - 0.95, pos[2]];
  }, [bodyRef]);
  // The flashlight in the hand does not light the player's own back or arm when it points away.
  const getOwnLights = useCallback(
    () => {
      if (!getHeldItemPose()) return null;
      return { ids: getActivePlayerLights().map((l) => l.id), factor: ownLightFactor(getPlayerLightAngle()) };
    },
    [],
  );
  useSpriteLightTint(meshRef, getPlayerFeet, lightingQuality, getOwnLights);
  useSpriteFocusBlur(meshRef);
  usePlayerTone(meshRef, getPlayerFeet);
  // The player's light (`playerLight`): it follows them and points where their clip looks.
  const getPlayerBody = useCallback((): [number, number, number] => {
    const p = bodyRef.current?.translation();
    return p ? [p.x, p.y, p.z] : useSceneStore.getState().playerPosition;
  }, [bodyRef]);
  const getPlayerAction = useCallback(() => actionRef.current, [actionRef]);
  usePlayerLight(getPlayerBody, getPlayerAction);
  return getPlayerFeet;
}

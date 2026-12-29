"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { Euler, Vector3 } from "three";

import { useSceneStore } from "@pointclick-engine/engine-core";
import { CAMERA_POSITION, CAMERA_ROTATION, WORLD_VIEW_HEIGHT } from "@pointclick-engine/engine-renderer-r3f/advanced";

/** World units per pixel of the background (1920x1080 covers the view at rest). */
const UNIT = WORLD_VIEW_HEIGHT / 1080;
const UP = new Vector3(0, 1, 0).applyEuler(new Euler(...CAMERA_ROTATION));

/**
 * Only for the smoke tests (`?test=fast`): `window.__advBgToScreen(bx, by)` gives the point of the screen (px of the document) of a pixel of the
 * background with the camera as it is now, whatever the size of the screen and the following; `window.__advWorldToScreen(x, y, z)`, the same for a
 * point of the world (the player's feet, for example). Without a visual effect.
 */
export function BackgroundProjection() {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    const toScreen = (point: Vector3) => {
      const p = point.project(camera);
      const rect = gl.domElement.getBoundingClientRect();
      return [rect.left + ((p.x + 1) / 2) * rect.width, rect.top + ((1 - p.y) / 2) * rect.height];
    };
    w.__advBgToScreen = (bx: number, by: number) => {
      const { ground } = useSceneStore.getState().scene;
      const centerX = (ground.minX + ground.maxX) / 2;
      return toScreen(
        new Vector3(CAMERA_POSITION[0] + centerX + (bx - 960) * UNIT, CAMERA_POSITION[1], CAMERA_POSITION[2])
          .addScaledVector(UP, (540 - by) * UNIT),
      );
    };
    w.__advWorldToScreen = (x: number, y: number, z: number) => toScreen(new Vector3(x, y, z));
    return () => {
      delete w.__advBgToScreen;
      delete w.__advWorldToScreen;
    };
  }, [camera, gl]);
  return null;
}

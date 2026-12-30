"use client";

import { MathUtils, OrthographicCamera as ThreeOrthoCamera } from "three";
import { useRef } from "react";

import { useSceneStore, type GameVec2 } from "@pointclick-engine/engine-core";
import {
  followLimits,
  followParallaxOffset,
  followStep,
  followTarget,
  followViewHeight,
} from "@pointclick-engine/engine-core/advanced";
import { useEffect, useFrame } from "../game";
import { CAMERA_POSITION, WORLD_VIEW_HEIGHT } from "./cameraConstants";
import { currentLook, lookOffset, lookStep, type LookTravel } from "./cameraLook";
import { pixelStep, setCameraFollowOffset, toPixels, viewToWorld, worldToView } from "./cameraFollow";

export function CameraController() {
  const groundCenterXRef = useRef<number>(0);
  const prevSceneIdRef = useRef<string>("");
  const halfViewWRef = useRef<number>(0);
  const sceneId = useSceneStore((s) => s.sceneId);

  useEffect(() => {
    const { scene: { ground } } = useSceneStore.getState();
    groundCenterXRef.current = (ground.minX + ground.maxX) / 2;
  }, [sceneId]);

  const followRef = useRef<GameVec2>([0, 0]), travelRef = useRef<LookTravel | null>(null);
  useEffect(() => () => setCameraFollowOffset([0, 0]), []);

  useFrame(({ camera, size }, delta) => {
    const {
      playerPosition,
      scene: { ground, camera: sceneCamera, playerSpawn, pixelArt },
    } = useSceneStore.getState();

    // Following (ADR-0015): the camera slides on its plane towards the player, within the limits of `camera.follow`. The background stays fixed in
    // the world, so the painted floor stays in place; the planes shift by their `depth` (`planeParallaxShift`).
    const follow = sceneCamera?.follow;
    if (follow) {
      const centerX = groundCenterXRef.current;
      const player = worldToView(playerPosition, centerX);
      const rest = worldToView(playerSpawn, centerX);
      // The limits depend on the screen: upright (or very wide) the view does not cover the background, and the camera has to be able to go all over
      // it so as not to lose the player.
      const limits = followLimits(WORLD_VIEW_HEIGHT, BACKGROUND_ASPECT, Math.max(1, size.width) / Math.max(1, size.height), follow);
      // A script may lead it somewhere else (`act.lookAt`).
      const look = currentLook();
      const target = followTarget(follow, look?.point ? lookOffset(look.point, BACKGROUND_ASPECT) : [player[0], player[1] - rest[1]], limits);
      const isSceneTransition = prevSceneIdRef.current !== sceneId;
      prevSceneIdRef.current = sceneId;
      const led = lookStep(travelRef, look, isSceneTransition ? target : followRef.current, target, performance.now());
      followRef.current = isSceneTransition
        ? target
        : led ?? followStep(followRef.current, target, delta * 1000, follow.smoothing);
      const offset = toPixels(followRef.current, pixelStep(pixelArt, WORLD_VIEW_HEIGHT));
      const world = viewToWorld(offset);
      camera.position.set(
        CAMERA_POSITION[0] + centerX + world[0],
        CAMERA_POSITION[1] + world[1],
        CAMERA_POSITION[2] + world[2],
      );
      // The planes only shift by depth within the margin of `follow`; the rest of the way is a flat pan.
      setCameraFollowOffset(followParallaxOffset(follow, offset));
      return;
    }
    if (followRef.current[0] !== 0 || followRef.current[1] !== 0) {
      // It comes from a scene with following: back to the height at rest.
      camera.position.setY(CAMERA_POSITION[1]);
      camera.position.setZ(CAMERA_POSITION[2]);
      followRef.current = [0, 0];
    }
    setCameraFollowOffset(followRef.current);

    const zoom = (camera as ThreeOrthoCamera).zoom;
    const halfViewW = size.width / (2 * zoom);
    const groundCenterX = groundCenterXRef.current;
    const minCamX = ground.minX + halfViewW;
    const maxCamX = ground.maxX - halfViewW;
    const within = (x: number) => (minCamX <= maxCamX ? MathUtils.clamp(x, minCamX, maxCamX) : groundCenterX);
    // Here too a script may lead it somewhere else: across, which is the only way this camera moves.
    const look = currentLook(), clampedX = within(look?.point ? groundCenterX + lookOffset(look.point, BACKGROUND_ASPECT)[0] : playerPosition[0]);
    const led = lookStep(travelRef, look, [camera.position.x, 0], [clampedX, 0], performance.now());

    // Snap camera position when scene changes, lerp for normal movement within scene. A canvas that takes
    // the new scene's size a few frames later changes the limits: that is not movement either.
    const isSceneTransition = prevSceneIdRef.current !== sceneId;
    if (isSceneTransition || halfViewWRef.current !== halfViewW) {
      camera.position.setX(clampedX);
      prevSceneIdRef.current = sceneId;
      halfViewWRef.current = halfViewW;
    } else if (led) {
      camera.position.setX(led[0]);
    } else {
      camera.position.setX(MathUtils.lerp(camera.position.x, clampedX, 0.1));
    }
  });

  return null;
}

/** Proportions of the backgrounds (1920x1080). */
const BACKGROUND_ASPECT = 16 / 9;

export function CameraFitHeight({ desiredWorldHeight = WORLD_VIEW_HEIGHT }: { desiredWorldHeight?: number }) {
  useFrame(({ camera, size }) => {
    const cam = camera as ThreeOrthoCamera;
    if (!cam) return;

    const pixelHeight = Math.max(
      1,
      size.height || (typeof window === "undefined" ? 800 : window.innerHeight),
    );
    // While following, the view comes just close enough for the camera not to show the edges of the background.
    const follow = useSceneStore.getState().scene.camera?.follow;
    const worldHeight = followViewHeight(
      desiredWorldHeight,
      BACKGROUND_ASPECT,
      Math.max(1, size.width) / pixelHeight,
      follow,
    );
    const targetZoom = pixelHeight / worldHeight;

    if (Math.abs(cam.zoom - targetZoom) <= 0.0001) return;
    cam.zoom = targetZoom;
    cam.updateProjectionMatrix();
  });

  return null;
}
"use client";

import { useFrame } from "@react-three/fiber";
import { MathUtils, OrthographicCamera as ThreeOrthoCamera } from "three";
import { useRef, useEffect } from "react";

import { useSceneStore, type GameVec2 } from "@pointclick-engine/engine-core";
import {
  followLimits,
  followParallaxOffset,
  followStep,
  followTarget,
  followViewHeight,
} from "@pointclick-engine/engine-core/advanced";
import { CAMERA_POSITION, WORLD_VIEW_HEIGHT } from "./cameraConstants";
import { setCameraFollowOffset, viewToWorld, worldToView } from "./cameraFollow";

export function CameraController() {
  const groundCenterXRef = useRef<number>(0);
  const prevSceneIdRef = useRef<string>("");
  const halfViewWRef = useRef<number>(0);
  const sceneId = useSceneStore((s) => s.sceneId);

  useEffect(() => {
    const { scene: { ground } } = useSceneStore.getState();
    groundCenterXRef.current = (ground.minX + ground.maxX) / 2;
  }, [sceneId]);

  const followRef = useRef<GameVec2>([0, 0]);
  useEffect(() => () => setCameraFollowOffset([0, 0]), []);

  useFrame(({ camera, size }, delta) => {
    const {
      playerPosition,
      scene: { ground, camera: sceneCamera, playerSpawn },
    } = useSceneStore.getState();

    // Seguimiento (ADR-0015): la camara se traslada en su plano hacia el jugador, dentro de los
    // limites de `camera.follow`. El fondo queda fijo en el mundo, asi que el suelo pintado no se
    // descoloca; los planos se desplazan segun su `depth` (`planeParallaxShift`).
    const follow = sceneCamera?.follow;
    if (follow) {
      const centerX = groundCenterXRef.current;
      const player = worldToView(playerPosition, centerX);
      const rest = worldToView(playerSpawn, centerX);
      // Los topes dependen de la pantalla: en vertical (o muy ancha) la vista no cubre el fondo y
      // la camara tiene que poder recorrerlo entero para no perder al jugador.
      const limits = followLimits(WORLD_VIEW_HEIGHT, BACKGROUND_ASPECT, Math.max(1, size.width) / Math.max(1, size.height), follow);
      const target = followTarget(follow, [player[0], player[1] - rest[1]], limits);
      const isSceneTransition = prevSceneIdRef.current !== sceneId;
      prevSceneIdRef.current = sceneId;
      followRef.current = isSceneTransition
        ? target
        : followStep(followRef.current, target, delta * 1000, follow.smoothing);
      const [ox, oy] = followRef.current;
      const world = viewToWorld([ox, oy]);
      camera.position.set(
        CAMERA_POSITION[0] + centerX + world[0],
        CAMERA_POSITION[1] + world[1],
        CAMERA_POSITION[2] + world[2],
      );
      // Los planos solo se desplazan por profundidad dentro del margen de `follow`; el resto del
      // recorrido es un barrido plano.
      setCameraFollowOffset(followParallaxOffset(follow, followRef.current));
      return;
    }
    if (followRef.current[0] !== 0 || followRef.current[1] !== 0) {
      // Viene de una escena con seguimiento: vuelve a la altura de reposo.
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
    const targetX = playerPosition[0];
    const clampedX =
      minCamX <= maxCamX ? MathUtils.clamp(targetX, minCamX, maxCamX) : groundCenterX;

    // Snap camera position when scene changes, lerp for normal movement within scene. A canvas that takes
    // the new scene's size a few frames later changes the limits: that is not movement either.
    const isSceneTransition = prevSceneIdRef.current !== sceneId;
    if (isSceneTransition || halfViewWRef.current !== halfViewW) {
      camera.position.setX(clampedX);
      prevSceneIdRef.current = sceneId;
      halfViewWRef.current = halfViewW;
    } else {
      camera.position.setX(MathUtils.lerp(camera.position.x, clampedX, 0.1));
    }
  });

  return null;
}

/** Proporcion de los fondos (1920x1080). */
const BACKGROUND_ASPECT = 16 / 9;

export function CameraFitHeight({ desiredWorldHeight = WORLD_VIEW_HEIGHT }: { desiredWorldHeight?: number }) {
  useFrame(({ camera, size }) => {
    const cam = camera as ThreeOrthoCamera;
    if (!cam) return;

    const pixelHeight = Math.max(
      1,
      size.height || (typeof window === "undefined" ? 800 : window.innerHeight),
    );
    // Con seguimiento, la vista se acerca lo justo para que la camara no enseñe los bordes del fondo.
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
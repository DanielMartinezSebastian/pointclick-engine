"use client";

import { useCallback, useRef, useState } from "react";
import { Vector2 } from "three";
import { useSceneStore, type GameSceneWall, type WallToolMode } from "@pointclick-engine/engine-core";
import { useEffect } from "../../game";
import type { WallResizeHandle } from "../../scene/SceneWalls";

type WallPointStart = { point: Vector2; resetSignal: number };
type WallPointPreview = { start: Vector2; end: Vector2; resetSignal: number };
type WallInteraction =
  | { mode: "move"; index: number; offsetX: number; offsetZ: number }
  | { mode: "resize"; index: number; handle: WallResizeHandle }
  | null;

const MIN_WALL_HALF_EXTENT = 0.15;

function getWallAxes(rotationY: number) {
  return {
    axisX: new Vector2(Math.cos(rotationY), -Math.sin(rotationY)),
    axisZ: new Vector2(Math.sin(rotationY), Math.cos(rotationY)),
  };
}

function projectDistance(originX: number, originZ: number, pointX: number, pointZ: number, axis: Vector2) {
  return (pointX - originX) * axis.x + (pointZ - originZ) * axis.y;
}

/** The walls that are drawn, moved and resized with the mouse, in the editor (`debug`). It has nothing to do with playing. */
export function useWallEditing({ debug, wallToolMode, wallPointResetSignal, groundY, clampToPlayableArea, addWallWithData, onSelectWall, updateSelectedWall }: {
  debug: boolean;
  wallToolMode: WallToolMode;
  wallPointResetSignal: number;
  groundY: number;
  clampToPlayableArea: (x: number, z: number) => { x: number; z: number };
  addWallWithData?: (wall: GameSceneWall) => void;
  onSelectWall?: (index: number) => void;
  updateSelectedWall?: (updater: (wall: GameSceneWall) => GameSceneWall) => void;
}) {
  const [wallPointPreviewState, setWallPointPreviewState] = useState<WallPointPreview | null>(null);
  const wallInteractionRef = useRef<WallInteraction>(null);
  const wallPointStartRef = useRef<WallPointStart | null>(null);
  const drawing = debug && wallToolMode === "points";

  /** A click on the floor with the tool that draws walls from point to point. */
  const placePoint = useCallback((x: number, z: number) => {
    const clamped = clampToPlayableArea(x, z);
    const clickedPoint = new Vector2(clamped.x, clamped.z);
    const startPoint =
      wallPointStartRef.current?.resetSignal === wallPointResetSignal
        ? wallPointStartRef.current.point
        : null;

    if (!startPoint) {
      wallPointStartRef.current = { point: clickedPoint, resetSignal: wallPointResetSignal };
      setWallPointPreviewState({ start: clickedPoint, end: clickedPoint, resetSignal: wallPointResetSignal });
      return;
    }

    const dx = clickedPoint.x - startPoint.x;
    const dz = clickedPoint.y - startPoint.y;
    const length = Math.sqrt(dx * dx + dz * dz);

    if (length < MIN_WALL_HALF_EXTENT * 2) {
      setWallPointPreviewState({ start: startPoint, end: clickedPoint, resetSignal: wallPointResetSignal });
      return;
    }

    // Default wall height matches addWall in sceneEditorStore — tall enough
    // that a subsequent default opening (full-height minus a thin lintel)
    // clears the character sprite's worst-case height.
    const halfHeight = 4;
    const halfThickness = 0.25;
    const centerX = (startPoint.x + clickedPoint.x) / 2;
    const centerZ = (startPoint.y + clickedPoint.y) / 2;
    const rotationY = -Math.atan2(dz, dx);

    addWallWithData?.({
      position: [centerX, groundY + halfHeight, centerZ],
      rotationY,
      halfSize: [Math.max(MIN_WALL_HALF_EXTENT, length / 2), halfHeight, halfThickness],
    });

    wallPointStartRef.current = { point: clickedPoint, resetSignal: wallPointResetSignal };
    setWallPointPreviewState({ start: clickedPoint, end: clickedPoint, resetSignal: wallPointResetSignal });
  }, [addWallWithData, clampToPlayableArea, groundY, wallPointResetSignal]);

  const stopWallInteraction = useCallback(() => {
    wallInteractionRef.current = null;
  }, []);

  const handleStartWallMove = useCallback((index: number, pointX: number, pointZ: number) => {
    const wall = useSceneStore.getState().scene.walls[index];
    if (!wall) return;
    wallInteractionRef.current = {
      mode: "move",
      index,
      offsetX: pointX - wall.position[0],
      offsetZ: pointZ - wall.position[2],
    };
  }, []);

  const handleStartWallResize = useCallback((index: number, handle: WallResizeHandle) => {
    onSelectWall?.(index);
    wallInteractionRef.current = {
      mode: "resize",
      index,
      handle,
    };
  }, [onSelectWall]);

  const handleHoverWorld = useCallback((x: number, z: number) => {
    const interaction = wallInteractionRef.current;
    if (!interaction) return;
    if (!updateSelectedWall) return;

    // Read the wall via the interaction's own index — NOT the DI
    // `selectedWallIndex` prop. The latter is captured by closure and lags
    // behind the store by one render cycle, so the very first `onPointerMove`
    // after a click sees the stale value `null` and the drag never starts.
    const sceneState = useSceneStore.getState();
    const wall = sceneState.scene.walls[interaction.index];
    if (!wall) return;

    if (interaction.mode === "move") {
      const nextX = x - interaction.offsetX;
      const nextZ = z - interaction.offsetZ;
      updateSelectedWall((prev) => ({
        ...prev,
        position: [nextX, prev.position[1], nextZ],
      }));
      return;
    }

    // resize: project the cursor onto the wall's local X (length) or Z (thickness)
    // axis, halve the resulting distance from the wall's center, and clamp to
    // a sane minimum. The wall's center stays fixed during resize.
    const rotationY = wall.rotationY ?? 0;
    const { axisX, axisZ } = getWallAxes(rotationY);
    const projX = projectDistance(wall.position[0], wall.position[2], x, z, axisX);
    const projZ = projectDistance(wall.position[0], wall.position[2], x, z, axisZ);

    updateSelectedWall((prev) => {
      const halfSize = [...prev.halfSize] as [number, number, number];
      switch (interaction.handle) {
        case "x+":
          halfSize[0] = Math.max(MIN_WALL_HALF_EXTENT, projX);
          break;
        case "x-":
          halfSize[0] = Math.max(MIN_WALL_HALF_EXTENT, -projX);
          break;
        case "z+":
          halfSize[2] = Math.max(MIN_WALL_HALF_EXTENT, projZ);
          break;
        case "z-":
          halfSize[2] = Math.max(MIN_WALL_HALF_EXTENT, -projZ);
          break;
      }
      return { ...prev, halfSize };
    });
  }, [updateSelectedWall]);

  const handleHoverPointWallTool = useCallback((x: number, z: number) => {
    if (!debug || wallToolMode !== "points") return;
    const startPoint =
      wallPointStartRef.current?.resetSignal === wallPointResetSignal
        ? wallPointStartRef.current.point
        : null;
    if (!startPoint) return;
    const clamped = clampToPlayableArea(x, z);
    setWallPointPreviewState({
      start: startPoint,
      end: new Vector2(clamped.x, clamped.z),
      resetSignal: wallPointResetSignal,
    });
  }, [clampToPlayableArea, debug, wallPointResetSignal, wallToolMode]);

  useEffect(() => {
    window.addEventListener("pointerup", stopWallInteraction);
    return () => {
      window.removeEventListener("pointerup", stopWallInteraction);
    };
  }, [stopWallInteraction]);

  const wallPointPreview =
    debug && wallToolMode === "points" && wallPointPreviewState?.resetSignal === wallPointResetSignal
      ? wallPointPreviewState
      : null;
  /** A wall is being dragged: the click that ends it is not for walking. */
  const isDragging = useCallback(() => wallInteractionRef.current !== null, []);
  const hover = useCallback((x: number, z: number) => { handleHoverWorld(x, z); handleHoverPointWallTool(x, z); }, [handleHoverWorld, handleHoverPointWallTool]);
  return { drawing, placePoint, isDragging, hover, preview: wallPointPreview, startMove: handleStartWallMove, startResize: handleStartWallResize };
}

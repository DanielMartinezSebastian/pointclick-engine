"use client";

import { useMemo } from "react";

import {
  evaluateCondition,
  type GameSceneWall,
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
} from "@pointclick-engine/engine-core";
import { walkableEdges } from "@pointclick-engine/engine-core/advanced";
import { usePhysics } from "../physics/backend";
import { SceneWallPlane } from "./SceneWallPlane";
import { computeWallSegments } from "./wallSegments";

/** Thickness with which each edge of `ground.walkable` is drawn in debug. */
const WALKABLE_EDGE_THICKNESS = 0.2;

export type WallResizeHandle = "x+" | "x-" | "z+" | "z-";

export function SceneWalls({
  debug,
  opacityMode = "wireframe",
  interactionsEnabled = true,
  onStartWallMove,
  onStartWallResize,
  selectedWallIndex = null,
  onSelectWall,
}: {
  debug: boolean;
  /** `wireframe` (default) or `opaque` (translucent solids). */
  opacityMode?: "wireframe" | "opaque";
  /**
   * When false, all wall meshes ignore pointer events — used while the
   * camera is in `free` mode so OrbitControls drag doesn't accidentally
   * select / move a wall. Defaults to true (normal editor behaviour).
   */
  interactionsEnabled?: boolean;
  onStartWallMove: (index: number, pointX: number, pointZ: number) => void;
  onStartWallResize: (index: number, handle: WallResizeHandle) => void;
  /** Currently selected wall index for debug editor (injected via DI). */
  selectedWallIndex?: number | null;
  /** Callback to select a wall in the editor (injected via DI). */
  onSelectWall?: (index: number) => void;
}) {
  const { Solid } = usePhysics();
  const isOpaque = opacityMode === "opaque";
  const walls = useSceneStore((s) => s.scene.walls);
  const ground = useSceneStore((s) => s.scene.ground);
  // Edges of the walkable area, only to see them in debug: `stepInsideWalkable` is what stops the joystick and the keyboard. Three's turn: the local
  // x axis follows the edge.
  const walkableBounds = useMemo(
    () => (ground.walkable ? walkableEdges(ground.walkable) : []).map(({ a, b }) => {
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      return {
        position: [(a[0] + b[0]) / 2, ground.y + 0.05, (a[1] + b[1]) / 2] as [number, number, number],
        rotationY: Math.atan2(-dz, dx),
        length: Math.hypot(dx, dz),
      };
    }),
    [ground],
  );
  // A wall with `when` only collides while it holds. The index is kept (the wall editor uses it), so the inactive ones are skipped instead of
  // filtered out.
  const sceneId = useSceneStore((s) => s.sceneId);
  const flags = useWorldStateStore((s) => s.flags);
  const visitedSceneIds = useWorldStateStore((s) => s.visitedSceneIds);
  const inventory = useInventoryStateStore((s) => s.slots);
  const placedItems = usePlacedItemsStateStore((s) => s.items);
  const active = useMemo(
    () => {
      const ctx = { flags, inventory, placedItems, sceneId, visitedSceneIds };
      return walls.map((wall) => evaluateCondition(wall.when, ctx));
    },
    [walls, flags, inventory, placedItems, sceneId, visitedSceneIds],
  );
  // Decompose each wall into solid segments around its openings: each one collides on its own
  // (real holes) and has its own debug mesh (real visual hole — no overlay).
  const solids = useMemo(() => walls.map((wall) => computeWallSegments(wall.halfSize, wall.openings)), [walls]);
  // Returning null from raycast removes the mesh from the picking pass, so
  // OrbitControls drag never produces an onPointerDown on a wall element.
  const blockRaycast = interactionsEnabled ? undefined : () => null;

  return (
    <>
      {walls.map((wall: GameSceneWall, i: number) => {
        if (!active[i]) return null;
        const segments = solids[i];
        const isSelected = selectedWallIndex === i;

        return (
          <Solid key={i} position={wall.position} rotation={[0, wall.rotationY, 0]} boxes={segments}>
            {debug && (
              <>
                {/* One wireframe mesh per segment — the gaps ARE the openings */}
                {segments.map((seg, si) => (
                  <mesh
                    key={si}
                    position={seg.position}
                    raycast={blockRaycast}
                    onPointerDown={interactionsEnabled ? (e) => {
                      e.stopPropagation();
                      onSelectWall?.(i);
                      onStartWallMove(i, e.point.x, e.point.z);
                    } : undefined}
                  >
                    <boxGeometry
                      args={[seg.halfSize[0] * 2, seg.halfSize[1] * 2, seg.halfSize[2] * 2]}
                    />
                    <meshBasicMaterial
                      color={isSelected ? "#ffff00" : "#ff4400"}
                      wireframe={!isOpaque}
                      transparent={isOpaque}
                      opacity={isOpaque ? 0.65 : 1}
                      depthWrite={!isOpaque}
                    />
                  </mesh>
                ))}

                {/* Resize handles — hidden when interactions are blocked
                    (e.g. free camera mode) since they would just clutter
                    the view without responding to clicks. */}
                {isSelected && interactionsEnabled && (
                  <>
                    <mesh
                      position={[wall.halfSize[0], 0, 0]}
                      raycast={blockRaycast}
                      onPointerDown={interactionsEnabled ? (e) => {
                        e.stopPropagation();
                        onStartWallResize(i, "x+");
                      } : undefined}
                    >
                      <boxGeometry args={[0.35, 0.35, 0.35]} />
                      <meshBasicMaterial color="#00d8ff" />
                    </mesh>
                    <mesh
                      position={[-wall.halfSize[0], 0, 0]}
                      raycast={blockRaycast}
                      onPointerDown={interactionsEnabled ? (e) => {
                        e.stopPropagation();
                        onStartWallResize(i, "x-");
                      } : undefined}
                    >
                      <boxGeometry args={[0.35, 0.35, 0.35]} />
                      <meshBasicMaterial color="#00d8ff" />
                    </mesh>
                    <mesh
                      position={[0, 0, wall.halfSize[2]]}
                      raycast={blockRaycast}
                      onPointerDown={interactionsEnabled ? (e) => {
                        e.stopPropagation();
                        onStartWallResize(i, "z+");
                      } : undefined}
                    >
                      <boxGeometry args={[0.35, 0.35, 0.35]} />
                      <meshBasicMaterial color="#ff00aa" />
                    </mesh>
                    <mesh
                      position={[0, 0, -wall.halfSize[2]]}
                      raycast={blockRaycast}
                      onPointerDown={interactionsEnabled ? (e) => {
                        e.stopPropagation();
                        onStartWallResize(i, "z-");
                      } : undefined}
                    >
                      <boxGeometry args={[0.35, 0.35, 0.35]} />
                      <meshBasicMaterial color="#ff00aa" />
                    </mesh>
                  </>
                )}
              </>
            )}
          </Solid>
        );
      })}

      {debug && walkableBounds.map((edge, i) => (
        <mesh key={`walkable-${i}`} position={edge.position} rotation={[0, edge.rotationY, 0]} raycast={() => null}>
          <boxGeometry args={[edge.length, 0.05, WALKABLE_EDGE_THICKNESS]} />
          <meshBasicMaterial color="#00e5ff" />
        </mesh>
      ))}

      {/* Wall texture planes — rendered outside the solid, camera-facing */}
      {walls.map((wall: GameSceneWall, i: number) =>
        wall.textureUrl ? (
          <SceneWallPlane key={`wall-plane-${i}`} wall={wall} renderOrder={i} />
        ) : null,
      )}
    </>
  );
}

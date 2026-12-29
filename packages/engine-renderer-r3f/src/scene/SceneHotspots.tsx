"use client";

import type { ThreeEvent } from "@react-three/fiber";
import { useSceneStore, type GameSceneHotspot } from "@pointclick-engine/engine-core";

import type { DraggedInventoryPayload } from "../inventory/SceneDropTargets";
import { DROP_HIT_SCALE, pointInVolume, resolveDropOwner, yieldsToEarlierHotspot, type VolumeLike } from "./hotspotLogic";
import { PlaneAnchor } from "./PlaneAnchor";

export type SceneHotspotsProps = {
  hotspots: readonly GameSceneHotspot[];
  /** Item being dragged now, or `null`. */
  draggedStack: DraggedInventoryPayload | null;
  /** Targets of `SceneDropTargets`: if the point falls on one, it wins. */
  dropTargets: readonly VolumeLike[];
  onActivate: (hotspot: GameSceneHotspot, screenPosition: { x: number; y: number }) => void;
  onDropItem: (hotspot: GameSceneHotspot, itemId: string) => void;
  debug?: boolean;
};

function toTuple(e: ThreeEvent<PointerEvent>): [number, number, number] {
  return [e.point.x, e.point.y, e.point.z];
}

/**
 * Clickable volumes of the hotspots (NPCs included: they are already in `scene.hotspots`). Without hotspots it renders nothing. The click does NOT
 * reach the floor (there is no click-to-move) unless it falls on a drop target. With `scene.hotspotPick === "listOrder"`, among overlapping volumes
 * the first of the list wins, not the closest.
 */
export function SceneHotspots({
  hotspots,
  draggedStack,
  dropTargets,
  onActivate,
  onDropItem,
  debug = false,
}: SceneHotspotsProps) {
  const listOrder = useSceneStore((s) => s.scene.hotspotPick === "listOrder");
  if (hotspots.length === 0) return null;
  // Is there another hotspot under the pointer, earlier in the list? Then this one lets the event through to it.
  const yields = (e: ThreeEvent<PointerEvent>, index: number) =>
    listOrder && yieldsToEarlierHotspot(e.intersections, index);
  const k = DROP_HIT_SCALE * 2;
  return (
    <>
      {hotspots.map((hotspot, index) => {
        const [hx, hy, hz] = hotspot.halfSize;
        return (
          <PlaneAnchor
            key={hotspot.id}
            plane={hotspot.plane}
            position={hotspot.position}
            rotation={[0, hotspot.rotationY ?? 0, 0]}
          >
            <mesh
              userData={{ hotspotIndex: index }}
              onPointerDown={(e) => {
                if (draggedStack || yields(e, index)) return;
                // On a target, the click goes its usual way (inspection / floor).
                if (dropTargets.some((t) => pointInVolume(toTuple(e), t))) return;
                e.stopPropagation();
                onActivate(hotspot, { x: e.clientX, y: e.clientY });
              }}
              onPointerUp={(e) => {
                if (!draggedStack || yields(e, index)) return;
                if (resolveDropOwner(toTuple(e), dropTargets) === "target") return;
                e.stopPropagation();
                onDropItem(hotspot, draggedStack.stack.id);
              }}
            >
              <boxGeometry args={[hx * k, hy * k, hz * k]} />
              <meshBasicMaterial transparent opacity={0.01} depthWrite={false} colorWrite={false} />
            </mesh>
            {debug && (
              <mesh raycast={() => null}>
                <boxGeometry args={[hx * k, hy * k, hz * k]} />
                <meshBasicMaterial color="#ffb347" wireframe transparent opacity={0.8} depthWrite={false} />
              </mesh>
            )}
          </PlaneAnchor>
        );
      })}
    </>
  );
}

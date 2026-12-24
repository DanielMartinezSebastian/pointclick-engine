"use client";

import type { ThreeEvent } from "@react-three/fiber";
import { useSceneStore, type GameSceneHotspot } from "@pointclick-engine/engine-core";

import type { DraggedInventoryPayload } from "../inventory/SceneDropTargets";
import { DROP_HIT_SCALE, pointInVolume, resolveDropOwner, yieldsToEarlierHotspot, type VolumeLike } from "./hotspotLogic";
import { PlaneAnchor } from "./PlaneAnchor";

export type SceneHotspotsProps = {
  hotspots: readonly GameSceneHotspot[];
  /** Item arrastrado ahora, o `null`. */
  draggedStack: DraggedInventoryPayload | null;
  /** Dianas de `SceneDropTargets`: si el punto cae en una, gana ella. */
  dropTargets: readonly VolumeLike[];
  onActivate: (hotspot: GameSceneHotspot, screenPosition: { x: number; y: number }) => void;
  onDropItem: (hotspot: GameSceneHotspot, itemId: string) => void;
  debug?: boolean;
};

function toTuple(e: ThreeEvent<PointerEvent>): [number, number, number] {
  return [e.point.x, e.point.y, e.point.z];
}

/**
 * Volumenes clicables de los hotspots (los NPC incluidos: llegan ya proyectados en
 * `scene.hotspots`). Sin hotspots no renderiza nada. El click NO llega al suelo
 * (no hay click-to-move) salvo que caiga sobre una diana de arrastre.
 * Con `scene.hotspotPick === "listOrder"`, entre volúmenes solapados gana el primero de la lista y no el más cercano.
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
  // ¿Hay bajo el puntero otro hotspot anterior en la lista? Entonces este deja pasar el evento hacia él.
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
                // Sobre una diana, el click sigue su camino de siempre (inspeccion / suelo).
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

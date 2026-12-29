"use client";
// Where one can walk now, over the room: in green, the floor; in red, the pieces the game has closed. It goes inside the canvas of the game.
import { useEffect, useMemo } from "react";
import { DoubleSide, type BufferGeometry } from "three";
import { useSceneStore, useWorldStateStore } from "@pointclick-engine/engine-core";
import { activeWalkable } from "@pointclick-engine/engine-core/advanced";
import { useDebugFloorStore } from "../../store/debugFloorStore";
import { floorEdges, floorFill } from "./floorShape";

/** From `ground.y` to the feet. */
const FEET = 0.2;
/** Over everything the room paints. */
const ON_TOP = 1000;
const OPEN = "#2bff6a", CLOSED = "#ff2b2b";

export function WalkableFloor() {
  return useDebugFloorStore((s) => s.on) ? <Floor /> : null;
}

function Floor() {
  const ground = useSceneStore((s) => s.scene.ground), base = ground.walkable;
  // The same floor is always the same object: it only changes when a piece opens or closes.
  const now = useWorldStateStore(() => activeWalkable(ground));
  const drawn = useMemo(() => {
    if (!base) return null;
    const holes = base.holes ?? [], shut = (now?.holes ?? []).filter((hole) => !holes.includes(hole));
    return { open: floorFill(base.outline, holes), edges: floorEdges([base.outline, ...holes]), shut: shut.map((outline) => floorFill(outline)), shutEdges: floorEdges(shut) };
  }, [base, now]);
  useEffect(() => () => { if (drawn) for (const geometry of [drawn.open, drawn.edges, ...drawn.shut, drawn.shutEdges]) geometry.dispose(); }, [drawn]);
  if (!drawn) return null;
  const fill = (geometry: BufferGeometry, color: string, opacity: number, order: number) => (
    <mesh key={geometry.uuid} geometry={geometry} renderOrder={ON_TOP + order} raycast={() => null} frustumCulled={false}>
      <meshBasicMaterial color={color} side={DoubleSide} transparent opacity={opacity} depthTest={false} depthWrite={false} toneMapped={false} />
    </mesh>
  );
  const edge = (geometry: BufferGeometry, color: string, order: number) => (
    <lineSegments key={geometry.uuid} geometry={geometry} renderOrder={ON_TOP + order} raycast={() => null} frustumCulled={false}>
      <lineBasicMaterial color={color} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </lineSegments>
  );
  return (
    <group position={[0, ground.y + FEET, 0]}>
      {fill(drawn.open, OPEN, 0.3, 0)}
      {drawn.shut.map((geometry) => fill(geometry, CLOSED, 0.6, 1))}
      {edge(drawn.edges, OPEN, 2)}
      {edge(drawn.shutEdges, CLOSED, 3)}
    </group>
  );
}

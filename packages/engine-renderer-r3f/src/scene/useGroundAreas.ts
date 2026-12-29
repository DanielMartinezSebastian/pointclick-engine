import { useMemo } from "react";
import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from "three";
import { useInventoryStateStore, usePlacedItemsStateStore, useSceneStore, useWorldStateStore, type GroundArea } from "@pointclick-engine/engine-core";
import { activeGroundAreas, areaHeightAt } from "@pointclick-engine/engine-core/advanced";
import { useEffect } from "../game";

/** La superficie de una zona, a su altura sobre `ground.y`. */
export function groundAreaGeometry(area: GroundArea): BufferGeometry {
  const contour = area.outline.map(([x, z]) => new Vector2(x, z)), geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(area.outline.flatMap(([x, z]) => [x, areaHeightAt(area, x, z), z])), 3));
  geometry.setIndex(ShapeUtils.triangulateShape(contour, []).flat());
  geometry.computeVertexNormals();
  return geometry;
}

/** Las zonas del suelo que existen ahora, con su superficie. */
export function useGroundAreas(): { area: GroundArea; geometry: BufferGeometry }[] {
  const ground = useSceneStore((s) => s.scene.ground), sceneId = useSceneStore((s) => s.sceneId);
  const flags = useWorldStateStore((s) => s.flags), visitedSceneIds = useWorldStateStore((s) => s.visitedSceneIds);
  const inventory = useInventoryStateStore((s) => s.slots), placedItems = usePlacedItemsStateStore((s) => s.items);
  const all = useMemo(() => new Map((ground.areas ?? []).map((area) => [area, groundAreaGeometry(area)])), [ground.areas]);
  useEffect(() => () => { for (const geometry of all.values()) geometry.dispose(); }, [all]);
  return useMemo(
    () => activeGroundAreas(ground, { flags, inventory, placedItems, sceneId, visitedSceneIds }).map((area) => ({ area, geometry: all.get(area)! })),
    [ground, all, flags, inventory, placedItems, sceneId, visitedSceneIds],
  );
}

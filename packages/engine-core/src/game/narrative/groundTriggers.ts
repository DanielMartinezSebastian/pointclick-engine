import type { GameEvent } from "../events/types";
import type { GameRuntime } from "../runtime/types";
import type { GroundArea } from "../types";
import { activeGroundAreas, BODY_REST_HEIGHT, floorAt, isInGroundArea } from "../logic/groundAreas";
import { getInputLockState } from "../state/inputLockStore";
import { useSceneStore } from "../state/sceneStore";
import type { Script } from "./actions";
import { pickBranch } from "./branches";
import { getConditionContext } from "./conditions";

/** The areas of this scene that would do something now if somebody trod on them. */
export const areasToTread = (): GroundArea[] => activeGroundAreas(useSceneStore.getState().scene.ground).filter((area) => !area.blocked && pickBranch(area.onEnter, getConditionContext()) !== null);
/** What happens on walking into an area, without walking: for whoever plays by orders. */
export function treadArea(runtime: GameRuntime, areaId: string): void {
  const area = areasToTread().find(({ id }) => id === areaId), script = area && pickBranch(area.onEnter, getConditionContext()); if (!script) return;
  runtime.emit({ type: "ground:areaEntered", areaId, interrupts: true }); runtime.runScript(script, { interrupt: true });
}

/**
 * Tells when someone enters or leaves the areas of the floor and runs their `onEnter`, which cuts whatever was being done (walking to an object, for
 * example). Appearing inside is not entering, and it does not fire while a script locks the input.
 */
export function wireGroundAreas(emit: (event: GameEvent) => void, interrupt: (script: Script) => void): () => void {
  let inside = new Set<string>();
  const areasAt = (state: ReturnType<typeof useSceneStore.getState>) => {
    const [x, y, z] = state.playerPosition, { ground } = state.scene, areas = activeGroundAreas(ground), floor = floorAt(areas, x, z, y - ground.y - BODY_REST_HEIGHT);
    // On a bridge, the bridge itself and whatever is on it; on the floor, everything else.
    return areas.filter((area) => (area.bridge ? area === floor : area.on === floor?.id) && isInGroundArea(area, x, z));
  };
  const seat = (state: ReturnType<typeof useSceneStore.getState>) => { inside = new Set(areasAt(state).map((area) => area.id)); };
  seat(useSceneStore.getState());
  return useSceneStore.subscribe((state, prev) => {
    if (state.sceneId !== prev.sceneId || state.placement !== prev.placement) return seat(state);
    if (state.playerPosition === prev.playerPosition || !state.scene.ground.areas?.length) return;
    const now = areasAt(state), before = inside;
    inside = new Set(now.map((area) => area.id));
    for (const areaId of before) if (!inside.has(areaId)) emit({ type: "ground:areaLeft", areaId });
    for (const area of now) {
      if (before.has(area.id)) continue;
      const script = getInputLockState().inputLocked ? null : pickBranch(area.onEnter, getConditionContext());
      emit({ type: "ground:areaEntered", areaId: area.id, interrupts: script !== null });
      if (script === null) continue;
      useSceneStore.getState().setPlayerWalkingState(null);
      interrupt(script);
      return;
    }
  });
}

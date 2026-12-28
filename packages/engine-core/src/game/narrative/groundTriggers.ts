import type { GameEvent } from "../events/types";
import { activeGroundAreas, BODY_REST_HEIGHT, floorAt, isInGroundArea } from "../logic/groundAreas";
import { getInputLockState } from "../state/inputLockStore";
import { useSceneStore } from "../state/sceneStore";
import type { Script } from "./actions";
import { pickBranch } from "./branches";
import { getConditionContext } from "./conditions";

/**
 * Avisa al entrar y salir de las zonas del suelo y corre su `onEnter`, que corta lo que se estuviera haciendo (andar
 * hacia un objeto, por ejemplo). Aparecer dentro no es entrar, y mientras un guion bloquea la entrada no se dispara.
 */
export function wireGroundAreas(emit: (event: GameEvent) => void, interrupt: (script: Script) => void): () => void {
  let inside = new Set<string>();
  const areasAt = (state: ReturnType<typeof useSceneStore.getState>) => {
    const [x, y, z] = state.playerPosition, { ground } = state.scene, areas = activeGroundAreas(ground), floor = floorAt(areas, x, z, y - ground.y - BODY_REST_HEIGHT);
    // En un puente, él mismo y lo que hay en él; en el suelo, lo demás.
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

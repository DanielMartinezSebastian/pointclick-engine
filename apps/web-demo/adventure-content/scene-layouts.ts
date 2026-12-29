import type { SceneDoc } from "../editor-model/sceneDoc";
import backlog from "./layout/adv-backlog.json";
import engine from "./layout/adv-engine.json";
import heap from "./layout/adv-heap.json";
import mine from "./layout/adv-mine.json";
import room from "./layout/adv-room.json";
import town from "./layout/adv-town.json";

/**
 * The layout JSON of the scenes (ADR-0018): what is placed, in the world, as the editor writes it. The logic goes in `scenes.ts` and is joined with
 * `sceneFromLayout`.
 */
const LAYOUTS: Record<string, unknown> = {
  "adv-room": room, "adv-town": town, "adv-mine": mine, "adv-backlog": backlog, "adv-engine": engine, "adv-heap": heap,
};

export const LAYOUT_SCENE_IDS: readonly string[] = Object.keys(LAYOUTS);

/** The layout document of a scene. `validateContent` checks the final scene. */
export function loadLayout(id: string): SceneDoc {
  const doc = LAYOUTS[id] as SceneDoc | undefined;
  if (!doc || doc.id !== id) throw new Error(`No hay JSON de colocación para ${id}`);
  return doc;
}

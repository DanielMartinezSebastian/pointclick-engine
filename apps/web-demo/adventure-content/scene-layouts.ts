import type { SceneDoc } from "../editor-model/sceneDoc";
import backlog from "./layout/adv-backlog.json";
import engine from "./layout/adv-engine.json";
import heap from "./layout/adv-heap.json";
import mine from "./layout/adv-mine.json";
import room from "./layout/adv-room.json";
import town from "./layout/adv-town.json";

/**
 * Los JSON de colocación de las escenas (21.03, ADR-0018): lo que se coloca, en mundo, tal como lo escribe el
 * editor. La lógica va en `scenes.ts` y se une con `sceneFromLayout`.
 */
const LAYOUTS: Record<string, unknown> = {
  "adv-room": room, "adv-town": town, "adv-mine": mine, "adv-backlog": backlog, "adv-engine": engine, "adv-heap": heap,
};

export const LAYOUT_SCENE_IDS: readonly string[] = Object.keys(LAYOUTS);

/** El documento de colocación de una escena. La escena final la valida `validateContent`. */
export function loadLayout(id: string): SceneDoc {
  const doc = LAYOUTS[id] as SceneDoc | undefined;
  if (!doc || doc.id !== id) throw new Error(`No hay JSON de colocación para ${id}`);
  return doc;
}

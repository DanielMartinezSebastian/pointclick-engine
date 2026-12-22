import type { SceneDoc } from "../editor-model/sceneDoc";
import room from "./layout/adv-room.json";

/**
 * Los JSON de colocación de las escenas migradas (21.03, ADR-0018): lo que se coloca, en mundo, tal como lo
 * escribe el editor. La lógica va en `scenes.ts` y se une con `sceneFromLayout`.
 */
const LAYOUTS: Record<string, unknown> = { "adv-room": room };

export const LAYOUT_SCENE_IDS: readonly string[] = Object.keys(LAYOUTS);

/** El documento de colocación de una escena. La escena final la valida `validateContent`. */
export function loadLayout(id: string): SceneDoc {
  const doc = LAYOUTS[id] as SceneDoc | undefined;
  if (!doc || doc.id !== id) throw new Error(`No hay JSON de colocación para ${id}`);
  return doc;
}

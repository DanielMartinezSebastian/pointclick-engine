import { sceneSpace, type GameVec3 } from "@pointclick-engine/engine-core";
import { collectionPath, freeId, getIn, type EntityRef } from "./commands";
import type { EntityKind, SceneDoc } from "./sceneDoc";

/**
 * Lo que se puede crear desde el editor (21.15): una plantilla por tipo, colocada en el centro del encuadre y en
 * el suelo cuando toca. Los textos (`label`, `name`) son claves nuevas: el contenido avisa hasta que existan.
 */
export interface Template {
  id: string;
  kind: EntityKind;
  label: string;
  /** Grupo del menú «Añadir». */
  group: "Luz" | "Escena" | "Interacción" | "Personajes";
}

export const TEMPLATES: readonly Template[] = [
  { id: "light-point", kind: "light", label: "Luz puntual", group: "Luz" },
  { id: "light-spot", kind: "light", label: "Foco", group: "Luz" },
  { id: "light-area", kind: "light", label: "Luz de área", group: "Luz" },
  { id: "particles", kind: "particles", label: "Partículas", group: "Luz" },
  { id: "plane", kind: "plane", label: "Plano (recorte del fondo)", group: "Escena" },
  { id: "overlay", kind: "overlay", label: "Capa de estado", group: "Escena" },
  { id: "wall", kind: "wall", label: "Muro (obstáculo)", group: "Escena" },
  { id: "shadow-wall", kind: "shadow-wall", label: "Pared de sombra", group: "Escena" },
  { id: "atmosphere", kind: "atmosphere", label: "Atmósfera de un grupo", group: "Escena" },
  { id: "hotspot", kind: "hotspot", label: "Hotspot", group: "Interacción" },
  { id: "transition", kind: "transition", label: "Salida", group: "Interacción" },
  { id: "item", kind: "item", label: "Ítem colocado", group: "Interacción" },
  { id: "npc", kind: "npc", label: "NPC", group: "Personajes" },
];

const space = sceneSpace();
const kit = space.kit;
const r2 = (v: GameVec3): GameVec3 => v.map((n) => Math.round(n * 100) / 100) as GameVec3;
/** Id libre por posición para lo que se identifica así (muros y atmósfera: `wall-2`). */
const indexedId = (doc: SceneDoc, kind: EntityKind, prefix: string) => {
  const taken = new Set(((getIn(doc, collectionPath(kind)!) as { id: string }[] | undefined) ?? []).map((e) => e.id));
  for (let n = 0; ; n++) if (!taken.has(`${prefix}-${n}`)) return `${prefix}-${n}`;
};

/** Una entidad nueva de la plantilla, con un id libre. `context` da lo que depende del contenido (ítems, escenas). */
export function newEntity(
  doc: SceneDoc,
  templateId: string,
  context: { itemIds: readonly string[]; sceneIds: readonly string[]; characterIds: readonly string[] },
): { ref: EntityRef; entity: { id: string } & Record<string, unknown> } {
  const template = TEMPLATES.find((t) => t.id === templateId);
  if (!template) throw new Error(`No hay plantilla ${templateId}`);
  const kind = template.kind;
  const id = kind === "wall" ? indexedId(doc, kind, "wall") : kind === "atmosphere" ? indexedId(doc, kind, "atmosphere")
    : freeId(doc, kind, templateId === "plane" ? "new-plane" : templateId === "item" ? "new-item" : templateId);
  const light = r2(kit.lightAt(960, 400, 760));
  const floor = r2(kit.standAt(960, 820));
  let entity: Record<string, unknown>;
  switch (templateId) {
    case "light-point": entity = { kind: "point", position: light, color: "#ffd9a0", intensity: 0.8, radius: 6, halo: { strength: 0.08, radius: 0.6 } }; break;
    case "light-spot": entity = { kind: "spot", position: light, direction: [0, -1, 0], angle: 1, softness: 0.25, color: "#fff2d6", intensity: 1, radius: 8 }; break;
    case "light-area": entity = { kind: "area", position: light, size: [2, 1], color: "#bfe3ff", intensity: 0.6, radius: 5 }; break;
    case "particles": entity = { kind: "dust", position: light, spread: [6, 3, 3], count: 40, color: "#fff3d0", size: 0.06, speed: 0.3, opacity: 0.6 }; break;
    case "plane": entity = { mask: [[0.45, 0.45], [0.55, 0.45], [0.55, 0.6], [0.45, 0.6]], depth: 0, baseZ: kit.floorZ(820) }; break;
    case "overlay": entity = { image: doc.background, rect: [0.4, 0.4, 0.2, 0.2] }; break;
    case "wall": entity = { position: [floor[0], kit.GROUND_Y + 1, floor[2]], halfSize: [1, 1, 0.5], rotationY: 0 }; break;
    case "shadow-wall": entity = { mask: [[0.3, 0.2], [0.7, 0.2], [0.7, 0.6], [0.3, 0.6]], base: [[0.3, 0.6], [0.7, 0.6]] }; break;
    case "atmosphere": entity = { group: "exterior", fog: { color: "#b9c2cc", density: 0.2 } }; break;
    case "hotspot": entity = { label: `hotspot.${id}`, position: light, halfSize: [1, 1, 0.5] }; break;
    case "transition": entity = {
      kind: "collision", targetSceneId: context.sceneIds.find((s) => s !== doc.id) ?? doc.id,
      position: [floor[0], kit.FEET_Y + 1, floor[2]], halfSize: [1, 1, 0.6],
    }; break;
    case "item": {
      const itemId = context.itemIds[0] ?? "item";
      entity = {
        itemId, interactionId: `${id}-pickup`, name: `item.${itemId}`, spriteUrl: `/assets/adventure/items/${itemId}.png`,
        worldPosition: r2(space.toWorld({ px: [960, 820] }, "item")), canPickup: true, sceneId: doc.id,
      };
      break;
    }
    case "npc": entity = { name: `npc.${id}.name`, characterId: context.characterIds[0] ?? "glitch", position: floor, facing: "south" }; break;
    default: throw new Error(`Plantilla sin datos: ${templateId}`);
  }
  return { ref: { kind, id }, entity: { id, ...entity } };
}

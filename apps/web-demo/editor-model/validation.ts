import type { ContentIssue } from "@pointclick-engine/engine-core";
import type { EntityRef } from "./commands";
import type { EntityKind } from "./sceneDoc";

/** Los tramos de `where` de `validateContent` que nombran una entidad del editor. */
const KINDS: Record<string, EntityKind> = {
  hotspot: "hotspot", npc: "npc", transition: "transition", light: "light", plane: "plane", overlay: "overlay",
  item: "item", interaction: "interaction",
};

/**
 * A qué entidad de la escena `sceneId` se refiere un aviso (21.14): el último tramo `tipo:id` de su `where`
 * ("scene:adv-room > hotspot:computer > verbs.use[0]"). Las partes sin id propio van a su entrada fija: la
 * iluminación, el suelo, la escala. `null` si el aviso es de otra escena o no nombra nada que se pueda seleccionar.
 */
export function issueTarget(issue: Pick<ContentIssue, "where">, sceneId: string): EntityRef | null {
  const parts = issue.where.split(" > ").map((p) => p.trim());
  if (parts[0] !== `scene:${sceneId}`) return null;
  for (let i = parts.length - 1; i > 0; i--) {
    const match = /^([a-z-]+):(.+)$/.exec(parts[i]!);
    if (match && KINDS[match[1]!]) return { kind: KINDS[match[1]!]!, id: match[2]! };
  }
  const head = parts[1]?.split(/[.[]/)[0];
  if (head === "lighting") return { kind: "lighting", id: "lighting" };
  if (head === "ground") return { kind: "ground", id: "ground" };
  if (head === "depthScale") return { kind: "depth-scale", id: "depth-scale" };
  if (head === "camera") return { kind: "camera", id: "camera" };
  if (head === "playerSpawn") return { kind: "spawn", id: "spawn" };
  return null;
}

/** Los avisos de una escena, primero los errores; los de otras escenas que llegan a esta (sus salidas) también. */
export function sceneIssues(issues: readonly ContentIssue[], sceneId: string): ContentIssue[] {
  const mine = issues.filter((i) => i.where === `scene:${sceneId}` || i.where.startsWith(`scene:${sceneId} >`) || i.message.includes(`a ${sceneId} `));
  return [...mine].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "error" ? -1 : 1));
}

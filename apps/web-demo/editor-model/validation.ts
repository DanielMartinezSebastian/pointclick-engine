import type { ContentIssue } from "@pointclick-engine/engine-core";
import type { EntityRef } from "./commands";
import type { EntityKind } from "./sceneDoc";

/** The parts of `where` in `validateContent` that name an entity of the editor. */
const KINDS: Record<string, EntityKind> = {
  hotspot: "hotspot", npc: "npc", transition: "transition", light: "light", plane: "plane", overlay: "overlay",
  item: "item", interaction: "interaction",
};

/**
 * Which entity of the scene `sceneId` a warning is about: the last `type:id` part of its `where` ("scene:adv-room > hotspot:computer >
 * verbs.use[0]"). Parts without an id of their own go to their fixed entry: the lighting, the floor, the scale. `null` if the warning is about
 * another scene or names nothing that can be selected.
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

/** The warnings of a scene, errors first; those of other scenes that lead to it (their exits) too. */
export function sceneIssues(issues: readonly ContentIssue[], sceneId: string): ContentIssue[] {
  const mine = issues.filter((i) => i.where === `scene:${sceneId}` || i.where.startsWith(`scene:${sceneId} >`) || i.message.includes(`a ${sceneId} `));
  return [...mine].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "error" ? -1 : 1));
}

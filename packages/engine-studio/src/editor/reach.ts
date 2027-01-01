// What only shows when one walks: places nobody can get to, models that are walked through, and things that hide who is played from the camera. Pure.
import type { GameScene, GameVec2, GameVec3, SceneModel } from "@pointclick-engine/engine-core";
import { activeWalkable, clampToWalkable, groundRiseAt, isInsideWalkable, modelCorners, planWalk, toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { feetOf, tallAt } from "./space";
import type { ContentTree } from "./content";

export interface ReachIssue { severity: "warning"; code: "out-of-reach" | "walked-through" | "hides-player"; where: string; message: string }
/** As everything can be at its best: what opens at some point is open, and what is only there at times is not in the way. */
const atItsBest = (scene: GameScene): GameScene => ({ ...scene, walls: scene.walls.filter(({ when }) => when === undefined), ground: { ...scene.ground, areas: (scene.ground.areas ?? []).filter((area) => area.when === undefined || !area.blocked).map(({ when: _, ...area }) => area) } });
const NOWHERE = { flags: {}, inventory: [], placedItems: [], sceneId: "", visitedSceneIds: [] } as unknown as NonNullable<Parameters<typeof planWalk>[0]["context"]>;

/** By what each room is: the same one is not walked again. */
const walked = new WeakMap<object, ReachIssue[]>();
export const reachIssues = (tree: ContentTree): ReachIssue[] => Object.values(tree.scenes).flatMap((room) => { const known = walked.get(room); if (known) return known; const made = lookedAt(room as unknown as GameScene); walked.set(room, made); return made; });

function lookedAt(written: GameScene): ReachIssue[] {
  const scene = atItsBest(toRuntimeScene(written as never)), base = `scene:${scene.id}`, out: ReachIssue[] = [], { ground, playerSpawn: from, walls } = scene, tell = (code: ReachIssue["code"], where: string, message: string) => out.push({ severity: "warning", code, where: `${base} > ${where}`, message });
  const walkable = activeWalkable(ground, NOWHERE), tall = tallAt(scene, from[2], from[0]), near = Math.max(1.2, tall * 0.6);
  if (walkable && !isInsideWalkable([from[0], from[2]], walkable)) return out;
  const gets = (to: GameVec3, /** How far is still there. */ enough: GameVec2): boolean => {
    const off = ([x, z]: GameVec2) => Math.abs(x - to[0]) <= enough[0] && Math.abs(z - to[2]) <= enough[1]; if (off([from[0], from[2]])) return true;
    const path = planWalk({ ground, from, to, walls, interactions: [], context: NOWHERE }), end = path?.at(-1); return Boolean(end && off([end[0], end[2]]));
  };
  /** Right on the edge, one stops a little before. */
  const edge = (to: GameVec3): number => { if (!walkable) return near; const [x, z] = clampToWalkable([to[0], to[2]], walkable, 0); return near + Math.min(Math.hypot(x - to[0], z - to[2]), near); };
  for (const kind of ["hotspots", "npcs"] as const) for (const one of written[kind] ?? []) { const exact = (one as { approachExact?: boolean }).approachExact; if (one.approach && !exact && !gets(one.approach, [edge(one.approach), edge(one.approach)])) tell("out-of-reach", `${kind === "npcs" ? "npc" : "hotspot"}:${one.id}`, `nobody can get to "${one.id}" from where the room begins`); }
  for (const way of written.transitions ?? []) { const { position, halfSize, kind } = way as unknown as { position?: GameVec3; halfSize?: GameVec3; kind?: string }; if (kind === "collision" && position && halfSize && !gets(position, [halfSize[0] + near, halfSize[2] + near])) tell("out-of-reach", `transition:${way.id}`, `nobody can get to "${way.id}" from where the room begins`); }

  const models = written.models ?? [], feet = feetOf(scene), inside = ([x, z]: GameVec2) => (walkable ? isInsideWalkable([x, z], walkable) : x > ground.minX && x < ground.maxX && z > ground.minZ && z < ground.maxZ);
  for (const model of models) {
    if (model.solid || model.climb) continue; const corners = modelCorners(model), low = Math.min(...corners.map(([, y]) => y)), high = Math.max(...corners.map(([, y]) => y)), [x, , z] = model.position;
    if (low < feet + tall * 0.8 && high > feet + tall * 0.25 && inside([x, z])) tell("walked-through", `model:${model.id}`, `whoever walks goes through "${model.id}"`);
  }
  const view = scene.camera?.view; if (!view) return out;
  // From the camera, a place for each step of the floor: who stands there, is there something in front?
  const xs = walkable ? walkable.outline.map(([x]) => x) : [ground.minX, ground.maxX], zs = walkable ? walkable.outline.map(([, z]) => z) : [ground.minZ, ground.maxZ], [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], hidden = new Map<string, number>(); let places = 0;
  const limit = (n: number, most = 0) => Math.max(-most, Math.min(most, n));
  for (let i = 0; i < 14; i++) for (let j = 0; j < 9; j++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / 14, z = z0 + ((j + 0.5) * (z1 - z0)) / 9; if (!inside([x, z])) continue; places++;
    const body: GameVec3 = [x, feet + groundRiseAt(ground.areas ?? [], x, z) + tall * 0.65, z], eye: GameVec3 = [view.position[0] + limit(x - from[0], view.follow?.x), view.position[1], view.position[2] + limit(z - from[2], view.follow?.z)];
    for (const model of models) if (model.when === undefined && between(eye, body, model)) hidden.set(model.id, (hidden.get(model.id) ?? 0) + 1);
  }
  for (const [id, many] of hidden) if (many / places > 0.12) tell("hides-player", `model:${id}`, `"${id}" hides who is played in ${Math.round((many / places) * 100)} % of the floor`);
  return out;
}
/** Whether its box is between two places. */
function between(a: GameVec3, b: GameVec3, model: SceneModel): boolean {
  // The three edges that leave its first corner are its axes.
  const corners = modelCorners(model), [o, x, , z] = corners, y = corners[4]!; let enter = 0, leave = 1;
  for (const tip of [x!, y, z!]) {
    const axis = tip.map((n, i) => n - o![i]!), long = axis.reduce((sum, n) => sum + n * n, 0); if (!long) return false;
    const along = (p: GameVec3) => axis.reduce((sum, n, i) => sum + n * (p[i]! - o![i]!), 0) / long, from = along(a), step = along(b) - from; if (Math.abs(step) < 1e-9) { if (from < 0 || from > 1) return false; continue; }
    const [t0, t1] = [(0 - from) / step, (1 - from) / step].sort((p, q) => p - q) as [number, number]; enter = Math.max(enter, t0); leave = Math.min(leave, t1);
  }
  return enter < leave;
}

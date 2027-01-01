// What is touched of a model goes with it: where it is taken, turned or made bigger, and who goes to use it still goes beside it. Pure.
import type { GameSceneHotspot, GameVec3, NpcFacing, SceneModel } from "@pointclick-engine/engine-core";
import { modelCorners, modelPoint, modelScale } from "@pointclick-engine/engine-core/advanced";
import { namesOf, pathOf, readAt, type ContentTree } from "./content";
import type { Change } from "./room";

type Box = Required<Pick<GameSceneHotspot, "position" | "halfSize" | "rotationY">>;
/** What of a model says where it is and what it takes. */
const PLACE = ["position", "rotation", "scale", "size"] as const;
const two = (n: number) => Math.round(n * 100) / 100 || 0, four = (n: number) => Math.round(n * 10000) / 10000 || 0, round = (at: readonly number[]) => at.map(two) as GameVec3, same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const yawOf = ({ rotation }: SceneModel) => ((rotation?.[1] ?? 0) * Math.PI) / 180, isUpright = ({ rotation }: SceneModel) => !rotation?.[0] && !rotation?.[2];
/** What it measures in the world, before it is turned. */
const sizeOf = (model: SceneModel) => modelScale(model).map((n, i) => n * (model.size?.[i] ?? 1)) as GameVec3;
/** How much further than the model it can be touched. */
const AROUND = 0.03;

/** What can be touched of a model. */
export const touchesOf = (tree: ContentTree, room: string, model: string): GameSceneHotspot[] => ((readAt(tree, pathOf("scenes", room, "hotspots")) ?? []) as GameSceneHotspot[]).filter((one) => one.model === model);

/** As big as the model, and turned like it. One that is tilted is given the upright box that holds it. */
export function boxAround(model: SceneModel): Box {
  const half = (size: GameVec3) => size.map((n) => Math.max(0.05, two(n / 2 + AROUND))) as GameVec3; if (isUpright(model)) return { position: round(modelPoint(model, [0, (model.size?.[1] ?? 1) / 2, 0])), halfSize: half(sizeOf(model)), rotationY: four(yawOf(model)) };
  const corners = modelCorners(model), ends = [0, 1, 2].map((i) => [Math.min(...corners.map((p) => p[i]!)), Math.max(...corners.map((p) => p[i]!))] as const); return { position: round(ends.map(([a, b]) => (a + b) / 2)), halfSize: half(ends.map(([a, b]) => b - a) as GameVec3), rotationY: 0 };
}

const spun = ([x, y, z]: GameVec3, by: number): GameVec3 => [x * Math.cos(by) + z * Math.sin(by), y, z * Math.cos(by) - x * Math.sin(by)];
const towards = (from: GameVec3, to: GameVec3): NpcFacing => { const x = to[0] - from[0], z = to[2] - from[2]; return Math.abs(x) > Math.abs(z) ? (x > 0 ? "east" : "west") : z > 0 ? "south" : "north"; };
/** What changes in one of them, when its model goes from being so to being otherwise. */
function carriedWith(touch: GameSceneHotspot, before: SceneModel, after: SceneModel): Partial<GameSceneHotspot> {
  const was = before.position, is = after.position, { approach } = touch;
  if (PLACE.every((key) => key === "position" || same(before[key], after[key]))) return { position: round(touch.position.map((n, i) => n + is[i]! - was[i]!)), ...(approach ? { approach: round([approach[0] + is[0] - was[0], approach[1], approach[2] + is[2] - was[2]]) } : {}) };
  const had = sizeOf(before), has = sizeOf(after), times = has.map((n, i) => n / had[i]!) as GameVec3, turn = yawOf(after) - yawOf(before);
  const local = (at: GameVec3) => spun(at.map((n, i) => n - was[i]!) as GameVec3, -yawOf(before)), world = (at: GameVec3) => round(spun(at, yawOf(after)).map((n, i) => n + is[i]!));
  const box = (): Box => {
    const [w, h, d] = touch.halfSize, own = (touch.rotationY ?? 0) - yawOf(before), c = Math.cos(own), s = Math.sin(own), half = [w * Math.hypot(times[0] * c, times[2] * s), h * times[1], d * Math.hypot(times[0] * s, times[2] * c)];
    return { position: world(local(touch.position).map((n, i) => n * times[i]!) as GameVec3), halfSize: half.map((n) => Math.max(0.05, two(n))) as GameVec3, rotationY: four((touch.rotationY ?? 0) + turn) };
  };
  const made = isUpright(before) && isUpright(after) ? box() : boxAround(after); if (!approach) return made;
  // As far from the model as it was, however big it is now.
  const beside = local(approach).map((n, i) => (Math.abs(n) > had[i]! / 2 ? Math.sign(n) * (has[i]! / 2 + Math.abs(n) - had[i]! / 2) : n * times[i]!)) as GameVec3, [x, , z] = world(beside), next: GameVec3 = [x, approach[1], z];
  return { ...made, approach: next, ...(touch.approachFacing && Math.abs(turn) > 0.001 ? { approachFacing: towards(next, made.position) } : {}) };
}

/** Only those of the model itself. */
export const ownOf = (path: string, changes: readonly Change[]): Change[] => changes.filter(([where]) => where === path || where.startsWith(`${path}/`));
/** Some changes of a model, and what they do to what is touched of it. */
export function withTouches(tree: ContentTree, path: string, changes: Change[]): Change[] {
  const before = readAt(tree, path) as SceneModel | undefined, room = namesOf(path)[1]!; if (!before) return changes;
  const after = changes.reduce<SceneModel>((model, [where, value]) => (where === path ? (value as SceneModel) : where.startsWith(`${path}/`) ? { ...model, [where.slice(path.length + 1)]: value } : model), before); if (PLACE.every((key) => same(before[key], after[key]))) return changes;
  return [...changes, ...touchesOf(tree, room, before.id).flatMap((touch) => Object.entries(carriedWith(touch, before, after)).flatMap(([key, value]): Change[] => (same(value, touch[key as keyof GameSceneHotspot] ?? (key === "rotationY" ? 0 : undefined)) ? [] : [[pathOf("scenes", room, "hotspots", touch.id, key), value]])))];
}

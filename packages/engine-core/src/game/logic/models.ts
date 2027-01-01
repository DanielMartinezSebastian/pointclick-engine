import type { GameScene, GameSceneGround, GameVec2, GameVec3, GroundArea, SceneModel } from "../types";

/** From the floor (`ground.y`) to the feet of whoever stands on it. */
const FEET = 0.2;
const ONE: GameVec3 = [1, 1, 1], STILL: GameVec3 = [0, 0, 0];
export const modelScale = ({ scale }: Pick<SceneModel, "scale">): GameVec3 => (scale === undefined ? ONE : typeof scale === "number" ? [scale, scale, scale] : scale);

/** From a point of the model, as it came, to the world. Its turns go as those of three: first around z, then y and last x. */
export function modelPoint(model: Pick<SceneModel, "position" | "rotation" | "scale">, [x, y, z]: GameVec3): GameVec3 {
  const [sx, sy, sz] = modelScale(model), [a, b, c] = (model.rotation ?? STILL).map((degrees) => (degrees * Math.PI) / 180) as GameVec3, [px, py, pz] = model.position;
  x *= sx; y *= sy; z *= sz;
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), z * Math.cos(b) - x * Math.sin(b)];
  [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  return [x + px, y + py, z + pz];
}

/** The corners of its box, in the world: first the four of its foot, going round. */
export function modelCorners(model: SceneModel): GameVec3[] {
  const [w, h, d] = model.size ?? ONE;
  return [0, h].flatMap((y) => ([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as const).map(([x, z]) => modelPoint(model, [x, y, z])));
}

/** The smallest outline without dents that holds all those points. */
export function hullOf(points: readonly GameVec2[]): GameVec2[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]).filter((p, i, all) => i === 0 || p[0] !== all[i - 1]![0] || p[1] !== all[i - 1]![1]);
  if (sorted.length < 3) return sorted;
  const half = (list: readonly GameVec2[]) => {
    const out: GameVec2[] = [];
    for (const p of list) {
      while (out.length > 1 && (out.at(-1)![0] - out.at(-2)![0]) * (p[1] - out.at(-2)![1]) - (out.at(-1)![1] - out.at(-2)![1]) * (p[0] - out.at(-2)![0]) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** What it closes of the floor, in (x, z) of the world; `null`, nothing. */
export function modelOutline(model: SceneModel): GameVec2[] | null {
  if (Array.isArray(model.solid)) return model.solid.map(([x, z]) => { const at = modelPoint(model, [x, 0, z]); return [at[0], at[2]]; });
  return model.solid || model.climb ? hullOf(modelCorners(model).map(([x, , z]) => [x, z])) : null;
}

const flat = ([x, , z]: GameVec3): GameVec2 => [x, z];
/** What a model does to the floor: it closes it, or it is another height of it. */
export function modelArea(model: SceneModel, ground: Pick<GameSceneGround, "y">): GroundArea | null {
  const outline = modelOutline(model); if (!outline || outline.length < 3) return null;
  const about = { id: `model:${model.id}`, outline, ...(model.when === undefined ? {} : { when: model.when }) };
  if (!model.climb) return { ...about, blocked: true };
  const [, h, d] = model.size ?? ONE, rise = (at: GameVec3) => at[1] - ground.y - FEET;
  if (model.shape !== "ramp" && model.shape !== "stairs") return { ...about, height: rise(modelPoint(model, [0, h, 0])) };
  const foot = modelPoint(model, [0, 0, d / 2]), top = modelPoint(model, [0, h, -d / 2]);
  return { ...about, height: { from: flat(foot), to: flat(top), heights: [rise(foot), rise(top)] } };
}

/** By list of models: the same one gives the same floor, and no route is worked out again. */
const known = new WeakMap<readonly SceneModel[], { ground: GameSceneGround; made: GameSceneGround }>();
/** The floor with what the models of the scene do to it. Without any that does, the same one. */
export function groundWithModels({ ground, models }: Pick<GameScene, "ground" | "models">): GameSceneGround {
  if (!models?.some(({ solid, climb }) => solid || climb)) return ground;
  const had = known.get(models); if (had?.ground === ground) return had.made;
  // Platforms first: what stands on one of them still closes the way.
  const areas = models.flatMap((model) => modelArea(model, ground) ?? []), made = { ...ground, areas: [...(ground.areas ?? []), ...areas] };
  known.set(models, { ground, made }); return made;
}

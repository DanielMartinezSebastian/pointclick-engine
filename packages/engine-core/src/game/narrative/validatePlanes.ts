import { parseHexColor } from "../logic/lighting";
import { MAX_SHADOW_OCCLUDERS } from "../logic/shadows";
import type { GameSceneConfig } from "../runtime/types";
import type { LivingLayer, Polyline } from "../types";
import { scanCondition } from "./validateScan";
import { checkDuplicates, report, type ValidationCtx } from "./validateTypes";

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const inUnit = (n: unknown) => isNum(n) && n >= 0 && n <= 1;
const PROFILES = ["steady", "bulb", "flame", "led", "storm"];
const isColor = (c: unknown) => typeof c === "string" && parseHexColor(c) !== null;

/**
 * `atmosphere` (ADR-0016): the group of a plane of the scene, valid colours, `density`, `strength` and `night` in [0, 1], `near` < `far`, `exposure`
 * > 0 and `saturation` >= 0. A group without planes is a warning (`unknown-atmosphere-group`): it would apply to nothing.
 */
function validateAtmosphere(ctx: ValidationCtx, scene: GameSceneConfig, base: string, groups: Set<string>): void {
  (scene.atmosphere ?? []).forEach((entry, i) => {
    const at = `${base} > atmosphere[${i}]`;
    const bad = (key: string, msg: string) => report(ctx, "error", "invalid-atmosphere", `${at} > ${key}`, msg);
    if (typeof entry.group !== "string" || entry.group.trim() === "") bad("group", "group cannot be empty");
    else if (!groups.has(entry.group)) {
      report(ctx, "warning", "unknown-atmosphere-group", `${at} > group`, `no plane of the scene has group "${entry.group}"`);
    }
    const fog = entry.fog;
    if (fog !== undefined) {
      if (!isColor(fog.color)) bad("fog.color", "invalid colour (use #rgb or #rrggbb)");
      if (!inUnit(fog.density)) bad("fog.density", "density debe estar en [0, 1]");
      for (const key of ["near", "far"] as const) {
        if (fog[key] !== undefined && (!isNum(fog[key]) || fog[key] < 0)) bad(`fog.${key}`, `${key} must be a number >= 0`);
      }
      if (isNum(fog.near ?? 0) && isNum(fog.far ?? 1) && (fog.near ?? 0) >= (fog.far ?? 1)) bad("fog", "near must be smaller than far");
    }
    if (entry.tint !== undefined) {
      if (!isColor(entry.tint.color)) bad("tint.color", "invalid colour (use #rgb or #rrggbb)");
      if (!inUnit(entry.tint.strength)) bad("tint.strength", "strength debe estar en [0, 1]");
    }
    if (entry.exposure !== undefined && (!isNum(entry.exposure) || entry.exposure <= 0)) bad("exposure", "exposure must be a number > 0");
    if (entry.saturation !== undefined && (!isNum(entry.saturation) || entry.saturation < 0)) bad("saturation", "saturation must be a number >= 0");
    if (entry.night !== undefined && !inUnit(entry.night)) bad("night", "night debe estar en [0, 1]");
    scanCondition(ctx, entry.when, `${at} > when`, { sceneId: scene.id });
  });
}

/** Route: >= 2 points in [0, 1]; `widths`, as many as points and >= 0. */
function validPolyline(line: Polyline | undefined): boolean {
  if (!line || !Array.isArray(line.points) || line.points.length < 2) return false;
  if (!line.points.every((p) => Array.isArray(p) && p.length === 2 && inUnit(p[0]) && inUnit(p[1]))) return false;
  if (line.widths === undefined) return true;
  return Array.isArray(line.widths) && line.widths.length === line.points.length && line.widths.every((w) => isNum(w) && w >= 0);
}

/**
 * `living` of a plane (`invalid-living`): valid routes; `flow.speed` a number, `direction` two numbers and `pulse` >= 0; `glyphs.speed` a number,
 * `spacing` and `size` > 0, `color` hexadecimal, `charset` not empty; `emit.count` an integer in [1, 8], `intensity` >= 0, `radius` > 0, `color`
 * hexadecimal, a known `profile`, and a route (of `glyphs` or `flow`) to go along.
 */
function validateLiving(ctx: ValidationCtx, living: LivingLayer, at: string): void {
  const bad = (where: string, message: string) => report(ctx, "error", "invalid-living", `${at} > ${where}`, message);
  const { flow, glyphs, emit } = living;
  if (flow) {
    if (!isNum(flow.speed)) bad("flow.speed", "speed must be a number");
    if (flow.direction !== undefined && !(Array.isArray(flow.direction) && flow.direction.length === 2 && flow.direction.every(isNum))) {
      bad("flow.direction", "direction must be [x, y]");
    }
    if (flow.path !== undefined && !validPolyline(flow.path)) bad("flow.path", "the route needs >= 2 points in [0, 1] (and widths >= 0, one per point)");
    if (flow.pulse !== undefined && (!isNum(flow.pulse) || flow.pulse < 0)) bad("flow.pulse", "pulse must be a number >= 0");
  }
  if (glyphs) {
    if (!validPolyline(glyphs.path)) bad("glyphs.path", "the route needs >= 2 points in [0, 1] (and widths >= 0, one per point)");
    if (!isNum(glyphs.speed)) bad("glyphs.speed", "speed must be a number");
    if (!isNum(glyphs.spacing) || glyphs.spacing <= 0) bad("glyphs.spacing", "spacing must be a number > 0");
    if (glyphs.size !== undefined && (!isNum(glyphs.size) || glyphs.size <= 0)) bad("glyphs.size", "size must be a number > 0");
    if (glyphs.color !== undefined && parseHexColor(glyphs.color) === null) bad("glyphs.color", "invalid colour (use #rgb or #rrggbb)");
    if (glyphs.charset !== undefined && (typeof glyphs.charset !== "string" || glyphs.charset.length === 0)) bad("glyphs.charset", "charset cannot be empty");
    if (glyphs.seed !== undefined && !isNum(glyphs.seed)) bad("glyphs.seed", "seed must be a number");
  }
  if (emit) {
    if (!Number.isInteger(emit.count) || emit.count < 1 || emit.count > 8) bad("emit.count", "count must be an integer between 1 and 8");
    if (!isNum(emit.intensity) || emit.intensity < 0) bad("emit.intensity", "intensity must be a number >= 0");
    if (!isNum(emit.radius) || emit.radius <= 0) bad("emit.radius", "radius must be a number > 0");
    if (typeof emit.color !== "string" || parseHexColor(emit.color) === null) bad("emit.color", "invalid colour (use #rgb or #rrggbb)");
    if (emit.profile !== undefined && !PROFILES.includes(emit.profile)) bad("emit.profile", `profile must be one of ${PROFILES.join(", ")}`);
    if (!glyphs?.path && !flow?.path) bad("emit", "emit needs a route (glyphs.path or flow.path) to go along");
  }
}

/**
 * `planes` of a scene and whatever uses them:
 * - `duplicate-id` between planes; `invalid-plane` with a `depth` that is not a number or <= -1, `baseZ` or `focus` that are not numbers, or an empty
 *   `image`; `invalid-plane-mask` with fewer than 3 points or outside [0, 1].
 * - `unknown-plane`: a hotspot, an exit or an initial item with a `plane` that does not exist.
 * - `invalid-camera-follow`: `camera.follow` with `x`, `y` or `smoothing` negative or not numbers.
 * - `invalid-living`: see `validateLiving`.
 */
export function validateScenePlanes(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const planes = scene.planes ?? [];
  const at = `${base} > planes`;
  checkDuplicates(ctx, "plano", at, planes.map((p) => p.id));
  for (const plane of planes) {
    const pat = `${at} > plane:${plane.id}`;
    if (!isNum(plane.depth) || plane.depth <= -1) {
      report(ctx, "error", "invalid-plane", `${pat} > depth`, "depth must be a number > -1");
    }
    for (const key of ["baseZ", "focus"] as const) {
      if (plane[key] !== undefined && !isNum(plane[key])) {
        report(ctx, "error", "invalid-plane", `${pat} > ${key}`, `${key} must be a number`);
      }
    }
    for (const key of ["image", "dark", "emissive", "depthMap", "nightImage", "group"] as const) {
      const v = plane[key];
      if (v !== undefined && (typeof v !== "string" || v.trim() === "")) {
        report(ctx, "error", "invalid-plane", `${pat} > ${key}`, `${key} cannot be empty`);
      }
    }
    if ((plane.dark !== undefined || plane.emissive !== undefined) && plane.image === undefined) {
      report(ctx, "error", "invalid-plane", pat, "dark and emissive belong to the image of the plane: they need image");
    }
    if (plane.receivesLight !== undefined && typeof plane.receivesLight !== "boolean") {
      report(ctx, "error", "invalid-plane", `${pat} > receivesLight`, "receivesLight debe ser booleano");
    }
    if (plane.castShadow !== undefined && plane.castShadow !== false) {
      const o = plane.castShadow === true ? {} : plane.castShadow;
      if (plane.baseZ === undefined) report(ctx, "error", "invalid-plane", `${pat} > castShadow`, "castShadow needs baseZ (the floor line of the occluder)");
      if (plane.image === undefined && plane.mask === undefined && !(typeof o === "object" && o.silhouette)) report(ctx, "error", "invalid-plane", `${pat} > castShadow`, "castShadow needs image, mask or silhouette (where the alpha comes from)");
      if (typeof o !== "object") report(ctx, "error", "invalid-plane", `${pat} > castShadow`, "castShadow must be true or { lights?, softness?, strength?, silhouette? }");
      else {
        if (o.strength !== undefined && !inUnit(o.strength)) report(ctx, "error", "invalid-plane", `${pat} > castShadow.strength`, "strength debe estar en [0, 1]");
        if (o.softness !== undefined && (!isNum(o.softness) || o.softness < 0)) report(ctx, "error", "invalid-plane", `${pat} > castShadow.softness`, "softness must be a number >= 0");
        if (o.lights !== undefined && (!Array.isArray(o.lights) || o.lights.some((l) => typeof l !== "string" || !l))) report(ctx, "error", "invalid-plane", `${pat} > castShadow.lights`, "lights must be a list of light ids");
        const s = o.silhouette;
        if (s !== undefined && !(Array.isArray(s) && s.length >= 3 && s.every((p) => Array.isArray(p) && p.length === 2 && inUnit(p[0]) && inUnit(p[1])))) {
          report(ctx, "error", "invalid-plane", `${pat} > castShadow.silhouette`, "silhouette needs >= 3 points [x, y] in [0, 1]");
        }
      }
    }
    if (plane.nightImage !== undefined && plane.image === undefined) {
      report(ctx, "error", "invalid-plane", pat, "nightImage is the night version of the image of the plane: it needs image");
    }
    if (plane.depthMap !== undefined && plane.image === undefined) {
      report(ctx, "error", "invalid-plane", pat, "depthMap is the depth map of the image of the plane: it needs image");
    }
    if (plane.rect !== undefined) {
      const r = plane.rect;
      if (!Array.isArray(r) || r.length !== 4 || !r.every(isNum) || !(r[2] > 0) || !(r[3] > 0)) {
        report(ctx, "error", "invalid-plane", `${pat} > rect`, "rect must be [x, y, width, height] with width and height > 0");
      }
    }
    const mask = plane.mask;
    if (mask !== undefined) {
      const valid =
        Array.isArray(mask) &&
        mask.length >= 3 &&
        mask.every((p) => Array.isArray(p) && p.length === 2 && inUnit(p[0]) && inUnit(p[1]));
      if (!valid) {
        report(ctx, "error", "invalid-plane-mask", `${pat} > mask`, "mask needs >= 3 points [x, y] in [0, 1]");
      }
    }
    if (plane.drift !== undefined && !(Array.isArray(plane.drift) && plane.drift.length === 2 && plane.drift.every(isNum))) {
      report(ctx, "error", "invalid-plane", `${pat} > drift`, "drift must be [across, down], in images per second");
    }
    if (plane.living) validateLiving(ctx, plane.living, `${pat} > living`);
    scanCondition(ctx, plane.when, `${pat} > when`, { sceneId: scene.id });
  }

  const ids = new Set(planes.map((p) => p.id));
  const ref = (plane: string | undefined, where: string) => {
    if (plane !== undefined && !ids.has(plane)) {
      report(ctx, "error", "unknown-plane", where, `the plane "${plane}" does not exist in the scene`);
    }
  };
  for (const h of scene.hotspots ?? []) ref(h.plane, `${base} > hotspot:${h.id} > plane`);
  for (const t of scene.transitions ?? []) ref(t.plane, `${base} > transition:${t.id} > plane`);
  (scene.initialItems ?? []).forEach((entry, i) => ref(entry?.item?.plane, `${base} > initialItems[${i}].item > plane`));

  const casters = planes.filter((p) => p.castShadow && p.baseZ !== undefined).length;
  if (casters > MAX_SHADOW_OCCLUDERS) {
    report(ctx, "warning", "too-many-shadow-casters", at, `${casters} planes with castShadow: only the first ${MAX_SHADOW_OCCLUDERS} cast a shadow`);
  }
  validateAtmosphere(ctx, scene, base, new Set(planes.flatMap((p) => (p.group ? [p.group] : []))));

  const follow = scene.camera?.follow;
  if (follow) {
    for (const key of ["x", "y", "smoothing"] as const) {
      const v = follow[key];
      if (v !== undefined && (!isNum(v) || v < 0)) {
        report(ctx, "error", "invalid-camera-follow", `${base} > camera.follow > ${key}`, `${key} must be a number >= 0`);
      }
    }
  }
}

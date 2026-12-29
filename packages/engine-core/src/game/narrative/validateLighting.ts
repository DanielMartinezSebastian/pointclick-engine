import type { GameSceneConfig } from "../runtime/types";
import { parseHexColor } from "../logic/lighting";
import type { GameVec2, PlayerLight, SceneLight, ShadowWall } from "../types";
import { scanCondition } from "./validateScan";
import { checkDuplicates, report, type ValidationCtx } from "./validateTypes";

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

function checkColor(ctx: ValidationCtx, color: unknown, at: string): void {
  if (typeof color !== "string" || parseHexColor(color) === null) {
    report(ctx, "error", "invalid-color", at, `invalid colour: ${JSON.stringify(color)} (use #rgb or #rrggbb)`);
  }
}

const PROFILES = ["steady", "bulb", "flame", "led", "storm"];

/** `profile` and `profileParams`: a known profile, `strength` and `jitter` >= 0, `speed` > 0, `seed` a number. */
function checkProfile(ctx: ValidationCtx, light: Partial<SceneLight> | PlayerLight, at: string): void {
  if (light.profile !== undefined && !PROFILES.includes(light.profile)) {
    report(ctx, "error", "invalid-light", `${at} > profile`, `profile must be one of ${PROFILES.join(", ")}`);
  }
  const p = light.profileParams;
  if (p === undefined) return;
  for (const key of ["strength", "jitter"] as const) {
    if (p[key] !== undefined && (!isNum(p[key]) || p[key] < 0)) {
      report(ctx, "error", "invalid-light", `${at} > profileParams.${key}`, `${key} must be a number >= 0`);
    }
  }
  if (p.speed !== undefined && (!isNum(p.speed) || p.speed <= 0)) {
    report(ctx, "error", "invalid-light", `${at} > profileParams.speed`, "speed must be a number > 0");
  }
  if (p.seed !== undefined && !isNum(p.seed)) {
    report(ctx, "error", "invalid-light", `${at} > profileParams.seed`, "seed must be a number");
  }
}

/** Checks shared by the lights of a scene and the player's. */
function checkLight(
  ctx: ValidationCtx,
  light: Partial<SceneLight> | PlayerLight,
  at: string,
  scope: { sceneId?: string },
): void {
  if (light.kind !== "point" && light.kind !== "spot" && light.kind !== "area") {
    report(ctx, "error", "invalid-light", `${at} > kind`, `kind must be "point", "spot" or "area"`);
  }
  if (light.kind === "area") {
    const size = light.size;
    if (!Array.isArray(size) || size.length !== 2 || !size.every((v) => isNum(v) && v > 0)) {
      report(ctx, "error", "invalid-light", `${at} > size`, "an area light needs size: [width, height] with numbers > 0");
    }
  }
  checkProfile(ctx, light, at);
  if (light.halo !== undefined) {
    if (!isNum(light.halo.strength) || light.halo.strength < 0 || !isNum(light.halo.radius) || light.halo.radius <= 0
      || (light.halo.omnidirectional !== undefined && typeof light.halo.omnidirectional !== "boolean")) {
      report(ctx, "error", "invalid-light", `${at} > halo`, "halo necesita strength >= 0, radius > 0 y omnidirectional booleano opcional");
    }
  }
  checkColor(ctx, light.color, `${at} > color`);
  if (!isNum(light.intensity) || light.intensity < 0) {
    report(ctx, "error", "invalid-light", `${at} > intensity`, "intensity must be a number >= 0");
  }
  if (!isNum(light.radius) || light.radius <= 0) {
    report(ctx, "error", "invalid-light", `${at} > radius`, "radius must be a number > 0");
  }
  if (light.angle !== undefined && (!isNum(light.angle) || light.angle <= 0 || light.angle >= Math.PI)) {
    report(ctx, "error", "invalid-light", `${at} > angle`, "angle debe estar en (0, π) radianes");
  }
  if (light.softness !== undefined && (!isNum(light.softness) || light.softness < 0 || light.softness > 1)) {
    report(ctx, "error", "invalid-light", `${at} > softness`, "softness debe estar en [0, 1]");
  }
  if (light.hardness !== undefined && (!isNum(light.hardness) || light.hardness <= 0 || light.hardness > 8)) {
    report(ctx, "error", "invalid-light", `${at} > hardness`, "hardness debe estar en (0, 8]");
  }
  if (light.castShadows !== undefined && typeof light.castShadows !== "boolean") {
    report(ctx, "error", "invalid-light", `${at} > castShadows`, "castShadows debe ser booleano");
  }
  const affects = light.affects;
  if (affects !== undefined && (typeof affects !== "object" || affects === null
    || Object.entries(affects).some(([k, v]) => !["scenery", "characters", "items"].includes(k) || typeof v !== "boolean"))) {
    report(ctx, "error", "invalid-light", `${at} > affects`, "affects admite scenery, characters e items, booleanos");
  }
  const groups = (light as Partial<SceneLight>).groups;
  if (groups !== undefined && (!Array.isArray(groups) || groups.length === 0 || groups.some((g) => typeof g !== "string" || g.trim() === ""))) {
    report(ctx, "error", "invalid-light", `${at} > groups`, "groups must be a non-empty list of group names");
  }
  scanCondition(ctx, light.when, `${at} > when`, scope);
}

/** Walls that receive shadows: a polygon with 3+ points in [0, 1], and a foot line with 2+ inside the mask. */
function validateShadowWalls(ctx: ValidationCtx, walls: ShadowWall[] | undefined, at: string): void {
  if (!walls) return;
  const ids = new Set<string>();
  walls.forEach((wall, i) => {
    const here = `${at} > shadowWalls[${i}]`;
    if (ids.has(wall.id)) report(ctx, "error", "invalid-shadow-wall", here, `duplicate id: ${wall.id}`);
    ids.add(wall.id);
    const inUnit = (p: GameVec2) => Array.isArray(p) && p.length === 2 && p.every((v) => isNum(v) && v >= 0 && v <= 1);
    if (!Array.isArray(wall.mask) || wall.mask.length < 3 || !wall.mask.every(inUnit)) {
      report(ctx, "error", "invalid-shadow-wall", `${here} > mask`, "mask needs 3 or more points [x, y] in [0, 1]");
      return;
    }
    if (!Array.isArray(wall.base) || wall.base.length < 2 || !wall.base.every(inUnit)) {
      report(ctx, "error", "invalid-shadow-wall", `${here} > base`, "base needs 2 or more points [x, y] in [0, 1]");
      return;
    }
    // A polygon without area receives nothing; a foot line outside the mask is usually a drawing mistake.
    const area = Math.abs(wall.mask.reduce((sum, p, k) => {
      const q = wall.mask[(k + 1) % wall.mask.length]!;
      return sum + (p[0] * q[1] - q[0] * p[1]);
    }, 0)) / 2;
    if (area < 1e-6) report(ctx, "warning", "degenerate-shadow-wall", `${here} > mask`, "the mask has no area");
    const [x0, x1] = [Math.min(...wall.base.map((p) => p[0])), Math.max(...wall.base.map((p) => p[0]))];
    const xs = wall.mask.map((p) => p[0]);
    if (x1 < Math.min(...xs) || x0 > Math.max(...xs)) {
      report(ctx, "warning", "shadow-wall-base-outside", `${here} > base`, "the foot line does not fall under the mask (its x values do not touch it)");
    }
  });
}

/** `lighting` of a scene: ambient, unique ids and each light. */
export function validateSceneLighting(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const lighting = scene.lighting;
  if (!lighting) return;
  const at = `${base} > lighting`;
  const scope = { sceneId: scene.id };
  checkColor(ctx, lighting.ambient?.color, `${at} > ambient.color`);
  const ambient = lighting.ambient?.intensity;
  if (!isNum(ambient) || ambient < 0 || ambient > 1) {
    report(ctx, "error", "invalid-light", `${at} > ambient.intensity`, "ambient.intensity debe estar en [0, 1]");
  }
  if (lighting.space !== undefined && lighting.space !== "frame" && lighting.space !== "world") {
    report(ctx, "error", "invalid-light", `${at} > space`, 'space must be "frame" or "world"');
  }
  validateShadowWalls(ctx, lighting.shadowWalls, at);
  const shadows = lighting.spriteShadows;
  if (shadows) {
    const unit = (v: unknown) => v === undefined || (isNum(v) && v >= 0 && v <= 1);
    if (!unit(shadows.strength) || !unit(shadows.softness) || !unit(shadows.contact) || !unit(shadows.contactSoftness)
      || [shadows.length, shadows.contactSize].some((v) => v !== undefined && (!isNum(v) || v <= 0))
      || (shadows.maxLights !== undefined && (!Number.isInteger(shadows.maxLights) || shadows.maxLights < 1 || shadows.maxLights > 3))) {
      report(ctx, "error", "invalid-light", `${at} > spriteShadows`, "spriteShadows: strength, softness, contact and contactSoftness in [0, 1], length and contactSize > 0, and maxLights 1..3");
    }
  }
  const particles = lighting.particles ?? [];
  checkDuplicates(ctx, "emisor", at, particles.map((p) => p.id));
  if (particles.length > 4) report(ctx, "error", "invalid-light", at, "four particle emitters at most");
  particles.forEach((p, index) => {
    const here = `${at} > particles[${index}]`;
    const vec = (value: unknown, positive = false) => Array.isArray(value) && value.length === 3 && value.every((v) => isNum(v) && (!positive || v > 0));
    checkColor(ctx, p.color, `${here} > color`);
    if (!["dust", "embers", "fireflies"].includes(p.kind) || !vec(p.position) || !vec(p.spread, true)
      || !Number.isInteger(p.count) || p.count < 0 || p.count > 128
      || !isNum(p.size) || p.size <= 0 || !isNum(p.speed) || p.speed < 0
      || !isNum(p.opacity) || p.opacity < 0 || p.opacity > 1 || (p.seed !== undefined && !isNum(p.seed))) {
      report(ctx, "error", "invalid-light", here, "invalid emitter: positive volume, count 0..128, size > 0, speed >= 0 and opacity 0..1");
    }
    if (p.light && (!Number.isInteger(p.light.count) || p.light.count < 0 || p.light.count > 2
      || !isNum(p.light.intensity) || p.light.intensity < 0 || !isNum(p.light.radius) || p.light.radius <= 0
      || (p.light.halo !== undefined && typeof p.light.halo !== "boolean"))) {
      report(ctx, "error", "invalid-light", `${here} > light`, "light necesita count 0..2, intensity >= 0 y radius > 0");
    }
  });
  const lights = lighting.lights ?? [];
  checkDuplicates(ctx, "luz", at, lights.map((l) => l.id));
  for (const light of lights) {
    const lat = `${at} > light:${light.id}`;
    checkLight(ctx, light, lat, scope);
    if (light.kind === "spot" && light.direction === undefined) {
      report(ctx, "error", "invalid-light", `${lat} > direction`, "a spot light of a scene needs direction");
    }
  }
}

/** `camera.effects` of a scene: vignette, grain and chromatic aberration in [0, 1]; the focus, in mode `layers` and with radii >= 0 (px at 1080p). */
export function validateSceneCamera(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const effects = scene.camera?.effects;
  if (!effects) return;
  const at = `${base} > camera.effects`;
  for (const key of ["vignette", "grain", "chromaticAberration"] as const) {
    const v = effects[key];
    if (v !== undefined && (!isNum(v) || v < 0 || v > 1)) {
      report(ctx, "error", "invalid-camera-effect", `${at} > ${key}`, `${key} debe estar en [0, 1]`);
    }
  }
  const focus = effects.focus;
  if (!focus) return;
  if (focus.mode !== "layers") {
    report(ctx, "error", "invalid-camera-effect", `${at} > focus.mode`, 'focus.mode debe ser "layers"');
  }
  for (const key of ["background", "foreground", "sprites"] as const) {
    const v = focus[key];
    if (v !== undefined && (!isNum(v) || v < 0)) {
      report(ctx, "error", "invalid-camera-effect", `${at} > focus.${key}`, `focus.${key} must be a number >= 0`);
    }
  }
}

/** `depthScale` of a scene: heights > 0, `far.z < near.z` and `maxHeight` > 0. */
export function validateSceneDepthScale(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const depthScale = scene.depthScale;
  if (!depthScale) return;
  const at = `${base} > depthScale`;
  for (const key of ["far", "near"] as const) {
    const point = depthScale[key];
    if (!isNum(point?.z)) {
      report(ctx, "error", "invalid-depth-scale", `${at} > ${key}.z`, `${key}.z must be a number`);
    }
    if (!isNum(point?.height) || point.height <= 0) {
      report(ctx, "error", "invalid-depth-scale", `${at} > ${key}.height`, `${key}.height must be a number > 0`);
    }
  }
  if (isNum(depthScale.far?.z) && isNum(depthScale.near?.z) && depthScale.far.z >= depthScale.near.z) {
    report(ctx, "error", "invalid-depth-scale", at, "far.z must be smaller than near.z");
  }
  const points = [depthScale.far, ...(depthScale.steps ?? []), depthScale.near];
  if (depthScale.steps?.some((step, i) => !isNum(step?.z) || !isNum(step.height) || step.height <= 0 || step.z <= points[i]!.z || step.z >= depthScale.near.z)) {
    report(ctx, "error", "invalid-depth-scale", `${at} > steps`, "steps must go from far to near, with heights > 0");
  }
  if (depthScale.zones?.some(({ area, far, near }) => !area.every(isNum) || area[0] > area[2] || area[1] > area[3] || ![far, near].every((p) => isNum(p?.z) && isNum(p.height) && p.height > 0) || far.z > near.z)) {
    report(ctx, "error", "invalid-depth-scale", `${at} > zones`, "each zone needs an area [x0, z0, x1, z1] and heights > 0 from far to near");
  }
  const max = depthScale.maxHeight;
  if (max !== undefined && (!isNum(max) || max <= 0)) {
    report(ctx, "error", "invalid-depth-scale", `${at} > maxHeight`, "maxHeight must be a number > 0");
  }
}

/** The player's light (`GameRuntimeConfig.playerLight`): like a light of the scene, without position or direction. */
export function validatePlayerLight(ctx: ValidationCtx, light: PlayerLight | undefined): void {
  if (!light) return;
  checkLight(ctx, light, "playerLight", {});
  if (light.flicker !== undefined && (!isNum(light.flicker) || light.flicker < 0 || light.flicker > 1)) {
    report(ctx, "error", "invalid-light", "playerLight > flicker", "flicker debe estar en [0, 1]");
  }
  if (light.from !== undefined && light.from !== "body" && light.from !== "held-tip") {
    report(ctx, "error", "invalid-light", "playerLight > from", "from must be \"body\" or \"held-tip\"");
  }
  if (light.pitch !== undefined && (!isNum(light.pitch) || light.pitch < 0 || light.pitch > Math.PI / 2)) {
    report(ctx, "error", "invalid-light", "playerLight > pitch", "pitch must be a number between 0 and pi/2");
  }
  if (light.foreshorten !== undefined && (!isNum(light.foreshorten) || light.foreshorten <= 0)) {
    report(ctx, "error", "invalid-light", "playerLight > foreshorten", "foreshorten must be a number > 0");
  }
  if (light.fill !== undefined) {
    if (light.fill.offset !== undefined && (!Array.isArray(light.fill.offset) || light.fill.offset.length !== 3 || !light.fill.offset.every(isNum))) {
      report(ctx, "error", "invalid-light", "playerLight > fill.offset", "offset needs three finite numbers");
    }
    checkColor(ctx, light.fill.color, "playerLight > fill.color");
    if (!isNum(light.fill.intensity) || light.fill.intensity < 0) report(ctx, "error", "invalid-light", "playerLight > fill.intensity", "intensity must be a number >= 0");
    if (!isNum(light.fill.radius) || light.fill.radius <= 0) report(ctx, "error", "invalid-light", "playerLight > fill.radius", "radius must be a number > 0");
  }
}

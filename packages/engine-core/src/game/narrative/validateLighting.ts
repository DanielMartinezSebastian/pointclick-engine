import type { GameSceneConfig } from "../runtime/types";
import { parseHexColor } from "../logic/lighting";
import type { GameVec2, PlayerLight, SceneLight, ShadowWall } from "../types";
import { scanCondition } from "./validateScan";
import { checkDuplicates, report, type ValidationCtx } from "./validateTypes";

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

function checkColor(ctx: ValidationCtx, color: unknown, at: string): void {
  if (typeof color !== "string" || parseHexColor(color) === null) {
    report(ctx, "error", "invalid-color", at, `color no valido: ${JSON.stringify(color)} (usa #rgb o #rrggbb)`);
  }
}

const PROFILES = ["steady", "bulb", "flame", "led"];

/** `profile` y `profileParams`: perfil conocido, `strength` y `jitter` >= 0, `speed` > 0, `seed` numero. */
function checkProfile(ctx: ValidationCtx, light: Partial<SceneLight> | PlayerLight, at: string): void {
  if (light.profile !== undefined && !PROFILES.includes(light.profile)) {
    report(ctx, "error", "invalid-light", `${at} > profile`, `profile debe ser uno de ${PROFILES.join(", ")}`);
  }
  const p = light.profileParams;
  if (p === undefined) return;
  for (const key of ["strength", "jitter"] as const) {
    if (p[key] !== undefined && (!isNum(p[key]) || p[key] < 0)) {
      report(ctx, "error", "invalid-light", `${at} > profileParams.${key}`, `${key} debe ser un numero >= 0`);
    }
  }
  if (p.speed !== undefined && (!isNum(p.speed) || p.speed <= 0)) {
    report(ctx, "error", "invalid-light", `${at} > profileParams.speed`, "speed debe ser un numero > 0");
  }
  if (p.seed !== undefined && !isNum(p.seed)) {
    report(ctx, "error", "invalid-light", `${at} > profileParams.seed`, "seed debe ser un numero");
  }
}

/** Comprobaciones comunes de una luz de escena y de la del jugador. */
function checkLight(
  ctx: ValidationCtx,
  light: Partial<SceneLight> | PlayerLight,
  at: string,
  scope: { sceneId?: string },
): void {
  if (light.kind !== "point" && light.kind !== "spot" && light.kind !== "area") {
    report(ctx, "error", "invalid-light", `${at} > kind`, `kind debe ser "point", "spot" o "area"`);
  }
  if (light.kind === "area") {
    const size = light.size;
    if (!Array.isArray(size) || size.length !== 2 || !size.every((v) => isNum(v) && v > 0)) {
      report(ctx, "error", "invalid-light", `${at} > size`, "una luz area necesita size: [ancho, alto] con numeros > 0");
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
    report(ctx, "error", "invalid-light", `${at} > intensity`, "intensity debe ser un numero >= 0");
  }
  if (!isNum(light.radius) || light.radius <= 0) {
    report(ctx, "error", "invalid-light", `${at} > radius`, "radius debe ser un numero > 0");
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
    report(ctx, "error", "invalid-light", `${at} > groups`, "groups debe ser una lista no vacia de nombres de grupo");
  }
  scanCondition(ctx, light.when, `${at} > when`, scope);
}

/** Paredes receptoras de sombra: polígono con 3+ puntos en [0, 1], línea de pie con 2+ y dentro de la máscara. */
function validateShadowWalls(ctx: ValidationCtx, walls: ShadowWall[] | undefined, at: string): void {
  if (!walls) return;
  const ids = new Set<string>();
  walls.forEach((wall, i) => {
    const here = `${at} > shadowWalls[${i}]`;
    if (ids.has(wall.id)) report(ctx, "error", "invalid-shadow-wall", here, `id duplicado: ${wall.id}`);
    ids.add(wall.id);
    const inUnit = (p: GameVec2) => Array.isArray(p) && p.length === 2 && p.every((v) => isNum(v) && v >= 0 && v <= 1);
    if (!Array.isArray(wall.mask) || wall.mask.length < 3 || !wall.mask.every(inUnit)) {
      report(ctx, "error", "invalid-shadow-wall", `${here} > mask`, "mask necesita 3 o mas puntos [x, y] en [0, 1]");
      return;
    }
    if (!Array.isArray(wall.base) || wall.base.length < 2 || !wall.base.every(inUnit)) {
      report(ctx, "error", "invalid-shadow-wall", `${here} > base`, "base necesita 2 o mas puntos [x, y] en [0, 1]");
      return;
    }
    // Un polígono sin área no recibe nada; una línea de pie fuera de la máscara suele ser un error de trazado.
    const area = Math.abs(wall.mask.reduce((sum, p, k) => {
      const q = wall.mask[(k + 1) % wall.mask.length]!;
      return sum + (p[0] * q[1] - q[0] * p[1]);
    }, 0)) / 2;
    if (area < 1e-6) report(ctx, "warning", "degenerate-shadow-wall", `${here} > mask`, "la mascara no tiene area");
    const [x0, x1] = [Math.min(...wall.base.map((p) => p[0])), Math.max(...wall.base.map((p) => p[0]))];
    const xs = wall.mask.map((p) => p[0]);
    if (x1 < Math.min(...xs) || x0 > Math.max(...xs)) {
      report(ctx, "warning", "shadow-wall-base-outside", `${here} > base`, "la linea de pie no cae bajo la mascara (sus x no la tocan)");
    }
  });
}

/** `lighting` de una escena: ambiente, ids unicos y cada luz. */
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
    report(ctx, "error", "invalid-light", `${at} > space`, 'space debe ser "frame" o "world"');
  }
  validateShadowWalls(ctx, lighting.shadowWalls, at);
  const shadows = lighting.spriteShadows;
  if (shadows) {
    const unit = (v: unknown) => v === undefined || (isNum(v) && v >= 0 && v <= 1);
    if (!unit(shadows.strength) || !unit(shadows.softness) || !unit(shadows.contact)
      || (shadows.length !== undefined && (!isNum(shadows.length) || shadows.length <= 0))
      || (shadows.maxLights !== undefined && (!Number.isInteger(shadows.maxLights) || shadows.maxLights < 1 || shadows.maxLights > 3))) {
      report(ctx, "error", "invalid-light", `${at} > spriteShadows`, "spriteShadows: strength, softness y contact en [0, 1], length > 0 y maxLights 1..3");
    }
  }
  const particles = lighting.particles ?? [];
  checkDuplicates(ctx, "emisor", at, particles.map((p) => p.id));
  if (particles.length > 4) report(ctx, "error", "invalid-light", at, "máximo cuatro emisores de partículas");
  particles.forEach((p, index) => {
    const here = `${at} > particles[${index}]`;
    const vec = (value: unknown, positive = false) => Array.isArray(value) && value.length === 3 && value.every((v) => isNum(v) && (!positive || v > 0));
    checkColor(ctx, p.color, `${here} > color`);
    if (!["dust", "embers", "fireflies"].includes(p.kind) || !vec(p.position) || !vec(p.spread, true)
      || !Number.isInteger(p.count) || p.count < 0 || p.count > 128
      || !isNum(p.size) || p.size <= 0 || !isNum(p.speed) || p.speed < 0
      || !isNum(p.opacity) || p.opacity < 0 || p.opacity > 1 || (p.seed !== undefined && !isNum(p.seed))) {
      report(ctx, "error", "invalid-light", here, "emisor no válido: volumen positivo, count 0..128, size > 0, speed >= 0 y opacity 0..1");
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
      report(ctx, "error", "invalid-light", `${lat} > direction`, "una luz spot de escena necesita direction");
    }
  }
}

/**
 * `camera.effects` de una escena: viñeta, grano y aberracion cromatica en [0, 1]; el foco, en modo
 * `layers` y con radios >= 0 (px a 1080p).
 */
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
      report(ctx, "error", "invalid-camera-effect", `${at} > focus.${key}`, `focus.${key} debe ser un numero >= 0`);
    }
  }
}

/** `depthScale` de una escena: alturas > 0, `far.z < near.z` y `maxHeight` > 0. */
export function validateSceneDepthScale(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const depthScale = scene.depthScale;
  if (!depthScale) return;
  const at = `${base} > depthScale`;
  for (const key of ["far", "near"] as const) {
    const point = depthScale[key];
    if (!isNum(point?.z)) {
      report(ctx, "error", "invalid-depth-scale", `${at} > ${key}.z`, `${key}.z debe ser un numero`);
    }
    if (!isNum(point?.height) || point.height <= 0) {
      report(ctx, "error", "invalid-depth-scale", `${at} > ${key}.height`, `${key}.height debe ser un numero > 0`);
    }
  }
  if (isNum(depthScale.far?.z) && isNum(depthScale.near?.z) && depthScale.far.z >= depthScale.near.z) {
    report(ctx, "error", "invalid-depth-scale", at, "far.z debe ser menor que near.z");
  }
  const points = [depthScale.far, ...(depthScale.steps ?? []), depthScale.near];
  if (depthScale.steps?.some((step, i) => !isNum(step?.z) || !isNum(step.height) || step.height <= 0 || step.z <= points[i]!.z || step.z >= depthScale.near.z)) {
    report(ctx, "error", "invalid-depth-scale", `${at} > steps`, "steps debe ir de far a near, con alturas > 0");
  }
  if (depthScale.zones?.some(({ area, far, near }) => !area.every(isNum) || area[0] > area[2] || area[1] > area[3] || ![far, near].every((p) => isNum(p?.z) && isNum(p.height) && p.height > 0) || far.z > near.z)) {
    report(ctx, "error", "invalid-depth-scale", `${at} > zones`, "cada zona necesita un area [x0, z0, x1, z1] y alturas > 0 de far a near");
  }
  const max = depthScale.maxHeight;
  if (max !== undefined && (!isNum(max) || max <= 0)) {
    report(ctx, "error", "invalid-depth-scale", `${at} > maxHeight`, "maxHeight debe ser un numero > 0");
  }
}

/** Luz del jugador (`GameRuntimeConfig.playerLight`): como una luz de escena, sin posicion ni direccion. */
export function validatePlayerLight(ctx: ValidationCtx, light: PlayerLight | undefined): void {
  if (!light) return;
  checkLight(ctx, light, "playerLight", {});
  if (light.flicker !== undefined && (!isNum(light.flicker) || light.flicker < 0 || light.flicker > 1)) {
    report(ctx, "error", "invalid-light", "playerLight > flicker", "flicker debe estar en [0, 1]");
  }
  if (light.from !== undefined && light.from !== "body" && light.from !== "held-tip") {
    report(ctx, "error", "invalid-light", "playerLight > from", "from debe ser \"body\" o \"held-tip\"");
  }
  if (light.pitch !== undefined && (!isNum(light.pitch) || light.pitch < 0 || light.pitch > Math.PI / 2)) {
    report(ctx, "error", "invalid-light", "playerLight > pitch", "pitch debe ser un numero entre 0 y pi/2");
  }
  if (light.foreshorten !== undefined && (!isNum(light.foreshorten) || light.foreshorten <= 0)) {
    report(ctx, "error", "invalid-light", "playerLight > foreshorten", "foreshorten debe ser un numero > 0");
  }
  if (light.fill !== undefined) {
    if (light.fill.offset !== undefined && (!Array.isArray(light.fill.offset) || light.fill.offset.length !== 3 || !light.fill.offset.every(isNum))) {
      report(ctx, "error", "invalid-light", "playerLight > fill.offset", "offset necesita tres numeros finitos");
    }
    checkColor(ctx, light.fill.color, "playerLight > fill.color");
    if (!isNum(light.fill.intensity) || light.fill.intensity < 0) report(ctx, "error", "invalid-light", "playerLight > fill.intensity", "intensity debe ser un numero >= 0");
    if (!isNum(light.fill.radius) || light.fill.radius <= 0) report(ctx, "error", "invalid-light", "playerLight > fill.radius", "radius debe ser un numero > 0");
  }
}

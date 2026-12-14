import type { GameSceneConfig } from "../runtime/types";
import { parseHexColor } from "../logic/lighting";
import type { PlayerLight, SceneLight } from "../types";
import { scanCondition } from "./validateScan";
import { checkDuplicates, report, type ValidationCtx } from "./validateTypes";

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

function checkColor(ctx: ValidationCtx, color: unknown, at: string): void {
  if (typeof color !== "string" || parseHexColor(color) === null) {
    report(ctx, "error", "invalid-color", at, `color no valido: ${JSON.stringify(color)} (usa #rgb o #rrggbb)`);
  }
}

/** Comprobaciones comunes de una luz de escena y de la del jugador. */
function checkLight(
  ctx: ValidationCtx,
  light: Partial<SceneLight> | PlayerLight,
  at: string,
  scope: { sceneId?: string },
): void {
  if (light.kind !== "point" && light.kind !== "spot") {
    report(ctx, "error", "invalid-light", `${at} > kind`, `kind debe ser "point" o "spot"`);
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
  scanCondition(ctx, light.when, `${at} > when`, scope);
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
}

import type { GameSceneConfig } from "../runtime/types";
import { scanCondition } from "./validateScan";
import { checkDuplicates, report, type ValidationCtx } from "./validateTypes";

const isPoint = (value: unknown, length: number): value is number[] => Array.isArray(value) && value.length === length && value.every((n) => typeof n === "number" && Number.isFinite(n));
const SHAPES: readonly unknown[] = ["box", "cylinder", "ramp", "stairs"];

/** The models of a scene and its camera in perspective: numbers that are numbers, and sizes that are something. */
export function validateSceneModels(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const models = scene.models ?? [];
  for (const { id, model } of scene.hotspots ?? []) if (model !== undefined && !models.some((one) => one.id === model)) report(ctx, "warning", "unknown-model", `${base} > hotspot:${id} > model`, `the model "${model}" does not exist in the scene`);
  checkDuplicates(ctx, "model", base, models.map(({ id }) => id));
  for (const model of models) {
    const at = `${base} > model:${model.id}`, bad = (key: string, message: string) => report(ctx, "error", "invalid-model", `${at} > ${key}`, message);
    if (!isPoint(model.position, 3)) bad("position", "position must be three numbers");
    if (model.rotation !== undefined && !isPoint(model.rotation, 3)) bad("rotation", "rotation must be three numbers, in degrees");
    if (model.size !== undefined && !(isPoint(model.size, 3) && model.size.every((n) => n > 0))) bad("size", "size must be three numbers > 0");
    if (model.scale !== undefined && !(typeof model.scale === "number" ? Number.isFinite(model.scale) && model.scale > 0 : isPoint(model.scale, 3) && model.scale.every((n) => n > 0))) bad("scale", "scale must be a number > 0, or three");
    if (model.src !== undefined && (typeof model.src !== "string" || !model.src.trim())) bad("src", "src must be the address of a GLB");
    if (model.shape !== undefined && !SHAPES.includes(model.shape)) bad("shape", `shape must be one of: ${SHAPES.join(", ")}`);
    if (Array.isArray(model.solid) && !(model.solid.length > 2 && model.solid.every((p) => isPoint(p, 2)))) bad("solid", "its outline needs at least 3 finite points (x, z)");
    scanCondition(ctx, model.when, `${at} > when`, { sceneId: scene.id });
  }
  const view = scene.camera?.view; if (!view) return;
  const at = `${base} > camera.view`, bad = (key: string, message: string) => report(ctx, "error", "invalid-camera-view", `${at} > ${key}`, message);
  if (!isPoint(view.position, 3)) bad("position", "position must be three numbers");
  if (!isPoint(view.target, 3)) bad("target", "target must be three numbers");
  else if (isPoint(view.position, 3) && view.position.every((n, i) => n === view.target[i])) bad("target", "it cannot look at the place where it is");
  if (view.fov !== undefined && !(Number.isFinite(view.fov) && view.fov > 0 && view.fov < 180)) bad("fov", "fov must be in (0, 180)");
  for (const key of ["x", "z", "smoothing"] as const) { const n = view.follow?.[key]; if (n !== undefined && !(Number.isFinite(n) && n >= 0)) bad(`follow.${key}`, `follow.${key} must be a number >= 0`); }
}

import type { GameSceneConfig } from "../runtime/types";
import { scanCondition } from "./validateScan";
import { checkDuplicates, report, type ValidationCtx } from "./validateTypes";

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const inUnit = (n: unknown) => isNum(n) && n >= 0 && n <= 1;

/**
 * `planes` de una escena y lo que los usa:
 * - `duplicate-id` entre planos; `invalid-plane` con `depth` no numerico o <= -1, `baseZ` o `focus`
 *   no numericos, o `image` vacia; `invalid-plane-mask` con menos de 3 puntos o fuera de [0, 1].
 * - `unknown-plane`: un hotspot, una transicion o un item inicial con `plane` que no existe.
 * - `invalid-camera-follow`: `camera.follow` con `x`, `y` o `smoothing` negativos o no numericos.
 */
export function validateScenePlanes(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const planes = scene.planes ?? [];
  const at = `${base} > planes`;
  checkDuplicates(ctx, "plano", at, planes.map((p) => p.id));
  for (const plane of planes) {
    const pat = `${at} > plane:${plane.id}`;
    if (!isNum(plane.depth) || plane.depth <= -1) {
      report(ctx, "error", "invalid-plane", `${pat} > depth`, "depth debe ser un numero > -1");
    }
    for (const key of ["baseZ", "focus"] as const) {
      if (plane[key] !== undefined && !isNum(plane[key])) {
        report(ctx, "error", "invalid-plane", `${pat} > ${key}`, `${key} debe ser un numero`);
      }
    }
    if (plane.image !== undefined && (typeof plane.image !== "string" || plane.image.trim() === "")) {
      report(ctx, "error", "invalid-plane", `${pat} > image`, "image no puede estar vacia");
    }
    const mask = plane.mask;
    if (mask !== undefined) {
      const valid =
        Array.isArray(mask) &&
        mask.length >= 3 &&
        mask.every((p) => Array.isArray(p) && p.length === 2 && inUnit(p[0]) && inUnit(p[1]));
      if (!valid) {
        report(ctx, "error", "invalid-plane-mask", `${pat} > mask`, "mask necesita >= 3 puntos [x, y] en [0, 1]");
      }
    }
    scanCondition(ctx, plane.when, `${pat} > when`, { sceneId: scene.id });
  }

  const ids = new Set(planes.map((p) => p.id));
  const ref = (plane: string | undefined, where: string) => {
    if (plane !== undefined && !ids.has(plane)) {
      report(ctx, "error", "unknown-plane", where, `el plano "${plane}" no existe en la escena`);
    }
  };
  for (const h of scene.hotspots ?? []) ref(h.plane, `${base} > hotspot:${h.id} > plane`);
  for (const t of scene.transitions ?? []) ref(t.plane, `${base} > transition:${t.id} > plane`);
  (scene.initialItems ?? []).forEach((entry, i) => ref(entry?.item?.plane, `${base} > initialItems[${i}].item > plane`));

  const follow = scene.camera?.follow;
  if (follow) {
    for (const key of ["x", "y", "smoothing"] as const) {
      const v = follow[key];
      if (v !== undefined && (!isNum(v) || v < 0)) {
        report(ctx, "error", "invalid-camera-follow", `${base} > camera.follow > ${key}`, `${key} debe ser un numero >= 0`);
      }
    }
  }
}

import { parseHexColor } from "../logic/lighting";
import { MAX_SHADOW_OCCLUDERS } from "../logic/shadows";
import type { GameSceneConfig } from "../runtime/types";
import type { LivingLayer, Polyline } from "../types";
import { scanCondition } from "./validateScan";
import { checkDuplicates, report, type ValidationCtx } from "./validateTypes";

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const inUnit = (n: unknown) => isNum(n) && n >= 0 && n <= 1;
const PROFILES = ["steady", "bulb", "flame", "led"];
const isColor = (c: unknown) => typeof c === "string" && parseHexColor(c) !== null;

/**
 * `atmosphere` (ADR-0016): grupo de un plano de la escena, colores validos, `density`, `strength` y
 * `night` en [0, 1], `near` < `far`, `exposure` > 0 y `saturation` >= 0. Un grupo sin planos es
 * un aviso (`unknown-atmosphere-group`): no se aplicaria a nada.
 */
function validateAtmosphere(ctx: ValidationCtx, scene: GameSceneConfig, base: string, groups: Set<string>): void {
  (scene.atmosphere ?? []).forEach((entry, i) => {
    const at = `${base} > atmosphere[${i}]`;
    const bad = (key: string, msg: string) => report(ctx, "error", "invalid-atmosphere", `${at} > ${key}`, msg);
    if (typeof entry.group !== "string" || entry.group.trim() === "") bad("group", "group no puede estar vacio");
    else if (!groups.has(entry.group)) {
      report(ctx, "warning", "unknown-atmosphere-group", `${at} > group`, `ningun plano de la escena tiene group "${entry.group}"`);
    }
    const fog = entry.fog;
    if (fog !== undefined) {
      if (!isColor(fog.color)) bad("fog.color", "color no valido (usa #rgb o #rrggbb)");
      if (!inUnit(fog.density)) bad("fog.density", "density debe estar en [0, 1]");
      for (const key of ["near", "far"] as const) {
        if (fog[key] !== undefined && (!isNum(fog[key]) || fog[key] < 0)) bad(`fog.${key}`, `${key} debe ser un numero >= 0`);
      }
      if (isNum(fog.near ?? 0) && isNum(fog.far ?? 1) && (fog.near ?? 0) >= (fog.far ?? 1)) bad("fog", "near debe ser menor que far");
    }
    if (entry.tint !== undefined) {
      if (!isColor(entry.tint.color)) bad("tint.color", "color no valido (usa #rgb o #rrggbb)");
      if (!inUnit(entry.tint.strength)) bad("tint.strength", "strength debe estar en [0, 1]");
    }
    if (entry.exposure !== undefined && (!isNum(entry.exposure) || entry.exposure <= 0)) bad("exposure", "exposure debe ser un numero > 0");
    if (entry.saturation !== undefined && (!isNum(entry.saturation) || entry.saturation < 0)) bad("saturation", "saturation debe ser un numero >= 0");
    if (entry.night !== undefined && !inUnit(entry.night)) bad("night", "night debe estar en [0, 1]");
    scanCondition(ctx, entry.when, `${at} > when`, { sceneId: scene.id });
  });
}

/** Ruta: >= 2 puntos en [0, 1]; `widths`, tantos como puntos y >= 0. */
function validPolyline(line: Polyline | undefined): boolean {
  if (!line || !Array.isArray(line.points) || line.points.length < 2) return false;
  if (!line.points.every((p) => Array.isArray(p) && p.length === 2 && inUnit(p[0]) && inUnit(p[1]))) return false;
  if (line.widths === undefined) return true;
  return Array.isArray(line.widths) && line.widths.length === line.points.length && line.widths.every((w) => isNum(w) && w >= 0);
}

/**
 * `living` de un plano (`invalid-living`): rutas válidas; `flow.speed` numérico, `direction` de dos
 * números y `pulse` >= 0; `glyphs.speed` numérico, `spacing` y `size` > 0, `color` hexadecimal,
 * `charset` no vacío; `emit.count` entero en [1, 8], `intensity` >= 0, `radius` > 0, `color`
 * hexadecimal, `profile` conocido y una ruta (de `glyphs` o de `flow`) por la que ir.
 */
function validateLiving(ctx: ValidationCtx, living: LivingLayer, at: string): void {
  const bad = (where: string, message: string) => report(ctx, "error", "invalid-living", `${at} > ${where}`, message);
  const { flow, glyphs, emit } = living;
  if (flow) {
    if (!isNum(flow.speed)) bad("flow.speed", "speed debe ser un numero");
    if (flow.direction !== undefined && !(Array.isArray(flow.direction) && flow.direction.length === 2 && flow.direction.every(isNum))) {
      bad("flow.direction", "direction debe ser [x, y]");
    }
    if (flow.path !== undefined && !validPolyline(flow.path)) bad("flow.path", "la ruta necesita >= 2 puntos en [0, 1] (y widths >= 0, uno por punto)");
    if (flow.pulse !== undefined && (!isNum(flow.pulse) || flow.pulse < 0)) bad("flow.pulse", "pulse debe ser un numero >= 0");
  }
  if (glyphs) {
    if (!validPolyline(glyphs.path)) bad("glyphs.path", "la ruta necesita >= 2 puntos en [0, 1] (y widths >= 0, uno por punto)");
    if (!isNum(glyphs.speed)) bad("glyphs.speed", "speed debe ser un numero");
    if (!isNum(glyphs.spacing) || glyphs.spacing <= 0) bad("glyphs.spacing", "spacing debe ser un numero > 0");
    if (glyphs.size !== undefined && (!isNum(glyphs.size) || glyphs.size <= 0)) bad("glyphs.size", "size debe ser un numero > 0");
    if (glyphs.color !== undefined && parseHexColor(glyphs.color) === null) bad("glyphs.color", "color no valido (usa #rgb o #rrggbb)");
    if (glyphs.charset !== undefined && (typeof glyphs.charset !== "string" || glyphs.charset.length === 0)) bad("glyphs.charset", "charset no puede estar vacio");
    if (glyphs.seed !== undefined && !isNum(glyphs.seed)) bad("glyphs.seed", "seed debe ser un numero");
  }
  if (emit) {
    if (!Number.isInteger(emit.count) || emit.count < 1 || emit.count > 8) bad("emit.count", "count debe ser un entero entre 1 y 8");
    if (!isNum(emit.intensity) || emit.intensity < 0) bad("emit.intensity", "intensity debe ser un numero >= 0");
    if (!isNum(emit.radius) || emit.radius <= 0) bad("emit.radius", "radius debe ser un numero > 0");
    if (typeof emit.color !== "string" || parseHexColor(emit.color) === null) bad("emit.color", "color no valido (usa #rgb o #rrggbb)");
    if (emit.profile !== undefined && !PROFILES.includes(emit.profile)) bad("emit.profile", `profile debe ser uno de ${PROFILES.join(", ")}`);
    if (!glyphs?.path && !flow?.path) bad("emit", "emit necesita una ruta (glyphs.path o flow.path) por la que ir");
  }
}

/**
 * `planes` de una escena y lo que los usa:
 * - `duplicate-id` entre planos; `invalid-plane` con `depth` no numerico o <= -1, `baseZ` o `focus`
 *   no numericos, o `image` vacia; `invalid-plane-mask` con menos de 3 puntos o fuera de [0, 1].
 * - `unknown-plane`: un hotspot, una transicion o un item inicial con `plane` que no existe.
 * - `invalid-camera-follow`: `camera.follow` con `x`, `y` o `smoothing` negativos o no numericos.
 * - `invalid-living`: ver `validateLiving`.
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
    for (const key of ["image", "dark", "emissive", "depthMap", "nightImage", "group"] as const) {
      const v = plane[key];
      if (v !== undefined && (typeof v !== "string" || v.trim() === "")) {
        report(ctx, "error", "invalid-plane", `${pat} > ${key}`, `${key} no puede estar vacia`);
      }
    }
    if ((plane.dark !== undefined || plane.emissive !== undefined) && plane.image === undefined) {
      report(ctx, "error", "invalid-plane", pat, "dark y emissive son de la imagen del plano: necesitan image");
    }
    if (plane.receivesLight !== undefined && typeof plane.receivesLight !== "boolean") {
      report(ctx, "error", "invalid-plane", `${pat} > receivesLight`, "receivesLight debe ser booleano");
    }
    if (plane.castShadow !== undefined && plane.castShadow !== false) {
      const o = plane.castShadow === true ? {} : plane.castShadow;
      if (plane.baseZ === undefined) report(ctx, "error", "invalid-plane", `${pat} > castShadow`, "castShadow necesita baseZ (la linea de suelo del oclusor)");
      if (plane.image === undefined && plane.mask === undefined && !(typeof o === "object" && o.silhouette)) report(ctx, "error", "invalid-plane", `${pat} > castShadow`, "castShadow necesita image, mask o silhouette (de donde sale el alfa)");
      if (typeof o !== "object") report(ctx, "error", "invalid-plane", `${pat} > castShadow`, "castShadow debe ser true o { lights?, softness?, strength?, silhouette? }");
      else {
        if (o.strength !== undefined && !inUnit(o.strength)) report(ctx, "error", "invalid-plane", `${pat} > castShadow.strength`, "strength debe estar en [0, 1]");
        if (o.softness !== undefined && (!isNum(o.softness) || o.softness < 0)) report(ctx, "error", "invalid-plane", `${pat} > castShadow.softness`, "softness debe ser un numero >= 0");
        if (o.lights !== undefined && (!Array.isArray(o.lights) || o.lights.some((l) => typeof l !== "string" || !l))) report(ctx, "error", "invalid-plane", `${pat} > castShadow.lights`, "lights debe ser una lista de ids de luces");
        const s = o.silhouette;
        if (s !== undefined && !(Array.isArray(s) && s.length >= 3 && s.every((p) => Array.isArray(p) && p.length === 2 && inUnit(p[0]) && inUnit(p[1])))) {
          report(ctx, "error", "invalid-plane", `${pat} > castShadow.silhouette`, "silhouette necesita >= 3 puntos [x, y] en [0, 1]");
        }
      }
    }
    if (plane.nightImage !== undefined && plane.image === undefined) {
      report(ctx, "error", "invalid-plane", pat, "nightImage es la variante de noche de la imagen del plano: necesita image");
    }
    if (plane.depthMap !== undefined && plane.image === undefined) {
      report(ctx, "error", "invalid-plane", pat, "depthMap es el mapa de profundidad de la imagen del plano: necesita image");
    }
    if (plane.rect !== undefined) {
      const r = plane.rect;
      if (!Array.isArray(r) || r.length !== 4 || !r.every(isNum) || !(r[2] > 0) || !(r[3] > 0)) {
        report(ctx, "error", "invalid-plane", `${pat} > rect`, "rect debe ser [x, y, ancho, alto] con ancho y alto > 0");
      }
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
    if (plane.living) validateLiving(ctx, plane.living, `${pat} > living`);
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

  const casters = planes.filter((p) => p.castShadow && p.baseZ !== undefined).length;
  if (casters > MAX_SHADOW_OCCLUDERS) {
    report(ctx, "warning", "too-many-shadow-casters", at, `${casters} planos con castShadow: solo los ${MAX_SHADOW_OCCLUDERS} primeros hacen sombra`);
  }
  validateAtmosphere(ctx, scene, base, new Set(planes.flatMap((p) => (p.group ? [p.group] : []))));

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

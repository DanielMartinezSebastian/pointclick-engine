import type { GameSceneConfig } from "../runtime/types";
import { parseHexColor } from "../logic/lighting";
import { scanCondition } from "./validateScan";
import { report, type ValidationCtx } from "./validateTypes";

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const PRECIPITATION_KINDS = ["rain", "snow", "ash"], SPLASH_KINDS = ["splash", "ripple"];

/**
 * `weather` of a scene (ADR-0023): valid colours, amounts in [0, 1], wind in [-1, 1], angle of the beams in [-60, 60] and well-formed conditions. As
 * only the first entry whose `when` holds counts, an entry without `when` that is not the last leaves the following ones without effect.
 */
export function validateSceneWeather(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const entries = scene.weather;
  if (entries === undefined) return;
  const scope = { sceneId: scene.id };
  if (!Array.isArray(entries)) {
    report(ctx, "error", "invalid-weather", `${base} > weather`, "weather must be a list of entries");
    return;
  }
  entries.forEach((w, index) => {
    const at = `${base} > weather[${index}]`;
    const bad = (path: string, message: string) => report(ctx, "error", "invalid-weather", `${at} > ${path}`, message);
    const color = (value: unknown, path: string) => {
      if (typeof value !== "string" || parseHexColor(value) === null) bad(path, `invalid colour: ${JSON.stringify(value)} (use #rgb or #rrggbb)`);
    };
    const unit = (value: unknown, path: string) => {
      if (!isNum(value) || value < 0 || value > 1) bad(path, `${path} debe estar en [0, 1]`);
    };
    const positive = (value: unknown, path: string) => {
      if (value !== undefined && (!isNum(value) || value <= 0)) bad(path, `${path} must be a number > 0`);
    };
    scanCondition(ctx, w.when, `${at} > when`, scope);
    if (index < entries.length - 1 && w.when === undefined) {
      report(ctx, "warning", "unreachable-weather", at, "entry without when that is not the last: the following ones are never used");
    }
    if (w.wind !== undefined && (!isNum(w.wind) || w.wind < -1 || w.wind > 1)) bad("wind", "wind debe estar en [-1, 1]");
    if (w.mist) {
      color(w.mist.color, "mist.color");
      unit(w.mist.density, "mist.density");
      positive(w.mist.scale, "mist.scale");
      if (w.mist.height !== undefined) unit(w.mist.height, "mist.height");
    }
    if (w.precipitation) {
      if (!PRECIPITATION_KINDS.includes(w.precipitation.kind)) bad("precipitation.kind", `kind must be one of ${PRECIPITATION_KINDS.join(", ")}`);
      unit(w.precipitation.intensity, "precipitation.intensity");
      positive(w.precipitation.speed, "precipitation.speed");
      if (w.precipitation.color !== undefined) color(w.precipitation.color, "precipitation.color");
      const amount = (value: unknown, path: string) => { if (value !== undefined && (!isNum(value) || value < 0)) bad(path, "amount must be a number >= 0"); };
      const place = ({ depth, baseZ }: { depth?: unknown; baseZ?: unknown }, path: string, needed: boolean) => {
        if ((needed || depth !== undefined) && (!isNum(depth) || depth <= -1)) bad(`${path}.depth`, "depth must be a number > -1");
        if (baseZ !== undefined && !isNum(baseZ)) bad(`${path}.baseZ`, "baseZ must be a number");
      };
      (w.precipitation.layers ?? []).forEach((layer, i) => { const path = `precipitation.layers[${i}]`; place(layer, path, true); amount(layer.amount, `${path}.amount`); });
      (w.precipitation.splashes ?? []).forEach((splash, i) => {
        const path = `precipitation.splashes[${i}]`;
        if (!Array.isArray(splash.area) || splash.area.length < 3 || splash.area.some((p) => !Array.isArray(p) || p.length !== 2 || !p.every(isNum))) bad(`${path}.area`, "area needs 3 or more [x, y] points");
        if (splash.kind !== undefined && !SPLASH_KINDS.includes(splash.kind)) bad(`${path}.kind`, `kind must be one of ${SPLASH_KINDS.join(", ")}`);
        place(splash, path, false); amount(splash.amount, `${path}.amount`);
        if (splash.strength !== undefined) unit(splash.strength, `${path}.strength`);
        if (splash.far !== undefined) unit(splash.far, `${path}.far`);
        if (splash.color !== undefined) color(splash.color, `${path}.color`);
      });
    }
    if (w.shafts) {
      color(w.shafts.color, "shafts.color");
      unit(w.shafts.strength, "shafts.strength");
      if (w.shafts.angle !== undefined && (!isNum(w.shafts.angle) || Math.abs(w.shafts.angle) > 60)) bad("shafts.angle", "angle debe estar en [-60, 60]");
    }
    if (w.lightning) {
      if (w.lightning.color !== undefined) color(w.lightning.color, "lightning.color");
      unit(w.lightning.strength, "lightning.strength");
      positive(w.lightning.intervalSec, "lightning.intervalSec");
      if (w.lightning.seed !== undefined && !isNum(w.lightning.seed)) bad("lightning.seed", "seed must be a number");
      if (w.lightning.depth !== undefined && (!isNum(w.lightning.depth) || w.lightning.depth <= -1 || w.lightning.depth > 0)) bad("lightning.depth", "depth must be in (-1, 0]");
    }
    if (w.stars) {
      unit(w.stars.amount, "stars.amount");
      if (w.stars.color !== undefined) color(w.stars.color, "stars.color");
      if (w.stars.depth !== undefined && (!isNum(w.stars.depth) || w.stars.depth <= -1 || w.stars.depth > 0)) bad("stars.depth", "depth must be in (-1, 0]");
      if (w.stars.height !== undefined) unit(w.stars.height, "stars.height");
      positive(w.stars.shooting?.intervalSec, "stars.shooting.intervalSec");
    }
    if (w.moon) {
      const { at: place, radius, depth, color: tint, glow } = w.moon;
      if (!Array.isArray(place) || place.length !== 2 || !place.every(isNum)) bad("moon.at", "at must be [x, y], from 0 to 1");
      if (!isNum(radius) || radius <= 0) bad("moon.radius", "radius must be a number > 0");
      if (depth !== undefined && (!isNum(depth) || depth <= -1 || depth > 0)) bad("moon.depth", "depth must be in (-1, 0]");
      if (tint !== undefined) color(tint, "moon.color");
      if (glow !== undefined && (!isNum(glow) || glow < 0)) bad("moon.glow", "glow must be a number >= 0");
    }
    if (w.gloom) {
      color(w.gloom.color, "gloom.color");
      unit(w.gloom.strength, "gloom.strength");
    }
  });
}

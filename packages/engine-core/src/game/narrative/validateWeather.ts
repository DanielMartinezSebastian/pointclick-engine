import type { GameSceneConfig } from "../runtime/types";
import { parseHexColor } from "../logic/lighting";
import { scanCondition } from "./validateScan";
import { report, type ValidationCtx } from "./validateTypes";

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const PRECIPITATION_KINDS = ["rain", "snow", "ash"];

/**
 * `weather` de una escena (ADR-0023): colores validos, cantidades en [0, 1], viento en [-1, 1],
 * angulo de los haces en [-60, 60] y condiciones bien formadas. Como solo vale la primera entrada
 * cuyo `when` se cumple, una entrada sin `when` que no es la ultima deja las siguientes sin efecto.
 */
export function validateSceneWeather(ctx: ValidationCtx, scene: GameSceneConfig, base: string): void {
  const entries = scene.weather;
  if (entries === undefined) return;
  const scope = { sceneId: scene.id };
  if (!Array.isArray(entries)) {
    report(ctx, "error", "invalid-weather", `${base} > weather`, "weather debe ser una lista de entradas");
    return;
  }
  entries.forEach((w, index) => {
    const at = `${base} > weather[${index}]`;
    const bad = (path: string, message: string) => report(ctx, "error", "invalid-weather", `${at} > ${path}`, message);
    const color = (value: unknown, path: string) => {
      if (typeof value !== "string" || parseHexColor(value) === null) bad(path, `color no valido: ${JSON.stringify(value)} (usa #rgb o #rrggbb)`);
    };
    const unit = (value: unknown, path: string) => {
      if (!isNum(value) || value < 0 || value > 1) bad(path, `${path} debe estar en [0, 1]`);
    };
    const positive = (value: unknown, path: string) => {
      if (value !== undefined && (!isNum(value) || value <= 0)) bad(path, `${path} debe ser un numero > 0`);
    };
    scanCondition(ctx, w.when, `${at} > when`, scope);
    if (index < entries.length - 1 && w.when === undefined) {
      report(ctx, "warning", "unreachable-weather", at, "entrada sin when que no es la ultima: las siguientes nunca se usan");
    }
    if (w.wind !== undefined && (!isNum(w.wind) || w.wind < -1 || w.wind > 1)) bad("wind", "wind debe estar en [-1, 1]");
    if (w.mist) {
      color(w.mist.color, "mist.color");
      unit(w.mist.density, "mist.density");
      positive(w.mist.scale, "mist.scale");
      if (w.mist.height !== undefined) unit(w.mist.height, "mist.height");
    }
    if (w.precipitation) {
      if (!PRECIPITATION_KINDS.includes(w.precipitation.kind)) bad("precipitation.kind", `kind debe ser uno de ${PRECIPITATION_KINDS.join(", ")}`);
      unit(w.precipitation.intensity, "precipitation.intensity");
      positive(w.precipitation.speed, "precipitation.speed");
      if (w.precipitation.color !== undefined) color(w.precipitation.color, "precipitation.color");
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
      if (w.lightning.seed !== undefined && !isNum(w.lightning.seed)) bad("lightning.seed", "seed debe ser un numero");
    }
    if (w.gloom) {
      color(w.gloom.color, "gloom.color");
      unit(w.gloom.strength, "gloom.strength");
    }
  });
}

import type { GameSceneConfig, SceneWeather } from "@pointclick-engine/engine-core";

// Laboratorio de efectos nuevos (/lab/effects): clima de pantalla (ADR-0023), luz en el mundo y luces del host con
// halos (ADR-0022) sobre las láminas de la cinemática urbana. Puro: el lab solo pinta lo que sale de aquí.

export type Precipitation = "none" | "rain" | "snow" | "ash";

export type EffectsSettings = {
  /** Clima (ADR-0023). */
  mist: number;
  mistHeight: number;
  precipitation: Precipitation;
  precipIntensity: number;
  wind: number;
  shafts: number;
  lightning: number;
  gloom: number;
  /** Luz (ADR-0022): dónde se calcula la caída y el cono, y el ambiente de la noche. */
  space: "frame" | "world";
  ambient: number;
  /** Coche. */
  headlights: boolean;
  headlightIntensity: number;
  lensGlows: boolean;
  sceneHalos: boolean;
  /** Cámara. */
  vignette: number;
  grain: number;
};

export const DEFAULT_SETTINGS: EffectsSettings = {
  mist: 0, mistHeight: 0.5, precipitation: "none", precipIntensity: 0.6, wind: 0.2, shafts: 0, lightning: 0, gloom: 0,
  space: "world", ambient: 0.34,
  headlights: true, headlightIntensity: 1, lensGlows: true, sceneHalos: true,
  vignette: 0.45, grain: 0.07,
};

/** Climas de partida: cambian solo el clima; luz, coche y cámara se quedan como estén. */
export const WEATHER_PRESETS = {
  clear: { label: "Despejado", settings: { mist: 0, precipitation: "none", shafts: 0, lightning: 0, gloom: 0, wind: 0.2 } },
  mist: { label: "Bruma nocturna", settings: { mist: 0.3, mistHeight: 0.4, precipitation: "none", shafts: 0, lightning: 0, gloom: 0.1, wind: 0.25 } },
  rain: { label: "Lluvia", settings: { mist: 0.18, mistHeight: 0.5, precipitation: "rain", precipIntensity: 0.55, shafts: 0, lightning: 0, gloom: 0.15, wind: 0.35 } },
  storm: { label: "Tormenta", settings: { mist: 0.3, mistHeight: 0.6, precipitation: "rain", precipIntensity: 0.85, shafts: 0, lightning: 0.7, gloom: 0.25, wind: 0.7 } },
  snow: { label: "Nieve", settings: { mist: 0.15, mistHeight: 0.6, precipitation: "snow", precipIntensity: 0.55, shafts: 0, lightning: 0, gloom: 0.05, wind: 0.15 } },
  ash: { label: "Ceniza", settings: { mist: 0.22, mistHeight: 0.7, precipitation: "ash", precipIntensity: 0.5, shafts: 0, lightning: 0, gloom: 0.3, wind: 0.1 } },
  shafts: { label: "Haces de luna", settings: { mist: 0.2, mistHeight: 0.45, precipitation: "none", shafts: 0.3, lightning: 0, gloom: 0, wind: 0.15 } },
} satisfies Record<string, { label: string; settings: Partial<EffectsSettings> }>;
export type WeatherPresetId = keyof typeof WEATHER_PRESETS;

/** Colores de noche: la bruma y la lluvia no reciben la luz de la escena, así que van oscuras (ver la guía de ambiente). */
const NIGHT = { mist: "#3a4566", rain: "#9aa6c4", snow: "#c9d2e6", ash: "#8b8680", shaft: "#a9bcff", gloom: "#0d1220" };

/** El clima de los ajustes, o nada si todo está a cero. Pura. */
export function weatherFor(s: EffectsSettings): SceneWeather[] | undefined {
  const entry: SceneWeather = { wind: s.wind };
  if (s.mist > 0) entry.mist = { color: NIGHT.mist, density: s.mist, height: s.mistHeight };
  if (s.precipitation !== "none" && s.precipIntensity > 0) {
    entry.precipitation = { kind: s.precipitation, intensity: s.precipIntensity, color: NIGHT[s.precipitation] };
  }
  if (s.shafts > 0) entry.shafts = { color: NIGHT.shaft, strength: s.shafts, angle: -22 };
  if (s.lightning > 0) entry.lightning = { strength: s.lightning, intervalSec: 6 };
  if (s.gloom > 0) entry.gloom = { color: NIGHT.gloom, strength: s.gloom };
  return entry.mist || entry.precipitation || entry.shafts || entry.lightning || entry.gloom ? [entry] : undefined;
}

/** La escena de un plano con los ajustes del laboratorio: luz, clima y cámara. No toca la original. Pura. */
export function sceneWith(base: GameSceneConfig, s: EffectsSettings): GameSceneConfig {
  const weather = weatherFor(s);
  return {
    ...base,
    ...(weather ? { weather } : { weather: undefined }),
    lighting: base.lighting && { ...base.lighting, space: s.space, ambient: { ...base.lighting.ambient, intensity: s.ambient } },
    camera: { ...base.camera, effects: { ...base.camera?.effects, vignette: s.vignette, grain: s.grain } },
  };
}

/** Clave de los ajustes que cambian la escena (el coche solo cambia luces del host). Pura. */
export function sceneKey(s: EffectsSettings): string {
  const carKeys = new Set<string>(["headlights", "headlightIntensity", "lensGlows", "sceneHalos"]);
  return JSON.stringify(Object.entries(s).filter(([key]) => !carKeys.has(key)));
}

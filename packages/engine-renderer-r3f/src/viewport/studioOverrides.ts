// What a studio (asset editor, agent test) can switch off to work with a lighter scene. Nothing here is saved, and the content of the game never reads it.
import { useSyncExternalStore } from "react";
import type { LightingQuality } from "../lighting/backgroundLights";

/** Each layer of the picture that can be switched off. `true` (the default) leaves it as the game draws it. */
export interface StudioOverrides {
  /** The lights of the scene. `false`: everything is seen as painted, with neutral light. `"ambient"`: only that of the room. A list: the ambient and those lights, by their id. */
  lights: boolean | "ambient" | readonly string[];
  /** The shadows of the lights: those of the planes and those of the sprites, with the spot at their feet. */
  shadows: boolean;
  /** Fog, tint, exposure and night of the groups of planes. */
  atmosphere: boolean;
  /** The stars and the moon. */
  sky: boolean;
  /** Rain, snow, ash, mist, beams and lightning. */
  weather: boolean;
  /** Dust, embers and fireflies. */
  particles: boolean;
  /** Vignette, grain and chromatic aberration. */
  cameraEffects: boolean;
  /** Whether what lives by itself moves: rain, lightning, lights that flicker, clouds, waves and drawings that repeat, those of the characters too. `false` freezes it, for captures that can be compared. The game goes on. */
  time: boolean;
  /** A quality of light other than that of the game. */
  quality: LightingQuality | null;
}

export const DEFAULT_OVERRIDES: Readonly<StudioOverrides> = { lights: true, shadows: true, atmosphere: true, sky: true, weather: true, particles: true, cameraEffects: true, time: true, quality: null };

let current: StudioOverrides = { ...DEFAULT_OVERRIDES };
const listeners = new Set<() => void>();

/** The overrides now, to read on a frame without subscribing. */
export const getStudioOverrides = (): Readonly<StudioOverrides> => current;

/** Changes some of them; the rest stay. Returns the result. */
export function setStudioOverrides(patch: Partial<StudioOverrides>): Readonly<StudioOverrides> {
  const next = { ...current, ...patch };
  if ((Object.keys(next) as (keyof StudioOverrides)[]).every((key) => next[key] === current[key])) return current;
  current = next;
  listeners.forEach((listener) => listener());
  return current;
}

/** Everything back as the game draws it. */
export const resetStudioOverrides = () => setStudioOverrides(DEFAULT_OVERRIDES);

/** For the components that mount or not according to them. */
export function useStudioOverrides(): Readonly<StudioOverrides> {
  return useSyncExternalStore((onChange) => { listeners.add(onChange); return () => { listeners.delete(onChange); }; }, getStudioOverrides, () => DEFAULT_OVERRIDES);
}

/** What can be switched off by its name in the URL. */
const NAMES: Record<string, Exclude<keyof StudioOverrides, "quality">> = { lights: "lights", shadows: "shadows", atmosphere: "atmosphere", sky: "sky", weather: "weather", particles: "particles", effects: "cameraEffects", time: "time" };

/** `?off=lights,shadows,atmosphere,sky,weather,particles,effects,time` in the URL: what to switch off (tests, screenshots and agents work without a window). Pure. */
export function overridesFromSearch(search: string): Partial<StudioOverrides> {
  const patch: Partial<StudioOverrides> = {};
  for (const name of (new URLSearchParams(search).get("off") ?? "").split(",")) { const key = NAMES[name.trim().toLowerCase()]; if (key) patch[key] = false; }
  return patch;
}

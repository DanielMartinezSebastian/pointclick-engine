// What a studio (asset editor, agent test) can switch off to work with a lighter scene. Nothing here is saved, and the content of the game never reads it.
import { useSyncExternalStore } from "react";

/** Each layer of the picture that can be switched off. `true` (the default) leaves it as the game draws it. */
export interface StudioOverrides {
  /** The lights of the scene and their shadows. Off: everything is seen as painted, with neutral light. */
  lights: boolean;
  /** Rain, snow, ash, mist, beams and lightning. */
  weather: boolean;
  /** Dust, embers and fireflies. */
  particles: boolean;
  /** Vignette, grain and chromatic aberration. */
  cameraEffects: boolean;
}

export const DEFAULT_OVERRIDES: Readonly<StudioOverrides> = { lights: true, weather: true, particles: true, cameraEffects: true };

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

const NAMES: Record<string, keyof StudioOverrides> = { lights: "lights", weather: "weather", particles: "particles", effects: "cameraEffects" };

/** `?off=lights,weather,particles,effects` in the URL: what to switch off (tests, screenshots and agents work without a window). Pure. */
export function overridesFromSearch(search: string): Partial<StudioOverrides> {
  const patch: Partial<StudioOverrides> = {};
  for (const name of (new URLSearchParams(search).get("off") ?? "").split(",")) { const key = NAMES[name.trim().toLowerCase()]; if (key) patch[key] = false; }
  return patch;
}

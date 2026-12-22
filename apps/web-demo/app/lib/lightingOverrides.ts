import type { GameSceneConfig } from "@pointclick-engine/engine-core";
import { parseRig, rigJSON, type LightingRig } from "../../adventure-content/lighting-rig";

export const LIGHTING_PUBLISHED_PREFIX = "pointclick.lighting.published.v1.";
export const LIGHTING_APPLIED_EVENT = "pointclick:lighting-applied";
export function readPublishedRig(source: GameSceneConfig): LightingRig | null {
  if (typeof window === "undefined") return null;
  try { const text = localStorage.getItem(LIGHTING_PUBLISHED_PREFIX + source.id); return text ? parseRig(text, source) : null; }
  catch { return null; }
}
export function publishRig(source: GameSceneConfig, rig: LightingRig): void {
  const valid = parseRig(rigJSON(source.id, rig), source);
  localStorage.setItem(LIGHTING_PUBLISHED_PREFIX + source.id, rigJSON(source.id, valid));
  window.dispatchEvent(new Event(LIGHTING_APPLIED_EVENT));
}
export function removePublishedRig(sceneId: string): void {
  localStorage.removeItem(LIGHTING_PUBLISHED_PREFIX + sceneId);
  window.dispatchEvent(new Event(LIGHTING_APPLIED_EVENT));
}

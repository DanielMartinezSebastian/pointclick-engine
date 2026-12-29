import { Cache, ImageLoader } from "three";
import type { GameScene } from "@pointclick-engine/engine-core";

import { unpackImage } from "./imagePacks";
import { listCharacterAnimations, type CharacterDefinition } from "../sprite/character";

/** Image paths the engine knows (backgrounds, planes, sprites, frames). */
const IMAGE_URL = /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i;

/**
 * Every image path that appears in `value` (it goes through objects and lists). That way loading ahead does not depend on each kind of layer:
 * background, light versions, planes, masks, overlays, scene sprites…
 */
export function collectImageUrls(value: unknown, out: Set<string> = new Set(), seen: Set<object> = new Set()): Set<string> {
  if (typeof value === "string") {
    if (IMAGE_URL.test(value)) out.add(value);
  } else if (value && typeof value === "object" && !seen.has(value)) {
    seen.add(value);
    for (const v of Array.isArray(value) ? value : Object.values(value)) collectImageUrls(v, out, seen);
  }
  return out;
}

/** Images of a scene and of the characters of its NPCs (and of the player, if given). */
export function sceneAssetUrls(
  scene: GameScene,
  characters: Record<string, CharacterDefinition> = {},
  player?: CharacterDefinition,
): string[] {
  const urls = collectImageUrls(scene);
  const defs = [...(scene.npcs ?? []).map((npc) => characters[npc.characterId]), player];
  for (const def of defs) {
    if (!def) continue;
    for (const clip of listCharacterAnimations(def)) for (const url of [...clip.frames, ...(clip.normalFrames ?? [])]) urls.add(url);
  }
  return [...urls];
}

/**
 * Scenes one can go to from `scene`: destinations of its exits and of any `changeScene` of its scripts (hotspots, NPCs, `onEnter`…). They are the
 * ones worth loading while this one is being played.
 */
export function reachableSceneIds(scene: GameScene): string[] {
  const ids = new Set<string>();
  const seen = new Set<object>();
  const walk = (value: unknown) => {
    if (!value || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    const node = value as Record<string, unknown>;
    if (typeof node.changeScene === "string") ids.add(node.changeScene);
    if (typeof node.targetSceneId === "string") ids.add(node.targetSceneId);
    for (const v of Array.isArray(value) ? value : Object.values(node)) walk(v);
  };
  walk(scene);
  ids.delete(scene.id);
  return [...ids];
}

const pending = new Map<string, Promise<void>>();

/**
 * Downloads and decodes `urls` once (later calls reuse the same promise). It switches on the image cache of three.js: the `TextureLoader`s of the
 * scene then get the image already decoded, without asking for it again. Never rejects: an image that fails does not block the scene.
 */
export function preloadImages(urls: readonly string[]): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  Cache.enabled = true;
  const loader = new ImageLoader();
  return Promise.all(urls.map((url) => {
    let p = pending.get(url);
    if (!p) {
      p = Promise.resolve(unpackImage(url)).then(() => loader.loadAsync(url))
        .then((img) => (typeof img.decode === "function" ? img.decode().catch(() => undefined) : undefined))
        .catch(() => undefined);
      pending.set(url, p);
    }
    return p;
  })).then(() => undefined);
}

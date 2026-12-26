import { Cache, ImageLoader } from "three";
import type { GameScene } from "@pointclick-engine/engine-core";

import { unpackImage } from "./imagePacks";
import { listCharacterAnimations, type CharacterDefinition } from "../sprite/character";

/** Rutas de imagen que conoce el motor (fondos, planos, sprites, fotogramas). */
const IMAGE_URL = /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i;

/**
 * Todas las rutas de imagen que aparecen en `value` (recorre objetos y listas). Así la precarga no depende de cada
 * tipo de capa: fondo, versiones de luz, planos, máscaras, overlays, sprites de escena…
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

/** Imágenes de una escena y de los personajes de sus NPCs (y del jugador, si se pasa). */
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
 * Escenas a las que se puede ir desde `scene`: destinos de sus transiciones y de cualquier `changeScene` de sus
 * guiones (hotspots, NPCs, `onEnter`…). Son las que conviene precargar mientras se juega en esta.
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
 * Descarga y decodifica `urls` una vez (las siguientes llamadas reutilizan la misma promesa). Activa la caché de
 * imágenes de three.js: los `TextureLoader` de la escena reciben después la imagen ya decodificada, sin volver a
 * pedirla. Nunca rechaza: una imagen que falla no bloquea la escena.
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

import { ClampToEdgeWrapping, DataTexture, NearestFilter, NoColorSpace, SRGBColorSpace, Texture } from "three";

import { PackedTextureLoader } from "../scene/imagePacks";
import { listCharacterAnimations, type CharacterDefinition } from "./character";

/**
 * Textures of the characters, by URL. What has loaded is read at once: changing character (other clothes, crouching, hidden) does not go through
 * Suspense again, which would hide the player in the meantime.
 */
const loaded = new Map<string, Texture>();
const pending = new Map<string, Promise<void>>();
/** Promises of groups a component is waiting for: Suspense needs to always get the same one. */
const groups = new Map<string, Promise<void>>();

function load(url: string): Promise<void> {
  let promise = pending.get(url);
  if (!promise) {
    promise = new PackedTextureLoader().loadAsync(url).then(
      (texture) => { loaded.set(url, texture); },
      () => {
        // A missing frame does not bring the game down: that one is not seen, and a warning says which it is.
        console.error(`The image of a character is missing: ${url.slice(0, 200)}`);
        loaded.set(url, new DataTexture(new Uint8Array(4), 1, 1));
      },
    );
    pending.set(url, promise);
  }
  return promise;
}

/** Loads ahead. Never rejects. */
export function loadCharacterTextures(urls: readonly string[]): Promise<void> {
  const missing = urls.filter((url) => !loaded.has(url));
  return missing.length ? Promise.all(missing.map(load)).then(() => undefined) : Promise.resolve();
}

/** Every frame of a character, with its normal maps. */
export function characterFrameUrls(character: CharacterDefinition): string[] {
  return [...new Set(listCharacterAnimations(character).flatMap((clip) => [...clip.frames, ...(clip.normalFrames ?? [])]))];
}

/** The list of textures of each list of paths. It always has to be the same: if it changes, the sprite starts its animation again. */
const lists = new WeakMap<readonly string[], Texture[]>();

/** The textures of `urls`; if one is missing, it suspends until they are there. The same `urls` always gives the same list. */
export function useCharacterTextures(urls: readonly string[]): Texture[] {
  const known = lists.get(urls);
  if (known) return known;
  if (urls.every((url) => loaded.has(url))) {
    const textures = urls.map((url) => loaded.get(url)!);
    lists.set(urls, textures);
    return textures;
  }
  const key = urls.join("\n");
  let promise = groups.get(key);
  if (!promise) groups.set(key, promise = loadCharacterTextures(urls));
  throw promise;
}

// ── On the GPU ───────────────────────────────────────────────────────────────────────────────────────────────
/** Unused textures that stay uploaded, to go back to an earlier look without uploading it again. */
const MAX_IDLE = 700;
const shared = new Map<string, Texture>();
const users = new Map<Texture, number>();
/** Those nobody uses any more, from the oldest to the most recent. */
const idle = new Set<Texture>();

/** The texture ready for a sprite (colour, or data if it is a normal map): the same one for everybody who uses it. */
export function spriteTexture(url: string, data = false): Texture {
  const key = data ? `normal ${url}` : url;
  let texture = shared.get(key);
  if (!texture) {
    texture = loaded.get(url)!.clone();
    texture.colorSpace = data ? NoColorSpace : SRGBColorSpace;
    texture.magFilter = texture.minFilter = NearestFilter;
    texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    shared.set(key, texture);
  }
  return texture;
}

/** On unmounting the game: its graphics context goes with its canvas. */
export function disposeSpriteTextures(): void {
  for (const texture of shared.values()) texture.dispose();
  idle.clear();
}

/** Marks `textures` as in use; returns how to let them go. When there are too many, the oldest leave the memory of the GPU. */
export function holdTextures(textures: readonly Texture[]): () => void {
  for (const texture of textures) {
    users.set(texture, (users.get(texture) ?? 0) + 1);
    idle.delete(texture);
  }
  return () => {
    for (const texture of textures) {
      const left = (users.get(texture) ?? 1) - 1;
      users.set(texture, left);
      if (left <= 0) idle.add(texture);
    }
    for (const texture of idle) {
      if (idle.size <= MAX_IDLE) break;
      idle.delete(texture);
      texture.dispose(); // the image is still in memory: if it is needed, it uploads again by itself
    }
  };
}

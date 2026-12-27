import { ClampToEdgeWrapping, DataTexture, NearestFilter, NoColorSpace, SRGBColorSpace, Texture } from "three";

import { PackedTextureLoader } from "../scene/imagePacks";
import { listCharacterAnimations, type CharacterDefinition } from "./character";

/**
 * Texturas de los personajes, por URL. Lo ya cargado se lee al momento: cambiar de personaje (otro traje, agachado,
 * escondido) no vuelve a pasar por Suspense, que escondería al jugador mientras tanto.
 */
const loaded = new Map<string, Texture>();
const pending = new Map<string, Promise<void>>();
/** Promesas de grupos que esperan un componente: Suspense necesita recibir siempre la misma. */
const groups = new Map<string, Promise<void>>();

function load(url: string): Promise<void> {
  let promise = pending.get(url);
  if (!promise) {
    promise = new PackedTextureLoader().loadAsync(url).then(
      (texture) => { loaded.set(url, texture); },
      () => {
        // Un fotograma que falta no tumba el juego: ese no se ve, y se avisa de cuál es.
        console.error(`Falta la imagen de un personaje: ${url.slice(0, 200)}`);
        loaded.set(url, new DataTexture(new Uint8Array(4), 1, 1));
      },
    );
    pending.set(url, promise);
  }
  return promise;
}

/** Carga por adelantado. Nunca rechaza. */
export function loadCharacterTextures(urls: readonly string[]): Promise<void> {
  const missing = urls.filter((url) => !loaded.has(url));
  return missing.length ? Promise.all(missing.map(load)).then(() => undefined) : Promise.resolve();
}

/** Todos los fotogramas de un personaje, con sus mapas de normales. */
export function characterFrameUrls(character: CharacterDefinition): string[] {
  return [...new Set(listCharacterAnimations(character).flatMap((clip) => [...clip.frames, ...(clip.normalFrames ?? [])]))];
}

/** La lista de texturas de cada lista de rutas. Tiene que ser siempre la misma: si cambia, el sprite reinicia su animación. */
const lists = new WeakMap<readonly string[], Texture[]>();

/** Las texturas de `urls`; si falta alguna, suspende hasta que estén. La misma `urls` da siempre la misma lista. */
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

// ── En la gráfica ─────────────────────────────────────────────────────────────────────────────────────────────
/** Texturas sin usar que se conservan subidas, para volver a un aspecto anterior sin subirlo otra vez. */
const MAX_IDLE = 700;
const shared = new Map<string, Texture>();
const users = new Map<Texture, number>();
/** Las que ya no usa nadie, de la más antigua a la más reciente. */
const idle = new Set<Texture>();

/** La textura lista para un sprite (color, o datos si es un mapa de normales): la misma para todos los que la usan. */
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

/** Al desmontar el juego: con su canvas se va también su contexto gráfico. */
export function disposeSpriteTextures(): void {
  for (const texture of shared.values()) texture.dispose();
  idle.clear();
}

/** Marca `textures` en uso; devuelve cómo soltarlas. Al sobrar, las más antiguas dejan la memoria de la gráfica. */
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
      texture.dispose(); // la imagen sigue en memoria: si hace falta, se vuelve a subir sola
    }
  };
}

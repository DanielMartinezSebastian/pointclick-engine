import { Cache, Texture, TextureLoader } from "three";

/** A pack: the image files as they are, one after another and in this order. */
export interface ImagePack {
  url: string;
  /** The path the content names each image with, and how much it takes (bytes). */
  files: readonly string[];
  sizes: readonly number[];
}
/** The same, to store it: `base` is the common beginning of the paths of `files`. */
export interface ImagePackManifest {
  packs: readonly (ImagePack & { base?: string })[];
}

const packs = new Map<string, { pack: ImagePack; start: number; end: number }>();
const downloads = new Map<ImagePack, Promise<Uint8Array | null>>();
const images = new Map<string, Promise<void>>();
/** Requested indexes that have not arrived yet: until then, what is packed is not known. */
let indexes: Promise<unknown> | null = null;

/** Declares packs: from now on, the images they contain come out of them instead of being requested one by one. */
export function registerImagePacks({ packs: list }: ImagePackManifest): void {
  for (const { base = "", ...entry } of list) {
    const pack: ImagePack = { ...entry, files: entry.files.map((file) => base + file) };
    let at = 0;
    pack.files.forEach((file, i) => packs.set(file, { pack, start: at, end: (at += pack.sizes[i]!) }));
  }
}

/** Downloads an index of packs. The images asked for in the meantime wait for it. If it fails, everything is requested one by one. */
export function loadImagePacks(manifestUrl: string): Promise<void> {
  const index = fetch(manifestUrl)
    .then((response) => (response.ok ? response.json() : null))
    .then((manifest: ImagePackManifest | null) => { if (manifest) registerImagePacks(manifest); })
    .catch(() => undefined);
  const all: Promise<unknown> = Promise.all([indexes, index]).then(() => { if (indexes === all) indexes = null; });
  indexes = all;
  return index;
}

function download(pack: ImagePack): Promise<Uint8Array | null> {
  let bytes = downloads.get(pack);
  if (!bytes) {
    const size = pack.sizes.reduce((sum, length) => sum + length, 0);
    bytes = fetch(pack.url)
      .then((response) => (response.ok ? response.arrayBuffer() : null))
      .then((data) => (data?.byteLength === size ? new Uint8Array(data) : null))
      .catch(() => null);
    downloads.set(pack, bytes);
  }
  return bytes;
}

/** As a `data:` address: with hundreds of small images it costs a third of a `Blob` for each. */
function dataUrl(bytes: Uint8Array, name: string): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const type = /\.(\w+)(\?.*)?$/.exec(name)?.[1]?.toLowerCase() ?? "png";
  return `data:image/${type === "jpg" ? "jpeg" : type};base64,${btoa(text)}`;
}

async function open(url: string): Promise<void> {
  const entry = packs.get(url);
  const bytes = entry && await download(entry.pack);
  if (!bytes || Cache.get(`image:${url}`)) return;
  const image = new Image();
  try {
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = dataUrl(bytes.subarray(entry.start, entry.end), url); });
    Cache.enabled = true;
    Cache.add(`image:${url}`, image);
  } catch { /* it will be requested by itself */ }
}

/**
 * If `url` is in a pack, it is left in the image cache of three.js, where its loaders take it from. `null`: there is nothing to wait for. Never
 * rejects: if the pack fails, the image is requested by itself.
 */
export function unpackImage(url: string): Promise<void> | null {
  if (indexes) return indexes.then(() => unpackImage(url) ?? undefined);
  if (!packs.has(url)) return null;
  let image = images.get(url);
  if (!image) images.set(url, image = open(url));
  return image;
}

/** The texture loader of the engine: like that of three.js, but it looks in the packs first. */
export class PackedTextureLoader extends TextureLoader {
  override load(url: string, onLoad?: (texture: Texture<HTMLImageElement>) => void, onProgress?: (event: ProgressEvent) => void, onError?: (error: unknown) => void): Texture<HTMLImageElement> {
    const waiting = unpackImage(url);
    if (!waiting) return super.load(url, onLoad, onProgress, onError);
    const texture = new Texture<HTMLImageElement>();
    void waiting.then(() => super.load(url, (loaded) => {
      texture.image = loaded.image;
      texture.needsUpdate = true;
      onLoad?.(texture);
    }, onProgress, onError));
    return texture;
  }
}

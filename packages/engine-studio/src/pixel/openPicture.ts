// Opens flat pictures and stands them up as a card, so that everything the lab does to a model works on them too. Nothing leaves the browser.
import * as THREE from "three";
import { contentBox, crop, enlargedBy, reducedBy, hasPlainBackground, hasVividBackground, isOpaque, relief, removeBackground, type Bitmap } from "./picture";
import { flattened, framesOfTag, readAseprite } from "./aseprite";
import type { Settings } from "./settings";
import { cutsOf, detectSheet, slice, type Box, type Cutting } from "./spriteSheet";

export const PICTURES = ["png", "jpg", "jpeg", "webp", "gif", "avif", "bmp", "svg", "aseprite", "ase"] as const;
/** The largest side that is kept: one picture, or each one of an animation. */
const LARGEST = 1024, LARGEST_SHEET = 4096, LARGEST_MOVING = 512, MOST_FRAMES = 32, MOST_ASEPRITE = 256;
/** The slopes are smooth: they do not need more. */
const RELIEF_SIDE = 256;

/** An animation that has a name: which frames it goes through, and how long each one lasts. */
export type NamedClip = { name: string; frames: number[]; ms: number[] };
export type Pictures = { frames: Bitmap[]; /** Those that the file says. */ clips?: NamedClip[]; /** The file itself, if it is one of Aseprite: it is pixel art, and has layers. `left`, what could not be read. */ aseprite?: { bytes: Uint8Array; left: string[] }; /** A single picture at its size, in case it is a sprite sheet. */ whole?: Bitmap; /** What each row of a sheet does, if it is known. */ rows?: readonly string[]; name: string; fps: number; /** What it measured before being opened. */ size: [number, number]; /** How many times it was enlarged, if it was pixel art and has been reduced. */ enlarged?: [number, number]; /** On a single colour, and on one of those used to be cut out. */ plain: boolean; vivid: boolean };

const extension = (name: string) => name.slice(name.lastIndexOf(".") + 1).toLowerCase();
export const isPicture = (file: File) => (PICTURES as readonly string[]).includes(extension(file.name)) || (!file.name.includes(".") && file.type.startsWith("image/"));

const canvasOf = (width: number, height: number) => { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; const context = canvas.getContext("2d", { willReadFrequently: true })!; context.imageSmoothingQuality = "high"; return { canvas, context }; };
function bitmap(source: CanvasImageSource, width: number, height: number): Bitmap { const { context } = canvasOf(width, height); context.drawImage(source, 0, 0, width, height); return { width, height, data: context.getImageData(0, 0, width, height).data }; }
const shrunk = (width: number, height: number, largest: number): [number, number] => { const k = Math.min(1, largest / Math.max(width, height)); return [Math.max(1, Math.round(width * k)), Math.max(1, Math.round(height * k))]; };

/** The pictures of an animated GIF, WebP or PNG, or `null` if it does not move or this browser cannot tell them apart. */
async function moving(file: File): Promise<Pick<Pictures, "frames" | "fps" | "size"> | null> {
  const type = ({ gif: "image/gif", webp: "image/webp", png: "image/png" } as Record<string, string>)[extension(file.name)];
  if (!type || !("ImageDecoder" in window)) return null;
  const decoder = new ImageDecoder({ data: await file.arrayBuffer(), type });
  try {
    await decoder.tracks.ready; await decoder.completed; const count = decoder.tracks.selectedTrack?.frameCount ?? 1; if (count < 2) return null;
    const kept = Math.min(count, MOST_FRAMES), frames: Bitmap[] = []; let lasts = 0, size: [number, number] = [0, 0];
    for (let i = 0; i < count; i++) {
      const { image } = await decoder.decode({ frameIndex: i }); lasts += (image.duration ?? 100000) / 1000; size = [image.displayWidth, image.displayHeight];
      if (Math.floor(frames.length * count / kept) === i) frames.push(bitmap(image, ...shrunk(...size, LARGEST_MOVING)));
      image.close();
    }
    return { frames, fps: kept * 1000 / Math.max(1, lasts), size };
  } catch { return null; } finally { decoder.close(); }
}

async function still(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(extension(file.name) === "svg" ? new Blob([file], { type: "image/svg+xml" }) : file), image = new Image(); image.src = url;
  try { await image.decode(); if (!image.naturalWidth || !image.naturalHeight) throw new Error(); return image; }
  catch { throw new Error(`La imagen ${file.name} no se puede leer.`); } finally { URL.revokeObjectURL(url); }
}

/** One of Aseprite: its frames as they are seen, and an animation for each tag. */
async function aseprite(file: File): Promise<Pictures> {
  const bytes = new Uint8Array(await file.arrayBuffer()), read = readAseprite(bytes), count = Math.min(MOST_ASEPRITE, read.frames.length), frames = Array.from({ length: count }, (_, i) => flattened(read, i)), all = frames.map((_, i) => i);
  const clip = (name: string, list: number[]): NamedClip => ({ name, frames: list, ms: list.map((i) => read.frames[i]!.ms) }), tags = read.tags.map((tag) => clip(tag.name, framesOfTag(tag).filter((i) => i < count))).filter((one) => one.frames.length);
  const clips = count < 2 ? undefined : tags.length ? [...tags, clip("Todo", all)] : [clip("Animación", all)], fps = 1000 / (read.frames[0]?.ms ?? 100);
  return { frames, ...(count < 2 ? { whole: frames[0]! } : {}), ...(clips ? { clips } : {}), aseprite: { bytes, left: read.left }, name: file.name.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, "") || "dibujo", fps, size: [read.width, read.height], plain: false, vivid: false };
}

/** One picture, or several that are the frames of an animation, in the order of their names. */
export async function openPictures(files: readonly File[]): Promise<Pictures> {
  const own = files.find((file) => /^ase(prite)?$/.test(extension(file.name))); if (own) return aseprite(own);
  const name = files[0]!.name.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, "") || "imagen", animated = files.length === 1 ? await moving(files[0]!) : null;
  if (animated) return { ...animated, name, plain: animated.frames.every(hasPlainBackground), vivid: animated.frames.every(hasVividBackground) };
  const ordered = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).slice(0, MOST_FRAMES), images: HTMLImageElement[] = [];
  for (const file of ordered) images.push(await still(file));
  const width = Math.max(...images.map((i) => i.naturalWidth)), height = Math.max(...images.map((i) => i.naturalHeight)), [w, h] = shrunk(width, height, images.length > 1 ? LARGEST_MOVING : LARGEST), k = w / width;
  // Frames of different sizes share their feet: the middle of the bottom edge.
  const frames = images.map((image) => { const { context } = canvasOf(w, h), iw = image.naturalWidth * k, ih = image.naturalHeight * k; context.drawImage(image, (w - iw) / 2, h - ih, iw, ih); return { width: w, height: h, data: context.getImageData(0, 0, w, h).data }; });
  const whole = images.length > 1 ? undefined : bitmap(images[0]!, ...shrunk(width, height, LARGEST_SHEET)), enlarged = whole && enlargedBy(whole);
  if (enlarged && enlarged[0] > 1) { const own = reducedBy(whole, enlarged); return { frames: [own], whole: own, enlarged, name, fps: 8, size: [width, height], plain: hasPlainBackground(own), vivid: hasVividBackground(own) }; }
  return { frames, whole, name: images.length > 1 ? name.replace(/[-_ ]?\d+$/, "") || name : name, fps: 8, size: [width, height], plain: frames.every(hasPlainBackground), vivid: frames.every(hasVividBackground) };
}

/** Under what is see-through goes the colour beside it: when the card is seen smaller, no dark edge appears. */
function bleed(picture: Bitmap): Uint8ClampedArray {
  if (isOpaque(picture)) return picture.data;
  const { width, height, data } = picture, { canvas, context } = canvasOf(width, height); context.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0);
  const own = canvasOf(width, height).canvas; own.getContext("2d")!.drawImage(canvas, 0, 0); context.globalCompositeOperation = "destination-over";
  for (let k = 2; k <= Math.max(width, height); k *= 2) { const small = canvasOf(Math.max(1, Math.ceil(width / k)), Math.max(1, Math.ceil(height / k))); small.context.drawImage(own, 0, 0, small.canvas.width, small.canvas.height); context.drawImage(small.canvas, 0, 0, width, height); }
  const out = context.getImageData(0, 0, width, height).data; for (let i = 3; i < out.length; i += 4) out[i] = data[i]!; return out;
}

function texture(data: Uint8ClampedArray, width: number, height: number, colour: boolean): THREE.DataTexture {
  const made = new THREE.DataTexture(new Uint8Array(data.buffer, data.byteOffset, data.length) as Uint8Array<ArrayBuffer>, width, height);
  made.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; made.flipY = true; made.generateMipmaps = true; made.minFilter = THREE.LinearMipmapLinearFilter; made.magFilter = colour ? THREE.NearestFilter : THREE.LinearFilter; made.anisotropy = 4; made.needsUpdate = true;
  return made;
}

type Maps = { map: THREE.Texture; normalMap: THREE.Texture };
export type Card = {
  mesh: THREE.Mesh; tall: number; opaque: boolean; /** What the drawing measures, in its own pixels. */ size: [number, number]; /** What part of each picture that is, and what the picture measures. */ box: Box; whole: [number, number];
  /** How many frames each animation has. */ clips: Map<string, number>; maps(clip: string, index: number): Maps; dispose(): void;
};
type Background = Pick<Settings, "cutout" | "cutoutTolerance" | "cutoutInside">;

const last = new WeakMap<Pictures, { key: string; whole: Bitmap }>();
/** The picture at its size, without its background if it has to go. */
export function wholeOf(pictures: Pictures, { cutout, cutoutTolerance, cutoutInside }: Background): Bitmap | null {
  if (!pictures.whole || !cutout) return pictures.whole ?? null;
  const key = `${cutoutTolerance} ${cutoutInside}`, before = last.get(pictures); if (before?.key === key) return before.whole;
  const whole = removeBackground(pictures.whole, cutoutTolerance, cutoutInside); last.set(pictures, { key, whole }); return whole;
}
export const detect = (pictures: Pictures, background: Background): Cutting => { const whole = wholeOf(pictures, background); return whole ? detectSheet(whole) : { sheet: "none", columns: 1, rows: 1 }; };
export function cuts(pictures: Pictures, settings: Background & Cutting): { picture: Bitmap; rows: Box[][] } | null { const picture = settings.sheet === "none" ? null : wholeOf(pictures, settings); return picture && { picture, rows: cutsOf(picture, settings) }; }

export const clipId = ({ name }: Pick<NamedClip, "name">, i: number) => `${i}:${name}`;
/** The animations: those that the file says, those of the rows of a sheet and, if there are several, all of them in a row. */
function animations(pictures: Pictures, settings: Background & Cutting): Map<string, Bitmap[]> {
  const sheet = cuts(pictures, settings);
  if (pictures.clips && !sheet?.rows.length) { const frames = settings.cutout ? pictures.frames.map((f) => removeBackground(f, settings.cutoutTolerance, settings.cutoutInside)) : pictures.frames; return new Map(pictures.clips.map((clip, i) => [clipId(clip, i), clip.frames.map((n) => frames[n]!)])); }
  if (!sheet?.rows.length) return new Map([["static", settings.cutout ? pictures.frames.map((f) => removeBackground(f, settings.cutoutTolerance, settings.cutoutInside)) : pictures.frames]]);
  const rows = slice(sheet.picture, sheet.rows); if (rows.length === 1) return new Map([["0:Animación", rows[0]!]]);
  return new Map([...rows.map((frames, i): [string, Bitmap[]] => [`${i}:${pictures.rows?.length === rows.length ? pictures.rows[i] : `Fila ${i + 1}`}`, frames]), [`${rows.length}:Todas las filas`, rows.flat()]]);
}

/** The pictures as a card standing on the floor, with its longest side of `long`. */
export function makeCard(pictures: Pictures, settings: Background & Cutting & Pick<Settings, "relief">, long: number): Card {
  const all = animations(pictures, settings), box = contentBox([...all.values()].flat());
  // Of an even width, so that its middle falls between two pixels, like that of the canvas.
  const [width, height] = shrunk(box.width, box.height, settings.sheet === "none" ? LARGEST : LARGEST_MOVING), even = width + (width % 2), opaque = [...all.values()].every((frames) => frames.every(isOpaque)), across = opaque ? width : even;
  const k = long / Math.max(across, height), tall = height * k, made = new Map<Bitmap, Maps>();
  // Each frame is prepared when it is first seen: a sheet can bring hundreds.
  const maps = (clip: string, index: number): Maps => {
    const frames = all.get(clip) ?? [...all.values()][0]!, frame = frames[index % frames.length]!, before = made.get(frame); if (before) return before;
    const cut = crop(frame, box), { canvas, context } = canvasOf(cut.width, cut.height); context.putImageData(new ImageData(cut.data as Uint8ClampedArray<ArrayBuffer>, cut.width, cut.height), 0, 0);
    const room = canvasOf(across, height); if (width === cut.width && height === cut.height) room.context.putImageData(new ImageData(cut.data as Uint8ClampedArray<ArrayBuffer>, cut.width, cut.height), 0, 0); else room.context.drawImage(canvas, 0, 0, width, height);
    const ready: Bitmap = { width: across, height, data: room.context.getImageData(0, 0, across, height).data }, [w, h] = shrunk(across, height, RELIEF_SIDE);
    const both = { map: texture(bleed(ready), across, height, true), normalMap: texture(relief(bitmap(room.canvas, w, h), settings.relief).data, w, h, false) }; made.set(frame, both); return both;
  };
  const geometry = new THREE.PlaneGeometry(across * k, tall, 1, 32).translate(0, tall / 2, 0), first = maps([...all.keys()][0]!, 0);
  return {
    mesh: new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ ...first, alphaTest: opaque ? 0 : .5, roughness: 1, side: THREE.DoubleSide })), tall, opaque, size: [across, height], box, whole: ((first) => [first.width, first.height] as [number, number])([...all.values()][0]![0]!),
    clips: new Map([...all].map(([id, frames]) => [id, frames.length])), maps, dispose() { for (const { map, normalMap } of made.values()) { map.dispose(); normalMap.dispose(); } made.clear(); },
  };
}

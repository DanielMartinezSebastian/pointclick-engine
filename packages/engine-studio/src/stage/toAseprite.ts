// A piece as a file of Aseprite: the drawing under, and each painted layer as a layer. One that came from there gets its own layers and tags back. Pure.
import { plainLayer, readAseprite, withLayers, writeAseprite, type AseCel, type AseFile } from "../pixel/aseprite";
import type { Layers } from "../paint/layers";
import { frameOf, viewOf, type Pixels, type Seen } from "../paint/paint";
import { beatsOf } from "../paint/timeline";
import type { Bitmap } from "../pixel/picture";

/** The file that it came from, if what is seen is still, pixel by pixel, what there was in it: `at` is where its foot is in it, and `clips` the frames of the file that each animation takes. */
export interface Origin { bytes: Uint8Array; at: { x: number; y: number }; clips: Readonly<Record<string, readonly number[]>> }
export interface Exported { bytes: Uint8Array; frames: number; layers: string[]; tags: string[]; /** Whether the layers and the tags of the file it came from are in it. */ whole: boolean }

/** Pixels in a picture of their size. A hole is not a pixel. */
function celOf(pixels: Pixels, at: { x: number; y: number }, layer: number): AseCel | null {
  const list = Object.entries(pixels).filter(([, hex]) => hex).map(([key, hex]) => { const [x, y] = key.split(",").map(Number) as [number, number]; return { x: x + at.x, y: y + at.y, hex }; }); if (!list.length) return null;
  const left = Math.min(...list.map(({ x }) => x)), top = Math.min(...list.map(({ y }) => y)), width = Math.max(...list.map(({ x }) => x)) - left + 1, height = Math.max(...list.map(({ y }) => y)) - top + 1, data = new Uint8ClampedArray(width * height * 4);
  for (const { x, y, hex } of list) data.set([parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255], ((y - top) * width + x - left) * 4); return { layer, x: left, y: top, opacity: 255, z: 0, picture: { width, height, data } };
}
/** Without what is under the holes of that layer. The given ones are left as they were. */
function pierced(cels: readonly AseCel[], pixels: Pixels, at: { x: number; y: number }): AseCel[] {
  const holes = Object.entries(pixels).filter(([, hex]) => !hex).map(([key]) => { const [x, y] = key.split(",").map(Number) as [number, number]; return [x + at.x, y + at.y] as const; }); if (!holes.length) return [...cels];
  return cels.map((cel) => { const { width, height } = cel.picture, data = cel.picture.data.slice(); for (const [x, y] of holes) { const u = x - cel.x, v = y - cel.y; if (u >= 0 && v >= 0 && u < width && v < height) data.fill(0, (v * width + u) * 4, (v * width + u) * 4 + 4); } return { ...cel, picture: { width, height, data } }; });
}
const shown = (layers: Layers) => layers.map((layer) => plainLayer(layer.name, { hidden: Boolean(layer.hidden), opacity: Math.round(((layer.opacity ?? 100) * 255) / 100), flags: layer.locked ? 1 : 3 }));
/** Those of a frame: what is under loses what the ones over it have taken away. */
function stacked(under: readonly AseCel[], layers: Layers, pixelsIn: (layer: Layers[number]) => Pixels | undefined, at: { x: number; y: number }, first: number): AseCel[] {
  return layers.reduce<AseCel[]>((made, layer, i) => { const pixels = pixelsIn(layer); if (!pixels) return made; const cel = celOf(pixels, at, first + i), rest = layer.hidden || (layer.opacity ?? 100) < 50 ? made : pierced(made, pixels, at); return cel ? [...rest, cel] : rest; }, [...under]);
}

export function toAseprite({ piece, layers: all = [], pictures, foot, name, origin }: { piece: Seen; layers?: Layers; /** The frames as they are drawn, before anybody paints on them. */ pictures: readonly Bitmap[]; foot: { x: number; y: number }; name: string; origin?: Origin }): Exported {
  // Which way it looks is not something to be seen.
  const layers = all.filter(({ relief }) => !relief);
  const view = viewOf(piece), beats = beatsOf(piece);
  if (origin) {
    const file = readAseprite(origin.bytes), painted = new Map<number, Map<string, Pixels>>(); let same = true;
    for (const [clip, frames] of Object.entries(origin.clips)) {
      const one: Seen = { ...piece, settings: { ...piece.settings, clip, frames: Math.min(64, frames.length) } }, order = beatsOf(one); if (order.length !== one.settings.frames || order.some(({ of, key }, i) => of !== i || key !== String(i))) { same = false; break; }
      order.forEach((_, i) => { for (const layer of layers) { const pixels = layer.pixels[view]?.[frameOf(one, i)]; if (!pixels) continue; const at = frames[i]!, known = painted.get(at) ?? new Map<string, Pixels>(); known.set(layer.id, { ...known.get(layer.id), ...pixels }); painted.set(at, known); } });
    }
    if (same) {
      const pixelsIn = (frame: number) => (layer: Layers[number]) => painted.get(frame)?.get(layer.id), holes = [...painted.values()].some((frame) => [...frame.values()].some((pixels) => Object.values(pixels).includes("")));
      const bytes = file.depth === 32 && !holes ? withLayers(origin.bytes, file, shown(layers), file.frames.map((_, i) => stacked([], layers, pixelsIn(i), origin.at, 0)))
        : writeAseprite({ ...file, layers: [...file.layers, ...shown(layers)], frames: file.frames.map(({ ms, cels }, i) => ({ ms, cels: stacked(cels, layers, pixelsIn(i), origin.at, file.layers.length) })) });
      return { bytes, frames: file.frames.length, layers: [...file.layers, ...layers].map((layer) => layer.name), tags: file.tags.map((tag) => tag.name), whole: true };
    }
  }
  const { width, height } = pictures[0]!, pixelsIn = (i: number) => (layer: Layers[number]) => layer.pixels[view]?.[frameOf(piece, i)];
  const cels = beats.map(({ of }, i) => stacked([{ layer: 0, x: 0, y: 0, opacity: 255, z: 0, picture: pictures[of % pictures.length]! }], layers, pixelsIn(i), foot, 1));
  // Only what is drawn in some of them.
  let left = Infinity, top = Infinity, right = -1, bottom = -1;
  for (const { x, y, picture } of cels.flat()) for (let v = 0; v < picture.height; v++) for (let u = 0; u < picture.width; u++) if (picture.data[(v * picture.width + u) * 4 + 3]) { left = Math.min(left, x + u); right = Math.max(right, x + u); top = Math.min(top, y + v); bottom = Math.max(bottom, y + v); }
  if (right < 0) { left = top = 0; right = width - 1; bottom = height - 1; }
  const clip = piece.settings.clip.replace(/^\d+:/, "") || name, tags: AseFile["tags"] = beats.length > 1 ? [{ name: clip, from: 0, to: beats.length - 1, direction: 0, repeat: 0, colour: [255, 200, 87] }] : [];
  const cut = (cel: AseCel): AseCel | null => {
    const { picture } = cel, x0 = Math.max(0, left - cel.x), y0 = Math.max(0, top - cel.y), w = Math.min(picture.width, right + 1 - cel.x) - x0, h = Math.min(picture.height, bottom + 1 - cel.y) - y0; if (w <= 0 || h <= 0) return null; const data = new Uint8ClampedArray(w * h * 4);
    for (let v = 0; v < h; v++) { const from = ((y0 + v) * picture.width + x0) * 4; data.set(picture.data.subarray(from, from + w * 4), v * w * 4); } return { ...cel, x: cel.x + x0 - left, y: cel.y + y0 - top, picture: { width: w, height: h, data } };
  };
  return { bytes: writeAseprite({ width: right - left + 1, height: bottom - top + 1, layers: [plainLayer(name), ...shown(layers)], tags, frames: beats.map(({ hold }, i) => ({ ms: Math.round((1000 * hold) / piece.settings.fps), cels: cels[i]!.flatMap((cel) => cut(cel) ?? []) })) }), frames: beats.length, layers: [name, ...layers.map((layer) => layer.name)], tags: tags.map((tag) => tag.name), whole: false };
}

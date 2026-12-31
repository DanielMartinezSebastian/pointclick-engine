// The files of Aseprite and LibreSprite (`.aseprite`, `.ase`), read and written from their public description:
// https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md. Pure.
import { unzlibSync, zlibSync } from "three/examples/jsm/libs/fflate.module.js";
import type { Bitmap } from "./picture";

export interface AseLayer { name: string; hidden: boolean; /** 0 to 255. */ opacity: number; /** 0, as usual; the rest, how it is mixed with what is under it. */ blend: number; /** 0, pixels; 1, a group; 2, tiles. */ type: number; /** How deep it is inside other groups. */ level: number; flags: number }
/** What a layer has in a frame. */
export interface AseCel { layer: number; x: number; y: number; opacity: number; /** In front of so many layers more, or behind them. */ z: number; picture: Bitmap }
export interface AseTag { name: string; from: number; to: number; /** 0, forwards; 1, backwards; 2 and 3, there and back. */ direction: number; repeat: number; colour: [number, number, number] }
export interface AseFile { width: number; height: number; layers: AseLayer[]; frames: { ms: number; cels: AseCel[] }[]; tags: AseTag[]; /** What could not be read: layers of tiles. */ left: string[]; /** Bits for each pixel. */ depth: number }

const FILE = 0xa5e0, FRAME = 0xf1fa, LAYER = 0x2004, CEL = 0x2005, TAGS = 0x2018, PALETTE = 0x2019, OLD_PALETTE = 0x0004, HEAD = 128, FRAME_HEAD = 16;
const MOST_SIDE = 4096;

/** It says what is wrong if it is not one of them. */
export function readAseprite(bytes: Uint8Array): AseFile {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), text = new TextDecoder(), wrong = () => new Error("No es un archivo de Aseprite, o está dañado.");
  if (bytes.length < HEAD || view.getUint16(4, true) !== FILE) throw wrong();
  try {
    const count = view.getUint16(6, true), width = view.getUint16(8, true), height = view.getUint16(10, true), depth = view.getUint16(12, true), mixed = (view.getUint32(14, true) & 1) !== 0, clear = view.getUint8(28), size = depth / 8;
    if (!width || !height || width > MOST_SIDE || height > MOST_SIDE || ![1, 2, 4].includes(size)) throw wrong();
    const layers: AseLayer[] = [], frames: AseFile["frames"] = [], tags: AseTag[] = [], left = new Set<string>(), palette = new Uint8Array(256 * 4); let at = HEAD, modern = false;
    const string = (from: number) => { const length = view.getUint16(from, true); return { value: text.decode(bytes.subarray(from + 2, from + 2 + length)), end: from + 2 + length }; };
    const colours = (data: Uint8Array, w: number, h: number, layer: AseLayer | undefined): Bitmap => {
      if (data.length < w * h * size) throw wrong(); const out = new Uint8ClampedArray(w * h * 4); if (size === 4) out.set(data.subarray(0, out.length));
      // In the layer of the background, the colour that is seen through is one more.
      else for (let i = 0; i < w * h; i++) { if (size === 2) { const grey = data[i * 2]!; out.set([grey, grey, grey, data[i * 2 + 1]!], i * 4); } else { const index = data[i]!; if (index !== clear || (layer && layer.flags & 8)) out.set(palette.subarray(index * 4, index * 4 + 4), i * 4); } }
      return { width: w, height: h, data: out };
    };
    for (let f = 0; f < count; f++) {
      const end = at + view.getUint32(at, true); if (view.getUint16(at + 4, true) !== FRAME) throw wrong(); const old = view.getUint16(at + 6, true), chunks = view.getUint32(at + 12, true) || old, cels: AseCel[] = []; frames.push({ ms: view.getUint16(at + 8, true) || 100, cels });
      let p = at + FRAME_HEAD;
      for (let c = 0; c < chunks && p < end; c++) {
        const length = view.getUint32(p, true), kind = view.getUint16(p + 4, true), b = p + 6; if (length < 6) throw wrong();
        if (kind === LAYER) layers.push({ flags: view.getUint16(b, true), hidden: !(view.getUint16(b, true) & 1), type: view.getUint16(b + 2, true), level: view.getUint16(b + 4, true), blend: view.getUint16(b + 10, true), opacity: mixed ? view.getUint8(b + 12) : 255, name: string(b + 16).value });
        else if (kind === PALETTE) { modern = true; const first = view.getUint32(b + 4, true), last = view.getUint32(b + 8, true); let q = b + 20; for (let i = first; i <= last; i++) { if (i < 256) palette.set(bytes.subarray(q + 2, q + 6), i * 4); q = view.getUint16(q, true) & 1 ? string(q + 6).end : q + 6; } }
        else if (kind === OLD_PALETTE && !modern) { let q = b + 2, i = 0; for (let n = view.getUint16(b, true); n > 0; n--) { i += bytes[q]!; const many = bytes[q + 1]! || 256; q += 2; for (let k = 0; k < many; k++, i++, q += 3) if (i < 256) palette.set([bytes[q]!, bytes[q + 1]!, bytes[q + 2]!, 255], i * 4); } }
        else if (kind === TAGS) { let q = b + 10; for (let n = view.getUint16(b, true); n > 0; n--) { const name = string(q + 17); tags.push({ from: view.getUint16(q, true), to: view.getUint16(q + 2, true), direction: bytes[q + 4]!, repeat: view.getUint16(q + 5, true), colour: [bytes[q + 13]!, bytes[q + 14]!, bytes[q + 15]!], name: name.value }); q = name.end; } }
        else if (kind === CEL) {
          const layer = view.getUint16(b, true), type = view.getUint16(b + 7, true), cel = { layer, x: view.getInt16(b + 2, true), y: view.getInt16(b + 4, true), opacity: bytes[b + 6]!, z: view.getInt16(b + 9, true) };
          if (type === 1) { const same = frames[view.getUint16(b + 16, true)]?.cels.find((one) => one.layer === layer); if (same) cels.push({ ...cel, picture: same.picture }); }
          else if (type === 0 || type === 2) { const w = view.getUint16(b + 16, true), h = view.getUint16(b + 18, true), data = bytes.subarray(b + 20, p + length); cels.push({ ...cel, picture: colours(type === 2 ? unzlibSync(data) : data, w, h, layers[layer]) }); }
          else left.add(layers[layer]?.name ?? "?");
        }
        p += length;
      }
      at = end;
    }
    return { width, height, depth, layers, frames, tags: tags.map((tag) => ({ ...tag, from: Math.min(tag.from, count - 1), to: Math.min(tag.to, count - 1) })), left: [...left] };
  } catch (error) { throw error instanceof RangeError || !(error instanceof Error) || !error.message.startsWith("No es") ? wrong() : error; }
}

/** A layer inside a group that is not seen is not seen either. */
export function layerSeen(layers: readonly AseLayer[], index: number): boolean {
  let level = layers[index]!.level; if (layers[index]!.hidden) return false; for (let i = index - 1; i >= 0 && level > 0; i--) if (layers[i]!.level < level) { if (layers[i]!.hidden) return false; level = layers[i]!.level; } return true;
}
/** How two channels are mixed, from 0 to 1: under and over. The rest of the modes are taken as the usual one. */
const BLENDS: Record<number, (b: number, s: number) => number> = { 1: (b, s) => b * s, 2: (b, s) => b + s - b * s, 3: (b, s) => (b <= 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s)), 4: Math.min, 5: Math.max, 10: (b, s) => Math.abs(b - s), 16: (b, s) => Math.min(1, b + s), 17: (b, s) => Math.max(0, b - s) };
/** A frame as it is seen, with every layer. */
export function flattened({ width, height, layers, frames }: AseFile, index: number): Bitmap {
  const out = new Uint8ClampedArray(width * height * 4), cels = frames[index]!.cels.filter(({ layer }) => layers[layer] && layerSeen(layers, layer)).sort((a, b) => a.layer + a.z - b.layer - b.z || a.z - b.z);
  for (const { layer, x, y, opacity, picture } of cels) {
    const clear = (opacity * layers[layer]!.opacity) / 65025, blend = BLENDS[layers[layer]!.blend];
    for (let v = Math.max(0, -y); v < picture.height && y + v < height; v++) for (let u = Math.max(0, -x); u < picture.width && x + u < width; u++) {
      const s = (v * picture.width + u) * 4, d = ((y + v) * width + x + u) * 4, over = (picture.data[s + 3]! / 255) * clear; if (!over) continue; const under = out[d + 3]! / 255, whole = over + under * (1 - over);
      for (let c = 0; c < 3; c++) { const cb = out[d + c]! / 255, cs = picture.data[s + c]! / 255, mixed = blend ? (1 - under) * cs + under * blend(cb, cs) : cs; out[d + c] = Math.round(((over * mixed + (1 - over) * under * cb) / whole) * 255); }
      out[d + 3] = Math.round(whole * 255);
    }
  }
  return { width, height, data: out };
}
/** Which frames a tag goes through, once. */
export function framesOfTag({ from, to, direction }: Pick<AseTag, "from" | "to" | "direction">): number[] {
  const there = Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => Math.min(from, to) + i), back = [...there].reverse();
  return direction === 1 ? back : direction === 2 ? [...there, ...back.slice(1, -1)] : direction === 3 ? [...back, ...there.slice(1, -1)] : there;
}

// ── Writing ──
type Part = Uint8Array;
const joined = (parts: readonly Part[]): Uint8Array => { const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0)); let at = 0; for (const part of parts) { out.set(part, at); at += part.length; } return out; };
const words = (...list: number[]) => { const out = new DataView(new ArrayBuffer(list.length * 2)); list.forEach((n, i) => out.setUint16(i * 2, n & 0xffff, true)); return new Uint8Array(out.buffer); };
const long = (n: number) => { const out = new DataView(new ArrayBuffer(4)); out.setUint32(0, n >>> 0, true); return new Uint8Array(out.buffer); };
const written = (text: string) => { const bytes = new TextEncoder().encode(text); return joined([words(bytes.length), bytes]); };
const chunk = (kind: number, ...parts: Part[]) => { const body = joined(parts); return joined([long(body.length + 6), words(kind), body]); };
const layerChunk = ({ flags, hidden, type, level, blend, opacity, name }: AseLayer) => chunk(LAYER, words((flags & ~1) | (hidden ? 0 : 1), type, level, 0, 0, blend), new Uint8Array([opacity, 0, 0, 0]), written(name));
const celChunk = ({ layer, x, y, opacity, z, picture }: AseCel) => chunk(CEL, words(layer, x, y), new Uint8Array([opacity]), words(2, z), new Uint8Array(5), words(picture.width, picture.height), zlibSync(new Uint8Array(picture.data.buffer, picture.data.byteOffset, picture.data.length)));
const frameOf = (ms: number, chunks: readonly Part[]) => { const body = joined(chunks); return joined([long(body.length + FRAME_HEAD), words(FRAME, Math.min(0xffff, chunks.length), Math.min(0xffff, ms), 0), long(chunks.length), body]); };

/** A layer of pixels, as usual. */
export const plainLayer = (name: string, more: Partial<AseLayer> = {}): AseLayer => ({ name, hidden: false, opacity: 255, blend: 0, type: 0, level: 0, flags: 3, ...more });
/** Always with its colours whole (32 bits), whatever it was read from. */
export function writeAseprite({ width, height, layers, frames, tags }: Pick<AseFile, "width" | "height" | "layers" | "frames" | "tags">): Uint8Array {
  // The colours that it has, so that they are at hand when it is opened.
  const colours = new Set<number>(); for (const { cels } of frames) for (const { picture: { data } } of cels) for (let i = 0; i < data.length && colours.size < 256; i += 4) if (data[i + 3]) colours.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
  const list = [...colours], palette = list.length ? [chunk(PALETTE, long(list.length), long(0), long(list.length - 1), new Uint8Array(8), ...list.map((c) => new Uint8Array([0, 0, c >> 16, (c >> 8) & 255, c & 255, 255])))] : [];
  const tagged = tags.length ? [chunk(TAGS, words(tags.length), new Uint8Array(8), ...tags.map(({ from, to, direction, repeat, colour, name }) => joined([words(from, to), new Uint8Array([direction]), words(repeat), new Uint8Array(6), new Uint8Array([...colour, 0]), written(name)])))] : [];
  // What a layer of tiles had could not be read: it goes as one of pixels, empty.
  const body = joined(frames.map(({ ms, cels }, i) => frameOf(ms, [...(i ? [] : [...palette, ...layers.map((layer) => layerChunk(layer.type === 2 ? { ...layer, type: 0 } : layer)), ...tagged]), ...cels.map(celChunk)])));
  const head = joined([long(body.length + HEAD), words(FILE, frames.length, width, height, 32), long(1), words(frames[0]?.ms ?? 100), long(0), long(0), new Uint8Array(4), words(list.length), new Uint8Array([1, 1]), words(0, 0, 16, 16), new Uint8Array(84)]); return joined([head, body]);
}
/** The same file, with more layers in front: everything else in it stays byte by byte, also what is not understood here. Only for those of 32 bits. `cels`: for each frame, with \`layer\` counting from the first of the new ones. */
export function withLayers(bytes: Uint8Array, file: AseFile, layers: readonly AseLayer[], cels: readonly (readonly AseCel[])[]): Uint8Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), parts: Part[] = []; let at = HEAD;
  for (let i = 0; i < file.frames.length; i++) {
    const length = view.getUint32(at, true), more = [...(i ? [] : layers.map(layerChunk)), ...(cels[i] ?? []).map((cel) => celChunk({ ...cel, layer: cel.layer + file.layers.length }))], extra = joined(more), head = bytes.slice(at, at + FRAME_HEAD), own = new DataView(head.buffer), count = (own.getUint32(12, true) || own.getUint16(6, true)) + more.length;
    own.setUint32(0, length + extra.length, true); own.setUint16(6, Math.min(0xffff, count), true); own.setUint32(12, count, true); parts.push(head, bytes.subarray(at + FRAME_HEAD, at + length), extra); at += length;
  }
  const head = bytes.slice(0, HEAD), whole = joined([head, ...parts]); new DataView(whole.buffer).setUint32(0, whole.length, true); return whole;
}

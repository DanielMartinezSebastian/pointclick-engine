// From finished frames to files: cutting them to their pixels, putting them on a sheet, and checking the result. Pure.
import type { Frame } from "./pixels";
import type { Layer } from "./settings";

export type Rect = { x: number; y: number; width: number; height: number };
export type Shot = { frame: Frame; clip: string; direction: string; index: number };
/** `set`: the same box for all, tight to the whole animation. `frame`: each one to its own pixels. `pivot`: like `set`, with the feet in the middle of the bottom edge. */
export type Trim = "set" | "frame" | "pivot" | "none";
export const TRIMS: Record<Trim, string> = { set: "Al conjunto de la animación", frame: "Cada fotograma a sus píxeles", pivot: "Al conjunto, con los pies centrados", none: "Sin recortar" };

export type Placed = Shot & { /** Where it is cut from its frame. */ cut: Rect; /** Where it goes on the sheet. */ at: Rect };
export type Sheet = { width: number; height: number; cells: Placed[]; pivot: { x: number; y: number } };

/** The smallest box that holds every solid pixel, or `null` if there is none. */
export function solidBox({ width, height, final }: Pick<Frame, "width" | "height" | "final">): Rect | null {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (final[(y * width + x) * 4 + 3]) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y; }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

const union = (a: Rect, b: Rect): Rect => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y }; };

/** One row per clip and direction. `pivot` is where the feet are in a frame before cutting it. */
export function layOut(shots: readonly Shot[], trim: Trim, pivot: { x: number; y: number }): Sheet {
  const whole = (f: Frame): Rect => ({ x: 0, y: 0, width: f.width, height: f.height }), boxes = shots.map(({ frame }) => solidBox(frame));
  let common = boxes.reduce<Rect | null>((all, box) => box ? all ? union(all, box) : box : all, null) ?? (shots[0] ? whole(shots[0].frame) : { x: 0, y: 0, width: 1, height: 1 });
  if (trim === "pivot") { const half = Math.max(pivot.x - common.x, common.x + common.width - pivot.x); common = { x: Math.round(pivot.x - half), y: common.y, width: Math.round(half) * 2, height: common.height }; }
  const cut = (i: number) => trim === "none" ? whole(shots[i]!.frame) : trim === "frame" ? boxes[i] ?? { x: 0, y: 0, width: 1, height: 1 } : common;
  const rows = new Map<string, number[]>(); shots.forEach((s, i) => { const key = `${s.clip}|${s.direction}`; rows.set(key, [...rows.get(key) ?? [], i]); });
  const cells: Placed[] = []; let y = 0, width = 0;
  for (const row of rows.values()) { let x = 0, tall = 0; for (const i of row) { const c = cut(i); cells.push({ ...shots[i]!, cut: c, at: { x, y, width: c.width, height: c.height } }); x += c.width; tall = Math.max(tall, c.height); } y += tall; width = Math.max(width, x); }
  const base = trim === "none" ? { x: 0, y: 0 } : common;
  return { width, height: y, cells, pivot: { x: pivot.x - base.x, y: pivot.y - base.y } };
}

/** Copies pixels as they are. Outside the frame there is nothing, or `empty`. */
function copy(from: Uint8ClampedArray, frame: { width: number; height: number }, cut: Rect, to: Uint8ClampedArray, width: number, at: { x: number; y: number }, empty?: readonly number[]) {
  for (let y = 0; y < cut.height; y++) for (let x = 0; x < cut.width; x++) {
    const sx = cut.x + x, sy = cut.y + y, i = (sy * frame.width + sx) * 4, o = ((at.y + y) * width + at.x + x) * 4, inside = sx >= 0 && sy >= 0 && sx < frame.width && sy < frame.height && from[i + 3]! > 0;
    if (inside) for (let c = 0; c < 4; c++) to[o + c] = from[i + c]!; else if (empty) for (let c = 0; c < 4; c++) to[o + c] = empty[c]!;
  }
}

/** What the maps say where there is nothing: flat, unlit, far, matt. */
export const EMPTY: Partial<Record<Layer, readonly number[]>> = { normal: [128, 128, 255, 255], emissive: [0, 0, 0, 255], depth: [0, 0, 0, 255], material: [255, 255, 0, 255] };

export type Picture = { width: number; height: number; data: Uint8ClampedArray };

export function paintSheet(sheet: Sheet, layer: Layer): Picture {
  const data = new Uint8ClampedArray(sheet.width * sheet.height * 4), empty = EMPTY[layer];
  if (empty) for (let i = 0; i < data.length; i += 4) data.set(empty, i);
  for (const cell of sheet.cells) copy(cell.frame[layer], cell.frame, cell.cut, data, sheet.width, cell.at, empty);
  return { width: sheet.width, height: sheet.height, data };
}

export function paintCell(cell: Placed, layer: Layer): Picture {
  const data = new Uint8ClampedArray(cell.cut.width * cell.cut.height * 4); copy(cell.frame[layer], cell.frame, cell.cut, data, cell.cut.width, { x: 0, y: 0 }, EMPTY[layer]);
  return { width: cell.cut.width, height: cell.cut.height, data };
}

/** Every pixel becomes a square of `scale`: the only way to enlarge pixel art without touching it. */
export function enlarge({ width, height, data }: Picture, scale: number): Picture {
  if (scale === 1) return { width, height, data };
  const w = width * scale, h = height * scale, out = new Uint8ClampedArray(w * h * 4), from = new Uint32Array(data.buffer, data.byteOffset, width * height), to = new Uint32Array(out.buffer);
  for (let y = 0; y < h; y++) { const row = Math.floor(y / scale) * width; for (let x = 0; x < w; x++) to[y * w + x] = from[row + Math.floor(x / scale)]!; }
  return { width: w, height: h, data: out };
}

export type Audit = { colours: number; binary: boolean; square: boolean; tight: boolean; largest: { width: number; height: number } };

/** Looks at the picture that is going to be saved, not at what was asked for: colours, clean edges, square pixels and no spare room. */
export function audit(sheet: Sheet, trim: Trim, scale: number): Audit {
  const picture = enlarge(paintSheet(sheet, "final"), scale), { data, width, height } = picture, colours = new Set<number>(); let binary = true, square = width % scale === 0 && height % scale === 0;
  const words = new Uint32Array(data.buffer, data.byteOffset, width * height);
  for (let p = 0; p < words.length; p++) {
    const a = data[p * 4 + 3]!; if (a === 255) colours.add(words[p]! & 0xffffff); else if (a) binary = false;
    if (scale > 1) { const x = p % width, y = (p - x) / width; if (words[p] !== words[(y - y % scale) * width + x - x % scale]) square = false; }
  }
  const touches = (cells: readonly Placed[], side: (cell: Placed, box: Rect) => boolean) => cells.some((cell) => { const box = solidBox(cell.frame); return box ? side(cell, box) : false; });
  const sides = [(c: Placed, b: Rect) => b.x === c.cut.x, (c: Placed, b: Rect) => b.y === c.cut.y, (c: Placed, b: Rect) => b.x + b.width === c.cut.x + c.cut.width, (c: Placed, b: Rect) => b.y + b.height === c.cut.y + c.cut.height];
  const tight = trim === "none" ? false : trim === "frame" ? sheet.cells.every((c) => !solidBox(c.frame) || sides.every((s) => touches([c], s)))
    : trim === "pivot" ? touches(sheet.cells, sides[1]!) && touches(sheet.cells, sides[3]!) && (touches(sheet.cells, sides[0]!) || touches(sheet.cells, sides[2]!)) : sides.every((s) => touches(sheet.cells, s));
  return { colours: colours.size, binary, square, tight, largest: { width: Math.max(0, ...sheet.cells.map((c) => c.cut.width)) * scale, height: Math.max(0, ...sheet.cells.map((c) => c.cut.height)) * scale } };
}

/** An animated GIF with exact colours, up to 255 and one for what is transparent. `null` if there are more. */
export function encodeGif(pictures: readonly Picture[], fps: number): Uint8Array | null {
  const index = new Map<number, number>(), colours: number[] = [], out: number[] = [];
  const { width, height } = pictures[0]!, words = pictures.map((p) => new Uint32Array(p.data.buffer, p.data.byteOffset, p.width * p.height));
  for (const w of words) for (const c of w) if (c >>> 24 === 255 && !index.has(c)) { if (colours.length === 255) return null; index.set(c, colours.length + 1); colours.push(c); }
  const bits = Math.max(2, Math.ceil(Math.log2(colours.length + 1))), size = 2 ** bits, word = (n: number) => out.push(n & 255, n >> 8 & 255);
  out.push(...[..."GIF89a"].map((c) => c.charCodeAt(0))); word(width); word(height); out.push(0xf0 | bits - 1, 0, 0);
  for (let i = 0; i < size; i++) { const c = i ? colours[i - 1] ?? 0 : 0; out.push(c & 255, c >> 8 & 255, c >> 16 & 255); }
  out.push(0x21, 0xff, 11, ...[..."NETSCAPE2.0"].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0);
  for (const pixels of words) {
    out.push(0x21, 0xf9, 4, 0b1001); word(Math.max(2, Math.round(100 / fps))); out.push(0, 0, 0x2c); word(0); word(0); word(width); word(height); out.push(0, bits);
    const bytes: number[] = [], clear = size, end = size + 1; let table = new Map<number, number>(), next = end + 1, length = bits + 1, buffer = 0, held = 0;
    const emit = (code: number) => { buffer |= code << held; held += length; while (held >= 8) { bytes.push(buffer & 255); buffer >>>= 8; held -= 8; } };
    emit(clear); let prefix = index.get(pixels[0]!) ?? 0;
    for (let p = 1; p < pixels.length; p++) {
      const c = index.get(pixels[p]!) ?? 0, key = prefix << 8 | c, known = table.get(key);
      if (known !== undefined) { prefix = known; continue; }
      emit(prefix); prefix = c;
      if (next === 4096) { emit(clear); table = new Map(); next = end + 1; length = bits + 1; } else { if (next === 1 << length) length++; table.set(key, next++); }
    }
    emit(prefix); emit(end); if (held) bytes.push(buffer & 255);
    for (let i = 0; i < bytes.length; i += 255) { const block = bytes.slice(i, i + 255); out.push(block.length, ...block); } out.push(0);
  }
  out.push(0x3b); return new Uint8Array(out);
}

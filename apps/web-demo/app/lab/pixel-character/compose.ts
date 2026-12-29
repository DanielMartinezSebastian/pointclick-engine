// Drawings put together in a scene: which goes in front, what covers what, and the shadow under each one. Pure: arrays in, arrays out. Places are in pixels of the scene, with
// the origin at the top left, and that of a drawing is where its feet are.
import { oklab, type Frame } from "./pixels";
import type { Picture } from "./sheet";

/** The frames of a drawing, all of the same size. `foot`: from its corner to the point between its feet. `base`: how wide it is where it stands. */
export type Drawing = { width: number; height: number; foot: { x: number; y: number }; base: number; fps: number; frames: Uint8ClampedArray[] };
export type Piece = {
  id: string; name: string; credit?: string; x: number; y: number; flip: boolean;
  /** How many pixels its feet are above the floor: on a step, on a table. */
  up: number;
  /** Whoever walks goes around it. */
  solid: boolean;
  drawing: Drawing;
};

/** How a scene with volume was looked at: what a pixel measures, how much the camera looks down (radians), and the height it looks at. */
export type Space = { unit: number; tilt: number; targetY: number; width: number; height: number };
/** The camera sees this much, in units, from the closest to the furthest (`depth` goes from 255 to 0). */
export const REACH = 12;

/** The place where the floor is seen on a row: how far forward it is, and what `depth` says there. */
export function floorAt({ unit, tilt, targetY, height }: Space, row: number): { z: number; depth: number } {
  const up = (height / 2 - row) * unit, z = -(up + targetY * Math.cos(tilt)) / Math.sin(tilt);
  return { z, depth: ((z * Math.cos(tilt) - targetY * Math.sin(tilt)) / REACH + .5) * 255 };
}
/** Where a point of the scene is seen. `y` is its height. */
export function seenAt({ unit, tilt, targetY, width, height }: Space, x: number, y: number, z: number): [number, number] {
  return [width / 2 + x / unit, height / 2 - ((y - targetY) * Math.cos(tilt) - z * Math.sin(tilt)) / unit];
}
/** What stands on a pixel: its height, and the row where its foot would touch the floor. */
export function standingAt(space: Space, row: number, depth: number): { height: number; base: number } {
  const { unit, tilt, targetY } = space, up = (space.height / 2 - row) * unit, near = (depth / 255 - .5) * REACH, z = near * Math.cos(tilt) - up * Math.sin(tilt);
  return { height: targetY + up * Math.cos(tilt) + near * Math.sin(tilt), base: seenAt(space, 0, 0, z)[1] };
}
/** Seen from the side, the whole floor is on one row and nothing can be told from it. */
export const hasFloor = (space: Space | null | undefined): space is Space => Boolean(space && space.tilt > .1);

export const frameOf = ({ fps, frames }: Drawing, seconds: number) => frames[Math.floor(seconds * fps + 1e-6) % frames.length]!;
const cornerOf = ({ x, y, flip, drawing: { width, foot } }: Piece): [number, number] => [x - (flip ? width - foot.x : foot.x), y - foot.y];
/** The row of the floor under its feet: it decides who goes in front. */
export const rowOf = ({ y, up }: Pick<Piece, "y" | "up">) => y + up;
/** From back to front. Those on the same row, in the order they were left. */
export const inOrder = (pieces: readonly Piece[]) => pieces.map((piece, i) => ({ piece, i })).sort((a, b) => rowOf(a.piece) - rowOf(b.piece) || a.i - b.i).map(({ piece }) => piece);
export function boxOf(piece: Piece) { const [x, y] = cornerOf(piece); return { x, y, width: piece.drawing.width, height: piece.drawing.height }; }

export type Backdrop = Pick<Frame, "width" | "height" | "final"> & { depth?: Uint8ClampedArray; /** What shines by itself, on black. */ emissive?: Uint8ClampedArray };
export type Look = { seconds: number; /** From 0 to 100. */ shadows: number; palette: readonly string[]; space?: Space | null };

/** A step of `depth` is 5 cm: what is closer by less than this is not in front. */
const SLACK = 2.5;
/** Whether the set covers, on a pixel, a piece that stands on the row `base`. */
function covered({ width, depth, final }: Backdrop, space: Space | null | undefined, base: number, x: number, y: number) {
  if (!depth || !hasFloor(space)) return false;
  const i = (y * width + x) * 4; return final[i + 3]! > 0 && depth[i]! > floorAt(space, base).depth + (base - y) * space.unit * Math.tan(space.tilt) / REACH * 255 + SLACK;
}

/** Calls `paint` with each pixel of a piece that is seen: its place on the scene, and that on its drawing. */
function each(backdrop: Backdrop, piece: Piece, solid: Uint8ClampedArray, space: Space | null | undefined, paint: (to: number, from: number) => void) {
  const { width, height } = piece.drawing, [left, top] = cornerOf(piece), base = rowOf(piece);
  for (let v = 0; v < height; v++) for (let u = 0; u < width; u++) {
    const x = left + u, y = top + v, from = (v * width + (piece.flip ? width - 1 - u : u)) * 4;
    if (x >= 0 && y >= 0 && x < backdrop.width && y < backdrop.height && solid[from + 3] && !covered(backdrop, space, base, x, y)) paint(y * backdrop.width + x, from);
  }
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
/** The closest colour of a palette to each one, worked out once. */
function snapper(palette: readonly string[]) {
  const list = palette.map((hex) => { const c = channels(hex); return { c, lab: oklab(...c) }; }), known = new Map<number, readonly [number, number, number]>();
  return (r: number, g: number, b: number): readonly [number, number, number] => {
    if (!list.length) return [r, g, b];
    const key = r << 16 | g << 8 | b, before = known.get(key); if (before) return before;
    const lab = oklab(r, g, b); let best = list[0]!, least = Infinity;
    for (const one of list) { const d = (one.lab[0] - lab[0]) ** 2 + (one.lab[1] - lab[1]) ** 2 + (one.lab[2] - lab[2]) ** 2; if (d < least) { least = d; best = one; } }
    known.set(key, best.c); return best.c;
  };
}

/** The whole scene as it is seen at a moment. */
export function compose(backdrop: Backdrop, pieces: readonly Piece[], { seconds, shadows, palette, space }: Look): Picture {
  const data = new Uint8ClampedArray(backdrop.final), { width, height } = backdrop;
  if (shadows > 0) {
    const under = new Uint8Array(width * height), snap = snapper(palette), k = 1 - shadows / 100 * .6;
    for (const piece of pieces) {
      const rx = piece.drawing.base * .5 + 1, ry = Math.max(1.5, rx * (hasFloor(space) ? Math.sin(space.tilt) : .28));
      for (let y = Math.floor(piece.y - ry); y <= piece.y + ry; y++) for (let x = Math.floor(piece.x - rx); x <= piece.x + rx; x++) {
        const far = ((x + .5 - piece.x) / rx) ** 2 + ((y + .5 - piece.y) / ry) ** 2; if (far >= 1 || x < 0 || y < 0 || x >= width || y >= height || covered(backdrop, space, y + piece.up, x, y)) continue;
        // Its edge, only on alternate pixels: a soft shadow without another colour. Two shadows do not add up.
        if (far < .5 || (x + y) % 2 === 0) under[y * width + x] = 1;
      }
    }
    for (let p = 0; p < under.length; p++) if (under[p] && data[p * 4 + 3]) data.set(snap(Math.round(data[p * 4]! * k), Math.round(data[p * 4 + 1]! * k), Math.round(data[p * 4 + 2]! * k)), p * 4);
  }
  for (const piece of inOrder(pieces)) { const own = frameOf(piece.drawing, seconds); each(backdrop, piece, own, space, (p, from) => { for (let c = 0; c < 4; c++) data[p * 4 + c] = own[from + c]!; }); }
  return { width, height, data };
}

/** The piece that is seen on a pixel, the one in front if there are several. For a finger, `reach` pixels around will do. */
export function pieceAt(backdrop: Backdrop, pieces: readonly Piece[], x: number, y: number, { seconds, space }: Pick<Look, "seconds" | "space">, reach = 0): Piece | null {
  const front = inOrder(pieces).reverse();
  for (const wide of reach ? [0, reach] : [0]) for (const piece of front) {
    let hit = false; each(backdrop, piece, frameOf(piece.drawing, seconds), space, (p) => { if (Math.abs(p % backdrop.width - x) <= wide && Math.abs(Math.floor(p / backdrop.width) - y) <= wide) hit = true; }); if (hit) return piece;
  }
  return null;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Fills what the set leaves empty with a sky that goes from one colour to the other, in bands, that can be mixed with a pattern. */
export function paintSky({ width, height, final, albedo }: Pick<Frame, "width" | "height" | "final" | "albedo">, top: string, bottom: string, palette: readonly string[], dither: boolean): void {
  const a = channels(top), b = channels(bottom), snap = snapper(palette); let last = 0; for (let p = 0; p < width * height; p++) if (!final[p * 4 + 3]) last = Math.floor(p / width);
  // Without a palette, a dozen bands: a smooth sky would not be pixel art.
  const steps = palette.length ? 64 : 12, mix = (k: 0 | 1 | 2, t: number) => Math.round(a[k] + (b[k] - a[k]) * t);
  for (let p = 0; p < width * height; p++) {
    const i = p * 4; if (final[i + 3]) continue;
    const x = p % width, y = (p - x) / width, lean = dither ? ((BAYER[(y % 4) * 4 + x % 4]! + .5) / 16 - .5) * .16 : 0, t = Math.round(Math.min(1, Math.max(0, y / Math.max(1, last) + lean)) * steps) / steps, c = snap(mix(0, t), mix(1, t), mix(2, t));
    for (const layer of [final, albedo]) { layer.set(c, i); layer[i + 3] = 255; }
  }
}

export type Front = { /** The row of the floor where it stands: whoever is further back goes behind. */ row: number; x: number; y: number; picture: Picture; /** What shines in it, if anything does. */ glow?: Picture };
const shines = (emissive: Uint8ClampedArray, p: number) => emissive[p * 4]! + emissive[p * 4 + 1]! + emissive[p * 4 + 2]! > 30;
export const hasGlow = ({ emissive }: Backdrop) => { if (emissive) for (let p = 0; p < emissive.length / 4; p++) if (shines(emissive, p)) return true; return false; };
/** What shines, all of it, in white: the engine wants to know what is lit, not how much light it gave here. */
export function maskGlow(emissive: Uint8ClampedArray): Uint8ClampedArray { const out = new Uint8ClampedArray(emissive.length); for (let p = 0; p < out.length / 4; p++) { out.fill(shines(emissive, p) ? 255 : 0, p * 4, p * 4 + 3); out[p * 4 + 3] = 255; } return out; }
/** What is lower than this is part of the floor. */
const FLAT = .14;
/**
 * What stands in a set with volume, cut out in slices by where it touches the floor, so that someone can walk behind it. From back to front, and only what is closer than the
 * row `from`: nobody goes behind the wall at the end.
 */
export function frontsOf(backdrop: Backdrop, space: Space | null, from: number, most = 14): Front[] {
  const { width, height, final, depth, emissive } = backdrop; if (!depth || !hasFloor(space)) return [];
  const rows = new Float32Array(width * height).fill(-1); let lowest = -1;
  for (let p = 0; p < rows.length; p++) {
    if (!final[p * 4 + 3] || !depth[p * 4]) continue; const { height: tall, base } = standingAt(space, Math.floor(p / width) + .5, depth[p * 4]!);
    if (tall > FLAT && base > from + 2) { rows[p] = Math.min(base, height + 40); lowest = Math.max(lowest, rows[p]!); }
  }
  const slice = Math.max(4, Math.ceil((lowest - from) / most)), out: Front[] = [];
  for (let start = from; start < lowest; start += slice) {
    let left = width, top = height, right = -1, bottom = -1, deepest = 0; const own: number[] = [];
    for (let p = 0; p < rows.length; p++) if (rows[p]! > start && rows[p]! <= start + slice) { const x = p % width, y = (p - x) / width; own.push(p); left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); deepest = Math.max(deepest, rows[p]!); }
    if (own.length < 6) continue;
    const w = right - left + 1, h = bottom - top + 1, cut = (layer: Uint8ClampedArray): Picture => { const data = new Uint8ClampedArray(w * h * 4); for (const p of own) { const x = p % width, y = (p - x) / width; data.set(layer.subarray(p * 4, p * 4 + 4), ((y - top) * w + x - left) * 4); } return { width: w, height: h, data }; };
    out.push({ row: Math.round(deepest), x: left, y: top, picture: cut(final), ...(emissive && own.some((p) => shines(emissive, p)) ? { glow: cut(emissive) } : {}) });
  }
  return out;
}

/** How wide a drawing is where it stands: in its last rows. */
export function baseOf(width: number, height: number, final: Uint8ClampedArray): number {
  let left = width, right = -1;
  for (let y = Math.floor(height * .86); y < height; y++) for (let x = 0; x < width; x++) if (final[(y * width + x) * 4 + 3]) { left = Math.min(left, x); right = Math.max(right, x); }
  return right < 0 ? width : right - left + 1;
}

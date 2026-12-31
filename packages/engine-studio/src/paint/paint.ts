// What is painted by hand over a drawing: which pixels, with which tools, and as text for whoever cannot see it. Pure.
import type { Frame } from "../pixel/pixels";
import type { Settings } from "../pixel/settings";
import { beatAt, type Timeline } from "./timeline";

/** Pixels from the foot of the drawing (`"-3,-12"`: three to the left and twelve up), with their colour; `""`, taken away. */
export type Pixels = Readonly<Record<string, string>>;
/** What changes in them; `null`, nothing is painted there any more, and what is under it is seen again. */
export type PixelChange = Readonly<Record<string, string | null>>;
/** What is painted belongs to the way the piece is seen, and there to each frame: `{ [view]: { [frame]: pixels } }`. */
export type Paint = Readonly<Record<string, Readonly<Record<string, Pixels>>>>;
export type Point = readonly [x: number, y: number];

export type Seen = { kind: "model" | "picture"; height: number; angle: number; settings: Settings; timeline?: Timeline; /** Whatever else moves its pixels, for whoever draws it some other way. */ frame?: string };
/** Everything that moves the pixels of a drawing. If any of it changes, what is painted would fall somewhere else: it waits until it is as it was. */
export function viewOf({ kind, height, angle, settings: s, frame }: Seen): string {
  return [height, angle, ...(kind === "picture" ? [s.sheet, s.columns, s.rows] : [s.elevation, s.cutNear, s.cutFar, s.leanX, s.leanZ, s.originX, s.originY, s.originZ]), s.stretch, s.twist, s.grid, ...(frame === undefined ? [] : [frame])].join(" ");
}
export const frameOf = (piece: Pick<Seen, "settings" | "timeline">, index: number) => `${piece.settings.clip}/${piece.settings.frames}#${beatAt(piece, index).key}`;
export const pixelsOf = (paint: Paint | undefined, piece: Seen, index: number): Pixels | undefined => paint?.[viewOf(piece)]?.[frameOf(piece, index)];
/** With those pixels added; an empty frame disappears. */
export function painted(paint: Paint | undefined, piece: Seen, index: number, pixels: PixelChange | null): Paint {
  const view = viewOf(piece), frame = frameOf(piece, index), frames = { ...paint?.[view] }, next: Record<string, string> | null = pixels && { ...frames[frame] };
  if (next) for (const [at, colour] of Object.entries(pixels!)) if (colour === null) delete next[at]; else next[at] = colour;
  if (next && Object.keys(next).length) frames[frame] = next; else delete frames[frame];
  const { [view]: _, ...rest } = paint ?? {}; return Object.keys(frames).length ? { ...rest, [view]: frames } : rest;
}

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
export const isHex = (text: unknown): text is string => typeof text === "string" && /^#[\da-f]{6}$/i.test(text);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/**
 * The drawing with what is painted on it. A new pixel looks the way its neighbours do, so that the light finds it where it is. The given one is left as it was.
 * `opacity`, up to 100: its colours are mixed with those under it. Where there is nothing to mix with, a pixel is never half seen: from 50 on it is there.
 */
export function applyPixels<F extends Pick<Frame, "width" | "height" | "final" | "albedo" | "normal">>(frame: F, foot: { x: number; y: number }, pixels: Pixels | undefined, opacity = 100): F {
  if (!pixels || opacity <= 0) return frame; const k = Math.min(1, opacity / 100);
  const { width, height } = frame, final = frame.final.slice(), albedo = frame.albedo.slice(), normal = frame.normal.slice(), fresh: [number, number][] = [];
  for (const [at, colour] of Object.entries(pixels)) {
    const [dx, dy] = at.split(",").map(Number) as [number, number], x = foot.x + dx, y = foot.y + dy, i = (y * width + x) * 4; if (x < 0 || y < 0 || x >= width || y >= height) continue;
    if (k < 0.5 && (!colour || !albedo[i + 3])) continue;
    if (!colour) { for (const layer of [final, albedo, normal]) layer.fill(0, i, i + 4); continue; }
    if (!albedo[i + 3]) fresh.push([x, y]);
    for (const layer of [final, albedo]) { const mix = layer[i + 3] ? k : 1; for (let c = 0; c < 3; c++) layer[i + c] = Math.round(channel(colour, c) * mix + layer[i + c]! * (1 - mix)); layer[i + 3] = 255; }
  }
  // From the edge inwards, as many times as it takes: those in the middle of a new patch have no neighbours to ask at first.
  for (let left = fresh, again = true; left.length && again;) {
    const known = left.flatMap(([x, y]) => { const near = AROUND.flatMap(([u, v]) => { const j = ((y + v) * width + x + u) * 4; return x + u < 0 || y + v < 0 || x + u >= width || y + v >= height || !normal[j + 3] ? [] : [j]; }); return near.length ? [{ i: (y * width + x) * 4, colour: [0, 1, 2].map((c) => near.reduce((sum, j) => sum + normal[j + c]!, 0) / near.length) }] : []; });
    for (const { i, colour } of known) { for (let c = 0; c < 3; c++) normal[i + c] = colour[c]!; normal[i + 3] = 255; }
    again = known.length > 0; left = left.filter(([x, y]) => !normal[(y * width + x) * 4 + 3]);
    if (!again) for (const [x, y] of left) normal.set([128, 128, 255, 255], (y * width + x) * 4);
  }
  return { ...frame, final, albedo, normal };
}

/** The drawing with some of its pixels looking somewhere else. Where there is nothing drawn, nothing changes. */
export function applyRelief<F extends Pick<Frame, "width" | "height" | "albedo" | "normal">>(frame: F, foot: { x: number; y: number }, pixels: Pixels | undefined, opacity = 100): F {
  if (!pixels || opacity <= 0) return frame; const { width, height, albedo } = frame, normal = frame.normal.slice(), k = Math.min(1, opacity / 100);
  for (const [at, colour] of Object.entries(pixels)) { const [dx, dy] = at.split(",").map(Number) as [number, number], x = foot.x + dx, y = foot.y + dy, i = (y * width + x) * 4; if (!colour || x < 0 || y < 0 || x >= width || y >= height || !albedo[i + 3]) continue; for (let c = 0; c < 3; c++) normal[i + c] = Math.round(channel(colour, c) * k + normal[i + c]! * (1 - k)); normal[i + 3] = 255; }
  return { ...frame, normal };
}

// ── The tools ──
/** The pixels of a line, without gaps. */
export function linePoints([x0, y0]: Point, [x1, y1]: Point): Point[] {
  const out: Point[] = [], dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let x = x0, y = y0, error = dx + dy;
  for (;;) { out.push([x, y]); if (x === x1 && y === y1) return out; const twice = 2 * error; if (twice >= dy) { error += dy; x += sx; } if (twice <= dx) { error += dx; y += sy; } }
}
export function boxPoints([x0, y0]: Point, [x1, y1]: Point, filled = false): Point[] {
  const [left, right] = x0 < x1 ? [x0, x1] : [x1, x0], [top, bottom] = y0 < y1 ? [y0, y1] : [y1, y0], out: Point[] = [];
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) if (filled || y === top || y === bottom || x === left || x === right) out.push([x, y]); return out;
}
/** The one that touches the four sides of that box, whichever its corners. */
export function ellipsePoints([x0, y0]: Point, [x1, y1]: Point, filled = false): Point[] {
  const [left, right] = x0 < x1 ? [x0, x1] : [x1, x0], [top, bottom] = y0 < y1 ? [y0, y1] : [y1, y0], a = (right - left + 1) / 2, b = (bottom - top + 1) / 2, tiny = a === 1.5 && b === 1.5;
  // How far from the middle, that is one row or two: that way it always gets to its sides.
  const away = (at: number, from: number, half: number) => (Math.abs(at + 0.5 - from - half) - (half % 1 ? 0 : 0.5)) / half;
  const inside = (x: number, y: number) => { if (x < left || x > right || y < top || y > bottom) return false; const u = away(x, left, a), v = away(y, top, b); return u * u + v * v <= 1 && !(tiny && u && v); }, out: Point[] = [];
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) if (inside(x, y) && (filled || AROUND.some(([u, v]) => !inside(x + u, y + v)))) out.push([x, y]); return out;
}
/** Each point, as wide as the brush. */
export function brushed(points: readonly Point[], size: number): Point[] {
  if (size <= 1) return [...points]; const out = new Map<string, Point>(), from = -Math.floor((size - 1) / 2);
  for (const [x, y] of points) for (let v = 0; v < size; v++) for (let u = 0; u < size; u++) { const at: Point = [x + from + u, y + from + v]; out.set(at.join(), at); } return [...out.values()];
}
type Bitmap = { width: number; height: number; data: Uint8ClampedArray };
const colourAt = ({ width, data }: Bitmap, x: number, y: number) => { const i = (y * width + x) * 4; return data[i + 3] ? (data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]! : -1; };
/** Whatever is joined to that point and has its colour. */
export function fillPoints(picture: Bitmap, [x, y]: Point): Point[] {
  const { width, height } = picture; if (x < 0 || y < 0 || x >= width || y >= height) return [];
  const wanted = colourAt(picture, x, y), seen = new Uint8Array(width * height), out: Point[] = [], left: Point[] = [[x, y]]; seen[y * width + x] = 1;
  while (left.length) { const [px, py] = left.pop()!; out.push([px, py]); for (const [u, v] of AROUND) { const nx = px + u, ny = py + v; if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen[ny * width + nx] || colourAt(picture, nx, ny) !== wanted) continue; seen[ny * width + nx] = 1; left.push([nx, ny]); } }
  return out;
}
export const hexAt = (picture: Bitmap, x: number, y: number): string | null => { if (x < 0 || y < 0 || x >= picture.width || y >= picture.height) return null; const colour = colourAt(picture, x, y); return colour < 0 ? null : `#${colour.toString(16).padStart(6, "0")}`; };

// ── As text ──
const SIGNS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/*=%&$@?!<>";
export interface TextPicture { /** One letter for each pixel; a dot, nothing. */ rows: string[]; /** The colour of each letter. */ legend: Record<string, string> }
/** A picture that can be read, and written back with changes. More colours than letters: the rarest take the letter of the closest. */
export function toText(picture: Bitmap): TextPicture {
  const { width, height } = picture, count = new Map<number, number>(); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const c = colourAt(picture, x, y); if (c >= 0) count.set(c, (count.get(c) ?? 0) + 1); }
  const known = [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, SIGNS.length).map(([colour]) => colour), sign = new Map(known.map((colour, i) => [colour, SIGNS[i]!]));
  const apart = (a: number, b: number) => ((a >> 16) - (b >> 16)) ** 2 + (((a >> 8) & 255) - ((b >> 8) & 255)) ** 2 + ((a & 255) - (b & 255)) ** 2;
  const signOf = (colour: number) => { const own = sign.get(colour); if (own) return own; const near = known.reduce((best, one) => (apart(one, colour) < apart(best, colour) ? one : best)); const found = sign.get(near)!; sign.set(colour, found); return found; };
  const rows = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => { const c = colourAt(picture, x, y); return c < 0 ? "." : signOf(c); }).join(""));
  return { rows, legend: Object.fromEntries(known.map((colour, i) => [SIGNS[i]!, `#${colour.toString(16).padStart(6, "0")}`])) };
}
/** Back to pixels: a space leaves what there is, and a dot takes it away. A string says what is wrong. */
export function fromText({ rows, legend }: TextPicture, at: Point = [0, 0]): { at: Point; colour: string }[] | string {
  if (!Array.isArray(rows) || rows.some((row) => typeof row !== "string")) return "`rows` is a list of strings, one for each row."; const out: { at: Point; colour: string }[] = [];
  for (const [y, row] of rows.entries()) for (const [x, sign] of [...row].entries()) { if (sign === " ") continue; const colour = sign === "." ? "" : legend?.[sign]; if (colour !== "" && !isHex(colour)) return `"${sign}" has no colour in \`legend\`, such as "#ffc857".`; out.push({ at: [at[0] + x, at[1] + y], colour }); }
  return out;
}

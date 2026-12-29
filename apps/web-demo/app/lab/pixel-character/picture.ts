// What a flat picture needs to go the same way as a model: losing its background, and a slope for each point. Pure.
export type Bitmap = { width: number; height: number; data: Uint8ClampedArray };
type Rgb = readonly [number, number, number];

const apart = (data: Uint8ClampedArray, i: number, [r, g, b]: Rgb) => Math.sqrt(.3 * (data[i]! - r) ** 2 + .59 * (data[i + 1]! - g) ** 2 + .11 * (data[i + 2]! - b) ** 2);
/** How different from the background a point can be and still be part of it, for a tolerance from 0 to 100. */
const reach = (tolerance: number) => 2 + tolerance * 1.4;
/** To call a background plain: this much of the border within this distance of its colour. */
const PLAIN_SHARE = .97, PLAIN_REACH = 9;
/** From here on, between its strongest and its weakest channel, a colour is one of those used to be cut out: magenta, green… */
const VIVID = 170;

function border({ width, height }: Bitmap): number[] {
  const list: number[] = [];
  for (let x = 0; x < width; x++) list.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) list.push(y * width, y * width + width - 1);
  return list;
}

/** The colour in the middle of those around the picture. */
function backgroundColour(picture: Bitmap): Rgb {
  const edge = border(picture).filter((p) => picture.data[p * 4 + 3]! >= 128), middle = (c: number) => edge.map((p) => picture.data[p * 4 + c]!).sort((a, b) => a - b)[edge.length >> 1] ?? 0;
  return [middle(0), middle(1), middle(2)];
}

export const isOpaque = ({ data }: Bitmap) => { for (let i = 3; i < data.length; i += 4) if (data[i]! < 128) return false; return true; };

/** Whether it is something on a plain background, as in a catalogue: opaque, and of a single colour all around. */
export function hasPlainBackground(picture: Bitmap): boolean {
  if (!isOpaque(picture)) return false;
  const colour = backgroundColour(picture), edge = border(picture);
  return edge.filter((p) => apart(picture.data, p * 4, colour) <= PLAIN_REACH).length >= edge.length * PLAIN_SHARE;
}

/** Whether the background is a colour chosen to be cut out, that the drawing does not have: then it can go from the inside too. */
export const hasVividBackground = (picture: Bitmap) => { const colour = backgroundColour(picture); return hasPlainBackground(picture) && Math.max(...colour) - Math.min(...colour) >= VIVID; };

/** Makes the background see-through, coming in from the edges: what has its colour but is enclosed by the drawing stays, unless `inside`. */
export function removeBackground(picture: Bitmap, tolerance: number, inside = false): Bitmap {
  const { width, height } = picture, data = picture.data.slice(), colour = backgroundColour(picture), limit = reach(tolerance), out = new Uint8Array(width * height), stack: number[] = [];
  const visit = (p: number) => { if (!out[p] && (data[p * 4 + 3]! < 128 || apart(data, p * 4, colour) <= limit)) { out[p] = 1; stack.push(p); } };
  if (inside) for (let p = 0; p < out.length; p++) visit(p); else for (const p of border(picture)) visit(p);
  while (stack.length) { const p = stack.pop()!, x = p % width; if (x > 0) visit(p - 1); if (x < width - 1) visit(p + 1); if (p >= width) visit(p - width); if (p < width * (height - 1)) visit(p + width); }
  // The last row of the drawing is mixed with the background: it goes too.
  for (let p = 0; p < out.length; p++) { const x = p % width; if (out[p] || (x > 0 && out[p - 1] === 1) || (x < width - 1 && out[p + 1] === 1) || out[p - width] === 1 || out[p + width] === 1) data[p * 4 + 3] = 0; }
  return { width, height, data };
}

/** The smallest box with everything that is seen in any of them; the whole picture if there is nothing. */
export function contentBox(pictures: readonly Bitmap[]): { x: number; y: number; width: number; height: number } {
  const { width, height } = pictures[0]!; let left = width, top = height, right = -1, bottom = -1;
  for (const { data } of pictures) for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3]! >= 128) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y; }
  return right < 0 ? { x: 0, y: 0, width, height } : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

export function crop({ width, data }: Bitmap, box: { x: number; y: number; width: number; height: number }): Bitmap {
  const out = new Uint8ClampedArray(box.width * box.height * 4);
  for (let y = 0; y < box.height; y++) { const from = ((box.y + y) * width + box.x) * 4; out.set(data.subarray(from, from + box.width * 4), y * box.width * 4); }
  return { width: box.width, height: box.height, data: out };
}

/** Averages the neighbours, in one direction and then in the other. */
function blur(values: Float32Array, width: number, height: number, radius: number): Float32Array {
  const pass = (from: Float32Array, step: number, length: number, lines: number, jump: number) => {
    const to = new Float32Array(from.length);
    for (let line = 0; line < lines; line++) for (let i = 0; i < length; i++) { let sum = 0, n = 0; for (let k = Math.max(0, i - radius); k <= Math.min(length - 1, i + radius); k++) { sum += from[line * jump + k * step]!; n++; } to[line * jump + i * step] = sum / n; }
    return to;
  };
  return pass(pass(values, 1, width, height, width), width, height, width, 1);
}

/** Distance from each point to the closest see-through one, in points. Without any, the picture has no edge: all of it is far. */
function depthInside({ width, height, data }: Bitmap): Float32Array {
  const far = width + height, d = Float32Array.from({ length: width * height }, (_, p) => data[p * 4 + 3]! < 128 ? 0 : far), at = (x: number, y: number) => x < 0 || y < 0 || x >= width || y >= height ? far : d[y * width + x]!;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) d[y * width + x] = Math.min(at(x, y), at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.41, at(x + 1, y - 1) + 1.41);
  for (let y = height - 1; y >= 0; y--) for (let x = width - 1; x >= 0; x--) d[y * width + x] = Math.min(at(x, y), at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.41, at(x - 1, y + 1) + 1.41);
  return d;
}

/**
 * Which way each point faces, guessed: the silhouette swells like a cushion, and what is light sticks out. It is a guess, not a measure, but it is enough for the
 * lamps of a game to go around the drawing. X right, Y up, Z towards the viewer; `amount` from 0 (flat) to 100.
 */
export function relief(picture: Bitmap, amount: number): Bitmap {
  const { width, height, data } = picture, out = new Uint8ClampedArray(data.length), long = Math.max(width, height), round = long * .16, inside = depthInside(picture), opaque = isOpaque(picture);
  const light = blur(Float32Array.from({ length: width * height }, (_, p) => data[p * 4 + 3]! < 128 ? 0 : (.3 * data[p * 4]! + .59 * data[p * 4 + 1]! + .11 * data[p * 4 + 2]!) / 255), width, height, Math.max(1, Math.round(long / 90)));
  const swell = opaque ? null : blur(inside.map((d) => { const t = 1 - Math.min(1, d / round); return Math.sqrt(1 - t * t) * round; }), width, height, Math.max(1, Math.round(long / 60)));
  const tall = (x: number, y: number) => { const p = Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x)); return (swell?.[p] ?? 0) + light[p]! * long * .06; }, force = amount / 50;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const nx = (tall(x - 1, y) - tall(x + 1, y)) / 2 * force, ny = (tall(x, y + 1) - tall(x, y - 1)) / 2 * force, length = Math.hypot(nx, ny, 1), i = (y * width + x) * 4;
    out[i] = 127.5 + nx / length * 127.5; out[i + 1] = 127.5 + ny / length * 127.5; out[i + 2] = 127.5 + 127.5 / length; out[i + 3] = 255;
  }
  return { width, height, data: out };
}

/** Colours further apart than this are another pixel; less is the noise of a JPEG. */
const EDGE = 40, /** The share of the edges that has to fall on the grid. */ ON_GRID = .97, /** And in how many different places, so that a drawing of a few rectangles is not taken for it. */ PLACES = 8, LARGEST_PIXEL = 16, /** The pixels of old screens were taller than wide, but not twice as much. */ STRETCHED = 1.5;

/** How many times pixel art has been enlarged, across and down: [1, 1] if it does not look like it. */
export function enlargedBy({ width, height, data }: Bitmap): [number, number] {
  const differ = (i: number, j: number) => { const a = data[i + 3]!, b = data[j + 3]!; return a < 128 || b < 128 ? (a < 128) !== (b < 128) : Math.abs(data[i]! - data[j]!) + Math.abs(data[i + 1]! - data[j + 1]!) + Math.abs(data[i + 2]! - data[j + 2]!) > EDGE; };
  const along = (length: number, across: number, index: (at: number, line: number) => number) => {
    const edges = Array.from({ length }, (_, at) => { let n = 0; if (at) for (let line = 0; line < across; line++) if (differ(index(at, line) * 4, index(at - 1, line) * 4)) n++; return n; }), all = edges.reduce((a, b) => a + b, 0);
    for (let size = LARGEST_PIXEL; size > 1; size--) { if (length % size) continue; const on = edges.filter((_, at) => at % size === 0); if (on.filter(Boolean).length >= PLACES && on.reduce((a, b) => a + b, 0) >= all * ON_GRID) return size; }
    return 1;
  };
  const across = along(width, height, (x, y) => y * width + x), down = along(height, width, (y, x) => y * width + x);
  return across > 1 && down > 1 && Math.max(across / down, down / across) <= STRETCHED ? [across, down] : [1, 1];
}

/** One pixel for each block, taken from its middle. */
export function reducedBy({ width, height, data }: Bitmap, [across, down]: readonly [number, number]): Bitmap {
  const w = width / across, h = height / down, out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const from = ((y * down + (down >> 1)) * width + x * across + (across >> 1)) * 4; out.set(data.subarray(from, from + 4), (y * w + x) * 4); }
  return { width: w, height: h, data: out };
}

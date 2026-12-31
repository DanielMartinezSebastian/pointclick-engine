// From a render to pixels. Pure: arrays in, arrays out, and the same result every time.
import { paletteColors, type Layer, type Settings } from "./settings";

type Rgb = readonly [number, number, number];
/** A picture for each layer, all of the same size, RGBA and from top to bottom. */
export type Passes = { width: number; height: number } & Record<Layer | "id", Uint8ClampedArray>;
export type Frame = { width: number; height: number } & Record<Layer, Uint8ClampedArray>;

export const luminance = (r: number, g: number, b: number) => .3 * r + .59 * g + .11 * b;
const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n));
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;
export const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;

const linear = Float64Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
/** OKLab: equal distances look equally different. */
export function oklab(r: number, g: number, b: number): Rgb {
  const R = linear[Math.round(r)]!, G = linear[Math.round(g)]!, B = linear[Math.round(b)]!;
  const l = Math.cbrt(.4122214708 * R + .5363325363 * G + .0514459929 * B), m = Math.cbrt(.2119034982 * R + .6806995451 * G + .1073969566 * B), s = Math.cbrt(.0883024619 * R + .2817188376 * G + .6299787005 * B);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}

// ── Patterns ──────────────────────────────────────────────────────────────────────────────────────────────────────

const BAYER2 = [0, 2, 3, 1], BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], DOTS = [12, 5, 6, 13, 4, 0, 1, 7, 11, 3, 2, 8, 15, 10, 9, 14];
const DIFFUSION = [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]] as const;
const mod = (n: number, d: number) => ((n % d) + d) % d;

/** Between 0 and 1: from which tone the pixel (x, y) takes the lighter colour. */
export function patternThreshold(x: number, y: number, settings: Settings): number {
  let u = Math.floor(x / settings.patternScale), v = Math.floor(y / settings.patternScale);
  if (settings.patternRotation === 90) [u, v] = [-v, u];
  else if (settings.patternRotation === 180) [u, v] = [-u, -v];
  else if (settings.patternRotation === 270) [u, v] = [v, -u];
  const index = mod(v, 4) * 4 + mod(u, 4);
  switch (settings.pattern) {
    case "bayer2": return (BAYER2[mod(v, 2) * 2 + mod(u, 2)]! + .5) / 4;
    case "bayer4": return (BAYER4[index]! + .5) / 16;
    case "bayer8": return (4 * BAYER4[index]! + BAYER2[Math.floor(mod(v, 8) / 4) * 2 + Math.floor(mod(u, 8) / 4)]! + .5) / 64;
    case "checker": return mod(u + v, 2) ? .75 : .25;
    case "lines": return (mod(v, 4) + .5) / 4;
    case "diagonal": return (mod(u + v, 4) + .5) / 4;
    case "dots": return (DOTS[index]! + .5) / 16;
    case "noise": {
      let hash = Math.imul(u, 374761393) + Math.imul(v, 668265263);
      hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
      return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
    }
    case "custom": return settings.customPattern[index] ? .75 : .25;
    default: return .5;
  }
}

/** One tile of the pattern, for the shader that lays it over the surface. */
export function buildPatternTile(settings: Settings) {
  const period = settings.pattern === "noise" ? 64 : settings.pattern === "bayer8" ? 8 : ["bayer2", "checker"].includes(settings.pattern) ? 2 : 4, size = period * settings.patternScale;
  const data = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data[y * size + x] = clamp(Math.round(patternThreshold(x, y, settings) * 255), 1, 254);
  return { size, data };
}

function zoneWeight(light: number, zone: Settings["ditherZone"]) {
  const value = light / 255;
  if (zone === "shadows") return clamp((.55 - value) / .25);
  if (zone === "highlights") return clamp((value - .45) / .25);
  if (zone === "midtones") return clamp(1 - Math.abs(value - .5) / .3);
  return 1;
}

// ── 1. From many samples to one pixel ─────────────────────────────────────────────────────────────────────────────

const LAYER_KEYS = ["final", "albedo", "normal", "emissive", "depth", "material", "id"] as const;

/**
 * Each pixel comes from `samples` x `samples` of the render. It is solid if enough of them are, so there is never a half transparent edge, and by default it
 * takes the sample closest to their average: a colour that was really there, not a mix that muddies it.
 */
export function reduce(source: Passes, samples: number, settings: Pick<Settings, "coverage" | "reduce">): Passes {
  const width = source.width / samples, height = source.height / samples, count = width * height, total = samples * samples;
  const out = { width, height } as Passes; for (const key of LAYER_KEYS) out[key] = new Uint8ClampedArray(count * 4);
  const inside = new Int32Array(total);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let n = 0, r = 0, g = 0, b = 0;
    for (let v = 0; v < samples; v++) for (let u = 0; u < samples; u++) {
      const i = ((y * samples + v) * source.width + x * samples + u) * 4;
      if (source.albedo[i + 3]! < 128) continue;
      inside[n++] = i; r += source.final[i]!; g += source.final[i + 1]!; b += source.final[i + 2]!;
    }
    if (!n || n / total < settings.coverage) continue;
    r /= n; g /= n; b /= n;
    let best = inside[0]!, distance = Infinity;
    for (let k = 0; k < n; k++) { const i = inside[k]!, d = (source.final[i]! - r) ** 2 + (source.final[i + 1]! - g) ** 2 + (source.final[i + 2]! - b) ** 2; if (d < distance) { distance = d; best = i; } }
    const o = (y * width + x) * 4;
    for (const key of LAYER_KEYS) { const from = source[key], to = out[key]; to[o] = from[best]!; to[o + 1] = from[best + 1]!; to[o + 2] = from[best + 2]!; to[o + 3] = 255; }
    if (settings.reduce === "average") {
      out.final[o] = r; out.final[o + 1] = g; out.final[o + 2] = b;
      let ar = 0, ag = 0, ab = 0; for (let k = 0; k < n; k++) { const i = inside[k]!; ar += source.albedo[i]!; ag += source.albedo[i + 1]!; ab += source.albedo[i + 2]!; }
      out.albedo[o] = ar / n; out.albedo[o + 1] = ag / n; out.albedo[o + 2] = ab / n;
    }
    // The slope of the pixel is that of all its samples: it does not dance from one frame to the next.
    let nx = 0, ny = 0, nz = 0; for (let k = 0; k < n; k++) { const i = inside[k]!; nx += source.normal[i]! - 127.5; ny += source.normal[i + 1]! - 127.5; nz += source.normal[i + 2]! - 127.5; }
    const length = Math.hypot(nx, ny, nz) || 1; out.normal[o] = 127.5 + nx / length * 127.5; out.normal[o + 1] = 127.5 + ny / length * 127.5; out.normal[o + 2] = 127.5 + nz / length * 127.5;
  }
  return out;
}

// ── 2. The silhouette ─────────────────────────────────────────────────────────────────────────────────────────────

/** Removes loose specks smaller than `least` pixels, and fills holes of a single one. */
export function cleanSilhouette(passes: Passes, least: number): void {
  const { width, height, albedo } = passes, solid = (p: number) => albedo[p * 4 + 3]! > 0, seen = new Uint8Array(width * height), stack: number[] = [];
  const around = (p: number) => { const x = p % width, list: number[] = []; if (x > 0) list.push(p - 1); if (x < width - 1) list.push(p + 1); if (p >= width) list.push(p - width); if (p < width * (height - 1)) list.push(p + width); return list; };
  const islands: number[][] = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || !solid(start)) continue;
    const island: number[] = []; seen[start] = 1; stack.push(start);
    while (stack.length) { const p = stack.pop()!; island.push(p); for (const q of around(p)) if (!seen[q] && solid(q)) { seen[q] = 1; stack.push(q); } }
    islands.push(island);
  }
  const biggest = Math.max(0, ...islands.map((i) => i.length));
  for (const island of islands) if (island.length < least && island.length < biggest) for (const p of island) for (const key of LAYER_KEYS) passes[key].fill(0, p * 4, p * 4 + 4);
  for (let p = 0; p < seen.length; p++) {
    if (solid(p)) continue;
    const near = around(p); if (near.length < 4 || !near.every(solid)) continue;
    for (const key of LAYER_KEYS) passes[key].copyWithin(p * 4, near[0]! * 4, near[0]! * 4 + 4);
  }
}

// ── 3. Colour ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Brightness, contrast, saturation and hue, before choosing colours. */
export function adjust(data: Uint8ClampedArray, { brightness, contrast, saturation, hue }: Pick<Settings, "brightness" | "contrast" | "saturation" | "hue">): void {
  if (!brightness && !contrast && !saturation && !hue) return;
  const gain = contrast >= 0 ? 1 + contrast / 50 : 1 + contrast / 100, lift = brightness * 1.28, colour = 1 + saturation / 100, a = hue * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), k = (1 - cos) / 3, q = Math.sqrt(1 / 3) * sin;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
    const turned = [r * (cos + k) + g * (k - q) + b * (k + q), r * (k + q) + g * (cos + k) + b * (k - q), r * (k - q) + g * (k + q) + b * (cos + k)], grey = luminance(turned[0]!, turned[1]!, turned[2]!);
    for (let c = 0; c < 3; c++) data[i + c] = ((grey + (turned[c]! - grey) * colour) - 127.5) * gain + 127.5 + lift;
  }
}

const encoded = (n: number) => 255 * (n <= .0031308 ? n * 12.92 : 1.055 * Math.min(1, n) ** (1 / 2.4) - .055);
/** Lights a drawing with a colour, as the engine does with a character. */
export function tinted(data: Uint8ClampedArray, tint: readonly number[]): void {
  if (tint.every((t) => t === 1)) return;
  const tables = tint.map((t) => Uint8ClampedArray.from({ length: 256 }, (_, c) => Math.round(encoded(linear[c]! * t))));
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) for (let c = 0; c < 3; c++) data[i + c] = tables[c]![data[i + c]!]!;
}

function chooser(palette: readonly Rgb[], mode: Settings["colorMode"]) {
  const labs = palette.map((c) => oklab(...c)), lights = palette.map((c) => luminance(...c)), known = new Map<number, number>();
  return (r: number, g: number, b: number) => {
    const key = Math.round(r) << 16 | Math.round(g) << 8 | Math.round(b), before = known.get(key); if (before !== undefined) return before;
    const lab = mode === "perceptual" ? oklab(r, g, b) : null, light = luminance(r, g, b); let best = 0, distance = Infinity;
    for (let i = 0; i < palette.length; i++) {
      const c = palette[i]!, d = lab ? (lab[0] - labs[i]![0]) ** 2 + (lab[1] - labs[i]![1]) ** 2 + (lab[2] - labs[i]![2]) ** 2
        : mode === "luminance" ? (light - lights[i]!) ** 2 : .3 * (r - c[0]) ** 2 + .59 * (g - c[1]) ** 2 + .11 * (b - c[2]) ** 2;
      if (d < distance) { distance = d; best = i; }
    }
    known.set(key, best); return best;
  };
}

/** Takes every solid pixel to a colour of the palette, with the pattern if there is one. Without a palette it leaves the colours alone. */
/** `at`: where its corner is in a bigger picture, for the pattern to go on from one piece to the next. */
export function quantize(data: Uint8ClampedArray, width: number, height: number, settings: Settings, at: readonly [number, number] = [0, 0]): void {
  const palette = paletteColors(settings).map(rgb); if (!palette.length) return;
  // The pattern of the light has already been laid on the surface by the shader: never twice.
  const strength = settings.dither && settings.ditherMode === "color" ? settings.ditherStrength / 100 : 0, spread = settings.pattern === "floyd" && strength > 0;
  const errors = spread ? new Float32Array(data.length) : null, choose = chooser(palette, settings.colorMode);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4; if (!data[i + 3]) continue;
    const zone = zoneWeight(luminance(data[i]!, data[i + 1]!, data[i + 2]!), settings.ditherZone), d = strength > 0 && !spread ? (patternThreshold(x + at[0], y + at[1], settings) - .5) * 192 * strength * zone : 0;
    const wanted = [0, 1, 2].map((c) => clamp(data[i + c]! + d + (errors?.[i + c] ?? 0) * zone, 0, 255)), chosen = palette[choose(wanted[0]!, wanted[1]!, wanted[2]!)]!;
    data[i] = chosen[0]; data[i + 1] = chosen[1]; data[i + 2] = chosen[2];
    if (!errors || zone <= 0) continue;
    for (const [dx, dy, weight] of DIFFUSION) {
      const nx = x + dx, ny = y + dy, next = (ny * width + nx) * 4;
      // The error never crosses a gap: what is on the other side is another thing.
      if (nx < 0 || nx >= width || ny >= height || !data[next + 3]) continue;
      for (let c = 0; c < 3; c++) errors[next + c]! += (wanted[c]! - chosen[c]!) * weight * strength * zone;
    }
  }
}

const same = (data: Uint8ClampedArray, i: number, j: number) => data[i] === data[j] && data[i + 1] === data[j + 1] && data[i + 2] === data[j + 2];

/** A pixel alone in its colour among eight reads as dirt: it takes the colour most of its neighbours have. */
export function removeOrphans(data: Uint8ClampedArray, width: number, height: number): void {
  const before = data.slice();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4; if (!before[i + 3]) continue;
    const near: number[] = []; let alone = true;
    for (let v = -1; v <= 1 && alone; v++) for (let u = -1; u <= 1; u++) {
      const nx = x + u, ny = y + v, j = (ny * width + nx) * 4; if ((!u && !v) || nx < 0 || ny < 0 || nx >= width || ny >= height || !before[j + 3]) continue;
      if (same(before, i, j)) { alone = false; break; } near.push(j);
    }
    if (!alone || near.length < 5) continue;
    let best = near[0]!, votes = 0; for (const j of near) { const n = near.filter((k) => same(before, j, k)).length; if (n > votes) { votes = n; best = j; } }
    if (votes < 3) continue;
    data[i] = before[best]!; data[i + 1] = before[best + 1]!; data[i + 2] = before[best + 2]!;
  }
}

// ── 4. Line ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** A light along the edge that faces it, worked out from the slope of each pixel. */
export function rim(passes: Passes, settings: Pick<Settings, "rimLight" | "rimColor" | "light">): void {
  if (!settings.rimLight) return;
  const colour = rgb(settings.rimColor), side = settings.light > 0 ? -1 : 1, force = settings.rimLight / 100;
  for (let i = 0; i < passes.final.length; i += 4) {
    if (!passes.final[i + 3]) continue;
    const nx = passes.normal[i]! / 127.5 - 1, ny = passes.normal[i + 1]! / 127.5 - 1, nz = passes.normal[i + 2]! / 127.5 - 1, edge = clamp((.55 - nz) / .35) * clamp((nx * side + ny * .6) * 1.6) * force;
    for (let c = 0; c < 3; c++) passes.final[i + c] = passes.final[i + c]! + (colour[c]! - passes.final[i + c]!) * edge;
  }
}

/** Where a part ends in front of another, or the surface folds: 1 for the pixel behind, that carries the line. */
export function innerEdges({ width, height, albedo, depth, normal, id }: Passes, amount: number): Uint8Array {
  const edges = new Uint8Array(width * height); if (!amount) return edges;
  const jump = 26 - amount * .22, fold = .72 - (amount / 100) * .75;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (const [u, v] of [[1, 0], [0, 1]] as const) {
    const nx = x + u, ny = y + v; if (nx >= width || ny >= height) continue;
    const p = y * width + x, q = ny * width + nx, i = p * 4, j = q * 4; if (!albedo[i + 3] || !albedo[j + 3]) continue;
    const drop = depth[i]! - depth[j]!, part = !same(id, i, j), behind = drop > 0 ? q : p;
    const bend = (normal[i]! / 127.5 - 1) * (normal[j]! / 127.5 - 1) + (normal[i + 1]! / 127.5 - 1) * (normal[j + 1]! / 127.5 - 1) + (normal[i + 2]! / 127.5 - 1) * (normal[j + 2]! / 127.5 - 1);
    if (Math.abs(drop) > jump || (part && Math.abs(drop) > 2 && amount > 20) || bend < fold) edges[behind] = 1;
  }
  return edges;
}

/** The same colour in shadow: the closest darker one of the palette. */
function shade(r: number, g: number, b: number, palette: readonly Rgb[]): Rgb {
  const target: Rgb = [r * .45, g * .42, b * .55]; if (!palette.length) return target;
  const lab = oklab(...target), limit = luminance(r, g, b) - 6; let best: Rgb | null = null, distance = Infinity;
  for (const c of palette) { if (luminance(...c) > limit) continue; const o = oklab(...c), d = (lab[0] - o[0]) ** 2 + (lab[1] - o[1]) ** 2 + (lab[2] - o[2]) ** 2; if (d < distance) { distance = d; best = c; } }
  return best ?? [r, g, b];
}

const darkest = (palette: readonly Rgb[]): Rgb => palette.reduce<Rgb>((a, b) => luminance(...b) < luminance(...a) ? b : a, palette[0] ?? [23, 32, 56]);

/** Draws the lines on the picture. The outer one is worked out on the silhouette as it was, so it is always one pixel wide. */
export function drawLines(frame: Frame, target: "final" | "albedo", edges: Uint8Array, settings: Settings): void {
  const { width, height } = frame, data = frame[target], palette = paletteColors(settings).map(rgb), solid = new Uint8Array(width * height);
  for (let p = 0; p < solid.length; p++) solid[p] = data[p * 4 + 3] ? 1 : 0;
  const ink = settings.outlineInk === "custom" ? rgb(settings.outlineHex) : darkest(palette), paint = (p: number, from: number) => {
    const i = p * 4, j = from * 4, c = settings.outlineInk === "shade" ? shade(data[j]!, data[j + 1]!, data[j + 2]!, palette) : ink;
    data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
  };
  for (let p = 0; p < solid.length; p++) if (edges[p] && solid[p]) { const i = p * 4, c = shade(data[i]!, data[i + 1]!, data[i + 2]!, palette); data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; }
  if (settings.outline === "none") return;
  const sides = [[0, 1], [0, -1], [-1, 0], [1, 0], ...(settings.corners ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [])] as [number, number][], outside = settings.outline === "outside", lines: [number, number][] = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x; if (outside === Boolean(solid[p])) continue;
    for (const [u, v] of sides) {
      const nx = x + u, ny = y + v, within = nx >= 0 && ny >= 0 && nx < width && ny < height, q = ny * width + nx;
      if (outside ? within && solid[q] : !within || !solid[q]) { lines.push([p, outside ? q : p]); break; }
    }
  }
  for (const [p, from] of lines) {
    paint(p, from);
    // The line has the slope and the depth of what it goes around: the light of the game treats it as part of it.
    if (outside && target === "final") for (const key of ["normal", "depth", "material"] as const) frame[key].copyWithin(p * 4, from * 4, from * 4 + 4);
    if (outside && target === "final") frame.emissive.fill(0, p * 4, p * 4 + 3).fill(255, p * 4 + 3, p * 4 + 4);
  }
}

/** Keeps the colour a pixel had in the previous frame if the new one is barely different: areas in shadow stop flickering. */
export function steady(data: Uint8ClampedArray, previous: Uint8ClampedArray | undefined, stability: number): void {
  if (!previous || !stability) return;
  const limit = (stability / 100 * .16) ** 2;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3] || !previous[i + 3]) continue;
    const a = oklab(data[i]!, data[i + 1]!, data[i + 2]!), b = oklab(previous[i]!, previous[i + 1]!, previous[i + 2]!);
    if ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 < limit) { data[i] = previous[i]!; data[i + 1] = previous[i + 1]!; data[i + 2] = previous[i + 2]!; }
  }
}

/** The whole way, from the render to a finished frame. `previous` is the one before it, for `stability`. */
export function finish(source: Passes, settings: Settings, previous?: Frame, at?: readonly [number, number]): Frame {
  const passes = reduce(source, settings.samples, settings), { width, height } = passes;
  cleanSilhouette(passes, settings.islands);
  const edges = innerEdges(passes, settings.innerLines);
  rim(passes, settings);
  const frame: Frame = passes;
  for (const key of ["final", "albedo"] as const) {
    adjust(frame[key], settings); if (key === "final") tinted(frame[key], settings.tint); quantize(frame[key], width, height, settings, at);
    steady(frame[key], previous?.[key], settings.stability);
    if (settings.orphans) removeOrphans(frame[key], width, height);
  }
  drawLines(frame, "albedo", edges, settings); drawLines(frame, "final", edges, settings);
  return frame;
}

// ── A palette of its own ──────────────────────────────────────────────────────────────────────────────────────────

/** The `size` colours that best tell a set of pictures. The same pictures always give the same palette, from dark to light. */
export function extractPalette(pictures: readonly Uint8ClampedArray[], size: number): string[] {
  const counts = new Map<number, number>();
  for (const data of pictures) for (let i = 0; i < data.length; i += 4) if (data[i + 3]) { const key = (data[i]! >> 3) << 10 | (data[i + 1]! >> 3) << 5 | data[i + 2]! >> 3; counts.set(key, (counts.get(key) ?? 0) + 1); }
  const points = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([key, n]) => { const c: Rgb = [(key >> 10 & 31) * 255 / 31, (key >> 5 & 31) * 255 / 31, (key & 31) * 255 / 31]; return { c, lab: oklab(...c), weight: Math.sqrt(n) }; });
  if (!points.length) return ["#000000", "#ffffff"];
  const distance = (a: Rgb, b: Rgb) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  // Starts with the most common colour, and each time adds the one worst served by those chosen.
  const centres: Rgb[] = [points[0]!.lab];
  while (centres.length < Math.min(size, points.length)) { let worst = points[0]!, most = -1; for (const p of points) { const d = Math.min(...centres.map((c) => distance(c, p.lab))) * p.weight; if (d > most) { most = d; worst = p; } } if (most <= 0) break; centres.push(worst.lab); }
  let members: typeof points[] = [];
  for (let round = 0; round < 12; round++) {
    members = centres.map(() => []);
    for (const p of points) { let best = 0, least = Infinity; centres.forEach((c, i) => { const d = distance(c, p.lab); if (d < least) { least = d; best = i; } }); members[best]!.push(p); }
    members.forEach((group, i) => { const w = group.reduce((s, p) => s + p.weight, 0); if (w) centres[i] = [0, 1, 2].map((k) => group.reduce((s, p) => s + p.lab[k]! * p.weight, 0) / w) as unknown as Rgb; });
  }
  const colours = members.filter((g) => g.length).map((group) => { const w = group.reduce((s, p) => s + p.weight, 0); return [0, 1, 2].map((k) => group.reduce((s, p) => s + p.c[k]! * p.weight, 0) / w) as unknown as Rgb; });
  const list = [...new Set(colours.sort((a, b) => luminance(...a) - luminance(...b)).map((c) => hex(...c)))];
  return list.length > 1 ? list : [...new Set(["#000000", ...list, "#ffffff"])];
}

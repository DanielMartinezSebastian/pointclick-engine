import { describe, expect, it } from "vitest";
import { cleanSilhouette, drawLines, extractPalette, finish, innerEdges, quantize, reduce, removeOrphans, type Frame, type Passes } from "../pixels";
import { DEFAULTS, PATTERNS, STYLES, paletteColors, parsePalette, withStyle, type Settings } from "../settings";
import { audit, encodeGif, enlarge, layOut, paintCell, paintSheet, solidBox, type Shot, type Trim } from "../sheet";

type Rgba = readonly number[];
const picture = (width: number, height: number, pixel: (x: number, y: number) => Rgba) => { const data = new Uint8ClampedArray(width * height * 4); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(pixel(x, y), (y * width + x) * 4); return data; };
const NOTHING = [0, 0, 0, 0], FLAT = [128, 128, 255, 255], solid = (v: number): Rgba => [v, v, v, 255];
/** Every layer of a drawing: its colour, and the rest flat unless told otherwise. */
const passes = (width: number, height: number, colour: (x: number, y: number) => Rgba, more: Partial<Record<keyof Omit<Passes, "width" | "height">, (x: number, y: number) => Rgba>> = {}): Passes => {
  const layer = (key: keyof typeof more, fallback: Rgba) => picture(width, height, (x, y) => colour(x, y)[3] ? (more[key]?.(x, y) ?? fallback) : NOTHING);
  return { width, height, final: picture(width, height, colour), albedo: picture(width, height, colour), normal: layer("normal", FLAT), emissive: layer("emissive", solid(0)), depth: layer("depth", solid(128)), material: layer("material", solid(200)), id: layer("id", solid(10)) };
};
const settings = (over: Partial<Settings> = {}): Settings => ({ ...DEFAULTS, samples: 1, islands: 0, orphans: false, outline: "none", ...over });
const at = (data: Uint8ClampedArray, width: number, x: number, y: number) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4)];
const gradient = (x: number, y: number): Rgba => [x * 8, y * 16, (x + y) * 5, x === 15 ? 0 : 255];

/** A plain GIF reader, written from the format and not from the writer. */
function readGif(b: Uint8Array): Uint8ClampedArray[] {
  const width = b[6]! | b[7]! << 8, height = b[8]! | b[9]! << 8, size = 2 << (b[10]! & 7), colours = b.subarray(13, 13 + size * 3), frames: Uint8ClampedArray[] = []; let at = 13 + size * 3, clear = -1;
  while (b[at] !== 0x3b) {
    if (b[at] === 0x21) { if (b[at + 1] === 0xf9) clear = b[at + 3]! & 1 ? b[at + 6]! : -1; at += 2; while (b[at]) at += b[at]! + 1; at++; continue; }
    at += 10; const bits = b[at++]!, bytes: number[] = []; while (b[at]) { bytes.push(...b.subarray(at + 1, at + 1 + b[at]!)); at += b[at]! + 1; } at++;
    const start = 1 << bits, fresh = () => Array.from({ length: start + 2 }, (_, i) => i < start ? [i] : []), out: number[] = []; let table = fresh(), length = bits + 1, position = 0, last: number[] | null = null;
    for (;;) {
      let code = 0; for (let i = 0; i < length; i++, position++) code |= (bytes[position >> 3]! >> (position & 7) & 1) << i;
      if (code === start + 1) break; if (code === start) { table = fresh(); length = bits + 1; last = null; continue; }
      const entry: number[] = table[code] ?? [...last!, last![0]!]; out.push(...entry); if (last && table.length < 4096) table.push([...last, entry[0]!]); if (table.length === 1 << length && length < 12) length++; last = entry;
    }
    const data = new Uint8ClampedArray(width * height * 4); out.forEach((c, p) => { if (c !== clear) data.set([colours[c * 3]!, colours[c * 3 + 1]!, colours[c * 3 + 2]!, 255], p * 4); }); frames.push(data);
  }
  return frames;
}

describe("palettes", () => {
  it("takes HEX lists, and rejects what is not one", () => {
    expect(parsePalette("#ABC, 112233; #abc\n#fff")).toEqual(["#aabbcc", "#112233", "#ffffff"]);
    expect(() => parsePalette("#000000 wrong #fff")).toThrow("HEX");
    expect(() => parsePalette("#fff #ffffff")).toThrow("distintos");
  });

  it("finds the colours of a drawing, always the same and from dark to light", () => {
    const data = picture(30, 10, (x) => x < 10 ? [200, 30, 30, 255] : x < 20 ? [20, 20, 60, 255] : [240, 230, 200, 255]), list = extractPalette([data], 3);
    expect(list).toHaveLength(3); expect(extractPalette([data], 3)).toEqual(list); expect(list[0]!.slice(5, 7) > list[0]!.slice(1, 3)).toBe(true);
    expect(extractPalette([picture(4, 4, () => NOTHING)], 8)).toEqual(["#000000", "#ffffff"]);
  });

  it("a style never touches the model, its movement or the camera", () => {
    const mine = settings({ clip: "3:Dance", frames: 7, angle: 33, span: 5, light: 80 });
    for (const style of STYLES) { const next = withStyle(mine, style.settings); expect([next.clip, next.frames, next.angle, next.span, next.light], style.id).toEqual(["3:Dance", 7, 33, 5, 80]); }
  });
});

describe("from many samples to one pixel", () => {
  it("a pixel is there or it is not, by how much of it is covered", () => {
    const source = passes(8, 4, (x) => x < 3 ? solid(90) : NOTHING);
    expect([0, 1].map((x) => at(reduce(source, 4, { coverage: .5, reduce: "sample" }).final, 2, x, 0)[3])).toEqual([255, 0]);
    expect(at(reduce(source, 4, { coverage: .8, reduce: "sample" }).final, 2, 0, 0)[3]).toBe(0);
  });

  it("keeps a colour that was in the render; the average is there for whoever wants it", () => {
    const source = passes(4, 4, (x) => x < 3 ? [200, 40, 40, 255] : [40, 40, 200, 255]);
    expect(at(reduce(source, 4, { coverage: .5, reduce: "sample" }).final, 1, 0, 0)).toEqual([200, 40, 40, 255]);
    expect(at(reduce(source, 4, { coverage: .5, reduce: "average" }).final, 1, 0, 0)).toEqual([160, 40, 80, 255]);
  });

  it("the slope of a pixel is that of all its samples, and still has length one", () => {
    const source = passes(2, 2, () => solid(100), { normal: (x) => x ? [255, 128, 128, 255] : [128, 128, 255, 255] }), [r, g, b] = at(reduce(source, 2, { coverage: .5, reduce: "sample" }).normal, 1, 0, 0);
    expect(Math.hypot(r! / 127.5 - 1, g! / 127.5 - 1, b! / 127.5 - 1)).toBeCloseTo(1, 1); expect(Math.abs(r! - b!)).toBeLessThan(3);
  });

  it("removes specks and fills pinholes", () => {
    const source = passes(12, 8, (x, y) => x < 7 && !(x === 3 && y === 3) || (x === 10 && y === 1) ? solid(80) : NOTHING); cleanSilhouette(source, 3);
    expect(at(source.albedo, 12, 10, 1)[3]).toBe(0); expect(at(source.albedo, 12, 3, 3)).toEqual(solid(80));
  });
});

describe("colour", () => {
  it.each(Object.keys(PATTERNS) as Settings["pattern"][])("%s: only colours of the palette, and always the same result", (pattern) => {
    const mine = settings({ pattern, dither: true, ditherStrength: 100, palette: "custom", customPalette: ["#111122", "#884455", "#eecbaa"] }), a = picture(32, 16, gradient), b = a.slice();
    quantize(a, 32, 16, mine); quantize(b, 32, 16, mine); expect(a).toEqual(b);
    const allowed = new Set(paletteColors(mine)); for (let i = 0; i < a.length; i += 4) if (a[i + 3]) expect(allowed).toContain(`#${[...a.slice(i, i + 3)].map((c) => c.toString(16).padStart(2, "0")).join("")}`);
  });

  it("a pattern without strength is no pattern, and one for the shadows leaves the lights alone", () => {
    const run = (over: Partial<Settings>, value = 176) => { const data = picture(8, 8, () => solid(value)); quantize(data, 8, 8, settings({ palette: "graphite", ...over })); return data; };
    expect(run({ dither: true, ditherStrength: 0 })).toEqual(run({})); expect(run({ dither: true, ditherStrength: 100, ditherZone: "shadows" })).toEqual(run({}));
  });

  it("diffusion gets closer to the real tone, and does not cross a gap", () => {
    const black: Partial<Settings> = { palette: "custom", customPalette: ["#000000", "#ffffff"], colorMode: "color" }, mean = (over: Partial<Settings>) => { const data = picture(64, 32, () => solid(100)); quantize(data, 64, 32, settings({ ...black, ...over })); return data.reduce((s, v, i) => s + (i % 4 ? 0 : v), 0) / 2048; };
    expect(Math.abs(mean({ dither: true, pattern: "floyd", ditherStrength: 100 }) - 100)).toBeLessThan(Math.abs(mean({}) - 100));
    const half = (left: number) => { const data = picture(8, 4, (x) => x === 3 ? NOTHING : solid(x < 3 ? left : 120)); quantize(data, 8, 4, settings({ ...black, dither: true, pattern: "floyd", ditherStrength: 100 })); return [0, 1, 2, 3].flatMap((y) => at(data, 8, 5, y)); };
    expect(half(80)).toEqual(half(160));
  });

  it("a lonely pixel takes the colour around it; a line does not", () => {
    const data = picture(9, 9, (x, y) => x === 2 && y === 2 ? [255, 0, 0, 255] : x === 6 ? [0, 0, 255, 255] : solid(50)); removeOrphans(data, 9, 9);
    expect(at(data, 9, 2, 2)).toEqual(solid(50)); expect(at(data, 9, 6, 4)).toEqual([0, 0, 255, 255]);
  });
});

describe("line", () => {
  const square = (x: number, y: number) => x > 1 && x < 6 && y > 1 && y < 6 ? [200, 120, 80, 255] : NOTHING;
  it("goes around the silhouette, one pixel wide, and tells the light which way it faces", () => {
    const frame: Frame = passes(8, 8, square, { normal: () => [200, 128, 200, 255] }); drawLines(frame, "final", new Uint8Array(64), settings({ outline: "outside", palette: "expedition" }));
    expect(at(frame.final, 8, 1, 3)).toEqual([0x17, 0x20, 0x38, 255]); expect(at(frame.final, 8, 0, 3)[3]).toBe(0); expect(at(frame.final, 8, 1, 1)[3]).toBe(0); expect(at(frame.normal, 8, 1, 3)).toEqual([200, 128, 200, 255]);
  });
  it("inside, the silhouette does not grow", () => { const frame: Frame = passes(8, 8, square); drawLines(frame, "final", new Uint8Array(64), settings({ outline: "inside" })); expect(solidBox(frame)).toEqual({ x: 2, y: 2, width: 4, height: 4 }); });
  it("inner lines go on what is behind", () => {
    const source = passes(6, 1, () => solid(120), { depth: (x) => solid(x < 3 ? 200 : 90), id: (x) => solid(x < 3 ? 10 : 60) }), edges = innerEdges(source, 60);
    expect([...edges]).toEqual([0, 0, 0, 1, 0, 0]); expect([...innerEdges(source, 0)]).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

describe("what is saved", () => {
  // Three frames of a block that moves, in a canvas with plenty of room.
  const shots: Shot[] = [0, 1, 2].map((i) => ({ clip: "walk", direction: "south", index: i, frame: finish(passes(32, 32, (x, y) => x >= 10 + i * 2 && x < 15 + i * 2 && y >= 6 - i && y < 25 ? [180, 90, 60, 255] : NOTHING), settings({ outline: "outside" })) })), foot = { x: 16, y: 25 };

  it.each<[Trim, number, number]>([["set", 11, 23], ["pivot", 14, 23], ["none", 32, 32]])("%s: every frame in the same box", (trim, width, height) => {
    const sheet = layOut(shots, trim, foot), result = audit(sheet, trim, 3); expect(sheet.cells.every((c) => c.cut.width === width && c.cut.height === height)).toBe(true);
    expect(result).toMatchObject({ binary: true, square: true, tight: trim !== "none", largest: { width: width * 3, height: height * 3 } });
    if (trim === "pivot") expect(sheet.pivot.x).toBe(width / 2);
  });

  it("each frame to its own pixels: not a row or a column to spare, and nothing is lost", () => {
    const sheet = layOut(shots, "frame", foot); expect(audit(sheet, "frame", 1).tight).toBe(true);
    for (const cell of sheet.cells) { expect(solidBox({ ...paintCell(cell, "final"), final: paintCell(cell, "final").data })).toEqual({ x: 0, y: 0, width: cell.cut.width, height: cell.cut.height }); }
    const count = (data: Uint8ClampedArray) => data.reduce((n, v, i) => n + (i % 4 === 3 && v ? 1 : 0), 0); expect(count(paintSheet(sheet, "final").data)).toBe(shots.reduce((n, s) => n + count(s.frame.final), 0));
  });

  it("the maps match the drawing, and are flat where there is nothing", () => {
    const sheet = layOut(shots, "set", foot), colour = paintSheet(sheet, "final"), normal = paintSheet(sheet, "normal"); expect([normal.width, normal.height]).toEqual([colour.width, colour.height]);
    for (let i = 3; i < colour.data.length; i += 4) if (!colour.data[i]) expect([...normal.data.slice(i - 3, i + 1)]).toEqual([128, 128, 255, 255]);
  });

  it("enlarging repeats pixels: going back gives the same drawing", () => {
    const small = paintSheet(layOut(shots, "set", foot), "final"), big = enlarge(small, 4); expect([big.width, big.height]).toEqual([small.width * 4, small.height * 4]);
    for (let y = 0; y < small.height; y++) for (let x = 0; x < small.width; x++) expect(at(big.data, big.width, x * 4 + 3, y * 4 + 2)).toEqual(at(small.data, small.width, x, y));
  });

  it("the GIF holds the same pixels, frame by frame", () => {
    const pictures = layOut(shots, "set", foot).cells.map((c) => paintCell(c, "final")), read = readGif(encodeGif(pictures, 10)!); expect(read).toHaveLength(3); pictures.forEach((p, i) => expect(read[i]).toEqual(p.data));
    const noisy = picture(64, 64, (x, y) => [x * 4, y * 4, (x * y) % 256, 255]); expect(encodeGif([{ width: 64, height: 64, data: noisy }], 10)).toBeNull();
    // Enough different runs to fill the table of the format and start it again.
    const busy = picture(160, 160, (x, y) => solid(((x * 7919) ^ (y * 104729) ^ (x * y)) % 200)); expect(readGif(encodeGif([{ width: 160, height: 160, data: busy }], 10)!)[0]).toEqual(busy);
  });
});

import { describe, expect, it } from "vitest";
import { toAseprite } from "../../stage/toAseprite";
import { paintedOn } from "../../paint/layers";
import { flattened, framesOfTag, layerSeen, plainLayer, readAseprite, withLayers, writeAseprite, type AseCel, type AseFile } from "../aseprite";
import { hexAt } from "../../paint/paint";
import { DEFAULTS } from "../settings";

const dot = (hex: string, layer: number, x: number, y: number): AseCel => ({ layer, x, y, opacity: 255, z: 0, picture: { width: 1, height: 1, data: new Uint8ClampedArray([parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255]) } });
const RED = "#ff0000", GREEN = "#00ff00", BLUE = "#0000ff", FILE: Pick<AseFile, "width" | "height" | "layers" | "frames" | "tags"> = {
  width: 6, height: 4, layers: [plainLayer("cuerpo"), plainLayer("brazo ñ", { opacity: 128 }), plainLayer("notas", { hidden: true })],
  frames: [{ ms: 100, cels: [dot(RED, 0, 1, 1), dot(GREEN, 1, 2, 1), dot(BLUE, 2, 3, 1)] }, { ms: 250, cels: [dot(RED, 0, 2, 1)] }, { ms: 100, cels: [] }],
  tags: [{ name: "anda", from: 0, to: 2, direction: 2, repeat: 0, colour: [1, 2, 3] }],
};

describe("the files of Aseprite", () => {
  it("come back as they were written: layers, times and tags", () => {
    const read = readAseprite(writeAseprite(FILE)); expect(read).toMatchObject({ width: 6, height: 4, depth: 32, tags: FILE.tags, left: [] }); expect(read.layers.map(({ name, opacity, hidden }) => [name, opacity, hidden])).toEqual([["cuerpo", 255, false], ["brazo ñ", 128, false], ["notas", 255, true]]); expect(read.frames.map(({ ms, cels }) => [ms, cels.length])).toEqual([[100, 3], [250, 1], [100, 0]]); expect(read.frames[0]!.cels[1]).toEqual(FILE.frames[0]!.cels[1]);
  });
  it("are seen with what is seen of them", () => { const picture = flattened(readAseprite(writeAseprite(FILE)), 0); expect([hexAt(picture, 1, 1), hexAt(picture, 3, 1)]).toEqual([RED, null]); expect(picture.data[(6 + 2) * 4 + 3]).toBe(128); const inside = [plainLayer("group", { type: 1, hidden: true }), plainLayer("child", { level: 1 }), plainLayer("other")]; expect([0, 1, 2].map((i) => layerSeen(inside, i))).toEqual([false, false, true]); });
  it("a tag goes there, and back", () => { expect([0, 1, 2, 3].map((direction) => framesOfTag({ from: 1, to: 3, direction }))).toEqual([[1, 2, 3], [3, 2, 1], [1, 2, 3, 2], [3, 2, 1, 2]]); });
  it("say what is wrong with what is not one of them", () => { const good = writeAseprite(FILE); for (const bad of [new Uint8Array(10), new Uint8Array(500), good.slice(0, 200)]) expect(() => readAseprite(bad)).toThrow(/Aseprite/); });
  it("are given more layers without touching the rest", () => { const bytes = writeAseprite(FILE), more = withLayers(bytes, readAseprite(bytes), [plainLayer("mía")], [[], [dot(GREEN, 0, 5, 3)]]), read = readAseprite(more); expect(read.layers.map(({ name }) => name)).toEqual(["cuerpo", "brazo ñ", "notas", "mía"]); expect(read.frames[1]!.cels.at(-1)).toEqual(dot(GREEN, 3, 5, 3)); expect(read.frames[0]).toEqual(readAseprite(bytes).frames[0]); });
});

describe("a piece as one of them", () => {
  const picture = { width: 6, height: 6, data: new Uint8ClampedArray(144) }; picture.data.set([255, 0, 0, 255], (2 * 6 + 2) * 4); picture.data.set([255, 0, 0, 255], (2 * 6 + 3) * 4);
  const piece = { kind: "picture" as const, height: 4, angle: 0, settings: { ...DEFAULTS, clip: "0:anda", frames: 4, fps: 10 } }, foot = { x: 3, y: 5 };
  it("has the drawing under and what is painted over, cut to what there is", () => {
    const layers = paintedOn(undefined, null, piece, 1, { "0,-3": "", "1,-3": BLUE }), made = toAseprite({ piece, layers, pictures: [picture], foot, name: "Butaca" }), read = readAseprite(made.bytes); expect(made).toMatchObject({ frames: 4, layers: ["Butaca", "Capa 1"], tags: ["anda"], whole: false }); expect([read.width, read.height]).toEqual([3, 1]);
    const row = (i: number) => [0, 1, 2].map((x) => hexAt(flattened(read, i), x, 0)); expect(row(0)).toEqual([RED, RED, null]); expect(row(1)).toEqual([RED, null, BLUE]);
  });
  it("gives back the layers and the tags of the file it came from", () => {
    const bytes = writeAseprite(FILE), origin = { bytes, at: { x: 3, y: 4 }, clips: { "0:anda": framesOfTag(FILE.tags[0]!), "1:Todo": [0, 1, 2] } }, still = toAseprite({ piece, pictures: [picture], foot, name: "Robot", origin }); expect(still.bytes).toEqual(bytes); expect(still.whole).toBe(true);
    const painted = readAseprite(toAseprite({ piece, layers: paintedOn(undefined, null, piece, 1, { "0,-3": BLUE }), pictures: [picture], foot, name: "Robot", origin }).bytes); expect(painted.layers).toHaveLength(4); expect(painted.tags).toEqual(FILE.tags); expect(painted.frames.map(({ cels }) => cels.length)).toEqual([3, 2, 0]); expect(hexAt(flattened(painted, 1), 3, 1)).toBe(BLUE);
    const pierced = readAseprite(toAseprite({ piece, layers: paintedOn(undefined, null, piece, 0, { "-2,-3": "" }), pictures: [picture], foot, name: "Robot", origin }).bytes); expect(hexAt(flattened(pierced, 0), 1, 1)).toBeNull(); expect(pierced.layers.map(({ name }) => name)).toContain("notas");
    expect(toAseprite({ piece: { ...piece, timeline: { "0:anda/4": [{ of: 0, key: "0", hold: 1 }] } }, pictures: [picture], foot, name: "Robot", origin }).whole).toBe(false);
  });
});

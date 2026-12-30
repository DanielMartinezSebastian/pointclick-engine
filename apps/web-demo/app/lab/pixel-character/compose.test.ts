import * as core from "@pointclick-engine/engine-core";
import * as advanced from "@pointclick-engine/engine-core/advanced";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { compose, floorAt, frontsOf, paintSky, pieceAt, seenAt, standingAt, type Backdrop, type Piece, type Space } from "@pointclick-engine/engine-studio/pixel";
import { describeScene, sceneCode, sceneOf } from "./sceneKit";
import { SETS } from "./sets";

const RED = [200, 30, 30, 255], BLUE = [30, 60, 200, 255], FLOOR = [180, 180, 180, 255], POST = [90, 60, 40, 255];
const solid = (width: number, height: number, colour: number[]) => { const data = new Uint8ClampedArray(width * height * 4); for (let i = 0; i < data.length; i += 4) data.set(colour, i); return data; };
const piece = (id: string, x: number, y: number, colour: number[], more: Partial<Piece> = {}): Piece => ({ id, name: id, x, y, flip: false, up: 0, solid: true, drawing: { width: 6, height: 20, foot: { x: 3, y: 20 }, base: 6, fps: 8, frames: [solid(6, 20, colour)] }, ...more });
const SPACE: Space = { unit: 10 / 160, tilt: Math.PI / 7, targetY: 1.4, width: 160, height: 90 }, LOOK = { seconds: 0, shadows: 0, palette: [], space: SPACE };
const colourAt = ({ width, data }: { width: number; data: Uint8ClampedArray }, x: number, y: number) => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];

/** A floor with a post: a flat card that stands at `z`, from `x0` to `x1`, `tall` units high. As the studio would give it, 8 bits of depth included. */
function set(z: number, x0: number, x1: number, tall: number): Backdrop {
  const { width, height } = SPACE, final = solid(width, height, FLOOR), depth = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4, floor = floorAt(SPACE, y + .5).depth, up = (height / 2 - y - .5) * SPACE.unit, at = SPACE.targetY + (up + z * Math.sin(SPACE.tilt)) / Math.cos(SPACE.tilt), wide = (x + .5 - width / 2) * SPACE.unit, post = wide >= x0 && wide <= x1 && at >= 0 && at <= tall;
    const near = ((z * Math.cos(SPACE.tilt) + (at - SPACE.targetY) * Math.sin(SPACE.tilt)) / 12 + .5) * 255; depth.fill(Math.round(post ? near : floor), i, i + 3); if (post) final.set(POST, i);
  }
  return { width, height, final, depth };
}
const rowAt = (z: number) => Math.round(seenAt(SPACE, 0, 0, z)[1]);

describe("a set with volume", () => {
  it("knows where the floor is, and what stands on it", () => {
    for (const row of [40, 60, 80]) { const { z, depth } = floorAt(SPACE, row); expect(seenAt(SPACE, 0, 0, z)[1]).toBeCloseTo(row); const { height, base } = standingAt(SPACE, row, depth); expect(height).toBeCloseTo(0); expect(base).toBeCloseTo(row); }
  });
  it("covers whoever is behind, and not whoever is in front", () => {
    const backdrop = set(0, -1, 1, 3), behind = piece("a", 80, rowAt(-1.2), RED), ahead = piece("b", 80, rowAt(1.2), BLUE);
    expect(colourAt(compose(backdrop, [behind], LOOK), 80, rowAt(-1.2) - 4)).toEqual(POST); expect(colourAt(compose(backdrop, [ahead], LOOK), 80, rowAt(1.2) - 4)).toEqual(BLUE);
    // To one side of the post, it is seen.
    expect(colourAt(compose(backdrop, [{ ...behind, x: 120 }], LOOK), 120, rowAt(-1.2) - 4)).toEqual(RED); expect(pieceAt(backdrop, [behind], 80, rowAt(-1.2) - 4, LOOK)).toBeNull();
  });
  it("gives what goes in front as pieces, without the floor or what is at the end", () => {
    const fronts = frontsOf(set(0, -1, 1, 3), SPACE, rowAt(-2.5)); expect(fronts.length).toBeGreaterThan(0); expect(fronts.length).toBeLessThan(4);
    for (const { row, picture } of fronts) { expect(Math.abs(row - rowAt(0))).toBeLessThan(4); for (let i = 0; i < picture.data.length; i += 4) if (picture.data[i + 3]) expect([...picture.data.subarray(i, i + 4)]).toEqual(POST); }
    expect(fronts.reduce((n, f) => n + f.picture.data.filter((v, i) => i % 4 === 3 && v).length, 0)).toBeGreaterThan(32 * 40); expect(frontsOf(set(-3, -5, 5, 3), SPACE, rowAt(-2.5))).toEqual([]);
  });
});

describe("a scene", () => {
  const plain: Backdrop = { width: 60, height: 40, final: solid(60, 40, FLOOR) };
  it("puts in front whoever is lower, also if they are on top of something", () => {
    const a = piece("a", 30, 30, RED), b = piece("b", 32, 34, BLUE); expect(colourAt(compose(plain, [b, a], { ...LOOK, space: null }), 31, 25)).toEqual(BLUE); expect(pieceAt(plain, [b, a], 31, 25, { seconds: 0 })?.id).toBe("b");
    expect(colourAt(compose(plain, [b, { ...a, up: 8 }], { ...LOOK, space: null }), 31, 25)).toEqual(RED);
  });
  it("turns a drawing around its feet", () => { const half = solid(6, 20, [0, 0, 0, 0]); for (let y = 0; y < 20; y++) half.set(RED, (y * 6 + 5) * 4); const one = piece("a", 30, 30, RED); one.drawing.frames = [half]; expect(colourAt(compose(plain, [one], { ...LOOK, space: null }), 32, 20)).toEqual(RED); expect(colourAt(compose(plain, [{ ...one, flip: true }], { ...LOOK, space: null }), 27, 20)).toEqual(RED); });
  it("a shadow only uses colours of the palette, and does not leave the ground it is on", () => {
    const palette = ["#b4b4b4", "#707070", "#101010"], out = compose(plain, [piece("a", 30, 30, RED)], { seconds: 0, shadows: 50, palette }), seen = new Set<string>(); for (let i = 0; i < out.data.length; i += 4) seen.add([...out.data.subarray(i, i + 3)].join());
    expect([...seen].sort()).toEqual(["112,112,112", "180,180,180", "200,30,30"]);
  });
  it("a sky fills what is empty, and only that", () => { const f = { width: 8, height: 8, final: new Uint8ClampedArray(256), albedo: new Uint8ClampedArray(256) }; f.final.set(RED, 0); paintSky(f, "#000000", "#ffffff", ["#000000", "#ffffff"], false); expect([...f.final.subarray(0, 4)]).toEqual(RED); expect([...f.final.subarray(4, 8)]).toEqual([0, 0, 0, 255]); expect([...f.final.subarray(252)]).toEqual([255, 255, 255, 255]); });
});

describe("the scene for the engine", () => {
  const moving = piece("fire", 40, 70, RED); moving.drawing.frames = [solid(6, 20, RED), solid(6, 20, BLUE)];
  // The post has a lamp all along it.
  const post = set(0, -1, 1, 3), emissive = solid(post.width, post.height, [0, 0, 0, 255]); for (let y = 0; y < post.height; y++) if (post.final[(y * post.width + 80) * 4] === POST[0]) emissive.set([255, 200, 90, 255], (y * post.width + 80) * 4);
  const args = { id: "my-room", name: "Mi «sala»", backdrop: { ...post, emissive }, space: SPACE, angle: 0, floorRow: rowAt(-2.5), ambient: .6, pieces: [piece("chair", 110, 74, BLUE), moving], fileOf: (p: Piece) => `pieces/${p.id}` };
  it("its code makes the same scene that is played in the lab", () => {
    for (const one of [undefined, SETS.find((s) => s.id === "crypt")!]) {
      const { data } = describeScene({ ...args, set: one }), code = ts.transpileModule(sceneCode(data), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, made = {} as Record<string, unknown>;
      new Function("require", "exports", code)((name: string) => (name.endsWith("/advanced") ? advanced : core), made); expect(made.myRoom).toEqual(sceneOf(data, (file) => `/scenes/my-room/${file}`));
    }
  });
  it("the engine accepts it, and whoever plays starts on free floor", () => {
    const { data } = describeScene(args); expect(data.glow).toBe("glow.png"); expect(data.fronts.some((f) => f.glow)).toBe(true);
    const report = core.validateContent({ items: [], scenes: [sceneOf(data, (file) => file)] }); expect(report.filter((issue) => issue.severity === "error")).toEqual([]);
    for (const outline of data.blocked) { const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]); expect(data.spawn[0] > Math.min(...xs) && data.spawn[0] < Math.max(...xs) && data.spawn[1] > Math.min(...ys) && data.spawn[1] < Math.max(...ys)).toBe(false); }
  });
});

import type { GameScene } from "@pointclick-engine/engine-core";
import { beforeEach, describe, expect, it } from "vitest";
import { cropped } from "../../stage/native";
import { easelOf } from "../../stage/easelOf";
import { createStage, type Drawer, type Stage } from "../../stage/stage";
import type { Easel } from "../easel";
import { applyLayers, asLayers, layerMerged } from "../layers";
import { ellipsePoints, hexAt } from "../paint";
import { joined, lassoPoints, outlineOf, turning } from "../select";
import { beatAfter, beatsOf, timed } from "../timeline";

const ROOM = { background: "/room.png", pixelArt: { frame: [448, 252], scale: [1, 1] }, ground: { minX: -10, maxX: 10, minZ: 0, maxZ: 10, y: -2.5 } } as unknown as GameScene;
const RED = "#ff0000", BLUE = "#0000ff", FOOT = { x: 4, y: 8 };
/** A red square of 4 × 4 in a drawing of 8 × 8, its foot in the middle of the bottom. */
const square = () => { const data = new Uint8ClampedArray(256); for (let y = 4; y < 8; y++) for (let x = 2; x < 6; x++) data.set([255, 0, 0, 255], (y * 8 + x) * 4); return { width: 8, height: 8, final: data, albedo: data.slice(), normal: new Uint8ClampedArray(256), emissive: new Uint8ClampedArray(256), depth: new Uint8ClampedArray(256), material: new Uint8ClampedArray(256) }; };
let stage: Stage, easel: Easel<{ id: string; frame: number }>, frames: number[]; const at = { id: "a", frame: 0 };
beforeEach(async () => {
  frames = []; const drawer: Drawer = { open: async () => ({ name: "a", kind: "model", clips: ["walk"] }), close: () => {}, files: () => [], colours: async () => [], read: async () => new Uint8Array(), draw: async (piece) => { frames = beatsOf(piece).map(({ hold }) => hold); return frames.map((hold) => ({ url: "blob:", hold, box: { x: 2, y: 4, width: 4, height: 4 }, foot: FOOT })); }, inspect: (piece, index) => { const { width, height, ...layers } = applyLayers(square(), FOOT, piece.paint, piece, index); return { width, height, foot: FOOT, layers }; } };
  stage = createStage({ scene: () => ({ id: "hall", scene: ROOM }), sceneById: () => ROOM, onScene: () => () => {}, pose: () => {} }, drawer); await stage.open([new File(["a"], "a.glb")], { id: "a" }); easel = easelOf(stage);
});
/** The drawing as letters: what is seen. */
const seen = (frame = 0) => { const { width, height, layers } = stage.inspect("a", frame)!, picture = { width, height, data: layers.final }; return Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => { const hex = hexAt(picture, x, y); return hex === null ? "." : hex === RED ? "r" : hex === BLUE ? "b" : "?"; }).join("")); };
const key = (x: number, y: number) => `${x - FOOT.x},${y - FOOT.y}`, paint = () => stage.getState().pieces[0]!.paint, ids = () => (paint() ?? []).map(({ id }) => id);

describe("painted layers", () => {
  it("each one is seen, ordered and mixed by itself", async () => {
    await easel.paint(at, { [key(2, 4)]: BLUE }); expect(ids()).toEqual(["layer-1"]); await easel.addLayer(at, "luz"); await easel.paint(at, { [key(2, 4)]: RED, [key(3, 4)]: BLUE }); expect(ids()).toEqual(["layer-1", "layer-2"]); expect(seen()[4]).toBe("..rbrr..");
    await easel.changeLayer(at, "luz", { hidden: true }); expect(seen()[4]).toBe("..brrr.."); expect(await easel.paint(at, { "0,0": BLUE })).toMatchObject({ ok: false, error: { code: "layer-hidden" } }); await easel.changeLayer(at, "luz", { hidden: false, to: 0 }); expect(seen()[4]).toBe("..bbrr..");
    await easel.changeLayer(at, "luz", { opacity: 50 }); const { layers } = stage.inspect("a")!; expect([...layers.final.slice((4 * 8 + 3) * 4, (4 * 8 + 3) * 4 + 4)]).toEqual([128, 0, 128, 255]);
    await easel.changeLayer(at, "luz", { locked: true }); easel.use("layer-2"); expect(await easel.paint(at, { "0,0": BLUE })).toMatchObject({ ok: false, error: { code: "layer-locked" } }); expect(await easel.removeLayer(at)).toMatchObject({ ok: false }); expect(await easel.changeLayer(at, "none", {})).toMatchObject({ ok: false, error: { code: "no-such-layer" } });
  });
  it("are copied, joined and undone", async () => {
    await easel.paint(at, { [key(2, 4)]: BLUE }); await easel.copyLayer(at); expect(paint()!.map(({ name }) => name)).toEqual(["Capa 1", "Capa 1 2"]); await easel.paint(at, { [key(3, 4)]: BLUE, [key(2, 4)]: "" }); const before = seen(); await easel.mergeLayer(at); expect(ids()).toEqual(["layer-1"]); expect(seen()).toEqual(before);
    expect(await easel.mergeLayer(at)).toMatchObject({ ok: false, error: { code: "nothing-under" } }); await stage.undo(); expect(ids()).toHaveLength(2); await stage.undo(); await stage.undo(); expect(seen()[4]).toBe("..brrr..");
  });
  it("what was painted before there were layers is one of them", () => { const old = { view: { "walk/1#0": { "0,0": RED } } }; expect(asLayers(old)).toEqual([{ id: "layer-1", name: "Capa 1", pixels: old }]); expect(asLayers({})).toBeUndefined(); const layers = asLayers(old)!; expect(asLayers(layers)).toBe(layers); expect(layerMerged(layers, "layer-1")).toBeNull(); });
  it("one can take away what it has, and see again what is under", async () => { await easel.paint(at, { [key(2, 4)]: "" }); expect(seen()[4]).toBe("...rrr.."); await easel.paint(at, { [key(2, 4)]: null }); expect(seen()[4]).toBe("..rrrr.."); });
});

describe("what is chosen", () => {
  it("keeps the paint inside", async () => { easel.select(at, [key(2, 4), key(3, 4)]); await easel.paint(at, { [key(3, 4)]: BLUE, [key(4, 4)]: BLUE }); expect(seen()[4]).toBe("..rbrr.."); easel.none(); await easel.paint(at, { [key(4, 4)]: BLUE }); expect(seen()[4]).toBe("..rbbr.."); });
  it("goes over the rest without taking it, and is one thing to undo", async () => {
    const first = seen(); easel.select(at, [key(2, 4)]); await easel.paint(at, { [key(2, 4)]: BLUE }); for (let n = 0; n < 3; n++) await easel.move(at, 1, 0); expect(seen()[4]).toBe("...rrb.."); await easel.move(at, -3, -2); expect(seen()[2]).toBe("..b....."); expect(seen()[4]).toBe("...rrr.."); expect(easel.getState().selection).toEqual(new Set([key(2, 2)])); await stage.undo(); expect(seen()[4]).toBe("..brrr.."); await stage.undo(); expect(seen()).toEqual(first);
  });
  it("is left where it was if it is a copy, and pasted on another frame", async () => {
    await stage.change("a", { settings: { frames: 2 } }); easel.select(at, [key(2, 4), key(3, 4)]); await easel.move(at, 0, -4, true); expect(seen()[0]).toBe("..rr...."); expect(seen()[4]).toBe("..rrrr.."); easel.copy(at); await easel.paste({ id: "a", frame: 1 }); expect(seen(1)[0]).toBe("..rr...."); await easel.move({ id: "a", frame: 1 }, 1, 0); expect(seen(1)[0]).toBe("...rr..."); await easel.cut({ id: "a", frame: 1 }); expect(seen(1)[0]).toBe("........");
  });
  it("only what is painted, if it is asked for", async () => { await easel.paint(at, { [key(2, 4)]: BLUE }); easel.only(true); easel.selectAll(at); await easel.move(at, 0, -3); expect(seen()[1]).toBe("..b....."); expect(seen()[4]).toBe("..rrrr.."); });
  it("is turned inside its box, and says what is wrong", async () => { easel.select(at, [key(2, 4), key(3, 4), key(2, 5)]); await easel.paint(at, { [key(2, 4)]: BLUE }); await easel.turn(at, "flip-x"); expect(seen()[4]).toBe("..rbrr.."); const to = turning({ x: 0, y: 0, width: 3, height: 2 }, "right"); expect([to("0,0"), to("2,1")]).toEqual(["1,0", "0,2"]); easel.none(); expect(await easel.move(at, 1, 0)).toMatchObject({ ok: false, error: { code: "nothing-chosen" } }); expect(easel.select({ id: "b", frame: 0 }, [])).toMatchObject({ ok: false }); });
  it("is joined, crossed and drawn around", () => { const a = new Set(["0,0", "1,0"]); expect(joined(a, ["1,0", "2,0"], "add").size).toBe(3); expect([...joined(a, ["1,0"], "take")]).toEqual(["0,0"]); expect([...joined(a, ["1,0", "2,0"], "cross")]).toEqual(["1,0"]); expect(lassoPoints([[0, 0], [4, 0], [4, 4], [0, 4]])).toHaveLength(25); expect(outlineOf(new Set(["0,0"]), { x: 1, y: 1 })).toBe("M1 1h1M1 2h1M1 1v1M2 1v1"); });
});

describe("the frames of an animation", () => {
  it("are repeated, painted apart, kept for longer, moved and taken away", async () => {
    await stage.change("a", { settings: { clip: "walk", frames: 3 } }); await easel.paint({ id: "a", frame: 1 }, { [key(2, 4)]: BLUE }); expect(await stage.frame("a", 1, { repeat: true })).toEqual({ ok: true, value: { frame: 2, frames: 4 } }); expect(seen(2)[4]).toBe("..brrr.."); await easel.paint({ id: "a", frame: 2 }, { [key(3, 4)]: BLUE }); expect([seen(1)[4], seen(2)[4], seen(3)[4]]).toEqual(["..brrr..", "..bbrr..", "..rrrr.."]);
    await stage.frame("a", 0, { hold: 3 }); expect(frames).toEqual([3, 1, 1, 1]); await stage.frame("a", 2, { to: 0 }); expect(seen(0)[4]).toBe("..bbrr.."); expect(frames).toEqual([1, 3, 1, 1]); await stage.frame("a", 1, { remove: true }); expect(frames).toEqual([1, 1, 1]); expect(await stage.frame("a", 3, { remove: true })).toMatchObject({ ok: false, error: { code: "no-such-frame" } });
    for (let n = 0; n < 5; n++) await stage.undo(); expect(stage.getState().pieces[0]!.timeline).toBeUndefined(); expect(beatsOf(stage.getState().pieces[0]!)).toHaveLength(3);
  });
  it("the time of each one is told in frames of the game", () => { expect(timed([100, 100])).toEqual({ fps: 10, holds: [1, 1] }); expect(timed([100, 300, 100])).toEqual({ fps: 10, holds: [1, 3, 1] }); expect([0, 1, 3, 4, 5].map((n) => beatAfter([1, 3, 1], n))).toEqual([0, 1, 1, 2, 0]); });
});

describe("the ellipse", () => {
  const rows = (w: number, h: number, filled = false) => { const inside = new Set(ellipsePoints([w - 1, h - 1], [0, 0], filled).map(String)); return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (inside.has(`${x},${y}`) ? "x" : ".")).join("")); };
  it("touches its four sides, whatever it measures", () => { expect(rows(3, 3)).toEqual([".x.", "x.x", ".x."]); expect(rows(5, 5, true)).toEqual([".xxx.", "xxxxx", "xxxxx", "xxxxx", ".xxx."]); for (const [w, h] of [[1, 1], [2, 2], [20, 2], [41, 3], [64, 30], [7, 12]] as const) { const made = rows(w, h); expect(made[0], `${w}×${h}`).toContain("x"); expect(made.at(-1)).toContain("x"); expect(made.some((row) => row.startsWith("x"))).toBe(true); expect(made.some((row) => row.endsWith("x"))).toBe(true); } });
});

it("a part of a picture is cut whole", () => { expect(cropped({ width: 2, height: 1, data: new Uint8ClampedArray(8).fill(7) }, { x: 1, y: 0, width: 1, height: 1 }).data).toHaveLength(4); });

import type { GameScene, SceneSprite } from "@pointclick-engine/engine-core";
import { strFromU8, strToU8, unzipSync, zipSync } from "three/examples/jsm/libs/fflate.module.js";
import ts from "typescript";
import type { SpritePose } from "@pointclick-engine/engine-core/advanced";
import { beforeEach, describe, expect, it } from "vitest";
import { createStage, type Drawer, type Stage } from "../stage";
import { openZip } from "../pack";

const ROOM = { background: "/room.png", pixelArt: { frame: [448, 252], scale: [1, 1] }, ground: { minX: -10, maxX: 10, minZ: 0, maxZ: 10, y: -2.5 } } as unknown as GameScene;

let poses: Record<string, SpritePose>, scene: string, changed: () => void, draws: number, slow: (() => void)[] | null, stage: Stage;
beforeEach(() => {
  poses = {}; scene = "hall"; draws = 0; slow = null;
  const drawer: Drawer = {
    open: async (_, files) => { if (files[0]!.name === "bad.glb") throw new Error("It is not a model."); return { name: "crate", kind: "model", clips: ["idle", "open"] }; },
    draw: async ({ height, settings, lit }) => { draws++; const n = draws; if (slow) await new Promise<void>((go) => slow!.push(go)); return Array.from({ length: settings.frames }, (_, i) => ({ url: `blob:${n}-${i}`, ...(lit ? { normal: `blob:${n}-${i}-n` } : {}), box: { x: 2, y: 1, width: 10, height }, foot: { x: 7, y: height + 1 } })); },
    colours: async () => ["#101010", "#f0f0f0"], files: (id) => [new File([id], `${id}.glb`)], read: async (url) => new TextEncoder().encode(url), close: () => {},
  };
  stage = createStage({ scene: () => ({ id: scene, scene: ROOM }), sceneById: (id) => (id === "nowhere" ? null : ROOM), onScene: (tell) => { changed = tell; return () => {}; }, pose: (next) => { for (const [id, pose] of Object.entries(next)) if (pose) poses[id] = pose; else delete poses[id]; }, light: () => [0.5, 0.25, 1] }, drawer);
});
const open = (name = "crate.glb", where = {}) => stage.open([new File([], name)], where);

describe("the pieces of a room", () => {
  it("opens one, with the colours of the room, and stands it on its pixel", async () => {
    const result = await open("crate.glb", { id: "crate", x: 100, y: 200, height: 40 });
    expect(result).toMatchObject({ ok: true, value: { id: "crate", scene: "hall", height: 40, settings: { palette: "custom", customPalette: ["#101010", "#f0f0f0"] } } });
    expect(poses["studio:crate"]!.rect).toEqual([(100 - 7 + 2) / 448, (200 - 41 + 1) / 252, 10 / 448, 40 / 252]);
  });
  it("moving it does not draw it again, and turning it does", async () => {
    await open("crate.glb", { id: "crate" }); const before = draws;
    await stage.change("crate", { x: 50, y: 180 }); expect(draws).toBe(before);
    await stage.change("crate", { angle: 45 }); expect(draws).toBe(before + 1);
  });
  it("what is closer goes in front", async () => {
    await open("a.glb", { id: "far", y: 180 }); await open("b.glb", { id: "near", y: 230 });
    expect(poses["studio:near"]!.baseZ!).toBeGreaterThan(poses["studio:far"]!.baseZ!);
    await stage.change("far", { depthRow: 250 }); expect(poses["studio:far"]!.baseZ!).toBeGreaterThan(poses["studio:near"]!.baseZ!);
  });
  it("only those of the room that is seen, and not the hidden ones", async () => {
    await open("crate.glb", { id: "crate" }); scene = "pier"; changed(); expect(poses).toEqual({});
    scene = "hall"; changed(); expect(Object.keys(poses)).toEqual(["studio:crate"]);
    await stage.change("crate", { hidden: true }); expect(poses).toEqual({});
  });
  it("if it is asked twice, the last one counts, whichever ends first", async () => {
    await open("crate.glb", { id: "crate" }); slow = [];
    const first = stage.change("crate", { angle: 10 }), second = stage.change("crate", { angle: 20 }); await Promise.resolve();
    slow[1]!(); await second; const image = poses["studio:crate"]!.image; slow[0]!(); await first;
    expect(poses["studio:crate"]!.image).toBe(image);
  });
  it("says what is wrong, and how to put it right", async () => {
    expect(await stage.change("barrel", {})).toMatchObject({ ok: false, error: { code: "no-such-piece" } });
    await open("crate.glb", { id: "crate" });
    expect(await stage.style("crate", "watercolour")).toMatchObject({ ok: false, error: { code: "no-such-style", hint: expect.stringContaining("adventure") } });
    expect(await stage.change("crate", { x: NaN })).toMatchObject({ ok: false, error: { code: "bad-value" } });
    expect(await open("bad.glb")).toMatchObject({ ok: false, error: { code: "cannot-open", message: "It is not a model." } });
    await stage.change("crate", { locked: true });
    expect(await stage.change("crate", { x: 1 })).toMatchObject({ ok: false, error: { code: "locked" } });
  });
  it("is saved as text, and taken away without leaving anything", async () => {
    await open("crate.glb", { id: "crate", url: "/crate.glb" });
    expect(JSON.parse(JSON.stringify(stage.save()))).toMatchObject({ version: 1, pieces: [{ id: "crate", url: "/crate.glb" }] });
    expect(stage.remove("crate").ok).toBe(true); expect(poses).toEqual({}); expect(stage.getState().selected).toBeNull();
  });
  it("undoes and does again, also what was taken away", async () => {
    expect(stage.getState()).toMatchObject({ undo: false, redo: false }); expect(await stage.undo()).toMatchObject({ ok: false, error: { code: "nothing-to-do" } });
    await open("crate.glb", { id: "crate", x: 100, y: 200, height: 40 }); await stage.change("crate", { angle: 30 }); stage.remove("crate"); expect(poses).toEqual({});
    expect(await stage.undo()).toEqual({ ok: true, value: ["crate"] }); expect(stage.getState()).toMatchObject({ redo: true, selected: "crate", pieces: [{ angle: 30 }] }); expect(poses["studio:crate"]).toBeDefined();
    await stage.undo(); expect(stage.getState().pieces[0]!.angle).toBe(0); await stage.undo(); expect(stage.getState()).toMatchObject({ pieces: [], undo: false }); expect(poses).toEqual({});
    await stage.redo(); await stage.redo(); expect(stage.getState().pieces[0]!.angle).toBe(30);
    await stage.change("crate", { x: 5 }); expect(stage.getState().redo).toBe(false);
  });
  it("nothing is left waiting for a piece that is gone", async () => {
    await open("crate.glb", { id: "crate" }); slow = []; const drawing = stage.change("crate", { angle: 10 }); await Promise.resolve(); expect(stage.getState().busy).toEqual(["crate"]); stage.remove("crate"); expect(stage.getState().busy).toEqual([]); slow[0]!(); await drawing; expect(stage.getState().busy).toEqual([]);
  });
  it("what is dragged is a single thing to undo", async () => {
    await open("crate.glb", { id: "crate", x: 100 }); for (let x = 101; x < 140; x++) await stage.change("crate", { x, y: 180 });
    await stage.undo(); expect(stage.getState().pieces[0]!.x).toBe(100);
  });
  it("tints it with the light where it stands", async () => {
    await open("crate.glb", { id: "crate" }); expect(await stage.light("crate")).toMatchObject({ ok: true, value: { settings: { tint: [0.5, 0.25, 1] } } });
    expect(await stage.light("crate", false)).toMatchObject({ ok: true, value: { settings: { tint: [1, 1, 1] } } }); scene = "pier"; expect(await stage.light("crate")).toMatchObject({ ok: false, error: { code: "other-room" } });
  });
  it("one that the room lights takes its normals to the game, and one with its own light does not", async () => {
    await open("crate.glb", { id: "crate", height: 40 }); expect(poses["studio:crate"]!.receivesLight).toBeUndefined();
    await stage.change("crate", { lit: true, settings: { rimLight: 50 } }); expect(poses["studio:crate"]).toMatchObject({ receivesLight: true, castShadow: true, normal: expect.stringMatching(/-n$/), rimLight: { strength: 0.6, width: 6.4 } });
    const made = await stage.zip(); if (!made.ok) throw new Error(made.error.message); const files = unzipSync(made.value), sprites = new Function(ts.transpile(strFromU8(files["sprites.ts"]!).replace(/^import.*$/gm, "").replace("export const SPRITES", "const SPRITES")) + "\nreturn SPRITES;")() as Record<string, SceneSprite[]>;
    expect(files["art/crate/0001_normal.png"]).toBeDefined(); expect(sprites.hall![0]).toMatchObject({ receivesLight: true, castShadow: true, rimLight: { strength: 0.6, width: 6.4 }, animations: { main: { frames: [{ normal: "/studio/art/crate/0001_normal.png" }] } } });
    await stage.light("crate"); expect(stage.getState().pieces[0]!.lit).toBe(false); expect(poses["studio:crate"]!.receivesLight).toBeUndefined();
  });
  it("goes to a ZIP with its drawings and its code, and comes back as it was", async () => {
    await open("crate.glb", { id: "crate", x: 100, y: 200, height: 40 }); await stage.change("crate", { angle: 30, settings: { frames: 2 } });
    const made = await stage.zip(); if (!made.ok) throw new Error(made.error.message);
    const files = unzipSync(made.value), code = strFromU8(files["sprites.ts"]!), image = poses["studio:crate"]!;
    expect(Object.keys(files).sort()).toEqual(["README.md", "art/crate/0001.png", "art/crate/0002.png", "game.json", "history.json", "sources/crate/crate.glb", "sprites.ts", "studio.json"]);
    const sprites = new Function(ts.transpile(code.replace(/^import.*$/gm, "").replace("export const SPRITES", "const SPRITES")) + "\nreturn SPRITES;")() as Record<string, SceneSprite[]>, [sprite] = sprites.hall!;
    expect(sprite).toMatchObject({ id: "crate", baseZ: image.baseZ }); expect(sprite!.animations.main!.frames[1]).toEqual({ image: "/studio/art/crate/0002.png", rect: image.rect });
    expect(JSON.parse(strFromU8(files["game.json"]!))).toEqual({ version: 1, changes: {}, sprites: JSON.parse(JSON.stringify(sprites)) });
    const zip = openZip(made.value)!; expect(openZip(zipSync({ "a.txt": strToU8("a") }))).toBeNull();
    const before = stage.getState().pieces; stage.remove("crate");
    expect(await stage.restore(zip.session, { crate: zip.sources.crate!.map(({ name, data }) => new File([data as BlobPart], name)) })).toEqual({ ok: true, value: ["crate"] });
    expect(stage.getState().pieces).toEqual(before); expect(poses["studio:crate"]!.rect).toEqual(image.rect);
    expect(await stage.restore(zip.session, {})).toMatchObject({ ok: false, error: { code: "some-missing" } });
  });
});

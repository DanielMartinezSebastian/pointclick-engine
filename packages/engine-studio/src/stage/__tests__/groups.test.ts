import type { GameScene } from "@pointclick-engine/engine-core";
import { beforeEach, describe, expect, it } from "vitest";
import { done, failed } from "../../result";
import { MOST_STEPS, noted, type History } from "../history";
import { createStage, type Drawer, type Piece, type Stage } from "../stage";

const ROOM = { background: "/room.png", pixelArt: { frame: [448, 252], scale: [1, 1] }, ground: { minX: -10, maxX: 10, minZ: 0, maxZ: 10, y: -2.5 } } as unknown as GameScene;
const palettes: Record<string, string[]> = { hall: ["#101010", "#f0f0f0"], attic: ["#200000", "#ff8080"] };
let stage: Stage, scene: string, opened: Map<string, readonly File[]>;
beforeEach(() => {
  scene = "hall"; opened = new Map();
  const drawer: Drawer = {
    open: async (id, files) => { opened.set(id, files); return { name: files[0]!.name.split(".")[0]!, kind: "model", clips: [] }; }, close: (id) => { opened.delete(id); }, files: (id) => opened.get(id) ?? [], colours: async () => palettes[scene] ?? [], read: async () => new Uint8Array(),
    draw: async ({ height, settings }) => Array.from({ length: settings.frames }, () => ({ url: "blob:", box: { x: 0, y: 0, width: height / 2, height }, foot: { x: height / 4, y: height } })),
  };
  stage = createStage({ scene: () => ({ id: scene, scene: ROOM }), sceneById: () => ROOM, onScene: () => () => {}, pose: () => {} }, drawer);
});
const open = (id: string, where = {}) => stage.open([new File([id], `${id}.glb`)], { id, x: 100, y: 200, height: 40, ...where }), piece = (id: string) => stage.getState().pieces.find((one) => one.id === id)!, places = () => Object.fromEntries(stage.getState().pieces.map(({ name, x, y }) => [name, [x, y]]));

describe("several pieces at once", () => {
  beforeEach(async () => { await open("chair"); await open("table", { x: 140, y: 210, height: 20 }); await open("lamp", { x: 180, y: 190 }); });
  it("are grouped, moved, duplicated and undone as one", async () => {
    expect(await stage.group(["chair", "table"], "salón")).toEqual({ ok: true, value: "salón" }); await stage.move(["chair", "table"], 10, -5); expect(places()).toEqual({ chair: [110, 195], table: [150, 205], lamp: [180, 190] });
    const made = await stage.duplicateAll(["chair", "table"]); expect(made).toMatchObject({ ok: true, value: [{ name: "chair 2", group: "salón 2", x: 122 }, { name: "table 2", group: "salón 2", x: 162 }] }); expect(stage.getState().picked).toHaveLength(2);
    await stage.undo(); expect(stage.getState().pieces).toHaveLength(3); await stage.undo(); expect(places()).toMatchObject({ chair: [100, 200], table: [140, 210] }); await stage.undo(); expect(piece("chair").group).toBeUndefined();
  });
  it("a copy is made of the same model, and one of a group stays in it", async () => {
    await stage.group(["chair", "table"]); const made = await stage.duplicate("chair"); if (!made.ok) throw new Error(made.error.message); expect(opened.get(made.value.id)).toBe(opened.get("chair")); expect(made.value.group).toBe("Grupo 1");
    await stage.group(["lamp"]); expect(piece("lamp").group).toBe("Grupo 2"); expect(await stage.renameGroup("hall", "Grupo 2", "Grupo 1")).toMatchObject({ ok: false, error: { code: "name-taken" } }); await stage.renameGroup("hall", "Grupo 2", "luces"); expect(piece("lamp").group).toBe("luces");
  });
  it("all of them change or none does", async () => {
    await stage.change("table", { locked: true }); expect(await stage.move(["chair", "table"], 5, 0)).toMatchObject({ ok: false, error: { code: "locked" } }); expect(piece("chair").x).toBe(100); expect(await stage.move(["chair", "ghost"], 5, 0)).toMatchObject({ ok: false, error: { code: "no-such-piece" } });
  });
  it("are lined up by what is seen of them, and put in front or behind", async () => {
    await stage.align(["chair", "table", "lamp"], "left"); expect(stage.boxes().map(({ x }) => x)).toEqual([90, 90, 90]); await stage.align(["chair", "table"], "bottom"); expect(piece("chair").y).toBe(210); expect(await stage.align(["chair"], "top")).toMatchObject({ ok: false, error: { code: "too-few" } });
    await stage.order(["lamp"], "front"); expect(piece("lamp").depthRow).toBe(211); await stage.order(["chair", "table"], "back"); expect([piece("chair").depthRow, piece("table").depthRow].sort()).toEqual([209, 210]);
  });
  it("are copied to another room, in the same place", async () => {
    await stage.group(["chair", "table"], "salón"); stage.copy(["chair", "table"]); scene = "attic"; expect(await stage.paste()).toMatchObject({ ok: true, value: [{ scene: "attic", x: 100, group: "salón" }, { x: 140 }] }); scene = "hall"; stage.removeAll(["chair", "table"]); expect(await stage.paste()).toMatchObject({ ok: true, value: [{ scene: "hall", x: 112 }, {}] });
  });
  it("have the colours of their room, until they are taken away or others are chosen", async () => {
    const worn = (id = "chair") => { const { roomColours = false, settings } = piece(id); return [roomColours, settings.palette, settings.palette === "custom" ? settings.customPalette[0] : ""]; }; expect(worn()).toEqual([true, "custom", "#101010"]);
    await stage.wearRoom(["chair", "table"], false); expect([worn(), worn("table"), worn("lamp")]).toEqual([[false, "render", ""], [false, "render", ""], [true, "custom", "#101010"]]); await stage.change("chair", { angle: 20 }); expect(worn()[0]).toBe(false); await stage.undo(); await stage.undo(); expect(worn()).toEqual([true, "custom", "#101010"]);
    await stage.change("chair", { settings: { customPalette: ["#123456", "#abcdef"] } }); expect(worn()).toEqual([false, "custom", "#123456"]); await stage.wearRoom(["chair"]); expect(worn()[0]).toBe(true); await stage.change("chair", { x: 3 }); expect(worn()[0]).toBe(true);
    stage.copy(["chair"]); scene = "attic"; const made = await stage.paste(); if (!made.ok) throw new Error(made.error.message); expect(worn(made.value[0]!.id)).toEqual([true, "custom", "#200000"]); expect(await stage.wearRoom(["chair"])).toMatchObject({ ok: false, error: { code: "other-room" } });
  });
  it("several orders are one, and if one fails, none has been done", async () => {
    await stage.batch(async () => { await stage.move(["chair"], 1, 0); await stage.change("lamp", { angle: 90 }); return done(undefined); }); expect(piece("lamp").angle).toBe(90); await stage.undo(); expect([piece("lamp").angle, piece("chair").x]).toEqual([0, 100]);
    const before = stage.getState().pieces; expect(await stage.batch(async () => { await stage.move(["chair"], 50, 0); await stage.duplicate("lamp"); return failed("no", "No."); })).toMatchObject({ ok: false }); expect(stage.getState().pieces).toEqual(before); expect(stage.getState().histories.chair).toMatchObject({ at: 0, steps: [{ keys: [] }, { keys: ["x"] }] });
    const undo = stage.getState().undo; await stage.batch(async () => done(1)); expect(stage.getState().undo).toBe(undo);
  });
});

describe("what has been done to one piece", () => {
  beforeEach(async () => { await open("chair"); await open("lamp", { x: 180 }); });
  const steps = (id = "chair") => { const { steps, at } = stage.getState().histories[id]!; return [at, steps.map(({ keys }) => keys.join())]; };
  it("is gone back to without touching the rest", async () => {
    await stage.change("chair", { angle: 30 }); await stage.change("lamp", { angle: 60 }); await stage.change("chair", { settings: { outline: "outside" } }); expect(steps()).toEqual([2, ["", "angle", "settings.outline"]]);
    await stage.go("chair", 0); expect([piece("chair").angle, piece("lamp").angle]).toEqual([0, 60]); expect(steps()[0]).toBe(0); await stage.go("chair", 2); expect(piece("chair")).toMatchObject({ angle: 30, settings: { outline: "outside" } });
    await stage.go("chair", 1); await stage.change("chair", { height: 50 }); expect(steps()).toEqual([2, ["", "angle", "height"]]); expect(steps("lamp")).toEqual([1, ["", "angle"]]);
  });
  it("follows what is undone in the whole editor, and going back is undone too", async () => {
    await stage.change("chair", { angle: 30 }); await stage.undo(); expect(steps()).toEqual([0, ["", "angle"]]); await stage.redo(); expect(steps()[0]).toBe(1); await stage.go("chair", 0); await stage.undo(); expect([piece("chair").angle, steps()[0]]).toEqual([30, 1]);
  });
  it("what is dragged is a single step, and so is a stroke", async () => {
    for (let x = 101; x < 130; x++) await stage.change("chair", { x }); expect(steps()).toEqual([1, ["", "x"]]); for (let n = 0; n < 4; n++) await stage.paint("chair", 0, { [`${n},0`]: "#ff0000" }, "chair stroke 1"); expect(steps()).toEqual([2, ["", "x", "paint"]]);
  });
  it("gives a variant, that does not touch this one", async () => {
    await stage.change("chair", { angle: 30 }); stage.nameStep("chair", 0, "de frente"); const made = await stage.variant("chair", 0); expect(made).toMatchObject({ ok: true, value: { name: "chair 2", angle: 0 } }); expect(piece("chair").angle).toBe(30); expect(await stage.go("chair", 9)).toMatchObject({ ok: false, error: { code: "no-such-step" } });
  });
  it("comes back another day", async () => {
    await stage.change("chair", { angle: 30 }); await stage.change("chair", { settings: { shadeBands: 3 } }); stage.nameStep("chair", 1, "girada"); const saved = JSON.parse(JSON.stringify(stage.save()));
    await stage.restore(saved, { chair: [new File(["chair"], "chair.glb")], lamp: [new File(["lamp"], "lamp.glb")] }); expect(steps()).toEqual([2, ["", "angle", "settings.shadeBands"]]); await stage.go("chair", 1); expect(steps()[0]).toBe(1); expect(piece("chair").settings.shadeBands).not.toBe(3);
  });
  it("does not grow for ever, and forgets neither how it came nor what has a name", () => {
    const one = piece("chair"); let history: History = noted(undefined, one, false); history = noted(history, { ...one, x: 1 } as Piece, false); history = { ...history, steps: history.steps.map((step, i) => (i === 1 ? { ...step, name: "good" } : step)) };
    for (let x = 2; x < 300; x++) history = noted(history, { ...one, x } as Piece, false); expect(history.steps).toHaveLength(MOST_STEPS); expect(history.steps.slice(0, 2).map(({ look }) => look.x)).toEqual([100, 1]); expect(history.at).toBe(MOST_STEPS - 1);
  });
});

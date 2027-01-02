import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GameScene } from "@pointclick-engine/engine-core";
import { done } from "../../result";
import { createStage, type Stage } from "../../stage/stage";
import { MENUS, runCommand } from "../commands";
import { drawCommands, type DrawDesk } from "../drawCommands";
import { seenOn, TABLES, tableOf, tableWith } from "../tables";

describe("the working tables", () => {
  it("each one has its panels and its menus, and everything is in the last one", () => {
    const menus = MENUS.map(([id]) => id as string), all = Object.keys(tableOf("all").panels); for (const table of TABLES) { expect((table.menus ?? []).filter((id) => !menus.includes(id))).toEqual([]); expect(Object.keys(table.panels).filter((id) => !all.includes(id) && !["drawings", "colour"].includes(id))).toEqual([]); expect(table.panels).toHaveProperty("help"); }
    // The tools to paint are only where one paints.
    expect(TABLES.filter(({ menus: own }) => own?.includes("draw")).map(({ id }) => id)).toEqual(["draw"]); expect(TABLES.filter(({ panels }) => "pixels" in panels).map(({ id }) => id)).toEqual(["draw", "all"]);
  });
  it("a panel is looked for here first, and then where it is", () => { expect(tableWith("room", "light")).toBe("light"); expect(tableWith("story", "scene")).toBe("story"); expect(tableWith("asset", "scene")).toBe("draw"); expect(tableWith("asset", "all")).toBe("all"); expect(tableWith("nothing", "scene")).toBeNull(); });
  it("the room is seen as each work needs it, and as it was left on coming back", () => {
    const now = { room: false, space: null, thing: null }; expect(seenOn("light", now, undefined)).toEqual({ room: true, space: null, thing: null }); expect(seenOn("try", { room: true, space: "free", thing: "a" }, undefined)).toEqual(now);
    expect(seenOn("scene", { room: false, space: null, thing: "a" }, { room: true, space: "free", thing: null })).toEqual({ room: true, space: "free", thing: "a" });
    // What has just been asked for stays.
    expect(seenOn("scene", { room: true, space: "free", thing: "a" }, undefined, true)).toEqual({ room: true, space: "free", thing: "a" }); expect(seenOn("draw", { room: true, space: "free", thing: "a" }, undefined, true)).toEqual({ room: true, space: null, thing: "a" });
  });
});

const ROOM = { background: "/room.png", pixelArt: { frame: [448, 252], scale: [1, 1] }, ground: { minX: -10, maxX: 10, minZ: 0, maxZ: 10, y: -2.5 } } as unknown as GameScene;
let stage: Stage, desk: DrawDesk, open: ReturnType<typeof vi.fn>, frame: number;
beforeEach(() => {
  frame = 0; open = vi.fn(); stage = createStage({ scene: () => ({ id: "hall", scene: ROOM }), sceneById: () => ROOM, onScene: () => () => {}, pose: () => {} }, { open: async (_, files) => ({ name: files[0]?.name ?? "crate", kind: "picture", clips: [] }), draw: async () => [], blank: async (width, height, name) => new File([`${width}x${height}`], `${name}.png`), colours: async () => [], files: () => [], read: async () => new Uint8Array(), close: () => {} });
  desk = { t: (word) => word, stage, sceneId: "hall", get frame() { return frame; }, now: "scene", setFrame: (next) => { frame = next; }, open: open as unknown as DrawDesk["open"], openLayer: async () => { await stage.open([], { id: "barrel" }); return done(stage.getState().pieces.at(-1)); } };
});
const run = (id: string, args?: Record<string, unknown>) => runCommand(drawCommands(desk), id, args), only = () => stage.getState().pieces[0]!;
describe("the drawing table", () => {
  it("a new sprite is empty and of the size that is asked for, and is laid on it", async () => {
    expect(await run("draw.new", { name: "Gato", width: 24, height: 32 })).toMatchObject({ ok: true }); expect(only()).toMatchObject({ name: "Gato", paper: [24, 32], height: 32, kind: "picture" }); expect(open).toHaveBeenCalledWith("draw"); expect(await run("draw.new", { width: 0 })).toMatchObject({ ok: false, error: { code: "bad-value" } }); expect(await run("draw.new", { width: 5000 })).toMatchObject({ ok: false });
    // It is as big as it is painted.
    expect(await stage.change(only().id, { height: 50 })).toMatchObject({ ok: false, error: { code: "painted-size" } }); expect(await stage.change(only().id, { x: 5 })).toMatchObject({ ok: true }); await run("draw.paper", { id: only().id, width: 40, height: 40 }); expect(only().paper).toEqual([40, 40]); await stage.undo(); await stage.undo(); await stage.undo(); expect(stage.getState().pieces).toEqual([]);
  });
  it("its frames are empty or repeated, and gone through one by one", async () => {
    await run("draw.new", { width: 16, height: 16 }); const { id } = only(); await stage.paint(id, 0, { "0,-1": "#ff0000" }); expect(await run("frames.next")).toMatchObject({ ok: false, error: { code: "not-now" } }); expect(await run("frames.empty")).toMatchObject({ ok: true }); expect(frame).toBe(1); expect(Object.values(only().timeline!)[0]).toHaveLength(2); const frames = Object.values(only().paint![0]!.pixels)[0]!; expect(Object.keys(frames)).toHaveLength(1);
    await run("frames.next"); expect(frame).toBe(0); await run("frames.previous"); expect(frame).toBe(1);
  });
  it("what is in the room is laid on it, by its name or by its path, and nothing else", async () => {
    expect(await run("draw.open")).toMatchObject({ ok: false, error: { code: "not-now" } }); expect(await run("draw.open", { path: "scenes/hall/sprites/barrel" })).toMatchObject({ ok: true, value: { id: "barrel" } }); expect(stage.getState().selected).toBe("barrel"); expect(await run("draw.open", { id: "nobody" })).toMatchObject({ ok: false, error: { code: "no-such-piece" } }); expect(await run("draw.back")).toMatchObject({ ok: false });
  });
});

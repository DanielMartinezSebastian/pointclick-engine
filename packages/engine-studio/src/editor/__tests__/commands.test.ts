import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GameScene } from "@pointclick-engine/engine-core";
import { DEFAULT_OVERRIDES, type StudioGame } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { done } from "../../result";
import { easelOf } from "../../stage/easelOf";
import { createStage, type Stage } from "../../stage/stage";
import { EN, inLanguage } from "../../panels/words";
import { commandsOf, MENUS, pressed, runCommand, type Desk } from "../commands";
import type { WorkView } from "../view";

const ROOM = { background: "/room.png", pixelArt: { frame: [448, 252], scale: [1, 1] }, ground: { minX: -10, maxX: 10, minZ: 0, maxZ: 10, y: -2.5 } } as unknown as GameScene;
let easel: ReturnType<typeof easelOf>, stage: Stage, view: WorkView, game: StudioGame, desk: () => Desk, picked: number, language: string, shownPanel: boolean;
beforeEach(() => {
  picked = 0; language = "es"; shownPanel = false; view = { zoom: 0, grid: false, hands: true, path: "", frame: 0, room: false, thing: null, aim: null, space: null, grip: "move", snap: false, unseen: [], story: null, dialogue: null, item: null };
  stage = createStage({ scene: () => ({ id: "hall", scene: ROOM }), sceneById: () => ROOM, onScene: () => () => {}, pose: () => {} }, { open: async () => ({ name: "crate", kind: "model", clips: [] }), draw: async () => [{ url: "blob:1", box: { x: 0, y: 0, width: 4, height: 4 }, foot: { x: 2, y: 4 } }], colours: async () => [], files: () => [], read: async () => new Uint8Array(), close: () => {} });
  easel = easelOf(stage); game = { name: "Test", rooms: [{ id: "hall", label: "The hall" }, { id: "attic", label: "The attic" }], moments: [{ id: "start", label: "The start" }], items: [{ id: "key", label: "Key" }], held: () => [], where: () => null, go: vi.fn(), begin: vi.fn(), give: vi.fn(), report: (save) => `report ${save}` };
  desk = () => ({ t: inLanguage(language), locale: language, bring: async () => null, stage, easel, give: () => {}, sceneId: "hall", view, setView: (patch) => { view = { ...view, ...patch }; }, overrides: DEFAULT_OVERRIDES, setOverrides: () => {}, game, zooms: [6, 8], panels: [{ id: "debug", title: "Debug", seen: shownPanel }], showPanel: (_, on) => { shownPanel = on; }, showSides: () => {}, bare: false, written: null, openLayer: async () => done(undefined), pick: () => { picked++; }, fetch: async () => done("fetched"), download: async () => done(undefined), copy: async (text) => done(text), leave: () => {}, saved: { opening: false, project: true, dirty: true, recovered: false }, saveWork: async (force) => done(force), discardWork: async () => done(undefined) });
});
const run = (id: string, args?: Record<string, unknown>) => runCommand(commandsOf(desk()), id, args);

describe("the orders of the editor", () => {
  it("each has a name of its own, a menu and an English word", async () => {
    await stage.open([], { id: "crate" }); const every = commandsOf(desk()), list = every.filter(({ silent }) => !silent), ids = every.map(({ id }) => id); expect(new Set(ids).size).toBe(ids.length);
    const menus = MENUS.map(([id]) => id); expect(list.every(({ menu }) => menus.includes(menu))).toBe(true); expect(MENUS.every(([, name]) => name in EN)).toBe(true);
    // Whatever changes with the language is in the dictionary; the names of the game are the game's.
    const own = new Set([...game.rooms, ...game.moments!, ...game.items].map(({ label }) => label)), spanish = list.map(({ label }) => label); language = "en"; const english = commandsOf(desk()).filter(({ silent }) => !silent).map(({ label }) => label);
    expect(spanish.filter((label, i) => label === english[i] && !own.has(label) && !/^(×|PICO-8|Game Boy|Commodore 64|Debug|Asset)/.test(label))).toEqual([]);
  });
  it("two orders do not share their keys", () => { for (const near of [true, "room", undefined]) { const keys = commandsOf(desk()).filter((command) => command.near === near).flatMap((command) => command.keys ?? []); expect(keys.length).toBeGreaterThan(3); expect(new Set(keys).size).toBe(keys.length); } });
  it("says why something cannot be done, and what there is", async () => {
    expect(await run("edit.duplicate")).toMatchObject({ ok: false, error: { code: "not-now", message: "Elige antes una pieza." } }); expect(await run("edit.undo")).toMatchObject({ ok: false, error: { code: "not-now" } });
    expect(await run("edit.fly")).toMatchObject({ ok: false, error: { code: "no-such-command", hint: expect.stringContaining("edit.undo") } });
  });
  it("works on the piece that is selected, or on the one that is told", async () => {
    await stage.open([], { id: "crate" }); expect(await run("edit.duplicate")).toMatchObject({ ok: true }); expect(stage.getState().pieces).toHaveLength(2); const [, copy] = stage.getState().pieces; expect(copy!.name).toBe("crate 2"); expect(stage.getState().selected).toBe(copy!.id);
    await run("assets.hidden", { id: "crate" }); expect(stage.getState().pieces.map(({ hidden }) => hidden)).toEqual([true, false]); await run("assets.hidden", { id: "crate", on: true }); expect(stage.getState().pieces[0]!.hidden).toBe(true);
    await run("edit.select", { id: null }); expect(stage.getState().selected).toBeNull(); expect(await run("edit.remove", { id: "crate" })).toMatchObject({ ok: true }); expect(await run("edit.remove", { id: "crate" })).toMatchObject({ ok: false, error: { code: "no-such-piece" } });
    await run("edit.undo"); expect(stage.getState().pieces).toHaveLength(2);
  });
  it("the game gives its rooms, its moments and its items", async () => {
    await run("game.room.attic", { at: [10, 20] }); expect(game.go).toHaveBeenCalledWith("attic", [10, 20]); await run("game.moment.start"); expect(game.begin).toHaveBeenCalledWith("start"); await run("game.item.key"); expect(game.give).toHaveBeenCalledWith("key");
    expect(commandsOf(desk()).find(({ id }) => id === "game.room.hall")!.on).toBe(true); expect(await run("file.report-save")).toEqual({ ok: true, value: "report true" });
  });
  it("the view is changed, and importing asks for a file or for an address", async () => {
    await run("view.grid"); expect(view.grid).toBe(true); await run("view.grid", { on: true }); expect(view.grid).toBe(true); await run("view.zoom", { pixels: 8 }); expect(view.zoom).toBe(8); expect(await run("view.zoom", { pixels: 1.5 })).toMatchObject({ ok: false, error: { code: "bad-value" } });
    await run("windows.debug"); expect(shownPanel).toBe(true); await run("windows.debug"); expect(shownPanel).toBe(false); await run("windows.debug", { on: false }); expect(shownPanel).toBe(false);
    await run("file.import"); expect(picked).toBe(1); expect(await run("file.import", { url: "/a.glb" })).toEqual({ ok: true, value: "fetched" }); expect(picked).toBe(1);
  });
  it("knows the keys", () => {
    const key = (key: string, more = {}) => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...more });
    expect(pressed("Ctrl+Z", key("z", { ctrlKey: true }))).toBe(true); expect(pressed("Ctrl+Z", key("z", { metaKey: true }))).toBe(true); expect(pressed("Ctrl+Z", key("Z", { ctrlKey: true, shiftKey: true }))).toBe(false); expect(pressed("Delete", key("Delete"))).toBe(true); expect(pressed("Shift+G", key("G", { shiftKey: true }))).toBe(true);
  });
});

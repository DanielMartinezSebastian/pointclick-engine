import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strToU8, zipSync } from "three/examples/jsm/libs/fflate.module.js";
import type { GameScene } from "@pointclick-engine/engine-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Draft, Drafts } from "../../editor/drafts";
import { createKeeper, type Keeper } from "../../editor/keeper";
import { createStage, type Drawer, type Stage } from "../../stage/stage";
import { BASE, createProjectRoutes, HASH } from "../index";

const ROOM = { background: "/room.png", pixelArt: { frame: [448, 252], scale: [1, 1] }, ground: { minX: -10, maxX: 10, minZ: 0, maxZ: 10, y: -2.5 } } as unknown as GameScene;
let dir: string, routes: ReturnType<typeof createProjectRoutes>, kept: Map<string, Draft>, close: (() => void)[];
beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "studio-")); routes = createProjectRoutes({ work: path.join(dir, "work"), game: path.join(dir, "public"), url: "/assets/studio/test" }); kept = new Map(); close = []; });
afterEach(() => { close.forEach((one) => one()); rmSync(dir, { recursive: true, force: true }); });

function stageNow(): Stage {
  const opened = new Map<string, readonly File[]>(), drawer: Drawer = { open: async (id, files) => { opened.set(id, files); return { name: "crate", kind: "model", clips: [] }; }, close: (id) => { opened.delete(id); }, files: (id) => opened.get(id) ?? [], colours: async () => [], read: async (url) => strToU8(url), draw: async ({ id, height, settings }) => Array.from({ length: settings.frames }, (_, i) => ({ url: `${id} ${i}`, box: { x: 0, y: 0, width: 10, height }, foot: { x: 5, y: height } })) };
  return createStage({ scene: () => ({ id: "hall", scene: ROOM }), sceneById: () => ROOM, onScene: () => () => {}, pose: () => {}, content: { written: () => ({ scenes: { hall: { id: "hall", ground: ROOM.ground, background: "/room.png" } }, items: {}, dialogues: {}, texts: { es: { hi: "hola" } } }), show: () => {} } }, drawer);
}
const drafts: Drafts = { read: async (key) => kept.get(key) ?? null, write: async (key, draft) => { kept.set(key, draft); }, drop: async (key) => { kept.delete(key); } };
/** The editor, opened on that project. */
async function editor(url: string | undefined = "/api"): Promise<{ stage: Stage; keeper: Keeper }> {
  const stage = stageNow(), keeper = createKeeper({ stage, key: "game", drafts, ask: (_, init) => (init?.method === "PUT" ? routes.PUT(new Request("http://localhost/api", init)) : routes.GET()) }); close.push(() => keeper.dispose()); await keeper.open(url); return { stage, keeper };
}
const crate = (stage: Stage, id = "crate") => stage.open([new File(["a model"], "crate.glb")], { id, x: 100, y: 200, height: 40 }), json = (...at: string[]) => JSON.parse(readFileSync(path.join(dir, ...at), "utf8"));

describe("saving in the files of the project", () => {
  it("the game has its places and its pictures, and whoever comes back goes on with everything", async () => {
    const { stage, keeper } = await editor(); expect(keeper.getState()).toMatchObject({ project: true, dirty: false, opening: false }); await crate(stage); await stage.change("crate", { angle: 30, settings: { frames: 2 } }); await stage.group(["crate"], "cosas"); stage.edit("texts/es/hi", "buenas"); expect(keeper.getState().dirty).toBe(true);
    expect(await keeper.save()).toMatchObject({ ok: true, value: { pieces: 1, changes: 1 } }); expect(keeper.getState().dirty).toBe(false);
    expect(json("public", "game.json")).toMatchObject({ version: 1, changes: { "texts/es/hi": "buenas" }, sprites: { hall: [{ id: "crate", animations: { main: { frames: [{ image: "/assets/studio/test/art/crate/0001.png" }, {}] } } }] } }); expect(readFileSync(path.join(dir, "public/art/crate/0002.png"), "utf8")).toBe("crate 1"); expect(readFileSync(path.join(dir, "work/sources/crate/crate.glb"), "utf8")).toBe("a model");
    const again = await editor(); expect(again.stage.getState()).toMatchObject({ pieces: [{ id: "crate", angle: 30, group: "cosas" }], edits: { "texts/es/hi": "buenas" }, undo: false }); expect(again.stage.getState().histories.crate!.steps).toHaveLength(2); expect(again.keeper.getState()).toMatchObject({ dirty: false, recovered: false });
    // What is taken away is taken away there too.
    again.stage.remove("crate"); again.stage.edit("texts/es/hi", undefined); expect((await again.keeper.save()).ok).toBe(true); expect(json("public", "game.json")).toEqual({ version: 1, changes: {}, sprites: {} }); expect(existsSync(path.join(dir, "public/art"))).toBe(false); expect(existsSync(path.join(dir, "work/sources/crate"))).toBe(false);
  });
  it("what somebody else saved is not lost", async () => {
    const one = await editor(), other = await editor(); await crate(one.stage, "mine"); await crate(other.stage, "theirs"); expect((await other.keeper.save()).ok).toBe(true); expect(await one.keeper.save()).toMatchObject({ ok: false, error: { code: "conflict" } }); expect(json("work", "studio.json").pieces[0].id).toBe("theirs");
    await one.keeper.discard(); expect(one.stage.getState().pieces.map(({ id }) => id)).toEqual(["theirs"]); await one.stage.undo(); expect(one.stage.getState().pieces.map(({ id }) => id)).toEqual(["mine"]); expect(await one.keeper.save(true)).toMatchObject({ ok: true }); expect(json("work", "studio.json").pieces[0].id).toBe("mine");
  });
  it("what was not saved is still there on coming back, until it is saved", async () => {
    const { stage, keeper } = await editor(); await crate(stage); await keeper.flush(); expect(kept.size).toBe(1); const back = await editor(); expect(back.stage.getState().pieces).toHaveLength(1); expect(back.keeper.getState()).toMatchObject({ dirty: true, recovered: true }); expect((await back.keeper.save()).ok).toBe(true); expect(kept.size).toBe(0);
  });
  it("without a project, it is only kept in the browser", async () => { const { stage, keeper } = await editor(""); await crate(stage); await keeper.flush(); expect(kept.size).toBe(1); expect(await keeper.save()).toMatchObject({ ok: false, error: { code: "no-project" } }); });
  it("a piece whose files are not here is not lost by saving", async () => {
    const { stage, keeper } = await editor(); await crate(stage); await keeper.save(); rmSync(path.join(dir, "work/sources"), { recursive: true }); const other = await editor(); expect(other.stage.getState().pieces).toEqual([]); expect(await other.keeper.save()).toMatchObject({ ok: false, error: { code: "some-missing", message: expect.stringContaining("crate") } }); expect(json("work", "studio.json").pieces).toHaveLength(1);
  });
  it("writes nowhere else, and only what is a ZIP of the studio", async () => {
    const good = { "studio.json": strToU8('{"version":1,"pieces":[]}'), "game.json": strToU8('{"version":1,"changes":{},"sprites":{}}') }, put = (body: Uint8Array, headers: Record<string, string> = { [BASE]: "*" }) => routes.PUT(new Request("http://localhost/api", { method: "PUT", headers, body: body as BodyInit }));
    for (const bad of ["art/../../0001.png", "art/a/evil.js", "art/a/b/0001.png", "sources/../x", "sources/a/..", "sources/C:/x"]) expect((await put(zipSync({ ...good, [bad]: strToU8("x") }))).status, bad).toBe(400);
    expect((await put(zipSync(good), {})).status).toBe(400); expect((await put(strToU8("nothing"))).status).toBe(400); expect((await put(zipSync({ "studio.json": good["studio.json"] }))).status).toBe(400); expect(existsSync(path.join(dir, "work"))).toBe(false); expect(existsSync(path.join(dir, "public"))).toBe(false);
    const made = await put(zipSync(good)); expect(made.status).toBe(200); expect((await routes.GET()).headers.get(HASH)).toBe(made.headers.get(HASH)); writeFileSync(path.join(dir, "public/game.json"), "{}"); expect((await put(zipSync(good), { [BASE]: made.headers.get(HASH)! })).status).toBe(409);
  });
});

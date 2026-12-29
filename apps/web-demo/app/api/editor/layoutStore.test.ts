import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { LAYOUT_SCENE_IDS } from "../../../adventure-content/scene-layouts";
import { formatLayout } from "../../../editor-model/formatLayout";
import type { SceneDoc } from "../../../editor-model/sceneDoc";
import { hashOf, listAssets, readGame, readLayout, writeGame, writeLayout, type GameSettings } from "./layoutStore";

const source = path.join(__dirname, "../../../adventure-content/layout");
let dir: string;
const dev = () => ({ dir, env: "development" });
const roomText = () => readFileSync(path.join(dir, "adv-room.json"), "utf8");

beforeEach(() => {
  // A copy: the tests never touch the JSON files of the repo.
  dir = mkdtempSync(path.join(tmpdir(), "layout-"));
  for (const id of LAYOUT_SCENE_IDS) copyFileSync(path.join(source, `${id}.json`), path.join(dir, `${id}.json`));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("saving the layout JSON", () => {
  it("reads the document and its hash", async () => {
    const result = await readLayout("adv-room", dev());
    expect(result.status).toBe(200);
    if (result.status !== 200) return;
    expect(result.body.doc.id).toBe("adv-room");
    expect(result.body.hash).toBe(hashOf(roomText()));
  });

  it("a valid document is written in the editor's format", async () => {
    const read = await readLayout("adv-room", dev());
    if (read.status !== 200) throw new Error("lectura");
    const doc: SceneDoc = structuredClone(read.body.doc);
    doc.lighting!.lights![0].position = [1, 2, 3];
    const result = await writeLayout("adv-room", { doc, baseHash: read.body.hash }, dev());
    expect(result.status).toBe(200);
    expect(roomText()).toBe(formatLayout(doc));
    expect(result.status === 200 && result.body.hash).toBe(hashOf(roomText()));
  });

  it("an invalid one is not written: broken content, or logic left without its entity", async () => {
    const before = roomText();
    const doc = JSON.parse(before) as SceneDoc;
    doc.transitions![0].targetSceneId = "no-existe";
    const broken = await writeLayout("adv-room", { doc }, dev());
    expect(broken.status).toBe(422);
    const renamed = JSON.parse(before) as SceneDoc;
    renamed.hotspots![0].id = "pc";
    const orphan = await writeLayout("adv-room", { doc: renamed }, dev());
    expect(orphan.status).toBe(422);
    expect(JSON.stringify(orphan.body)).toContain("layout-orphan-logic");
    expect((await writeLayout("adv-room", { doc: { id: "adv-town" } }, dev())).status).toBe(400);
    expect(roomText()).toBe(before);
  });

  it("a change on disk since it was read is a conflict", async () => {
    const read = await readLayout("adv-room", dev());
    if (read.status !== 200) throw new Error("lectura");
    writeFileSync(path.join(dir, "adv-room.json"), roomText().replace("scene.adv-room", "scene.adv-room "));
    const result = await writeLayout("adv-room", { doc: read.body.doc, baseHash: read.body.hash }, dev());
    expect(result.status).toBe(409);
  });

  it("it does not exist outside development", async () => {
    for (const env of ["production", "test", undefined]) {
      expect((await readLayout("adv-room", { dir, env })).status).toBe(404);
      expect((await writeLayout("adv-room", { doc: { id: "adv-room" } }, { dir, env })).status).toBe(404);
    }
  });

  it("it only writes inside the folder, and only known scenes", async () => {
    for (const id of ["../scenes", "..%2Fscenes", "/etc/passwd", "adv-room/../../x", "C:\\x", "nueva"]) {
      expect((await readLayout(id, dev())).status).toBe(404);
      expect((await writeLayout(id, { doc: { id } }, dev())).status).toBe(404);
    }
  });
});

describe("saving the settings of the adventure (flashlight and surface)", () => {
  beforeEach(() => copyFileSync(path.join(source, "game.json"), path.join(dir, "game.json")));
  it("reads, saves a valid one and rejects one out of range", async () => {
    const read = await readGame(dev());
    expect(read.status).toBe(200);
    const { doc, hash } = read.body as { doc: GameSettings; hash: string };
    const ok = await writeGame({ doc: { ...doc, playerLight: { ...doc.playerLight, intensity: 2 } }, baseHash: hash }, dev());
    expect(ok.status).toBe(200);
    const bad = await writeGame({ doc: { ...doc, characterSurface: { ...doc.characterSurface, normalStrength: 9 } } }, dev());
    expect(bad.status).toBe(422);
    expect((await readGame({ dir, env: "production" })).status).toBe(404);
  });
});

describe("assets for the editor", () => {
  it("lists the images of public/assets in development, and nothing elsewhere", async () => {
    const result = await listAssets({ env: "development" });
    const assets = (result.body as { assets: string[] }).assets;
    expect(assets).toContain("/assets/adventure/background/bg-room.jpg");
    expect(assets.every((a) => a.startsWith("/assets/") && /\.(png|jpe?g|webp|gif)$/i.test(a))).toBe(true);
    expect((await listAssets({ env: "production" })).status).toBe(404);
  });
});

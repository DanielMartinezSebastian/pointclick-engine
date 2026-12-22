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
  // Una copia: las pruebas nunca tocan los JSON del repo.
  dir = mkdtempSync(path.join(tmpdir(), "layout-"));
  for (const id of LAYOUT_SCENE_IDS) copyFileSync(path.join(source, `${id}.json`), path.join(dir, `${id}.json`));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("guardar el JSON de colocación (21.04)", () => {
  it("lee el documento y su hash", async () => {
    const result = await readLayout("adv-room", dev());
    expect(result.status).toBe(200);
    if (result.status !== 200) return;
    expect(result.body.doc.id).toBe("adv-room");
    expect(result.body.hash).toBe(hashOf(roomText()));
  });

  it("un documento válido se escribe con el formato del editor", async () => {
    const read = await readLayout("adv-room", dev());
    if (read.status !== 200) throw new Error("lectura");
    const doc: SceneDoc = structuredClone(read.body.doc);
    doc.lighting!.lights![0].position = [1, 2, 3];
    const result = await writeLayout("adv-room", { doc, baseHash: read.body.hash }, dev());
    expect(result.status).toBe(200);
    expect(roomText()).toBe(formatLayout(doc));
    expect(result.status === 200 && result.body.hash).toBe(hashOf(roomText()));
  });

  it("uno inválido no se escribe: contenido roto o lógica que se queda sin entidad", async () => {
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

  it("un cambio en disco desde la lectura es un conflicto", async () => {
    const read = await readLayout("adv-room", dev());
    if (read.status !== 200) throw new Error("lectura");
    writeFileSync(path.join(dir, "adv-room.json"), roomText().replace("scene.adv-room", "scene.adv-room "));
    const result = await writeLayout("adv-room", { doc: read.body.doc, baseHash: read.body.hash }, dev());
    expect(result.status).toBe(409);
  });

  it("fuera de desarrollo no existe", async () => {
    for (const env of ["production", "test", undefined]) {
      expect((await readLayout("adv-room", { dir, env })).status).toBe(404);
      expect((await writeLayout("adv-room", { doc: { id: "adv-room" } }, { dir, env })).status).toBe(404);
    }
  });

  it("solo escribe dentro de la carpeta, y solo escenas conocidas", async () => {
    for (const id of ["../scenes", "..%2Fscenes", "/etc/passwd", "adv-room/../../x", "C:\\x", "nueva"]) {
      expect((await readLayout(id, dev())).status).toBe(404);
      expect((await writeLayout(id, { doc: { id } }, dev())).status).toBe(404);
    }
  });
});

describe("guardar los ajustes de la aventura (linterna y superficie)", () => {
  beforeEach(() => copyFileSync(path.join(source, "game.json"), path.join(dir, "game.json")));
  it("lee, guarda uno válido y rechaza uno fuera de rango", async () => {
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

describe("recursos para el editor", () => {
  it("lista las imágenes de public/assets en desarrollo y nada fuera", async () => {
    const result = await listAssets({ env: "development" });
    const assets = (result.body as { assets: string[] }).assets;
    expect(assets).toContain("/assets/adventure/background/bg-room.jpg");
    expect(assets.every((a) => a.startsWith("/assets/") && /\.(png|jpe?g|webp|gif)$/i.test(a))).toBe(true);
    expect((await listAssets({ env: "production" })).status).toBe(404);
  });
});

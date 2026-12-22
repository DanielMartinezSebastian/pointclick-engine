import { describe, expect, it } from "vitest";
import { validateContent } from "@pointclick-engine/engine-core";
import { ADVENTURE_CONTENT } from ".";
import { ADVENTURE_LAYOUT_LOGIC } from "./scenes";
import { LAYOUT_SCENE_IDS, loadLayout } from "./scene-layouts";
import { validateLayout } from "../editor-model/sceneDoc";
import { formatLayout } from "../editor-model/formatLayout";
import { readFileSync } from "node:fs";

describe("JSON de colocación (21.03)", () => {
  it("cada escena migrada tiene su lógica, y toda la lógica está en su JSON", () => {
    expect(ADVENTURE_LAYOUT_LOGIC.map((l) => l.id).sort()).toEqual([...LAYOUT_SCENE_IDS].sort());
    for (const logic of ADVENTURE_LAYOUT_LOGIC) expect(validateLayout(logic, loadLayout(logic.id))).toEqual([]);
  });

  it("un id cambiado en el JSON avisa de la lógica que se quedaría sin entidad", () => {
    const logic = ADVENTURE_LAYOUT_LOGIC.find((l) => l.id === "adv-room")!;
    const doc = structuredClone(loadLayout("adv-room"));
    doc.hotspots = doc.hotspots!.map((h) => (h.id === "computer" ? { ...h, id: "pc" } : h));
    expect(validateLayout(logic, doc)).toEqual([expect.objectContaining({ code: "layout-orphan-logic", sceneId: "adv-room" })]);
  });

  it("los archivos están con el formato del editor (lo que escribirá al guardar)", () => {
    for (const id of LAYOUT_SCENE_IDS) {
      const text = readFileSync(new URL(`./layout/${id}.json`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
      expect(text).toBe(formatLayout(loadLayout(id)));
    }
  });

  it("el contenido sigue sin errores de validación", () => {
    expect(validateContent(ADVENTURE_CONTENT).filter((i) => i.severity === "error")).toEqual([]);
  });
});

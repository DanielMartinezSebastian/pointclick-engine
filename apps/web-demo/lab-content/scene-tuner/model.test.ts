import { describe, expect, it } from "vitest";
import { adventureScenes } from "../../adventure-content/scenes";
import { standOn } from "../../adventure-content/layout";
import { buildScene, exportJSON, exportTypeScript, floorRow, initialDraft, newLight, parseLighting, pixelToWorld, rowToZ, worldToPixel } from "./model";

describe("afinador de escenas", () => {
  it("proyecta con la misma cámara que el contenido y revierte el arrastre con seguimiento", () => {
    const world = standOn(440, 500, 830); world[1] -= .95;
    const p = worldToPixel(world);
    expect(p[0]).toBeCloseTo(440, 0); expect(p[1]).toBeCloseTo(500, 0);
    const offset: [number, number] = [1.2, -.3];
    const restored = pixelToWorld(worldToPixel(world, offset), world[2], offset);
    restored.forEach((v, i) => expect(v).toBeCloseTo(world[i]));
    expect(rowToZ(floorRow(world[2]))).toBe(world[2]);
  });
  it("clona los datos reales sin guiones ni mutaciones del contenido", () => {
    for (const source of adventureScenes) {
      const before = structuredClone(source), draft = initialDraft(source), scene = buildScene(source, draft);
      expect(scene.background).toBe(source.background); expect(scene.depthScale).toEqual(source.depthScale);
      expect(scene.overlays).toEqual(source.overlays); expect(scene.walls).toEqual(source.walls);
      expect(scene.onEnter).toBeUndefined(); expect(scene.transitions).toEqual([]);
      scene.ground.minX = -999; expect(source).toEqual(before);
    }
  });
  it("elige nombres únicos, redondea una vez y conserva el intercambio", () => {
    const light = newLight([]), duplicate = newLight([light]);
    expect(duplicate.id).not.toBe(light.id);
    const lighting = { ambient: { color: "#fff", intensity: .1 }, lights: [{ ...light, position: [1.23456, 2.34567, 3.45678] as [number, number, number] }] };
    const text = exportJSON(lighting);
    expect(parseLighting(text).lights![0].position).toEqual([1.23, 2.35, 3.46]);
    expect(exportJSON(parseLighting(text))).toBe(text);
    expect(exportTypeScript(lighting)).toContain("// Fondo:");
    expect(lighting.lights[0].position[0]).toBe(1.23456);
  });
  it("rechaza datos malformados y parámetros fuera de rango", () => {
    for (const value of ["null", "{}", "no", '{"ambient":{"color":"bad","intensity":1}}']) expect(() => parseLighting(value)).toThrow();
    const light = newLight([]), ambient = { color: "#ffffff", intensity: .1 };
    for (const lights of [[light, light], [{ ...light, radius: 0 }], [{ ...light, kind: "area", size: [0, 2] }], [{ ...light, profileParams: { speed: 0 } }]]) expect(() => parseLighting(JSON.stringify({ ambient, lights }))).toThrow();
  });
});

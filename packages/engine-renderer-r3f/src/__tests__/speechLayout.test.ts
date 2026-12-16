import { describe, expect, it } from "vitest";

import { greedyWrap, layoutSpeechText } from "../speech/speechLayout";

// Fuente monoespaciada de prueba: cada caracter mide 0.5 em.
const mono = (s: string) => s.length * 0.5;

describe("maquetacion del bocadillo", () => {
  it("un texto corto queda en una linea con su ancho real", () => {
    const layout = layoutSpeechText("Hola", mono, { maxWidthEm: 14 });
    expect(layout).toEqual({ lines: ["Hola"], widthEm: 2 });
  });

  it("equilibra las lineas: sin una palabra sola al final", () => {
    // Voraz con 14 em (28 caracteres): "Bajo la almohada hay un punto" + "y" — viuda.
    const text = "Bajo la almohada hay un punto y";
    expect(greedyWrap(text, 14, mono)).toEqual(["Bajo la almohada hay un", "punto y"]);
    const { lines } = layoutSpeechText(text, mono, { maxWidthEm: 14 });
    expect(lines).toHaveLength(2);
    const lengths = lines.map((l) => l.length);
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThanOrEqual(8);
  });

  it("no hace mas lineas que el reparto voraz", () => {
    const text = "Bajo la almohada hay un punto y coma de piedra. El que falta en la linea 42, seguro. Me lo quedo.";
    const greedy = greedyWrap(text, 14, mono);
    const { lines, widthEm } = layoutSpeechText(text, mono, { maxWidthEm: 14 });
    expect(lines.length).toBe(greedy.length);
    expect(widthEm).toBeLessThanOrEqual(14);
    expect(lines.join(" ")).toBe(text);
  });

  it("respeta los saltos de linea del texto", () => {
    const { lines } = layoutSpeechText("Uno.\nDos.", mono, { maxWidthEm: 14 });
    expect(lines).toEqual(["Uno.", "Dos."]);
  });

  it("con muchas lineas usa el ancho amplio", () => {
    const text = Array.from({ length: 40 }, () => "palabra").join(" ");
    const narrow = layoutSpeechText(text, mono, { maxWidthEm: 8 });
    const wide = layoutSpeechText(text, mono, { maxWidthEm: 8, wideWidthEm: 16, wideAfterLines: 5 });
    expect(wide.lines.length).toBeLessThan(narrow.lines.length);
    expect(wide.widthEm).toBeLessThanOrEqual(16);
  });

  it("parte una palabra mas ancha que la linea", () => {
    const { lines, widthEm } = layoutSpeechText("a".repeat(40), mono, { maxWidthEm: 5 });
    expect(lines.every((l) => mono(l) <= 5)).toBe(true);
    expect(lines.join("")).toBe("a".repeat(40));
    expect(widthEm).toBeLessThanOrEqual(5);
  });
});

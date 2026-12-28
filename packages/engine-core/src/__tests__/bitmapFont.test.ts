import { expect, it } from "vitest";
import { fitBitmapText, layoutBitmapText, outlineBitmap, plotBitmapText, wrapBitmapText } from "../advanced";
import { type BitmapFont } from "../index";

/** Cada letra, un punto con su borde; avanza 3, y el espacio 2. */
const DOT = [0, 1 << 14, 0], FONT: BitmapFont = { lineHeight: 4, margin: 1, edgesFirst: true, glyph: (c) => (c === " " ? { advance: 2, ink: [] } : { advance: 3, ink: DOT, edge: outlineBitmap(DOT) }) };

it("parte por los espacios, sin cortar palabras ni estrenar línea con un espacio", () => {
  expect(wrapBitmapText(FONT, "aa bb cc", 14)).toEqual(["aa bb", "cc"]);
  expect(wrapBitmapText(FONT, "aa bb cc", 13)).toEqual(["aa", "bb", "cc"]);
  expect(wrapBitmapText(FONT, "aaaaaa b", 6)).toEqual(["aaaaaa", "b"]);
  expect(wrapBitmapText(FONT, "aa    ", 6)).toEqual(["aa"]);
  expect(fitBitmapText(FONT, "aaaa", 10)).toBe("aaa");
});

it("mide con el borde y pinta cada píxel en su sitio, los bordes primero", () => {
  const layout = layoutBitmapText(FONT, "aa b", { max: 8 }), order: string[] = [], ink: number[][] = [];
  expect(layout).toEqual({ lines: ["aa", "b"], textWidth: 6, width: 8, height: 10 });
  plotBitmapText(FONT, layout, "center", (x, y, kind) => { order.push(kind); if (kind === "ink") ink.push([x, y]); });
  expect(ink).toEqual([[1, 1], [4, 1], [2, 5]]);
  expect([order.lastIndexOf("edge") < order.indexOf("ink"), order.filter((k) => k === "edge").length]).toEqual([true, 24]);
});

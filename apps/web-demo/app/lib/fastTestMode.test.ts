import { describe, expect, it } from "vitest";
import { isFastTestMode } from "./fastTestMode";

describe("presentación rápida de pruebas", () => {
  it("requiere test=fast explícito y no confunde parámetros parecidos", () => {
    for (const search of ["", "?debug", "?test", "?test=", "?test=normal", "?test=FAST", "?contest=fast"]) {
      expect(isFastTestMode(search)).toBe(false);
    }
    expect(isFastTestMode("?test=fast")).toBe(true);
    expect(isFastTestMode("?lighting=medium&test=fast&debug")).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { isFastTestMode } from "./fastTestMode";

describe("fast presentation for tests", () => {
  it("needs an explicit test=fast and does not mistake similar parameters for it", () => {
    for (const search of ["", "?debug", "?test", "?test=", "?test=normal", "?test=FAST", "?contest=fast"]) {
      expect(isFastTestMode(search)).toBe(false);
    }
    expect(isFastTestMode("?test=fast")).toBe(true);
    expect(isFastTestMode("?lighting=medium&test=fast&debug")).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { DEFAULTS, STYLES, withStyle } from "../../pixel/settings";
import { FIELDS, wrongSettings } from "../fields";

/** They have their own control, or none is needed: the size is that of the piece, and the camera frames it by itself. */
const ELSEWHERE = ["size", "height", "angle", "span", "targetX", "targetY", "targetZ", "sizing", "tallUnits", "originX", "originY", "originZ", "clip", "frames", "fps", "tint", "patternSpace", "customPalette", "customPattern"];

describe("the controls of the pixel engine", () => {
  it("every setting has one, or is somewhere else on purpose", () => { const known = [...FIELDS.map(({ key }) => key as string), ...ELSEWHERE]; expect(Object.keys(DEFAULTS).filter((key) => !known.includes(key))).toEqual([]); expect(new Set(known).size).toBe(known.length); });
  it("what it starts with, and what each style asks for, is right", () => { expect(wrongSettings(DEFAULTS, DEFAULTS)).toBeNull(); for (const { settings } of STYLES) expect(wrongSettings(withStyle(DEFAULTS, settings), DEFAULTS)).toBeNull(); });
  it("tells what is wrong, and what there is", () => {
    const code = (settings: Record<string, unknown>) => { const wrong = wrongSettings(settings, DEFAULTS); return wrong && !wrong.ok ? [wrong.error.code, wrong.error.hint ?? wrong.error.message] : null; };
    expect(code({ colour: 1 })![0]).toBe("no-such-setting"); expect(code({ brightness: 900 })![1]).toContain("-50 to 50"); expect(code({ outline: "thick" })![1]).toContain("outside"); expect(code({ dither: "yes" })![0]).toBe("bad-value"); expect(code({ keyColor: "red" })![0]).toBe("bad-value"); expect(code({ samples: 4, clip: "0:Walk" })).toBeNull();
  });
});

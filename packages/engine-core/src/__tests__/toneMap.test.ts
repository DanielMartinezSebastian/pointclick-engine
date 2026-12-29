import { describe, expect, it } from "vitest";

import { toneAt } from "../game/logic/toneMap";
import type { SceneToneMap } from "../game/types";

const map: SceneToneMap = { cell: [4, 4], columns: 3, map: "012" + "00z", tones: [[0, 0, 0], [-40, -40, -20], [16, 8, 0]] };

describe("toneAt", () => {
  it("gives the tone of the cell being trodden", () => {
    expect(toneAt(map, 5, 2)).toEqual([-40, -40, -20]);
    expect(toneAt(map, 11.9, 3.9)).toEqual([16, 8, 0]);
  });
  it("without a change or with a tone that does not exist, the colours as they are", () => {
    expect(toneAt(map, 0, 0)).toBeNull();
    expect(toneAt(map, 9, 5)).toBeNull();
    expect(toneAt({ ...map, map: "" }, 0, 0)).toBeNull();
  });
  it("outside the map, the edge counts", () => {
    expect(toneAt(map, 99, -5)).toEqual([16, 8, 0]);
  });
});

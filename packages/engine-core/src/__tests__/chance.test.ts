import { afterEach, expect, it } from "vitest";
import { chance, seededRandom, setChance } from "../advanced";

afterEach(() => setChance(null));
it("the chance of the engine can be repeated, and let go again", () => {
  setChance(seededRandom(3)); const first = [chance(), chance(), chance()];
  setChance(seededRandom(3)); expect([chance(), chance(), chance()]).toEqual(first);
  expect(first.every((n) => n >= 0 && n < 1)).toBe(true); expect(new Set(first).size).toBe(3);
  setChance(null); expect([chance(), chance(), chance()]).not.toEqual(first);
});

import { expect, it } from "vitest";
import { lightSlots } from "./lightSlots";
const torch = { id: "torch", intensity: 1, radius: 25 }, lamp = { id: "lamp", intensity: .85, radius: 6 }, bounce = { id: "bounce", intensity: .4, radius: 5 };
it("keeps the identity of the lamp on switching the flashlight off, and that of the bounce on switching the lamp off", () => {
  expect(lightSlots({ ...torch, intensity: 0 }, [lamp, bounce], "medium")).toEqual(["lamp", "bounce"]);
  expect(lightSlots(torch, [{ ...lamp, intensity: 0 }, bounce], "medium")).toEqual(["torch", "bounce"]);
});
it("applies the limit before dropping those that are off, like the native packing", () => {
  // Low quality: 8 places. The flashlight, though off, still takes its own before being dropped.
  const lamps = Array.from({ length: 8 }, (_, i) => ({ ...lamp, id: `lamp${i}` })), seven = lamps.slice(0, 7).map((l) => l.id);
  expect(lightSlots({ ...torch, intensity: 0 }, lamps, "low")).toEqual(seven);
  expect(lightSlots(torch, lamps, "low")).toEqual(["torch", ...seven]);
});
it("does not reuse old gaps when every source is off", () => {
  expect(lightSlots({ ...torch, intensity: 0 }, [{ ...lamp, intensity: 0 }, { ...bounce, radius: 0 }], "high")).toEqual([]);
});

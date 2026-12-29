import { expect, test } from "vitest";
import { stepNpcMotion } from "../sprite/npcMotion";

test("moves at constant speed and climbs with its route", () => {
  expect(stepNpcMotion([0, 2, 0], [10, 7, 0], 0.05, 4, 2, "south")).toEqual({
    position: [0.2, 2.1, 0], moving: true, facing: "east", arrived: false,
  });
});
test.each([[1, 0, "east"], [-1, 0, "west"], [0, -1, "north"], [0, 1, "south"]] as const)(
  "facing towards %s,%s", (x, z, facing) => {
    expect(stepNpcMotion([0, 0, 0], [x, 0, z], 0.1, 4, 0, "south").facing).toBe(facing);
  },
);
test("does not go beyond the radius, and tells the arrival on the same step", () => {
  const next = stepNpcMotion([0, 0, 0], [1, 0, 0], 0.1, 100, 0.08, "north");
  expect(next.position[0]).toBeCloseTo(0.92);
  expect(next.arrived).toBe(true);
});
test("still, it keeps its facing, even if the destination is where it is", () => {
  expect(stepNpcMotion([0, 0, 0], [0, 0, 0], 1, 4, 2, "west")).toEqual({
    position: [0, 0, 0], moving: false, facing: "west", arrived: true,
  });
});
test("limits a long delta and does not go back with a negative one", () => {
  expect(stepNpcMotion([0, 0, 0], [10, 0, 0], 10, 4, 0, "south").position[0]).toBe(0.4);
  expect(stepNpcMotion([0, 0, 0], [10, 0, 0], -1, 4, 0, "south").moving).toBe(false);
});

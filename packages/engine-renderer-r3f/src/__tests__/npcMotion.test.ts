import { expect, test } from "vitest";
import { stepNpcMotion } from "../sprite/npcMotion";

test("avanza a velocidad constante sin cambiar la altura", () => {
  expect(stepNpcMotion([0, 2, 0], [10, 9, 0], 0.05, 4, 2, "south")).toEqual({
    position: [0.2, 2, 0], moving: true, facing: "east", arrived: false,
  });
});
test.each([[1, 0, "east"], [-1, 0, "west"], [0, -1, "north"], [0, 1, "south"]] as const)(
  "orientación hacia %s,%s", (x, z, facing) => {
    expect(stepNpcMotion([0, 0, 0], [x, 0, z], 0.1, 4, 0, "south").facing).toBe(facing);
  },
);
test("no sobrepasa el radio y notifica la llegada en el mismo paso", () => {
  const next = stepNpcMotion([0, 0, 0], [1, 0, 0], 0.1, 100, 0.08, "north");
  expect(next.position[0]).toBeCloseTo(0.92);
  expect(next.arrived).toBe(true);
});
test("quieto conserva orientación, incluso si destino coincide", () => {
  expect(stepNpcMotion([0, 0, 0], [0, 0, 0], 1, 4, 2, "west")).toEqual({
    position: [0, 0, 0], moving: false, facing: "west", arrived: true,
  });
});
test("limita delta largo y no retrocede con delta negativo", () => {
  expect(stepNpcMotion([0, 0, 0], [10, 0, 0], 10, 4, 0, "south").position[0]).toBe(0.4);
  expect(stepNpcMotion([0, 0, 0], [10, 0, 0], -1, 4, 0, "south").moving).toBe(false);
});

import { expect, it } from "vitest";
import { throughTo } from "@pointclick-engine/engine-core/advanced";

it("a scripted walk ends at its destination even if there is no route to it", () => {
  expect(throughTo([[4, 1, 0]], [0, 1, 0], [7, 1, 0])).toEqual([[4, 1, 0], [7, 1, 0]]);
  expect(throughTo([], [0, 1, 0], [7, 0, 0])).toEqual([[7, 1, 0]]);
  expect(throughTo([[7, 1, 0]], [0, 1, 0], [7, 0, 0])).toEqual([[7, 1, 0]]);
});

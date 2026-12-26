import { expect, it } from "vitest";
import { bassImageUsers, groupByUsers } from "./packs";

it("agrupa las imágenes que se usan siempre juntas, cada una en un solo grupo", () => {
  expect(groupByUsers([new Set(["a", "b", "c"]), new Set(["b", "c", "d"])])).toEqual([["a"], ["b", "c"], ["d"]]);
  const users = bassImageUsers(), all = groupByUsers(users).flat();
  expect(new Set(all).size).toBe(all.length);
  expect(all.length).toBe(new Set(users.flatMap((urls) => [...urls])).size);
  expect(all.length).toBeGreaterThan(5000);
});

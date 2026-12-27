import { groupByUsers } from "@pointclick-engine/engine-renderer-r3f/tools";
import { expect, it } from "vitest";
import { bassImageUsers } from "./packs";

it("cada imagen del juego va en un solo grupo", () => {
  const users = bassImageUsers(), all = groupByUsers(users).flat();
  expect(new Set(all).size).toBe(all.length);
  expect(all.length).toBe(new Set(users.flatMap((urls) => [...urls])).size);
  expect(all.length).toBeGreaterThan(5000);
});

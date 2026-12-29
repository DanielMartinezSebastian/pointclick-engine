import { groupByUsers } from "@pointclick-engine/engine-renderer-r3f/tools";
import { expect, it } from "vitest";
import { bassImageUsers } from "./packs";

it("each image of the game goes in a single group", () => {
  const users = bassImageUsers(), all = groupByUsers(users).flat();
  expect(new Set(all).size).toBe(all.length);
  expect(all.length).toBe(new Set(users.flatMap((urls) => [...urls])).size);
  expect(all.length).toBeGreaterThan(5000);
});

// Plays the whole game without a screen, in milliseconds. Keep it passing: it tells you when a puzzle breaks.
import { validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import { afterEach, expect, it } from "vitest";
import { CONTENT } from "./content";

let game: ReturnType<typeof createPlaythrough> | null = null;
afterEach(() => { game?.dispose(); game = null; });

it("has no mistakes: unknown items, scenes, texts…", () => {
  expect(validateContent(CONTENT)).toEqual([]);
});

it("can be finished", async () => {
  game = createPlaythrough(CONTENT);
  await game.use("door");
  expect(game.state().sceneId).toBe("hall");
  await game.use("crate");
  expect(game.state().inventory).toEqual(["key"]);
  await game.useItemOn("key", "door");
  await game.use("door");
  expect(game.state().sceneId).toBe("garden");
  await game.look("fountain");
  expect(game.state().flags["game.over"]).toBe(true);
});

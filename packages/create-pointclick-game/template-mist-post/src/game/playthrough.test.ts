// Plays the whole game without a screen, in milliseconds. Keep it passing: it tells you when a puzzle breaks.
import { validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough, explore } from "@pointclick-engine/engine-core/testing";
import { afterEach, expect, it } from "vitest";
import { CONTENT, FIRST_SCENE, THE_END } from "./content";
import { withEightVerbs } from "./eightVerbs";
import { TEXTS } from "./texts";

let game: ReturnType<typeof createPlaythrough> | null = null;
afterEach(() => { game?.dispose(); game = null; });

/** From the start to the locker, open and empty. */
async function withTheTools() {
  const play = game = createPlaythrough(CONTENT);
  await play.settle();
  await play.use("hook");
  await play.use("to-workshop");
  await play.talk("miro");
  for (const answer of [0, 1, 2, 4]) await play.choose(answer);
  await play.use("bench");
  await play.combine("cord", "magnet");
  await play.use("to-courtyard");
  await play.useItemOn("magnetic-line", "drain");
  await play.use("to-workshop");
  await play.useItemOn("key", "locker");
  await play.use("locker");
  return play;
}

it("has no mistakes: unknown items, scenes, texts…", () => {
  expect(validateContent(CONTENT)).toEqual([]);
  for (const [key, [en, es]] of Object.entries(TEXTS)) expect(en && es, key).toBeTruthy();
});

it("can also be finished with the eight verbs", async () => {
  const content = withEightVerbs(CONTENT), told: string[] = [];
  expect(validateContent(content)).toEqual([]);
  const play = game = createPlaythrough(content);
  play.runtime.on("custom", ({ name }) => told.push(name));
  await play.settle();
  await play.interact("take", "hook");
  await play.interact("open", "to-workshop");
  await play.talk("miro");
  for (const answer of [0, 1, 2, 4]) await play.choose(answer);
  await play.interact("take", "bench");
  await play.combine("cord", "magnet");
  await play.interact("open", "to-courtyard");
  await play.useItemOn("magnetic-line", "drain");
  await play.interact("open", "to-workshop");
  await play.useItemOn("key", "locker");
  await play.use("locker");
  await play.use("to-terrace");
  await play.useItemOn("oil-can", "beacon");
  await play.useItemOn("crank", "beacon");
  await play.interact("give", "dispatch", "letter");
  await play.settle();
  expect(told).toEqual([THE_END]);
});

it("starts with the letter, in the courtyard", async () => {
  game = createPlaythrough(CONTENT);
  await game.settle();
  expect(game.state()).toMatchObject({ sceneId: FIRST_SCENE, inventory: ["letter"] });
});

it("can be finished", async () => {
  const play = await withTheTools(), told: string[] = [];
  play.runtime.on("custom", ({ name }) => told.push(name));
  expect(play.state().inventory).toEqual(["letter", "crank", "oil-can"]);
  await play.use("to-terrace");
  await play.useItemOn("oil-can", "beacon");
  await play.useItemOn("crank", "beacon");
  await play.useItemOn("letter", "dispatch");
  await play.settle();
  expect(play.state().inventory).toEqual(["receipt"]);
  expect(told).toEqual([THE_END]);
});

it("can be finished whatever one does: the computer tries everything", async () => {
  const found = await explore(CONTENT, { finished: ({ events }) => events.includes(THE_END) });
  // `deadEnds` tells where one is left without a way out, and `unseen`, what nobody gets to. `path` is the shortest solution.
  expect(found).toMatchObject({ finishable: true, complete: true, deadEnds: [], broken: [], unseen: { scenes: [], items: [] } });
});

it("nothing is lost by trying things in the wrong order", async () => {
  const play = await withTheTools();
  await play.use("to-terrace");
  await play.useItemOn("crank", "beacon");
  await play.useItemOn("letter", "dispatch");
  await play.useItemOn("letter", "sila");
  expect(play.state().inventory).toEqual(["letter", "crank", "oil-can"]);
});

it("the magnet is not to be taken without asking", async () => {
  game = createPlaythrough(CONTENT);
  await game.settle();
  await game.use("to-workshop");
  await game.use("bench");
  expect(game.state().inventory).toEqual(["letter"]);
});

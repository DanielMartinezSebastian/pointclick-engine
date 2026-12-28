import { expect, test } from "vitest";
import { validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import { PLAYERS, STAGE, TEXTS, VERBS } from "./scene";

const CONTENT = { scenes: [STAGE], items: [], verbs: VERBS, players: PLAYERS, dialogKeys: new Set(Object.keys(TEXTS.es!)) };

test("el muelle es válido, y sus textos están en los dos idiomas", () => {
  expect(validateContent(CONTENT)).toEqual([]);
  expect(Object.keys(TEXTS.en!).sort()).toEqual(Object.keys(TEXTS.es!).sort());
});

test("se resuelve sin pantalla: palanca, placa y mozo", async () => {
  const game = createPlaythrough(CONTENT);
  await game.interact("pull", "lever");
  await game.interact("talk", "porter");
  expect(game.state().flags).toMatchObject({ "gate.open": true });
  expect(game.state().flags["porter.down"]).toBeUndefined();
  game.runtime.executeCommand({ type: "player:move", position: [7.4, 3.35, -2.8] });
  await game.settle();
  await game.interact("talk", "porter");
  expect(game.state().flags).toMatchObject({ "lamp.on": true, "porter.down": true });
  game.dispose();
});

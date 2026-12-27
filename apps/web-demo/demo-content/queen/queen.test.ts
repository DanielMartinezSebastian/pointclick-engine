import { existsSync } from "node:fs";
import path from "node:path";
import { characterHeightAt, validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import { collectImageUrls } from "@pointclick-engine/engine-renderer-r3f";
import { expect, it } from "vitest";
import { JOE, OBJECTS, QUEEN_CONTENT, QUEEN_RULES } from "./index";

const scene = QUEEN_CONTENT.scenes![0]!;

it("la sala es válida y están todas sus imágenes y voces", () => {
  expect(validateContent({ ...QUEEN_CONTENT, rules: QUEEN_RULES } as never).filter((issue) => issue.severity === "error")).toEqual([]);
  const files = [...collectImageUrls([scene, JOE]), ...OBJECTS.flatMap(({ voices }) => voices)];
  expect(files.filter((file) => !file || !existsSync(path.join(process.cwd(), "public", file)))).toEqual([]);
});

it("Joe mide la mitad arriba de las rocas que abajo", () => {
  const top = OBJECTS.find(({ stand }) => stand[1] === 28)!, hotspot = scene.hotspots!.find(({ id }) => id === top.id)!;
  expect(characterHeightAt(scene.depthScale!, hotspot.approach![2]) / characterHeightAt(scene.depthScale!, scene.playerSpawn[2])).toBeCloseTo(0.5, 1);
});

it("todo lo que tiene nombre se puede mirar", async () => {
  const game = createPlaythrough({ ...QUEEN_CONTENT, rules: QUEEN_RULES } as never);
  for (const { id } of OBJECTS) await game.look(id);
});

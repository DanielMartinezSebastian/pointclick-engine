import { existsSync } from "node:fs";
import path from "node:path";
import { characterHeightAt, validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import { collectImageUrls } from "@pointclick-engine/engine-renderer-r3f";
import { afterEach, expect, it } from "vitest";
import { createDirector, pagesOf, type Director, type Line } from "./director";
import { at, JOE, QUEEN_CONTENT, sceneOf, VOICES } from "./index";
import { VERB } from "./logic/world";

const J3 = 10, J4 = 11, scenes = QUEEN_CONTENT.scenes;
let game: ReturnType<typeof createPlaythrough> | null = null;
afterEach(() => { game?.dispose(); game = null; });

/** La demo entera sin navegador: el motor de verdad, con sus acciones y sus marcas. */
async function open() {
  const playthrough = game = createPlaythrough({ ...QUEEN_CONTENT, dialogKeys: new Set(["queen.line"]) } as never, { initialSceneId: sceneOf(J3) }), lines: Line[] = [];
  const director = createDirector(playthrough.runtime, { line: (line) => void lines.push(line), choose: async (options) => options.at(-1)!.index, changed: () => {} });
  const wait = async (what: Promise<void>) => {
    let done = false;
    const over = what.finally(() => { done = true; });
    while (!done) { await playthrough.settle(); await new Promise((next) => setTimeout(next, 0)); }
    await over;
  };
  await wait(director.begin());
  return { director, lines, wait, playthrough };
}
const find = ({ world }: Director, name: number) => world.objectsOf(world.room()).find((n) => world.visible(n) && world.get(n, "entry") > 0 && world.get(world.get(n, "entry"), "room") === name)!;

it("las salas son válidas y están todas sus imágenes", () => {
  expect(validateContent(QUEEN_CONTENT).filter((issue) => issue.severity === "error")).toEqual([]);
  expect([...collectImageUrls([...scenes, JOE])].filter((file) => !existsSync(path.join(process.cwd(), "public", file)))).toEqual([]);
});

it("Joe mide la mitad arriba de la cascada que abajo", () => {
  const { depthScale } = scenes.find(({ id }) => id === sceneOf(J4))!;
  expect(characterHeightAt(depthScale!, at(215, 28)[2]) / characterHeightAt(depthScale!, at(60, 146)[2])).toBeCloseTo(0.5, 1);
});

it("cada frase se parte en páginas, y cada una encuentra su voz", () => {
  expect(pagesOf("*FLWhat the...*03Ouch*14", "C6C__03")).toEqual([{ text: "What the...", voice: "C6C__032" }, { text: "Ouch", voice: "C6C__033" }]);
  expect(VOICES).toContain("JOE00011");
});

it("se cruza de sala en sala con las salidas del juego", async () => {
  const { director, wait, playthrough } = await open();
  expect(playthrough.state().sceneId).toBe(sceneOf(J3));
  await wait(director.do(VERB.WALK, find(director, J4)));
  expect([director.world.room(), playthrough.state().sceneId]).toEqual([J4, sceneOf(J4)]);
  await wait(director.do(VERB.WALK, find(director, J3)));
  expect(playthrough.state().sceneId).toBe(sceneOf(J3));
});

it("mirar, probar lo que no se puede y coger, con todas las cosas de cada sala", async () => {
  const { director, lines, wait } = await open(), { world } = director;
  for (const room of scenes.map(({ id }) => Number(id.replace("queen-", "")))) {
    await wait(director.visit(room));
    for (const n of world.objectsOf(room).filter(world.visible)) for (const verb of [VERB.LOOK, VERB.MOVE]) { if (!world.visible(n) || world.room() !== room) continue; const before = lines.length; await wait(director.do(verb, n)); expect([n, verb, lines.length > before]).toEqual([n, verb, true]); }
  }
  const spoken = lines.flatMap(({ pages }) => pages), mute = spoken.filter(({ voice }) => !VOICES.includes(voice));
  expect(spoken.length).toBeGreaterThan(80);
  expect(mute).toEqual([]);
}, 60000);

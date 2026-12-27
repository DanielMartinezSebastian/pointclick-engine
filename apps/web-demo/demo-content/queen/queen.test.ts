import { existsSync } from "node:fs";
import path from "node:path";
import { characterHeightAt, getSceneAnimationState, validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import { collectImageUrls } from "@pointclick-engine/engine-renderer-r3f";
import { afterEach, expect, it } from "vitest";
import { beatsOf, createDirector, type Director, type Line } from "./director";
import { at, footAt, JOE, QUEEN_CONTENT, ROOMS, sceneOf, VOICES } from "./index";
import { SCENES } from "./logic/game";
import { VERB } from "./logic/world";
import { actOf } from "./troupe";

const J3 = 10, J4 = 11, scenes = QUEEN_CONTENT.scenes;
let game: ReturnType<typeof createPlaythrough> | null = null;
afterEach(() => { game?.dispose(); game = null; });

/** La demo entera sin navegador: el motor de verdad, con sus acciones y sus marcas. */
async function open() {
  const playthrough = game = createPlaythrough({ ...QUEEN_CONTENT, dialogKeys: new Set(["queen.line"]) } as never, { initialSceneId: sceneOf(J3) }), lines: Line[] = [];
  const director = createDirector(playthrough.runtime, { line: (line) => void lines.push(line), choose: async (options) => options.at(-1)!.index, changed: () => {}, preload: async () => {} });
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

it("un sitio de la pantalla y los pies de Joe son lo mismo", () => {
  expect(footAt(at(120, 97))).toEqual({ x: 120, y: 97 });
});

it("cada frase se parte en gestos, y cada uno encuentra su voz", () => {
  expect(beatsOf("*FLWhat the...*03Ouch", "C6C__03")).toEqual([{ text: "", cue: "FL", voice: "C6C__031" }, { text: "What the...", cue: "03", voice: "C6C__032" }, { text: "Ouch", cue: "", voice: "C6C__033" }]);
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

it("todas las escenas de la selva se representan enteras, con sus voces, y dejan las figuras recogidas", async () => {
  const { director, lines, wait } = await open(), played: string[] = [];
  for (const [name, { steps }] of Object.entries(SCENES)) {
    const rooms = [...new Set(steps.flatMap(({ room }) => room ?? []))], home = rooms.find((id) => ROOMS.some((r) => r.id === id && !r.backstage));
    if (!actOf(name) || !home || rooms.some((id) => !ROOMS.some((r) => r.id === id))) continue;
    await wait(director.visit(home)); await wait(director.play(name));
    expect([name, getSceneAnimationState().poses]).toEqual([name, {}]);
    played.push(name);
  }
  expect(played.length).toBeGreaterThan(30);
  // Un rótulo se lee, pero nadie lo dice.
  expect(lines.filter(({ text, voice }) => /[a-z]{3}/i.test(text) && !VOICES.includes(voice)).map(({ text }) => text)).toEqual(["...back at the crash site"]);
}, 60000);

it("mirar, probar lo que no se puede y coger, con todas las cosas de cada sala", async () => {
  const { director, lines, wait } = await open(), { world } = director;
  for (const room of ROOMS.filter(({ backstage }) => !backstage).map(({ id }) => id)) {
    await wait(director.visit(room));
    for (const n of world.objectsOf(room).filter(world.visible)) for (const verb of [VERB.LOOK, VERB.MOVE]) { if (!world.visible(n) || world.room() !== room) continue; const before = lines.length; await wait(director.do(verb, n)); expect([n, verb, lines.length > before]).toEqual([n, verb, true]); }
  }
  const spoken = lines, mute = spoken.filter(({ voice }) => !VOICES.includes(voice));
  expect(spoken.length).toBeGreaterThan(80);
  expect(mute).toEqual([]);
}, 60000);

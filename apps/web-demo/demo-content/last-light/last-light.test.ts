import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { validateContent } from "@pointclick-engine/engine-core";
import { isInsideWalkable, readWork, textsWithWork, withWork } from "@pointclick-engine/engine-core/advanced";
import { FRAME, LAST_LIGHT, PIER } from "./index";
import { robotImages } from "./robot";
import { DICTIONARIES, LANGS } from "./texts";

const file = (url: string) => path.join(process.cwd(), "public", url);
/** Width and height, from the header of a PNG. */
const sizeOf = (url: string) => { const data = readFileSync(file(url)); return [data.readUInt32BE(16), data.readUInt32BE(20)]; };

it("the content has nothing loose", () => {
  const dialogKeys = new Set(Object.keys(DICTIONARIES.es!)); expect(validateContent({ scenes: LAST_LIGHT.scenes!, items: LAST_LIGHT.items!, dialogues: LAST_LIGHT.dialogues!, dialogKeys } as Parameters<typeof validateContent>[0]).filter(({ severity }) => severity === "error")).toEqual([]);
});

it("what was saved in the editor fits the game, and its pictures are there", () => {
  const work = readWork(JSON.parse(readFileSync(file("/assets/studio/last-light/game.json"), "utf8")))!; expect(work).not.toBeNull(); const { scenes, items, dialogues } = withWork(LAST_LIGHT, work), dialogKeys = new Set(Object.keys(textsWithWork(DICTIONARIES, work).es!));
  expect(validateContent({ scenes: scenes!, items: items!, dialogues: dialogues!, dialogKeys } as Parameters<typeof validateContent>[0]).filter(({ severity }) => severity === "error")).toEqual([]);
  for (const sprite of Object.values(work.sprites).flat()) for (const { frames } of Object.values(sprite.animations)) for (const { image, normal } of frames) for (const url of [image, ...(normal ? [normal] : [])]) expect(existsSync(file(url)), url).toBe(true);
});

it("every text is in both languages, and they are not the same", () => {
  for (const key of Object.keys(DICTIONARIES.es!)) { const [es, en] = LANGS.map((lang) => DICTIONARIES[lang]![key]!.phrases[0]!); expect(es!.length > 0 && en!.length > 0, key).toBe(true); if (es!.split(" ").length > 3) expect(es, key).not.toBe(en); }
});

it("every drawing exists, and goes at its size: a pixel of the picture is one of the game", () => {
  for (const scene of LAST_LIGHT.scenes!) {
    const [width, height] = scene.pixelArt!.frame; expect(sizeOf(scene.background)[0]! / sizeOf(scene.background)[1]!).toBeCloseTo(width / height); expect(width >= FRAME[0] && height >= FRAME[1]).toBe(true);
    const drawn = [...(scene.overlays ?? []).flatMap(({ image, animation, rect }) => [image, ...(animation?.frames ?? [])].map((one) => ({ image: one, rect: rect! }))), ...(scene.planes ?? []).map(({ image, rect = [0, 0, 1, 1] }) => ({ image: image!, rect })), ...(scene.sprites ?? []).flatMap(({ animations }) => Object.values(animations).flatMap(({ frames }) => frames.map(({ image, rect }) => ({ image, rect: rect! }))))];
    for (const { image, rect: [x, y, w, h] } of drawn) { expect([Math.round(w * width), Math.round(h * height)], image).toEqual(sizeOf(image)); for (const n of [x * width, y * height]) expect(Math.abs(n - Math.round(n)), image).toBeLessThan(1e-6); }
  }
  for (const image of robotImages()) expect(existsSync(file(image)), image).toBe(true);
});

it("he can stand wherever he is sent", () => {
  for (const { id, ground, hotspots } of LAST_LIGHT.scenes!) for (const { id: spot, approach } of hotspots!) if (approach) expect(isInsideWalkable([approach[0], approach[2]], ground.walkable!), `${id} ${spot}`).toBe(true);
  expect(LAST_LIGHT.scenes![0]!.id).toBe(PIER);
});

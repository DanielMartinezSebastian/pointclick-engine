import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";

import { groupByUsers, packImages, packVoices } from "../tools/pack";

const folder = () => mkdtempSync(path.join(tmpdir(), "pack-"));

it("groups what is always used together, each thing in a single group", () => {
  expect(groupByUsers([new Set(["a", "b", "c"]), new Set(["b", "c", "d"])])).toEqual([["a"], ["b", "c"], ["d"]]);
});

it("packs the small images as they are and leaves loose the big ones, the lonely ones and those that do not exist", () => {
  const publicDir = folder();
  mkdirSync(path.join(publicDir, "s"));
  for (const [name, text] of [["a", "AAA"], ["b", "BB"], ["big", "x".repeat(50)], ["alone", "C"]]) writeFileSync(path.join(publicDir, `s/${name}.png`), text!);
  const room = new Set(["/s/a.png", "/s/b.png", "/s/big.png", "/s/missing.png"]);
  expect(packImages({ publicDir, out: "/packs", users: [room, new Set(["/s/alone.png"])], maxImage: 20 })).toEqual({ images: 2, packs: 1, bytes: 5 });
  const { packs: [pack] } = JSON.parse(readFileSync(path.join(publicDir, "packs/index.json"), "utf8"));
  expect(pack).toMatchObject({ base: "/s/", files: ["a.png", "b.png"], sizes: [3, 2] });
  expect(readFileSync(path.join(publicDir, pack.url), "utf8")).toBe("AAABB");
});

it("puts consecutive phrases together in a block", () => {
  const dir = folder(), bytes = (text: string) => new TextEncoder().encode(text);
  expect(packVoices(dir, new Map([[33, bytes("bb")], [2, bytes("a")], [32, bytes("ccc")]]))).toEqual({ files: 2, bytes: 6 });
  const index = JSON.parse(readFileSync(path.join(dir, "index.json"), "utf8"));
  expect(index[1][1]).toEqual([[32, 3], [33, 2]]);
  expect(readFileSync(path.join(dir, index[1][0]), "utf8")).toBe("cccbb");
});

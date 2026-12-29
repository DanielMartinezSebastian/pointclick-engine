import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import introLines from "../../../demo-content/bass-opening/intro-lines.json";
import { BASS_FULL_RULES } from "../../../demo-content/bass-full";
import { bassAhead } from "../../../demo-content/bass-full/ahead";
import { BASS_FULL_CONTENT } from "../../../demo-content/bass-full";
import { matchLanguage } from "@pointclick-engine/engine-core";
import { LANGUAGES, STRINGS } from "./strings";

const read = <T,>(file: string) => JSON.parse(readFileSync(path.join(process.cwd(), "public/assets/demos/bass", file), "utf8")) as T;

it("each language has every text of the game", () => {
  const keys = BASS_FULL_RULES.map((rule) => rule.key).filter((key) => key.startsWith("t.")).map((key) => key.slice(2));
  expect(keys.length).toBeGreaterThan(3500);
  for (const { id } of LANGUAGES) if (id !== "es") {
    const texts = read<Record<string, string>>(`lang/${id}.json`);
    expect(keys.filter((key) => texts[key] === undefined), id).toEqual([]);
    expect(introLines[id]).toHaveLength(88);
  }
});

it("the notices in the game's lettering do not use signs it lacks", () => {
  for (const [id, t] of Object.entries(STRINGS)) for (const text of [...Object.values(t.help), ...t.mouseHelp, t.tapNames, t.skipTouch, t.skipMouse]) expect(text, id).not.toMatch(/[()/[\]*+=_#@]/);
});

it("almost everything that is said has a voice", () => {
  const index = read<Record<string, [string, [number, number][]]>>("voices/index.json");
  const voiced = new Set(Object.values(index).flatMap(([, lines]) => lines.map(([line]) => line)));
  const said = new Set(BASS_FULL_CONTENT.scenes.flatMap((scene) => bassAhead(scene.id).lines));
  expect([...said].filter((line) => voiced.has(line)).length / said.size).toBeGreaterThan(0.9);
});

it("picks the browser's language", () => {
  expect(matchLanguage(["es-ES", "en"], LANGUAGES)).toBe("es");
  expect(matchLanguage(["ca", "fr"], LANGUAGES)).toBe("es");
  expect(matchLanguage(["ja", "pt-BR"], LANGUAGES)).toBe("pt");
  expect(matchLanguage(["ja"], LANGUAGES)).toBe("en");
});

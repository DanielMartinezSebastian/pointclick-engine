import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { beatsOf } from "./director";
import WORDS from "./es.json";
import { ASSETS } from "./index";
import { SCENES } from "./logic/game";
import { DIALOGUES } from "./logic/talk";
import { TEXTS } from "./logic/world";
import { placeName } from "./places";

const words = WORDS as Record<string, string>;
const beats = (text: string) => beatsOf(text, "").map((beat) => beat.text).filter((beat) => /[a-z]/i.test(beat));

it("todo lo que el juego dice o nombra está en español", () => {
  const texts = [
    ...TEXTS.names, ...TEXTS.verbs, ...TEXTS.joe, ...TEXTS.descriptions.filter((text) => !/\.(CUT|DOG)$/i.test(text ?? "")),
    ...Object.values(DIALOGUES).flatMap((talk) => [talk.first, ...talk.again, ...Object.values(talk.joe), ...Object.values(talk.person)]),
    ...Object.values(SCENES).flatMap((scene) => scene.steps.map((step) => step.text ?? "").filter((text) => !text.startsWith("#"))),
  ].filter(Boolean).flatMap((text) => beats(text!));
  expect(new Set(texts).size).toBe(5800);
  expect([...new Set(texts)].filter((text) => !words[text])).toEqual([]);
});

it("la letra del juego tiene todos los caracteres de la traducción", () => {
  const { glyphs } = JSON.parse(readFileSync(path.join(process.cwd(), "public", ASSETS, "font.json"), "utf8")) as { glyphs: number[][] };
  expect([...new Set(Object.values(words).join(""))].filter((ch) => ch !== " " && !glyphs[ch.charCodeAt(0)]?.some(Boolean))).toEqual([]);
});

it("las partidas dicen dónde están en los dos idiomas", () => {
  expect(placeName(7)).toBe("Pinnacle");
  expect(placeName(7, "es")).toBe("Mirador");
  expect(placeName("Pinnacle", "es")).toBe("Mirador");
});

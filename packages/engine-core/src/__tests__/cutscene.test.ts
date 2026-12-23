import { describe, expect, it } from "vitest";

import { cutsceneAssets, cutsceneFrameRect, cutsceneStepKind, validateCutscene, type CutsceneSequence } from "../game/logic/cutscene";

const seq: CutsceneSequence = {
  id: "intro",
  size: [320, 200],
  animations: { fire: { sheet: "/a/fire.png", frames: 5, columns: 2, frameSize: [320, 200], frameMs: 60 } },
  steps: [
    { voice: "/v/00.wav", text: "Hola" },
    { sound: "/s/fire.wav", loop: true },
    { show: "/i/shaman.png" },
    { fadeIn: 640 },
    { animate: "fire" },
    { waitVoice: true },
    { stopAnimation: true },
    { music: "/m/2.ogg" },
  ],
};

describe("cutscene", () => {
  it("reconoce cada paso por su clave", () => {
    expect(seq.steps.map(cutsceneStepKind)).toEqual(["voice", "sound", "show", "fadeIn", "animate", "waitVoice", "stopAnimation", "music"]);
  });
  it("valida animaciones sin definir y pasos desconocidos", () => {
    expect(validateCutscene(seq)).toEqual([]);
    const bad = { ...seq, steps: [{ animate: "nope" }, { bogus: 1 }] } as unknown as CutsceneSequence;
    expect(validateCutscene(bad)).toEqual(["paso 0: animación «nope» sin definir", "paso 1: desconocido"]);
  });
  it("lista sus ficheros para precargarlos", () => {
    expect(cutsceneAssets(seq)).toEqual({ images: ["/a/fire.png", "/i/shaman.png"], audio: ["/v/00.wav", "/s/fire.wav", "/m/2.ogg"] });
  });
  it("sitúa cada fotograma en la hoja", () => {
    expect(cutsceneFrameRect(seq.animations.fire!, 3)).toEqual([320, 200, 320, 200, 0, 0]);
    expect(cutsceneFrameRect(seq.animations.fire!, 99)).toEqual([0, 400, 320, 200, 0, 0]);
  });
  it("con parches, cada fotograma pinta solo su rectángulo", () => {
    const patches: Array<[number, number, number, number, number, number]> = [[0, 0, 8, 4, 100, 50], [0, 0, 0, 0, 0, 0]];
    const patched = { sheet: "/a/p.png", frames: 2, frameMs: 60, patches };
    expect(cutsceneFrameRect(patched, 0)).toEqual([0, 0, 8, 4, 100, 50]);
    expect(validateCutscene({ ...seq, animations: { p: { ...patched, patches: patches.slice(0, 1) } }, steps: [] }))
      .toEqual(["animación p: un parche por fotograma, o columns y frameSize"]);
  });
});

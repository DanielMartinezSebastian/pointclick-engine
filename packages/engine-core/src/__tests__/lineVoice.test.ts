import { afterEach, beforeEach, expect, it } from "vitest";
import { act, dialogue, getDialogState, registerDialogue, registerRule } from "../index";
import { flush, resetStores, setup, type Harness } from "./sequencerHarness";

let h: Harness;
beforeEach(() => { resetStores(); h = setup(); });
afterEach(() => { h.rt.dispose(); resetStores(); });
const said = async (...script: Parameters<typeof h.rt.runScript>[0]) => {
  h.rt.runScript(script, { interrupt: true });
  await flush();
  const { text, voice, ms } = getDialogState();
  return [text, voice, ms];
};

it("la grabación es la que diga el guion y, si no, la de su clave", async () => {
  registerRule({ key: "hi", phrases: ["Hola"] });
  expect(await said(act.say("hi"))).toEqual(["Hola", "hi", undefined]);
  expect(await said(act.say("hi", "guard", { voice: "G01", ms: 900 }))).toEqual(["Hola", "G01", 900]);
  expect(getDialogState().speaker).toBe("guard");
});

it("con varias frases, cada una trae la suya", async () => {
  registerRule({ key: "no", phrases: ["No.", "Ni hablar."], voices: ["no-1", "no-2"] });
  for (let i = 0; i < 12; i++) {
    const [text, voice] = await said(act.say("no"));
    expect(voice).toBe(text === "No." ? "no-1" : "no-2");
  }
});

it("también en una conversación", async () => {
  registerDialogue(dialogue.define("talk", "a", dialogue.node("a", { speaker: "guard", line: "hi", voice: "G02", choices: [dialogue.choice("ok")] })));
  h.rt.executeCommand({ type: "dialogue:start", dialogueId: "talk" });
  await flush();
  expect(getDialogState().voice).toBe("G02");
});

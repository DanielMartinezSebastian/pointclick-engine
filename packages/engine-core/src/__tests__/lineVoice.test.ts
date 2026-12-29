import { afterEach, beforeEach, expect, it } from "vitest";
import { act, dialogue, getDialogState, getI18nStore, registerDictionary, registerRule } from "../index";
import { registerDialogue } from "../advanced";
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

it("the recording is the one the script names and, if not, that of its key", async () => {
  registerRule({ key: "hi", phrases: ["Hola"] });
  expect(await said(act.say("hi"))).toEqual(["Hola", "hi", undefined]);
  expect(await said(act.say("hi", "guard", { voice: "G01", ms: 900 }))).toEqual(["Hola", "G01", 900]);
  expect(getDialogState().speaker).toBe("guard");
});

it("without a rule, the text comes from the dictionary in the current language", async () => {
  registerDictionary("en", { bye: { phrases: ["Bye"] } });
  registerDictionary("es", { bye: { phrases: ["Adiós"] } });
  getI18nStore().hydrate({ locale: "es", availableLocales: ["en", "es"], fallbackLocale: "en" });
  expect((await said(act.say("bye")))[0]).toBe("Adiós");
  getI18nStore().setLocale("en");
  expect([(await said(act.say("bye")))[0], (await said(act.say("nope")))[0]]).toEqual(["Bye", "nope"]);
});

it("with several phrases, each brings its own", async () => {
  registerRule({ key: "no", phrases: ["No.", "Ni hablar."], voices: ["no-1", "no-2"] });
  for (let i = 0; i < 12; i++) {
    const [text, voice] = await said(act.say("no"));
    expect(voice).toBe(text === "No." ? "no-1" : "no-2");
  }
});

it("in a conversation too", async () => {
  registerDialogue(dialogue.define("talk", "a", dialogue.node("a", { speaker: "guard", line: "hi", voice: "G02", choices: [dialogue.choice("ok")] })));
  h.rt.executeCommand({ type: "dialogue:start", dialogueId: "talk" });
  await flush();
  expect(getDialogState().voice).toBe("G02");
});

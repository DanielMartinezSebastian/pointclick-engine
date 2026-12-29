// A test conversation with the guide of `town` (content of the demo, not of the engine).
//
// It covers: a choice that needs the trophy, `once` choices and an effect that sets a flag and hands over an item (`key-handle`, which combines with
// `key-bit`).
import { act, cond, dialogue, type DialogueDefinition } from "@pointclick-engine/engine-core";

export const GUIDE_DIALOGUE_ID = "guide-talk";

export const guideDialogue: DialogueDefinition = dialogue.define(
  GUIDE_DIALOGUE_ID,
  "root",
  dialogue.node("root", {
    speaker: "guide",
    line: "guide.hello",
    choices: [
      // 0: only if the trophy is being carried.
      dialogue.choice("guide.c.trophy", {
        when: cond.hasItem("trophy"),
        do: [act.setFlag("guide.trophyShown")],
        next: "trophy",
      }),
      // 1: only once.
      dialogue.choice("guide.c.who", { once: true, next: "who" }),
      // 2: only once; it sets a flag and hands over the handle of the key.
      dialogue.choice("guide.c.help", {
        once: true,
        do: [act.setFlag("guide.helped"), act.giveItem("key-handle")],
        next: "help",
      }),
      // 3: despedida.
      dialogue.choice("guide.c.bye", { next: "bye" }),
    ],
  }),
  dialogue.node("who", { speaker: "guide", line: "guide.who", next: "root" }),
  dialogue.node("trophy", { speaker: "guide", line: "guide.trophy", next: "root" }),
  dialogue.node("help", { speaker: "guide", line: "guide.help", next: "root" }),
  dialogue.node("bye", { speaker: "guide", line: "guide.bye" }),
);

export const demoDialogues: DialogueDefinition[] = [guideDialogue];

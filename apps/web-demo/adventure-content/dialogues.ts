// Conversations of the adventure: the glitch in a loop, the glitch once free and Helix. The `speaker` is exactly the id of the NPC, so that the
// bubble comes out over it.
import { act, dialogue, type DialogueDefinition } from "@pointclick-engine/engine-core";

export const GLITCH_DIALOGUE_ID = "glitch-loop";
export const GLITCH_FREE_DIALOGUE_ID = "glitch-free-talk";
export const HELIX_DIALOGUE_ID = "helix-talk";

/** The trapped glitch: both questions go back to the same endless greeting. */
const glitchLoop = dialogue.define(
  GLITCH_DIALOGUE_ID,
  "root",
  dialogue.node("root", {
    speaker: "glitch",
    line: "glitch.loop",
    choices: [
      // 0: "¿Estas bien?" -> it repeats itself.
      dialogue.choice("glitch.c.fine", { next: "root" }),
      // 1: "¿Puedes parar?" -> it has no `break`.
      dialogue.choice("glitch.c.stop", { next: "nobreak" }),
      // 2: despedida.
      dialogue.choice("glitch.c.bye"),
    ],
  }),
  dialogue.node("nobreak", { speaker: "glitch", line: "glitch.nobreak", next: "root" }),
);

/** The glitch once out of the loop (another NPC: `glitch-free`). */
const glitchFree = dialogue.define(
  GLITCH_FREE_DIALOGUE_ID,
  "root",
  dialogue.node("root", { speaker: "glitch-free", line: "glitch.free.line" }),
);

/**
 * Helix: the null pointer is obtained only once, by talking. The answers are nodes with a `line` and not a `say` inside the `do` of the choice: while
 * the active node offers choices the renderer keeps the bubble open (it does not close by itself), so a `say` in there would leave the conversation
 * hanging. A node without choices closes by itself and goes back to `root`.
 */
const helixTalk = dialogue.define(
  HELIX_DIALOGUE_ID,
  "root",
  dialogue.node("root", {
    speaker: "helix",
    line: "helix.hello",
    choices: [
      // 0: gives the null pointer (only once; the item is handed over before the phrase).
      dialogue.choice("helix.c.home", {
        once: true,
        do: [act.giveItem("null-pointer")],
        next: "null",
      }),
      // 1: charla.
      dialogue.choice("helix.c.here", { next: "here" }),
      // 2: despedida.
      dialogue.choice("helix.c.bye", { next: "bye" }),
    ],
  }),
  dialogue.node("null", { speaker: "helix", line: "helix.null", next: "root" }),
  dialogue.node("here", { speaker: "helix", line: "helix.here", next: "root" }),
  dialogue.node("bye", { speaker: "helix", line: "helix.bye" }),
);

export const adventureDialogues: DialogueDefinition[] = [glitchLoop, glitchFree, helixTalk];


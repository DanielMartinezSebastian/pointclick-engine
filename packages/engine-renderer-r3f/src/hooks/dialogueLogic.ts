/**
 * Pure decisions of the dialogue UI (without React or the DOM), to test them on their own.
 *
 * Contract with the core (`dialogue.ts`): a node without choices waits for the bubble to close (`dialog:dismissed`); a node with choices waits for
 * `dialogue:choose`.
 */

/** The bubble must not close by itself when the active node offers choices. */
export function shouldHoldBubble(active: boolean, choiceCount: number): boolean {
  return active && choiceCount > 0;
}

export interface ShowChoicesInput {
  active: boolean;
  choiceCount: number;
  /** The node has a line (a bubble). Without one, the choices come out at once. */
  hasLine: boolean;
  /** `triggerCount` of the bubble whose line has already been typed whole (-1 if none). */
  typedTrigger: number;
  /** Current `triggerCount` of the bubble. */
  triggerCount: number;
}

/** The choices show up when the line of the node has been typed whole (or right away, if there is no line). */
export function shouldShowChoices(i: ShowChoicesInput): boolean {
  if (!i.active || i.choiceCount === 0) return false;
  return !i.hasLine || i.typedTrigger === i.triggerCount;
}

/**
 * What to do when the bubble closes by itself or by a click: with an active dialogue it moves on through the command of the core (which emits
 * `dialog:dismissed`); if not, it is just hidden.
 */
export function resolveSpeechDismiss(dialogueActive: boolean): "advance" | "hide" {
  return dialogueActive ? "advance" : "hide";
}

export type ChoiceKeyAction =
  | { kind: "focus"; position: number }
  | { kind: "choose"; position: number }
  | { kind: "none" };

const NONE: ChoiceKeyAction = { kind: "none" };

/**
 * Keyboard navigation of the list of choices. `current` and the result are positions in the visible list (not the original `index` of the choice).
 * Arrows or W/S wrap around, Home/End, Enter/Space/E pick the current one, 1-9 pick that position if there is one.
 */
export function navigateChoices(key: string, current: number, count: number): ChoiceKeyAction {
  if (count <= 0) return NONE;
  const cur = Math.min(Math.max(current, 0), count - 1);
  switch (key.length === 1 ? key.toLowerCase() : key) {
    case "s":
    case "ArrowDown":
    case "ArrowRight":
      return { kind: "focus", position: (cur + 1) % count };
    case "w":
    case "ArrowUp":
    case "ArrowLeft":
      return { kind: "focus", position: (cur - 1 + count) % count };
    case "Home":
      return { kind: "focus", position: 0 };
    case "End":
      return { kind: "focus", position: count - 1 };
    case "e":
    case "Enter":
    case " ":
      return { kind: "choose", position: cur };
    default:
      if (/^[1-9]$/.test(key) && Number(key) <= count) return { kind: "choose", position: Number(key) - 1 };
      return NONE;
  }
}

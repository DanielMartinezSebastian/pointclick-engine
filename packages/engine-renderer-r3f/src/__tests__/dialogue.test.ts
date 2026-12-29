import { describe, expect, test } from "vitest";
import {
  navigateChoices,
  resolveSpeechDismiss,
  shouldHoldBubble,
  shouldShowChoices,
} from "../hooks/dialogueLogic";

describe("shouldHoldBubble", () => {
  test("only with an active dialogue and choices", () => {
    expect(shouldHoldBubble(true, 2)).toBe(true);
    expect(shouldHoldBubble(true, 0)).toBe(false);
    expect(shouldHoldBubble(false, 2)).toBe(false);
  });
});

describe("shouldShowChoices", () => {
  const base = { active: true, choiceCount: 2, hasLine: true, typedTrigger: 3, triggerCount: 3 };
  test("they show up when the line has been typed whole", () => {
    expect(shouldShowChoices(base)).toBe(true);
  });
  test("they do not show up while the line is being typed (another bubble has already ended)", () => {
    expect(shouldShowChoices({ ...base, typedTrigger: 2 })).toBe(false);
    expect(shouldShowChoices({ ...base, typedTrigger: -1 })).toBe(false);
  });
  test("without a line they come out at once", () => {
    expect(shouldShowChoices({ ...base, hasLine: false, typedTrigger: -1 })).toBe(true);
  });
  test("never without an active dialogue or without choices", () => {
    expect(shouldShowChoices({ ...base, active: false })).toBe(false);
    expect(shouldShowChoices({ ...base, choiceCount: 0 })).toBe(false);
  });
});

describe("resolveSpeechDismiss", () => {
  test("moves on with an active dialogue; if not, it only hides", () => {
    expect(resolveSpeechDismiss(true)).toBe("advance");
    expect(resolveSpeechDismiss(false)).toBe("hide");
  });
});

describe("navigateChoices", () => {
  test("arrows wrap around", () => {
    expect(navigateChoices("ArrowDown", 2, 3)).toEqual({ kind: "focus", position: 0 });
    expect(navigateChoices("ArrowUp", 0, 3)).toEqual({ kind: "focus", position: 2 });
    expect(navigateChoices("ArrowDown", 0, 3)).toEqual({ kind: "focus", position: 1 });
  });
  test("Home and End", () => {
    expect(navigateChoices("s", 0, 3)).toEqual({ kind: "focus", position: 1 });
    expect(navigateChoices("W", 0, 3)).toEqual({ kind: "focus", position: 2 });
    expect(navigateChoices("e", 1, 3)).toEqual({ kind: "choose", position: 1 });
    expect(navigateChoices("Home", 2, 4)).toEqual({ kind: "focus", position: 0 });
    expect(navigateChoices("End", 0, 4)).toEqual({ kind: "focus", position: 3 });
  });
  test("Enter and Space pick the current one", () => {
    expect(navigateChoices("Enter", 1, 3)).toEqual({ kind: "choose", position: 1 });
    expect(navigateChoices(" ", 2, 3)).toEqual({ kind: "choose", position: 2 });
  });
  test("numbers 1-9 pick that position only if there is one", () => {
    expect(navigateChoices("1", 2, 3)).toEqual({ kind: "choose", position: 0 });
    expect(navigateChoices("3", 0, 3)).toEqual({ kind: "choose", position: 2 });
    expect(navigateChoices("4", 0, 3)).toEqual({ kind: "none" });
    expect(navigateChoices("0", 0, 3)).toEqual({ kind: "none" });
  });
  test("an empty list, another key and a position out of range", () => {
    expect(navigateChoices("Enter", 0, 0)).toEqual({ kind: "none" });
    expect(navigateChoices("a", 0, 3)).toEqual({ kind: "none" });
    expect(navigateChoices("Enter", 9, 3)).toEqual({ kind: "choose", position: 2 });
  });
});

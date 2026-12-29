import { useRef, useState } from "react";
import { hasKeyboard, useEffect, useGameScope } from "../game";
import { navigateChoices } from "./dialogueLogic";

/** How long until one can be picked: whoever is skipping phrases with the same key must not answer by accident. */
const READY_MS = 300;

/**
 * The choices of a conversation with the keyboard, for whoever paints their own (`dialogueChoices`): arrows or W and S move, Enter, Space or E pick,
 * and 1-9 pick directly. It returns the current position and how to set another, for the mouse. It listens on `window`: with an active dialogue the
 * focus may be anywhere. `enabled: false` silences it, with a menu in front for example.
 */
export function useChoiceKeys(
  choices: readonly { index: number }[], onChoose: (index: number) => void, { enabled = true }: { enabled?: boolean } = {},
): [number, (position: number) => void] {
  // Other choices: start with the first one.
  const key = choices.map(({ index }) => index).join(), [active, setActive] = useState({ key, position: 0 });
  const scope = useGameScope(), current = active.key === key ? Math.max(0, Math.min(active.position, choices.length - 1)) : 0;
  const latest = useRef({ key, choices, current, onChoose });
  latest.current = { key, choices, current, onChoose };
  const point = useRef((position: number) => setActive({ key: latest.current.key, position })).current;
  const since = useRef(0);
  useEffect(() => { since.current = performance.now(); }, [key]);
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !hasKeyboard(scope)) return;
      const { choices: list, current: from, onChoose: choose } = latest.current, action = navigateChoices(e.key, from, list.length);
      if (action.kind === "none") return;
      e.preventDefault();
      if (action.kind === "focus") point(action.position);
      else if (!e.repeat && performance.now() - since.current > READY_MS) choose(list[action.position]!.index);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scope, enabled, point]);
  return [current, point];
}

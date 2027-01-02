"use client";

import { useCallback, useRef } from "react";
import { getPauseState } from "@pointclick-engine/engine-core";
import { hasKeyboard, useEffect, useGameScope } from "../game";

const MOVEMENT_KEYS = new Set([
  "arrowleft", "arrowright", "arrowup", "arrowdown",
  "a", "d", "w", "s",
]);
const RUN_KEY = "shift";

export type KeyboardMovementState = {
  moveLeft: boolean;
  moveRight: boolean;
  moveUp: boolean;
  moveDown: boolean;
  anyKeyPressed: boolean;
};

export function useKeyboardMovementInput() {
  const keysPressedRef = useRef(new Set<string>());

  const clearPressedKeys = useCallback(() => {
    keysPressedRef.current.clear();
  }, []);

  const getKeyboardMovement = useCallback((): KeyboardMovementState => {
    const pressed = keysPressedRef.current;
    const moveLeft = pressed.has("arrowleft") || pressed.has("a");
    const moveRight = pressed.has("arrowright") || pressed.has("d");
    const moveUp = pressed.has("arrowup") || pressed.has("w");
    const moveDown = pressed.has("arrowdown") || pressed.has("s");
    return {
      moveLeft,
      moveRight,
      moveUp,
      moveDown,
      anyKeyPressed: moveLeft || moveRight || moveUp || moveDown,
    };
  }, []);

  /** Shift is held: they run, if the floor lets them. */
  const isRunHeld = useCallback(() => keysPressedRef.current.has(RUN_KEY), []);

  const scope = useGameScope();
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      // While paused or typing in a field, the keys belong to the menu.
      if (!hasKeyboard(scope) || getPauseState().paused || (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]"))) return;
      if (MOVEMENT_KEYS.has(key)) {
        event.preventDefault();
        keysPressedRef.current.add(key);
      } else if (key === RUN_KEY) keysPressedRef.current.add(key);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (MOVEMENT_KEYS.has(key)) {
        event.preventDefault();
        keysPressedRef.current.delete(key);
      } else if (key === RUN_KEY) keysPressedRef.current.delete(key);
    };
    // Released on another window, nobody tells.
    const handleBlur = () => keysPressedRef.current.delete(RUN_KEY);

    window.addEventListener("keydown", handleKeyDown, { passive: false });
    window.addEventListener("keyup", handleKeyUp, { passive: false });
    window.addEventListener("blur", handleBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, [scope]);
  return { clearPressedKeys, getKeyboardMovement, isRunHeld };
}

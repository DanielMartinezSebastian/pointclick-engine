"use client";

import { useRef } from "react";
import { currentGame, inGame, sharedGame } from "@pointclick-engine/engine-core/advanced";
import { hasKeyboard, keyboardRoot, useEffect } from "../game";

import { skipSpeech } from "../speechSkip";
import { nearestTowards, padPresses, padReveals, padStick, type PadDirection, type PadReading, type PadState, type PadTarget } from "./gamepad";

const FOCUSABLE = "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled)";
/** Who has the gamepad while it is open, in order: a menu of the game, the verbs, the answers of a conversation. */
const SURFACES = ["[role=dialog][aria-modal=true]:not([inert])", "[role=menu]", "[role=listbox]"];
const KEYS: Record<PadDirection, string> = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" };
const STILL = { active: false, x: 0, z: 0 };

let walking = STILL;
/** Where the stick takes the player; still without `useGamepad` or with a menu in front. */
export const gamepadWalk = () => (hasKeyboard(currentGame()) ? walking : STILL);

const connected = (): PadReading | null => [...(navigator.getGamepads?.() ?? [])].find((pad) => pad?.connected && pad.mapping === "standard") ?? null;
const centre = (element: Element): PadTarget => { const box = element.getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
/** A whole key: without releasing it, the game would keep walking with the arrow down. */
const press = (target: EventTarget, key: string) => { for (const type of ["keydown", "keyup"]) target.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true })); };

export interface GamepadOptions {
  enabled?: boolean;
  /** The top button (Y, triangle), on press and on release: to show what can be touched (`revealHotspots`). */
  onReveal?(on: boolean): void;
}

/**
 * Playing with a gamepad, menus included. Once on the page of the game, with `accessible` in the viewport: the stick walks, the D-pad goes from one
 * thing to another (and to the inventory), A uses it or skips the phrase, B goes back and Start is Escape, the key of the menu.
 */
export function useGamepad({ enabled = true, onReveal }: GamepadOptions = {}): void {
  const reveal = useRef(onReveal);
  useEffect(() => { reveal.current = onReveal; });
  useEffect(() => {
    if (!enabled || typeof navigator.getGamepads !== "function") return;
    const state: PadState = { held: {} };
    let frame = 0, showing = false, last: PadTarget | null = null;

    const inSurface = (surface: HTMLElement, action: string) => {
      const active = surface.contains(document.activeElement) ? (document.activeElement as HTMLElement) : surface;
      if (action === "confirm") { if (surface.matches("[role=listbox]")) press(active, "Enter"); else if (active !== surface) active.click(); return; }
      if (action === "back" || action === "menu") { press(active, "Escape"); return; }
      if (active instanceof HTMLInputElement && active.type === "range" && (action === "left" || action === "right")) {
        for (let i = 0; i < 5; i++) { if (action === "left") active.stepDown(); else active.stepUp(); }
        active.dispatchEvent(new Event("input", { bubbles: true }));
        active.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }
      press(active, KEYS[action as PadDirection]);
    };
    const inRoom = (action: string) => {
      const active = document.activeElement as HTMLElement | null, scope = (keyboardRoot()?.element ?? document).querySelector("[data-hotspot-buttons]")?.parentElement ?? null;
      const mine = active !== null && scope !== null && scope.contains(active) && active.matches(FOCUSABLE);
      if (action === "menu") { press(active ?? document.body, "Escape"); return; }
      if (action === "confirm") { if (!skipSpeech() && mine) active.click(); return; }
      if (action === "back") { if (!skipSpeech() && mine) active.blur(); return; }
      if (!scope) return;
      const view = scope.getBoundingClientRect();
      const all = [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].map((element) => ({ element, ...centre(element) }))
        .filter((at) => at.element !== active && at.element.getClientRects().length > 0 && at.x >= view.left && at.x <= view.right && at.y >= view.top && at.y <= view.bottom);
      // When a menu closes the focus is lost: go on from the last thing that had it.
      const from = mine ? centre(active) : last ?? { x: view.left + view.width / 2, y: view.top + view.height / 2 };
      const next = all[nearestTowards(from, all, action as PadDirection)];
      if (next) { last = { x: next.x, y: next.y }; next.element.focus({ preventScroll: true, focusVisible: true } as FocusOptions); }
    };

    const tick = () => {
      frame = requestAnimationFrame(tick);
      const pad = document.hasFocus() ? connected() : null;
      const surface = SURFACES.map((selector) => [...document.querySelectorAll<HTMLElement>(selector)].at(-1)).find(Boolean) ?? null;
      walking = surface ? STILL : padStick(pad);
      const shows = padReveals(pad);
      if (shows !== showing) { showing = shows; reveal.current?.(shows); }
      // Each button acts on what is there now: the previous one may have opened or closed something.
      const [action] = padPresses(state, pad, performance.now(), surface !== null);
      if (action) { if (surface) inSurface(surface, action); else inGame(keyboardRoot()?.scope ?? sharedGame(), () => inRoom(action)); }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); walking = STILL; if (showing) reveal.current?.(false); };
  }, [enabled]);
}

"use client";

import { useRef } from "react";
import { currentGame, inGame, sharedGame } from "@pointclick-engine/engine-core/advanced";
import { hasKeyboard, keyboardRoot, useEffect } from "../game";

import { skipSpeech } from "../speechSkip";
import { nearestTowards, padPresses, padReveals, padStick, type PadDirection, type PadReading, type PadState, type PadTarget } from "./gamepad";

const FOCUSABLE = "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled)";
/** Lo que se queda el mando mientras está abierto, por orden: un menú del juego, los verbos, las respuestas de una conversación. */
const SURFACES = ["[role=dialog][aria-modal=true]:not([inert])", "[role=menu]", "[role=listbox]"];
const KEYS: Record<PadDirection, string> = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" };
const STILL = { active: false, x: 0, z: 0 };

let walking = STILL;
/** Hacia dónde lleva la palanca al jugador; quieta sin `useGamepad` o con un menú delante. */
export const gamepadWalk = () => (hasKeyboard(currentGame()) ? walking : STILL);

const connected = (): PadReading | null => [...(navigator.getGamepads?.() ?? [])].find((pad) => pad?.connected && pad.mapping === "standard") ?? null;
const centre = (element: Element): PadTarget => { const box = element.getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
/** Una tecla entera: sin soltarla, el juego seguiría andando con la flecha pulsada. */
const press = (target: EventTarget, key: string) => { for (const type of ["keydown", "keyup"]) target.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true })); };

export interface GamepadOptions {
  enabled?: boolean;
  /** El botón de arriba (Y, triángulo), al pulsarlo y al soltarlo: para enseñar qué se puede tocar (`revealHotspots`). */
  onReveal?(on: boolean): void;
}

/**
 * Jugar con mando, también los menús. Una vez en la página del juego, con `accessible` en el visor: la palanca anda, la cruceta va de una
 * cosa a otra (y al inventario), A la usa o pasa la frase, B vuelve y Start es Escape, la tecla del menú.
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
      // Al cerrarse un menú se pierde el foco: se sigue desde lo último que lo tuvo.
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
      // Cada botón actúa sobre lo que haya ahora: el anterior puede haber abierto o cerrado algo.
      const [action] = padPresses(state, pad, performance.now(), surface !== null);
      if (action) { if (surface) inSurface(surface, action); else inGame(keyboardRoot()?.scope ?? sharedGame(), () => inRoom(action)); }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); walking = STILL; if (showing) reveal.current?.(false); };
  }, [enabled]);
}

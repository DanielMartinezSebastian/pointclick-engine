"use client";
import { useEffect, useRef, type CSSProperties } from "react";

export interface GameCursorProps {
  className?: string;
  style?: CSSProperties;
  /** Which of its drawings it has now (over something, an exit…): it goes to `data-state`, for the style sheet. */
  state?: string;
  /** Where it is not shown, inside the container (an area that paints its own pointer). */
  hiddenOver?: (target: Element) => boolean;
  "data-testid"?: string;
}

/**
 * The pointer of the game, all over the page: it follows the mouse inside the element that holds it (the one that goes full screen) and hides with a
 * finger. It intercepts nothing. Drawing and size come from CSS; the game hides the system's (`cursor: none`).
 */
export function GameCursor({ className, style, state, hiddenOver, "data-testid": testId }: GameCursorProps) {
  const ref = useRef<HTMLDivElement>(null), over = useRef(hiddenOver);
  useEffect(() => { over.current = hiddenOver; }, [hiddenOver]);
  useEffect(() => {
    const el = ref.current, root = el?.parentElement;
    if (!el || !root) return;
    const hide = () => { el.style.visibility = "hidden"; };
    const move = (e: PointerEvent) => {
      if (!e.isTrusted) return; // those sent again by the touch gestures
      const target = e.target as Element;
      if (e.pointerType !== "mouse" || !root.contains(target) || over.current?.(target)) return hide();
      el.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      el.style.visibility = "visible";
    };
    const types = ["pointermove", "pointerdown", "pointerup", "pointerover"] as const;
    for (const type of types) window.addEventListener(type, move, true);
    document.documentElement.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    return () => {
      for (const type of types) window.removeEventListener(type, move, true);
      document.documentElement.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
    };
  }, []);
  return <div ref={ref} className={className} data-state={state} aria-hidden="true" data-testid={testId} style={{ position: "fixed", left: 0, top: 0, zIndex: 1000, pointerEvents: "none", visibility: "hidden", ...style }} />;
}

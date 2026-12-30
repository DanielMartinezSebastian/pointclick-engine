"use client";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

/** How far from the tip of the pointer (CSS px), and from the edges of the window. */
const ASIDE = 22, ABOVE = 6, EDGE = 8;

/**
 * The name of what is under the mouse, next to it: at its right or, close to the edge, at its left. It hides with a finger. Its look comes from CSS;
 * without content there is nothing.
 */
export function PointerLabel({ children, className = "" }: { children?: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null), at = useRef<{ x: number; y: number } | null>(null), place = useRef(() => undefined as void);
  useEffect(() => {
    place.current = () => {
      const el = ref.current; if (!el) return;
      el.style.visibility = at.current ? "visible" : "hidden"; if (!at.current) return;
      const { x, y } = at.current, { offsetWidth: w, offsetHeight: h } = el, right = x + ASIDE + w + EDGE <= window.innerWidth;
      el.style.transform = `translate(${Math.round(Math.max(EDGE, right ? x + ASIDE : x - ASIDE / 2 - w))}px, ${Math.round(Math.min(window.innerHeight - h - EDGE, Math.max(EDGE, y - ABOVE - h / 2)))}px)`;
    };
    const move = (e: PointerEvent) => { if (!e.isTrusted) return; at.current = e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : null; place.current(); };
    const away = () => { at.current = null; place.current(); };
    for (const type of ["pointermove", "pointerdown"] as const) window.addEventListener(type, move, true);
    document.documentElement.addEventListener("pointerleave", away);
    return () => { for (const type of ["pointermove", "pointerdown"] as const) window.removeEventListener(type, move, true); document.documentElement.removeEventListener("pointerleave", away); };
  }, []);
  // Another name measures something else.
  useLayoutEffect(() => place.current());
  return children ? <div ref={ref} aria-hidden="true" className={`pce-pointer-label ${className}`} style={{ visibility: "hidden" }}>{children}</div> : null;
}

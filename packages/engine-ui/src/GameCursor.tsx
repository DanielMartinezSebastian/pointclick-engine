"use client";
import { useEffect, useRef, type CSSProperties } from "react";

export interface GameCursorProps {
  className?: string;
  style?: CSSProperties;
  /** Dónde no se enseña, dentro del contenedor (una zona que pinta su propio puntero). */
  hiddenOver?: (target: Element) => boolean;
  "data-testid"?: string;
}

/**
 * El puntero del juego, en toda la página: sigue al ratón dentro del elemento que lo contiene (el que pasa a pantalla completa) y se
 * esconde con el dedo. No intercepta nada. El dibujo y el tamaño, por CSS; el del sistema lo oculta el juego (`cursor: none`).
 */
export function GameCursor({ className, style, hiddenOver, "data-testid": testId }: GameCursorProps) {
  const ref = useRef<HTMLDivElement>(null), over = useRef(hiddenOver);
  useEffect(() => { over.current = hiddenOver; }, [hiddenOver]);
  useEffect(() => {
    const el = ref.current, root = el?.parentElement;
    if (!el || !root) return;
    const hide = () => { el.style.visibility = "hidden"; };
    const move = (e: PointerEvent) => {
      if (!e.isTrusted) return; // los que reenvían los gestos táctiles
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
  return <div ref={ref} className={className} aria-hidden="true" data-testid={testId} style={{ position: "fixed", left: 0, top: 0, zIndex: 1000, pointerEvents: "none", visibility: "hidden", ...style }} />;
}

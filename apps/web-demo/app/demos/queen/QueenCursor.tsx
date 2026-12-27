"use client";
// El puntero original, en toda la página. No intercepta nada; la hoja de estilos oculta el del sistema.
import { useEffect, useRef } from "react";
import own from "./queen.module.css";

export function QueenCursor() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current, root = el?.parentElement;
    if (!el || !root) return;
    const hide = () => { el.style.visibility = "hidden"; };
    const move = (e: PointerEvent) => {
      if (!e.isTrusted) return; // los que reenvían los gestos táctiles
      if (e.pointerType !== "mouse" || !root.contains(e.target as Node)) return hide();
      el.style.left = `${e.clientX}px`; el.style.top = `${e.clientY}px`; el.style.visibility = "visible";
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
  return <div ref={ref} className={own.cursor} aria-hidden="true" data-testid="queen-cursor" />;
}

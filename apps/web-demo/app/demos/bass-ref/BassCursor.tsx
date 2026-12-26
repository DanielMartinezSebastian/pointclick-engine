"use client";
import { useEffect, useRef } from "react";
import { useBassPixel } from "./bassUi";

/**
 * El puntero original del juego en el resto de la página (marco, franjas y menús), al mismo tamaño que dentro: sobre la
 * escena lo pinta `BassOverlay`. Va dentro del elemento que pasa a pantalla completa, por encima de todo, y no
 * intercepta nada. Quien lo monta oculta el cursor del sistema.
 */
export function BassCursor() {
  const ref = useRef<HTMLDivElement>(null);
  const pixel = useBassPixel();
  useEffect(() => {
    const el = ref.current, root = el?.parentElement;
    if (!el || !root) return;
    const hide = () => { el.style.visibility = "hidden"; };
    const move = (e: PointerEvent) => {
      const target = e.target as Element;
      // Lo que tapa la escena desde dentro (el terminal, una ficha) usa este puntero, no el de debajo.
      const inGame = target.closest?.("[data-game-cursor], [data-page-cursor]")?.hasAttribute("data-game-cursor");
      if (e.pointerType !== "mouse" || !root.contains(target) || inGame) { hide(); return; }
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
  // Sin partida en pantalla, el tamaño que tendría si la hubiera: 22 píxeles del juego, de 192 filas.
  const size = pixel ? { width: 22 * pixel[0], height: 22 * pixel[1] } : { width: "calc(22 * min(100vw, 100dvh * 1600 / 1152) / 320)", height: "calc(22 * min(72vw, 100dvh) / 192)" };
  return (
    <div ref={ref} aria-hidden="true" data-testid="page-cursor"
      style={{ position: "fixed", left: 0, top: 0, zIndex: 1000, pointerEvents: "none", visibility: "hidden", imageRendering: "pixelated", background: "url(/assets/demos/bass-ref/mouse/normal.png) 0 0 / 100% 100% no-repeat", ...size }} />
  );
}

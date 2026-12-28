"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import ExpandingPanels from "trama-ui/ExpandingPanels";
import Rail from "./Rail";
import { ART } from "./walker";
import own from "./landing.module.css";

const ROOMS = [[36, "Un club de Hyde Park"], [28, "Belle Vue"], [10, "Sala de control"], [27, "La consulta de Burke"], [76, "El laboratorio"], [69, "Bajo la ciudad"], [90, "Dentro de LINC"]] as const;
const PANELS = ROOMS.map(([id, title]) => ({ title, meta: `Sala ${id}`, image: `${ART}/room-${id}.webp`, alt: `${title}, una sala del juego` }));

/** Galería de salas: se abre la que se señala, y Foster y Joey andan hasta ella por la cornisa. */
export default function Rooms() {
  const [at, setAt] = useState(0.5 / ROOMS.length), box = useRef<HTMLDivElement>(null);
  // En móvil las salas son filas: los personajes siguen lo que se ha recorrido de la galería.
  useEffect(() => {
    const media = matchMedia("(max-width: 720px)");
    let raf = 0;
    const update = () => {
      raf = 0;
      if (!media.matches || !box.current) return;
      const { top, height } = box.current.getBoundingClientRect();
      setAt(Math.min(1, Math.max(0, (innerHeight * 0.55 - top) / height)));
    };
    const on = () => { raf ||= requestAnimationFrame(update); };
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);
  const aim = (e: PointerEvent) => {
    const li = (e.target as HTMLElement).closest("li");
    if (li?.parentElement) setAt((Array.from(li.parentElement.children).indexOf(li) + 0.5) / ROOMS.length);
  };
  return (
    <div ref={box} className={own.gallery} onPointerOver={aim} onFocus={(e) => aim(e as unknown as PointerEvent)}>
      <ExpandingPanels panels={PANELS} height="min(64svh, 560px)" grow={5} metaVisibility="active" titleMaxSize="34px" minPanelWidth="96px" mobileScroll />
      <Rail at={at} />
    </div>
  );
}

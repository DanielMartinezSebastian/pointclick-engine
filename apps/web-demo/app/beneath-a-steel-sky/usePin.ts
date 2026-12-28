"use client";
import { useEffect, useState, type RefObject } from "react";
import { clamp } from "./walker";

/** El avance (0–1) de una sección fijada, medido igual que `PinnedSection`: `ref` es el contenedor que la envuelve. */
const progress = (el: HTMLElement) => clamp(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - innerHeight), 0, 1);

/** En qué paso va una sección fijada de `steps` pasos (el que `PinnedSection` publica como `--pin-step`). */
export function usePinStep(ref: RefObject<HTMLElement | null>, steps: number) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const on = () => setStep(Math.round(progress(el) * (steps - 1)));
    on();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, [ref, steps]);
  return step;
}

/** Llama a `cb` con el avance (0–1) cada vez que se hace scroll cerca de la sección. Para lo que se dibuja en un lienzo. */
export function onPin(el: HTMLElement, cb: (p: number) => void) {
  let raf = 0;
  const on = () => { raf ||= requestAnimationFrame(() => { raf = 0; cb(progress(el)); }); };
  on();
  addEventListener("scroll", on, { passive: true });
  addEventListener("resize", on);
  return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf); };
}

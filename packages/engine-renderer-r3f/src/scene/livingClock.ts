"use client";

import { scoped } from "@pointclick-engine/engine-core/advanced";
import { useState } from "react";
import { useEffect } from "../game";

// Tiempo de las capas vivas (ms): avanza con el reloj del runtime, pero no con la pestaña oculta
// ni con movimiento reducido (como las capas animadas de ADR-0013), y nunca más de 100 ms de golpe.
// Lo usan el flujo, los glifos y las luces que emiten, así que todo se mueve (o se para) a la vez.
const living = scoped(() => ({ time: 0, last: null as number | null }));

/** Paso máximo de un frame (ms): tras una pausa larga no da un salto. */
export const MAX_LIVING_STEP_MS = 100;

export function getLivingTime(): number {
  return living.get().time;
}

/** Avanza el tiempo vivo hasta `now` (ms del reloj del runtime) si `active`. Una vez por frame. */
export function advanceLivingTime(now: number, active: boolean): number {
  const clock = living.get();
  if (clock.last !== null && active) clock.time += Math.min(MAX_LIVING_STEP_MS, Math.max(0, now - clock.last));
  clock.last = now;
  return clock.time;
}

/** Vuelve a 0 (tests). */
export function resetLivingTime(): void {
  living.set({ time: 0, last: null });
}

/** Si el usuario prefiere movimiento reducido (`prefers-reduced-motion: reduce`). */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

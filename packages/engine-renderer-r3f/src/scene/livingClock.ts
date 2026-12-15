"use client";

import { useEffect, useState } from "react";

// Tiempo de las capas vivas (ms): avanza con el reloj del runtime, pero no con la pestaña oculta
// ni con movimiento reducido (como las capas animadas de ADR-0013), y nunca más de 100 ms de golpe.
// Lo usan el flujo, los glifos y las luces que emiten, así que todo se mueve (o se para) a la vez.
let livingTime = 0;
let lastNow: number | null = null;

/** Paso máximo de un frame (ms): tras una pausa larga no da un salto. */
export const MAX_LIVING_STEP_MS = 100;

export function getLivingTime(): number {
  return livingTime;
}

/** Avanza el tiempo vivo hasta `now` (ms del reloj del runtime) si `active`. Una vez por frame. */
export function advanceLivingTime(now: number, active: boolean): number {
  if (lastNow !== null && active) livingTime += Math.min(MAX_LIVING_STEP_MS, Math.max(0, now - lastNow));
  lastNow = now;
  return livingTime;
}

/** Vuelve a 0 (tests). */
export function resetLivingTime(): void {
  livingTime = 0;
  lastNow = null;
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

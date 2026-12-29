"use client";

import { scoped } from "@pointclick-engine/engine-core/advanced";
import { useState } from "react";
import { useEffect } from "../game";

// Time of the living layers (ms): it moves with the clock of the runtime, but not with the tab hidden or with reduced motion (like the animated
// layers of ADR-0013), and never more than 100 ms at once. The flow, the glyphs and the lights they emit use it, so everything moves (or stops) at
// once.
const living = scoped(() => ({ time: 0, last: null as number | null }));

/** Longest step of a frame (ms): it does not jump after a long pause. */
export const MAX_LIVING_STEP_MS = 100;

export function getLivingTime(): number {
  return living.get().time;
}

/** Moves the live time to `now` (ms of the clock of the runtime) if `active`. Once per frame. */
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

/** Whether the user prefers reduced motion (`prefers-reduced-motion: reduce`). */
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

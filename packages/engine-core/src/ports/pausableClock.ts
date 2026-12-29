import type { ClockPort } from "./clock";

/** A clock that can be stopped: while it is, `now()` does not move and the waits keep what they had left. */
export interface PausableClock extends ClockPort {
  pause(): void;
  resume(): void;
  isPaused(): boolean;
}

interface Pending {
  fn: () => void;
  due: number;
  cancel: (() => void) | null;
}

/** Wraps another clock so that it can be stopped. It is the one the runtime uses inside (`runtime.pause()`). */
export function createPausableClock(inner: ClockPort): PausableClock {
  /** Total time stopped, and since when if it is stopped now. */
  let skipped = 0;
  let pausedAt: number | null = null;
  const pending = new Set<Pending>();
  const now = () => (pausedAt ?? inner.now()) - skipped;
  const arm = (timer: Pending, ms: number) => {
    timer.cancel = inner.setTimeout(() => {
      pending.delete(timer);
      timer.fn();
    }, ms);
  };

  return {
    now,
    setTimeout(fn, ms) {
      const timer: Pending = { fn, due: now() + ms, cancel: null };
      pending.add(timer);
      if (pausedAt === null) arm(timer, ms);
      return () => {
        pending.delete(timer);
        timer.cancel?.();
      };
    },
    pause() {
      if (pausedAt !== null) return;
      pausedAt = inner.now();
      for (const timer of pending) {
        timer.cancel?.();
        timer.cancel = null;
      }
    },
    resume() {
      if (pausedAt === null) return;
      skipped += inner.now() - pausedAt;
      pausedAt = null;
      // In order of expiry: those that coincide fire as they would have without the pause.
      for (const timer of [...pending].sort((a, b) => a.due - b.due)) arm(timer, Math.max(0, timer.due - now()));
    },
    isPaused: () => pausedAt !== null,
  };
}

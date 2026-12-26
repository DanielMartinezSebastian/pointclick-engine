import type { ClockPort } from "./clock";

/** Reloj que se puede detener: parado, `now()` no avanza y las esperas conservan lo que les quedaba. */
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

/** Envuelve otro reloj para poder detenerlo. Es el que usa el runtime por dentro (`runtime.pause()`). */
export function createPausableClock(inner: ClockPort): PausableClock {
  /** Tiempo total detenido, y desde cuándo si lo está ahora. */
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
      // En orden de vencimiento: las que coincidan salen como habrían salido sin la pausa.
      for (const timer of [...pending].sort((a, b) => a.due - b.due)) arm(timer, Math.max(0, timer.due - now()));
    },
    isPaused: () => pausedAt !== null,
  };
}

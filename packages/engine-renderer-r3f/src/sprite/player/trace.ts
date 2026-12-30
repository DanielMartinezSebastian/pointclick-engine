export const SHOULD_LOG_STATE_TRANSITIONS = process.env.NODE_ENV !== "production";

/** In development, what happens to the player goes to the console and to `window.__gameTrace`. */
export function logRuntimeState(event: string, payload: Record<string, unknown>) {
  if (!SHOULD_LOG_STATE_TRANSITIONS) return;
  if (typeof window !== "undefined") {
    const nextEntry = { scope: "runtime", event, payload, ts: Date.now() };
    const currentTrace = ((window as unknown as { __gameTrace?: unknown[] }).__gameTrace ?? []);
    (window as unknown as { __gameTrace: unknown[] }).__gameTrace = [...currentTrace, nextEntry].slice(-300);
  }
  console.info(`[runtime-state] ${event}`, payload);
}

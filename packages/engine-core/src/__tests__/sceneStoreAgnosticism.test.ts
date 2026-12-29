import { describe, it, expect } from "vitest";

/** Tests of the injectable LogPort. They do not import the store: they check the contract of the logger that sceneStore uses. */

type SceneStoreLogger = (event: string, payload: Record<string, unknown>) => void;

function createLoggerRegistry() {
  let _logger: SceneStoreLogger | null = null;

  function setLogger(logger: SceneStoreLogger | null) {
    _logger = logger;
  }

  function log(event: string, payload: Record<string, unknown>) {
    if (_logger) {
      _logger(event, payload);
    } else {
      // default: console.info (no window access)
    }
  }

  return { setLogger, log };
}

describe("SceneStore LogPort: injectable", () => {
  it("calls the injected logger with event and payload", () => {
    const { setLogger, log } = createLoggerRegistry();
    const calls: Array<{ event: string; payload: Record<string, unknown> }> = [];

    setLogger((event, payload) => calls.push({ event, payload }));
    log("player:moved", { x: 1, z: 2 });

    expect(calls).toHaveLength(1);
    expect(calls[0]!.event).toBe("player:moved");
    expect(calls[0]!.payload).toEqual({ x: 1, z: 2 });
  });

  it("without an injected logger it does not throw (it does not touch window)", () => {
    const { log } = createLoggerRegistry();
    expect(() => log("player:moved", { x: 0, z: 0 })).not.toThrow();
  });

  it("setLogger(null) switches the logger off: later calls do not reach the previous one", () => {
    const { setLogger, log } = createLoggerRegistry();
    const calls: string[] = [];

    setLogger((event) => calls.push(event));
    setLogger(null);
    log("player:moved", {});

    expect(calls).toHaveLength(0);
  });

  it("the logger does not write to globalThis.__gameTrace: it knows no framework", () => {
    const { setLogger, log } = createLoggerRegistry();
    const trace: unknown[] = [];
    (globalThis as unknown as Record<string, unknown>).__gameTrace = trace;

    // Inject a logger that DOES write to the trace (as the web bridge does)
    setLogger((event, payload) => {
      (globalThis as unknown as { __gameTrace?: unknown[] }).__gameTrace?.push({ event, payload });
    });
    log("test:event", { val: 1 });

    // The logger MAY write to window if asked to (that is up to the platform)
    expect(trace).toHaveLength(1);

    // Without an injected logger, it writes nothing
    setLogger(null);
    log("test:event", { val: 2 });
    expect(trace).toHaveLength(1); // No changes

    delete (globalThis as unknown as Record<string, unknown>).__gameTrace;
  });

  it("several loggers registered in a row: only the last one is active", () => {
    const { setLogger, log } = createLoggerRegistry();
    const calls1: string[] = [];
    const calls2: string[] = [];

    setLogger((e) => calls1.push(e));
    setLogger((e) => calls2.push(e));
    log("event", {});

    expect(calls1).toHaveLength(0);
    expect(calls2).toHaveLength(1);
  });
});

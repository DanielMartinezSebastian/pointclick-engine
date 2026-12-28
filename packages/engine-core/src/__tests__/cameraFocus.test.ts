import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { act, type CameraFocusAnimation } from "../index";
import { currentFocus, useCameraFocusStore } from "../advanced";
import { focusAt, sceneFocus } from "../game/state";
import { ACTION_KINDS } from "../game/narrative/validateWalkers";
import { flush, resetStores, setup, type Harness } from "./sequencerHarness";

const zero = { background: 0, foreground: 0, sprites: 0 };

describe("focusAt y currentFocus (puras)", () => {
  const anim: CameraFocusAnimation = {
    sceneId: "s",
    from: { background: 0, foreground: 0, sprites: 8 },
    to: { background: 8, foreground: 0, sprites: 0 },
    startMs: 1000,
    durationMs: 400,
  };
  it("interpola con suavizado: inicio, mitad y final", () => {
    expect(focusAt(anim, 1000)).toEqual(anim.from);
    expect(focusAt(anim, 1200)).toEqual({ background: 4, foreground: 0, sprites: 4 });
    expect(focusAt(anim, 1100).background).toBeLessThan(2); // smoothstep: arranca despacio
    expect(focusAt(anim, 5000)).toEqual(anim.to);
  });
  it("sin duracion salta al destino", () => {
    expect(focusAt({ ...anim, durationMs: 0 }, 1000)).toEqual(anim.to);
  });
  it("el foco de la escena, sin foco todo nitido; la animacion solo vale en su escena", () => {
    const scene = { camera: { effects: { focus: { mode: "layers" as const, background: 3 } } } };
    expect(sceneFocus(scene)).toEqual({ background: 3, foreground: 0, sprites: 0 });
    expect(sceneFocus(undefined)).toEqual(zero);
    expect(currentFocus(scene, "otra", anim, 1200)).toEqual({ background: 3, foreground: 0, sprites: 0 });
    expect(currentFocus(scene, "s", anim, 1200)).toEqual({ background: 4, foreground: 0, sprites: 4 });
  });
});

describe("act.focus", () => {
  let h: Harness;
  beforeEach(() => {
    resetStores();
    useCameraFocusStore.setState({ animation: null });
  });
  afterEach(() => {
    h?.rt.dispose();
    useCameraFocusStore.setState({ animation: null });
  });

  it("el constructor solo pone lo pedido", () => {
    expect(act.focus({ background: 6, ms: 300 })).toEqual({ focus: { background: 6 }, ms: 300 });
    expect(act.focus({ sprites: 0 })).toEqual({ focus: { sprites: 0 } });
    expect(ACTION_KINDS).toContain("focus");
  });

  it("anima desde el foco vigente, conserva lo no pedido y espera ms (reloj falso)", async () => {
    h = setup();
    const run = h.rt.runScript([act.focus({ background: 6, ms: 300 }), act.focus({ sprites: 4, ms: 0 })]);
    await flush();
    const first = useCameraFocusStore.getState().animation!;
    expect(first.sceneId).toBe("seq-a");
    expect(first.from).toEqual(zero);
    expect(first.to).toEqual({ background: 6, foreground: 0, sprites: 0 });
    expect(first.durationMs).toBe(300);
    h.clock.advance(299);
    await flush();
    expect(useCameraFocusStore.getState().animation).toBe(first); // sigue esperando
    h.clock.advance(1);
    expect(await run.done).toBe("finished");
    const second = useCameraFocusStore.getState().animation!;
    expect(second.from).toEqual({ background: 6, foreground: 0, sprites: 0 });
    expect(second.to).toEqual({ background: 6, foreground: 0, sprites: 4 });
  });
});

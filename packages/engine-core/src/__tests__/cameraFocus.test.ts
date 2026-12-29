import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { act, type CameraFocusAnimation } from "../index";
import { currentFocus, useCameraFocusStore } from "../advanced";
import { focusAt, sceneFocus } from "../game/state";
import { ACTION_KINDS } from "../game/narrative/validateWalkers";
import { flush, resetStores, setup, type Harness } from "./sequencerHarness";

const zero = { background: 0, foreground: 0, sprites: 0 };

describe("focusAt and currentFocus (pure)", () => {
  const anim: CameraFocusAnimation = {
    sceneId: "s",
    from: { background: 0, foreground: 0, sprites: 8 },
    to: { background: 8, foreground: 0, sprites: 0 },
    startMs: 1000,
    durationMs: 400,
  };
  it("interpolates smoothly: start, middle and end", () => {
    expect(focusAt(anim, 1000)).toEqual(anim.from);
    expect(focusAt(anim, 1200)).toEqual({ background: 4, foreground: 0, sprites: 4 });
    expect(focusAt(anim, 1100).background).toBeLessThan(2); // smoothstep: arranca despacio
    expect(focusAt(anim, 5000)).toEqual(anim.to);
  });
  it("without a duration it jumps to the end", () => {
    expect(focusAt({ ...anim, durationMs: 0 }, 1000)).toEqual(anim.to);
  });
  it("the focus of the scene, all sharp without one; the animation only counts in its scene", () => {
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

  it("the constructor only sets what was asked for", () => {
    expect(act.focus({ background: 6, ms: 300 })).toEqual({ focus: { background: 6 }, ms: 300 });
    expect(act.focus({ sprites: 0 })).toEqual({ focus: { sprites: 0 } });
    expect(ACTION_KINDS).toContain("focus");
  });

  it("animates from the current focus, keeps what was not asked for and waits ms (fake clock)", async () => {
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
    expect(useCameraFocusStore.getState().animation).toBe(first); // still waiting
    h.clock.advance(1);
    expect(await run.done).toBe("finished");
    const second = useCameraFocusStore.getState().animation!;
    expect(second.from).toEqual({ background: 6, foreground: 0, sprites: 0 });
    expect(second.to).toEqual({ background: 6, foreground: 0, sprites: 4 });
  });
});

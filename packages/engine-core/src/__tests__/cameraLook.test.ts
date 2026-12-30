import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, validateContent, type GameSceneConfig } from "../index";
import { getCameraLookState, lookPoint, lookProgress, sceneProjection, useCameraLookStore } from "../advanced";
import { flush, resetStores, setup, type Harness } from "./sequencerHarness";

const ground = { minX: -10, maxX: 10, minZ: 0, maxZ: 20 } as GameSceneConfig["ground"];

describe("lookPoint and lookProgress (pure)", () => {
  const frame = (rect: [number, number, number, number]) => ({ frames: [{ image: "a.png", rect }] });
  const scene = {
    ground,
    npcs: [{ id: "joey", position: [2, 1, 10] }],
    hotspots: [{ id: "door", position: [-3, 2, 5] }],
    sprites: [{ id: "ship", animation: "afloat", depth: -0.6, animations: { afloat: frame([0.4, 0.2, 0.2, 0.1]) } }, { id: "can", animation: "hidden", animations: { hidden: { frames: [] }, fall: frame([0, 0, 0.5, 0.5]) } }],
  } as unknown as Parameters<typeof lookPoint>[1];

  it("the middle of a sprite, as far as it is; one that is not seen yet, where it will be", () => {
    const ship = lookPoint({ at: "ship" }, scene)!;
    expect(ship.at[0]).toBeCloseTo(0.5);
    expect(ship.at[1]).toBeCloseTo(0.25);
    expect(ship.depth).toBe(-0.6);
    expect(lookPoint({ at: "can" }, scene)).toEqual({ at: [0.25, 0.25], depth: 0 });
  });
  it("a character, where they are now; a hotspot; and a point, as it comes", () => {
    const { worldToPixel } = sceneProjection(), at = (x: number, y: number, z: number) => { const [px, py] = worldToPixel([x, y, z]); return [px / 1920, py / 1080]; };
    expect(lookPoint({ at: "joey" }, scene)!.at).toEqual(at(2, 1, 10));
    expect(lookPoint({ at: "joey" }, scene, { joey: [5, 1, 10] })!.at).toEqual(at(5, 1, 10));
    expect(lookPoint({ at: "door" }, scene)!.at).toEqual(at(-3, 2, 5));
    expect(lookPoint({ at: [0.1, 0.9], depth: -0.5 }, scene)).toEqual({ at: [0.1, 0.9], depth: -0.5 });
  });
  it("nothing for the player, for the way back and for what is not there", () => {
    for (const at of ["player", "nobody", null]) expect(lookPoint({ at }, scene)).toBeNull();
  });
  it("it sets off and arrives gently; without time, it is a cut", () => {
    expect([0, 400, 800, 9000].map((t) => lookProgress(t, 800))).toEqual([0, 0.5, 1, 1]);
    expect(lookProgress(80, 800)).toBeLessThan(0.05);
    expect(lookProgress(0, 0)).toBe(1);
  });
});

describe("act.lookAt and act.lookBack", () => {
  let h: Harness;
  beforeEach(() => { resetStores(); useCameraLookStore.setState({ look: null }); });
  afterEach(() => { h?.rt.dispose(); useCameraLookStore.setState({ look: null }); });

  it("it waits until the camera gets there, and it goes back on its own at the end of the script", async () => {
    h = setup();
    const run = h.rt.runScript([act.lookAt("player", { ms: 300 }), act.setFlag("seen")]);
    await flush();
    expect(getCameraLookState().look).toMatchObject({ at: "player", ms: 300, sceneId: "seq-a" });
    const { id } = getCameraLookState().look!;
    h.clock.advance(299);
    await flush();
    expect(getCameraLookState().look!.id).toBe(id);
    h.clock.advance(1);
    expect(await run.done).toBe("finished");
    expect(getCameraLookState().look).toMatchObject({ at: null, id: id + 1 });
  });
  it("without waiting, the script goes on at once", async () => {
    h = setup();
    expect(await h.rt.runScript([act.lookAt([0.2, 0.5], { wait: false }), act.lookBack({ ms: 0 })]).done).toBe("finished");
    expect(getCameraLookState().look).toMatchObject({ at: null, ms: 0, id: 2 }); // once: it had already let go
  });
  it("on being skipped it goes back too, unless another script has it", async () => {
    h = setup();
    const one = h.rt.runScript([act.lookAt([0.2, 0.5]), act.wait(5000)]);
    await flush();
    one.cancel();
    expect(getCameraLookState().look!.at).toBeNull();
    const two = h.rt.runScript([act.lookAt([0.2, 0.5], { ms: 0 }), act.wait(5000)]);
    await flush();
    const other = h.rt.runScript([act.lookAt([0.8, 0.5], { ms: 0 }), act.wait(5000)], { lane: "other" });
    await flush();
    two.cancel();
    expect(getCameraLookState().look!.at).toEqual([0.8, 0.5]);
    other.cancel();
  });
});

it("validateContent: what is looked at has to be there, and the numbers have to make sense", () => {
  const scene = (script: ReturnType<typeof act.lookAt>[]) => ({ id: "a", label: "a", background: "", playerSpawn: [0, 0, 0], ground, walls: [], hotspots: [{ id: "h", label: "h", position: [0, 0, 0], halfSize: [1, 1], verbs: { use: [{ do: script }] } }] }) as unknown as GameSceneConfig;
  const codes = (...script: ReturnType<typeof act.lookAt>[]) => validateContent({ scenes: [scene(script)] }).map(({ code }) => code).filter((code) => code.endsWith("-look"));
  expect(codes(act.lookAt("h"), act.lookAt("player"), act.lookAt([0.5, 0.5], { zoom: 2 }), act.lookBack())).toEqual([]);
  expect(codes(act.lookAt("ghost"))).toEqual(["unknown-look"]);
  expect(codes(act.lookAt("h", { ms: -1 }), act.lookAt([NaN, 0]))).toEqual(["invalid-look", "invalid-look"]);
});

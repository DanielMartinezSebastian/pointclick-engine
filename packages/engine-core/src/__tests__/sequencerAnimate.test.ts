import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { act, getWorldState, validateContent, type GameRuntime } from "../index";
import { getSceneAnimationState } from "../advanced";
import { flush, makeScene, resetStores, setup, type Harness } from "./sequencerHarness";

let h: Harness;
let rt: GameRuntime;

beforeEach(() => {
  resetStores();
  getSceneAnimationState().reset();
});
afterEach(() => {
  h?.rt.dispose();
  resetStores();
  getSceneAnimationState().reset();
});

describe("setPoses", () => {
  it("pone, esconde y devuelve dibujos sin tocar los demás", () => {
    const pose = { image: "/a.png", rect: [0, 0, 0.1, 0.1] as [number, number, number, number] }, state = getSceneAnimationState;
    state().setPoses({ player: pose, fish: null });
    state().setPoses({ fish: undefined, crate: pose });
    expect(state().poses).toEqual({ player: pose, crate: pose });
    state().clearPoses();
    expect(state().poses).toEqual({});
  });
});

describe("act.animate", () => {
  it("anota la petición por objetivo y sigue sin esperar", async () => {
    h = setup({ instantWalk: false });
    rt = h.rt;
    const run = rt.runScript([act.animate("globe", "spin"), act.setFlag("after")]);
    await flush();
    expect(getSceneAnimationState().requests.globe).toMatchObject({ animation: "spin", done: false });
    expect(getWorldState().flags.after).toBe(true);
    expect(await run.done).toBe("finished");
  });

  it("con wait, el guion sigue cuando el renderer la marca como terminada", async () => {
    h = setup({ instantWalk: false });
    rt = h.rt;
    const run = rt.runScript([act.animate("player", "take", { wait: true }), act.setFlag("taken")]);
    await flush();
    expect(getWorldState().flags.taken).toBeUndefined();
    const request = getSceneAnimationState().requests.player!;
    getSceneAnimationState().finish("player", request.seq);
    await flush();
    expect(getWorldState().flags.taken).toBe(true);
    expect(await run.done).toBe("finished");
  });

  it("una petición nueva del mismo objetivo libera a quien esperaba la anterior", async () => {
    h = setup({ instantWalk: false });
    rt = h.rt;
    const run = rt.runScript([act.animate("trevor", "talk", { wait: true }), act.setFlag("done")]);
    await flush();
    getSceneAnimationState().play("trevor", "idle");
    await flush();
    expect(getWorldState().flags.done).toBe(true);
    expect(await run.done).toBe("finished");
  });

  it("sin renderer (instantWalk) no se bloquea", async () => {
    h = setup({ instantWalk: true });
    rt = h.rt;
    const run = rt.runScript([act.animate("player", "take", { wait: true }), act.setFlag("taken")]);
    await flush();
    expect(getWorldState().flags.taken).toBe(true);
    expect(await run.done).toBe("finished");
  });

  it("validateContent reconoce la acción y los sprites de escena", () => {
    const scene = makeScene("anim", {
      sprites: [{ id: "globe", animation: "still", animations: { still: { frames: [{ image: "/g.png", rect: [0, 0, 0.1, 0.1] }] } } }],
      hotspots: [{ id: "globe-spot", label: "globe", position: [0, 0, 0], halfSize: [1, 1, 1], verbs: { use: [{ do: [act.animate("globe", "spin", { wait: true })] }] } }],
    });
    expect(validateContent({ scenes: [scene], items: [] }).filter((i) => i.severity === "error")).toEqual([]);
  });
});

describe("act.npcWalkTo", () => {
  it("con wait, el guion sigue cuando el renderer marca la llegada; null vuelve a seguir sin esperar", async () => {
    h = setup({ instantWalk: false });
    rt = h.rt;
    const run = rt.runScript([act.npcWalkTo("joey", [1, 0, 2], { wait: true }), act.setFlag("there"), act.npcWalkTo("joey", null), act.setFlag("back")]);
    await flush();
    expect(getWorldState().flags.there).toBeUndefined();
    const walk = getSceneAnimationState().walks.joey!;
    expect(walk.position).toEqual([1, 0, 2]);
    getSceneAnimationState().arrive("joey", walk.seq);
    await flush();
    expect(getWorldState().flags.back).toBe(true);
    expect(getSceneAnimationState().walks.joey).toMatchObject({ position: null, done: true });
    expect(await run.done).toBe("finished");
  });
});

describe("act.face", () => {
  it("anota la orientación del jugador sin esperar", async () => {
    h = setup({ instantWalk: false });
    rt = h.rt;
    const run = rt.runScript([act.face("east"), act.setFlag("turned")]);
    expect(await run.done).toBe("finished");
    expect(getWorldState().flags.turned).toBe(true);
    expect(getSceneAnimationState().face?.facing).toBe("east");
  });
});

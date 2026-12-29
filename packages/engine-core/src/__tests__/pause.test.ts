import { afterEach, describe, expect, it } from "vitest";
import { act, createGameRuntime, getPauseState, getWorldState, resetGameState, type GameRuntime, type GameSceneConfig } from "../index";
import { createPausableClock, HeadlessClock, npcMotionKey, useNpcMotionStore } from "../advanced";

describe("createPausableClock", () => {
  it("stopped, it neither moves nor fires, and afterwards what was missing is left", () => {
    const inner = new HeadlessClock(), clock = createPausableClock(inner), fired: string[] = [];
    clock.setTimeout(() => fired.push("a"), 100);
    inner.advance(60);
    clock.pause();
    clock.setTimeout(() => fired.push("b"), 10); // asked for while paused
    inner.advance(5000);
    expect(clock.now()).toBe(60);
    expect(fired).toEqual([]);
    clock.resume();
    inner.advance(39);
    expect(fired).toEqual(["b"]);
    inner.advance(1);
    expect(fired).toEqual(["b", "a"]);
    expect(clock.now()).toBe(100);
  });

  it("a wait can be cancelled during the pause, and pausing twice does not count twice", () => {
    const inner = new HeadlessClock(), clock = createPausableClock(inner);
    let fired = false;
    const cancel = clock.setTimeout(() => { fired = true; }, 10);
    clock.pause(); inner.advance(20); clock.pause(); inner.advance(20);
    cancel();
    clock.resume(); clock.resume();
    inner.advance(100);
    expect(fired).toBe(false);
    expect(clock.now()).toBe(100);
  });
});

const scene = (id: string): GameSceneConfig => ({
  id, label: id, background: "/bg.png", playerSpawn: [0, 0, 0], ground: { minX: -9, maxX: 9, minZ: -9, maxZ: 9, y: 0 }, walls: [], interactions: [],
  npcs: [{ id: "bob", name: "Bob", characterId: "bob", position: [0, 0, 0], facing: "south" }],
});
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

describe("runtime.pause", () => {
  let runtime: GameRuntime;
  afterEach(() => { runtime.dispose(); resetGameState(); });

  it("stops scripts and NPC walks, in another room too, and resumes them without jumps", async () => {
    const clock = new HeadlessClock();
    runtime = createGameRuntime({ scenes: [scene("here"), scene("away")], clock });
    runtime.executeCommand({ type: "scene:set", sceneId: "here" });
    const events: string[] = [];
    runtime.on("game:paused", () => events.push("paused"));
    runtime.on("game:resumed", () => events.push("resumed"));
    void runtime.runScript([act.wait(1000), act.setFlag("done")]);
    void runtime.runScript([act.npcWalkTo("bob", [6, 0, 0], { sceneId: "away", speed: 1, wait: true })], { lane: "bob" });
    const x = () => useNpcMotionStore.getState().actors[npcMotionKey("away", "bob")]?.position[0] ?? 0;
    const step = async (ms: number) => { for (let t = 0; t < ms; t += 20) { clock.advance(20); await flush(); } };
    await step(500);
    const before = x();
    expect(before).toBeGreaterThan(0);

    runtime.pause();
    expect(getPauseState().paused).toBe(true);
    await step(20_000);
    expect(x()).toBe(before);
    expect(getWorldState().flags.done).toBeUndefined();

    runtime.resume();
    await step(100);
    expect(x()).toBeGreaterThan(before);
    expect(x()).toBeLessThan(before + 0.3);
    expect(getWorldState().flags.done).toBeUndefined();
    await step(500);
    expect(getWorldState().flags.done).toBe(true);
    expect(events).toEqual(["paused", "resumed"]);
  });

  it("after unmounting while paused, the next game does not start stopped", () => {
    runtime = createGameRuntime({ scenes: [scene("here")] });
    runtime.pause();
    runtime.dispose();
    expect(getPauseState().paused).toBe(false);
  });
});

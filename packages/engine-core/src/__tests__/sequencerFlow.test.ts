import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act, branch, cond, createGameRuntime, getWorldState, otherwise, type Branch, type ConditionContext, type GameRuntime, useSpeechStore } from "../index";
import { getConditionContext, pickBranch } from "../advanced";
import { HeadlessClock } from "../ports/headlessClock";
import {
  dismissDialog,
  flush,
  getInputLockState,
  makeScene,
  resetStores,
  setup,
  trackBusSubscriptions,
  type Harness,
} from "./sequencerHarness";

let h: Harness;
let rt: GameRuntime;
let clock: HeadlessClock;

function start(opts?: Parameters<typeof setup>[0]) {
  h = setup(opts);
  rt = h.rt;
  clock = h.clock;
}

const names = () => h.events.filter((e) => e.type === "custom").map((e) => (e as { name: string }).name);

beforeEach(resetStores);
afterEach(() => {
  h?.rt.dispose();
  resetStores();
  vi.restoreAllMocks();
});

describe("sequencer: queue and interruption", () => {
  it("an empty script ends and emits started/finished", async () => {
    start({ record: ["script:started", "script:finished"] });
    const run = rt.runScript([]);
    expect(await run.done).toBe("finished");
    expect(h.events).toEqual([
      { type: "script:started", id: 1 },
      { type: "script:finished", id: 1, result: "finished" },
    ]);
  });

  it("ids go up one by one", async () => {
    start({ record: ["script:started"] });
    await rt.runScript([]).done;
    await rt.runScript([]).done;
    expect(h.events).toEqual([
      { type: "script:started", id: 1 },
      { type: "script:started", id: 2 },
    ]);
  });

  it("a second script waits in the queue (FIFO)", async () => {
    start({ record: ["custom", "script:started"] });
    const a = rt.runScript([act.wait(10), act.emit("a")]);
    const b = rt.runScript([act.emit("b")]);
    const c = rt.runScript([act.emit("c")]);
    await flush();
    expect(names()).toEqual([]);
    expect(h.events.filter((e) => e.type === "script:started")).toHaveLength(1);
    clock.advance(10);
    await flush();
    expect(names()).toEqual(["a", "b", "c"]);
    expect(await Promise.all([a.done, b.done, c.done])).toEqual(["finished", "finished", "finished"]);
  });

  it("interrupt cancels the current one and empties the queue", async () => {
    start({ record: ["custom"] });
    const a = rt.runScript([act.wait(10), act.emit("a")]);
    const queued = rt.runScript([act.emit("queued")]);
    const urgent = rt.runScript([act.emit("urgent")], { interrupt: true });
    await flush();
    expect(await a.done).toBe("cancelled");
    expect(await queued.done).toBe("cancelled");
    expect(await urgent.done).toBe("finished");
    clock.advance(10);
    await flush();
    expect(names()).toEqual(["urgent"]);
  });

  it("interrupt with nothing under way behaves like a normal run", async () => {
    start();
    const run = rt.runScript([act.setFlag("x")], { interrupt: true });
    expect(await run.done).toBe("finished");
    expect(getWorldState().flags.x).toBe(true);
  });

  it("script:run dispatches the script; interrupt travels in the command", async () => {
    start({ record: ["custom"] });
    rt.executeCommand({ type: "script:run", script: [act.wait(5), act.emit("slow")] });
    rt.executeCommand({ type: "script:run", script: [act.emit("fast")], interrupt: true });
    await flush();
    clock.advance(5);
    await flush();
    expect(names()).toEqual(["fast"]);
  });
});

describe("sequencer: cancelling", () => {
  it("cancel() halfway through say drops the subscription and resolves cancelled", async () => {
    start({ record: ["custom"] });
    const run = rt.runScript([act.say("k"), act.emit("after")]);
    await flush();
    run.cancel();
    expect(await run.done).toBe("cancelled");
    dismissDialog(rt);
    await flush();
    expect(names()).toEqual([]);
  });

  it("going through an exit cuts the current script, and the change of scene closes its bubble", async () => {
    start({ record: ["custom"] });
    const run = rt.runScript([act.say("npc.line", "npc"), act.say("david.line"), act.emit("after")]);
    await flush();
    rt.emit({ type: "transition:triggered", transitionId: "go", targetSceneId: "seq-b" });
    expect(await run.done).toBe("cancelled");
    rt.executeCommand({ type: "scene:set", sceneId: "seq-b" });
    await flush();
    expect(useSpeechStore.getState().visible).toBe(false);
    expect(useSpeechStore.getState().key).toBe("npc.line");
    expect(names()).toEqual([]);
  });

  it("a changeScene of the script itself does not cut it: it goes on in the new scene", async () => {
    start({ record: ["custom"] });
    const run = rt.runScript([act.changeScene("seq-b"), act.say("arrived"), act.emit("after")]);
    await flush();
    expect(useSpeechStore.getState()).toMatchObject({ visible: true, key: "arrived" });
    dismissDialog(rt);
    expect(await run.done).toBe("finished");
    expect(names()).toEqual(["after"]);
  });

  it("cancel() halfway through wait cancels the timer", async () => {
    start({ record: ["custom"] });
    const run = rt.runScript([act.wait(50), act.emit("after")]);
    await flush();
    expect(clock.pending()).toBe(1);
    run.cancel();
    expect(clock.pending()).toBe(0);
    expect(await run.done).toBe("cancelled");
    clock.advance(100);
    await flush();
    expect(names()).toEqual([]);
  });

  it("cancel() halfway through walkTo ignores the walkCompleted that follows", async () => {
    start({ instantWalk: false, record: ["custom"] });
    const run = rt.runScript([act.walkTo([3, 0, 3]), act.emit("after")]);
    await flush();
    run.cancel();
    expect(await run.done).toBe("cancelled");
    rt.emit({ type: "player:walkCompleted", position: [3, 0, 3] });
    await flush();
    expect(names()).toEqual([]);
  });

  it("cancel() is idempotent and does not affect scripts that have ended", async () => {
    start({ record: ["script:finished"] });
    const run = rt.runScript([]);
    await run.done;
    run.cancel();
    run.cancel();
    expect(h.events).toHaveLength(1);
    expect(await run.done).toBe("finished");
  });

  it("cancel() of a queued script takes it out of the queue without running it", async () => {
    start({ record: ["custom", "script:started", "script:finished"] });
    rt.runScript([act.wait(10)]);
    const queued = rt.runScript([act.emit("queued")]);
    queued.cancel();
    expect(await queued.done).toBe("cancelled");
    clock.advance(10);
    await flush();
    expect(names()).toEqual([]);
    // The one cancelled in the queue never started: it has no started/finished.
    expect(h.events.filter((e) => e.type === "script:started")).toHaveLength(1);
  });

  it("script:cancelAll cancels the current one and the queue", async () => {
    start({ record: ["custom"] });
    const a = rt.runScript([act.wait(10), act.emit("a")]);
    const b = rt.runScript([act.emit("b")]);
    rt.executeCommand({ type: "script:cancelAll" });
    expect(await a.done).toBe("cancelled");
    expect(await b.done).toBe("cancelled");
    clock.advance(10);
    await flush();
    expect(names()).toEqual([]);
  });

  it("after cancelAll another script can be launched", async () => {
    start();
    rt.runScript([act.wait(10)]);
    rt.executeCommand({ type: "script:cancelAll" });
    const run = rt.runScript([act.setFlag("again")]);
    expect(await run.done).toBe("finished");
    expect(getWorldState().flags.again).toBe(true);
  });
});

describe("sequencer: input lock", () => {
  it("released at the end even if the script does not release it", async () => {
    start({ record: ["input:lockChanged"] });
    const run = rt.runScript([act.lockInput(true), act.wait(5)]);
    await flush();
    expect(getInputLockState().inputLocked).toBe(true);
    clock.advance(5);
    await flush();
    expect(await run.done).toBe("finished");
    expect(getInputLockState().inputLocked).toBe(false);
    expect(h.events).toEqual([
      { type: "input:lockChanged", locked: true },
      { type: "input:lockChanged", locked: false },
    ]);
  });

  it("released on cancelling", async () => {
    start({ record: ["input:lockChanged"] });
    const run = rt.runScript([act.lockInput(true), act.say("k")]);
    await flush();
    expect(getInputLockState().inputLocked).toBe(true);
    run.cancel();
    expect(getInputLockState().inputLocked).toBe(false);
    expect(await run.done).toBe("cancelled");
    expect(h.events.at(-1)).toEqual({ type: "input:lockChanged", locked: false });
  });

  it("released on interrupting with another script", async () => {
    start();
    rt.runScript([act.lockInput(true), act.wait(100)]);
    await flush();
    const next = rt.runScript([act.setFlag("x")], { interrupt: true });
    expect(await next.done).toBe("finished");
    expect(getInputLockState().inputLocked).toBe(false);
  });
});

describe("sequencer: unknown actions", () => {
  it("warns once per shape, skips it and goes on", async () => {
    start();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const bad = { teleport: 1 } as never;
    const run = rt.runScript([bad, bad, { other: 2 } as never, act.setFlag("after")]);
    await flush();
    expect(warn).toHaveBeenCalledTimes(2);
    expect(getWorldState().flags.after).toBe(true);
    expect(await run.done).toBe("finished");
  });

  it("null, numbers and a script that is not an array do not throw", async () => {
    start();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await rt.runScript([null as never, 5 as never, act.setFlag("ok")]).done).toBe("finished");
    expect(await rt.runScript(undefined as never).done).toBe("finished");
    expect(getWorldState().flags.ok).toBe(true);
  });
});

describe("pickBranch and constructors", () => {
  const ctx = (flags: Record<string, boolean> = {}): ConditionContext => ({
    flags,
    inventory: [],
    placedItems: [],
    sceneId: "s",
    visitedSceneIds: [],
  });

  it("returns the first branch that holds", () => {
    const branches: Branch[] = [
      branch(cond.flag("a"), act.emit("A")),
      branch(cond.flag("b"), act.emit("B")),
      otherwise(act.emit("D")),
    ];
    expect(pickBranch(branches, ctx({ b: true }))).toEqual([act.emit("B")]);
    expect(pickBranch(branches, ctx({ a: true, b: true }))).toEqual([act.emit("A")]);
    expect(pickBranch(branches, ctx())).toEqual([act.emit("D")]);
  });

  it("without when it always holds", () => {
    expect(pickBranch([{ do: [act.wait(1)] }], ctx())).toEqual([act.wait(1)]);
  });

  it("undefined, empty or no branch -> null", () => {
    expect(pickBranch(undefined, ctx())).toBeNull();
    expect(pickBranch([], ctx())).toBeNull();
    expect(pickBranch([branch(cond.flag("a"), act.wait(1))], ctx())).toBeNull();
  });

  it("works with getConditionContext, and the result can be run", async () => {
    start();
    getWorldState().setFlag("door", true);
    const script = pickBranch([branch(cond.flag("door"), act.setFlag("opened"))], getConditionContext());
    expect(script).not.toBeNull();
    expect(await rt.runScript(script!).done).toBe("finished");
    expect(getWorldState().flags.opened).toBe(true);
  });

  it("the constructors make plain, serialisable objects", () => {
    const script = [
      act.say("k", "Ana"),
      act.setFlag("f", 2),
      act.giveItem("i"),
      act.changeScene("s", [1, 0, 1]),
      act.emit("e", { x: 1 }),
      act.call("c", [1]),
      act.startDialogue("d"),
    ];
    expect(JSON.parse(JSON.stringify(script))).toEqual(script);
    expect(act.say("k")).toEqual({ say: "k" });
    expect(act.setFlag("f")).toEqual({ setFlag: "f" });
  });
});

describe("sequencer: life cycle of the runtime", () => {
  it("dispose with a script under way cancels it, releases the lock and emits finished", async () => {
    start({ record: ["script:finished"] });
    const run = rt.runScript([act.lockInput(true), act.wait(100)]);
    const queued = rt.runScript([act.setFlag("never")]);
    await flush();
    rt.dispose();
    expect(await run.done).toBe("cancelled");
    expect(await queued.done).toBe("cancelled");
    expect(getInputLockState().inputLocked).toBe(false);
    expect(h.events).toEqual([{ type: "script:finished", id: 1, result: "cancelled" }]);
    expect(clock.pending()).toBe(0);
    clock.advance(100);
    await flush();
    expect(getWorldState().flags.never).toBeUndefined();
  });

  it("runScript after dispose resolves cancelled without running", async () => {
    start();
    rt.dispose();
    expect(await rt.runScript([act.setFlag("x")]).done).toBe("cancelled");
    expect(getWorldState().flags.x).toBeUndefined();
  });

  it("two runtimes in a row leave no subscriptions", async () => {
    const tracker = trackBusSubscriptions();
    for (let i = 0; i < 2; i++) {
      const clk = new HeadlessClock();
      const r = createGameRuntime({ scenes: [makeScene("seq-a")], clock: clk, instantWalk: true });
      r.executeCommand({ type: "scene:set", sceneId: "seq-a" });
      const base = tracker.active();
      const s1 = r.runScript([act.say("k"), act.walkTo([2, 0, 2])]);
      await flush();
      expect(tracker.active()).toBeGreaterThan(base);
      s1.cancel();
      expect(tracker.active()).toBe(base);
      const s2 = r.runScript([act.walkTo([3, 0, 3]), act.wait(1)]);
      await flush();
      clk.advance(1);
      await flush();
      expect(await s2.done).toBe("finished");
      expect(tracker.active()).toBe(base);
      r.dispose();
    }
    expect(tracker.active()).toBe(0);
  });

  it("the script of the previous runtime does not mix with that of the next", async () => {
    start();
    rt.runScript([act.say("old"), act.setFlag("old-after")]);
    await flush();
    rt.dispose();
    h = setup();
    rt = h.rt;
    const run = rt.runScript([act.setFlag("new")]);
    expect(await run.done).toBe("finished");
    dismissDialog(rt);
    await flush();
    expect(getWorldState().flags["old-after"]).toBeUndefined();
  });

  it("registerExecutor lets startDialogue be replaced without touching the loop", async () => {
    start();
    // Internal extension point: the contract is checked here with an independent sequencer.
    const { createSequencer } = await import("../game/narrative/sequencer");
    const emitted: unknown[] = [];
    const seq = createSequencer({
      execute: () => {},
      emit: (e) => emitted.push(e),
      on: () => () => {},
      clock: new HeadlessClock(),
      instantWalk: true,
      getItem: () => undefined,
    });
    const seen: string[] = [];
    seq.registerExecutor("startDialogue", (a) => {
      seen.push((a as { startDialogue: string }).startDialogue);
    });
    expect(await seq.run([act.startDialogue("tree-1")]).done).toBe("finished");
    expect(seen).toEqual(["tree-1"]);
  });
});

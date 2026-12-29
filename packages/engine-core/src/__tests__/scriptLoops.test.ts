import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, branch, cond, getSceneState, getWorldState, type Action } from "../index";
import { flush, resetStores, setup, type Harness } from "./sequencerHarness";

let h: Harness;
beforeEach(() => { resetStores(); h = setup(); });
afterEach(() => { h.rt.dispose(); resetStores(); });
const flags = () => getWorldState().flags;
const run = (...script: Action[]) => {
  let result = "";
  void h.rt.runScript(script).done.then((r) => { result = r; });
  return () => result;
};
async function tick(ms: number, times = 1) {
  for (let i = 0; i < times; i++) { h.clock.advance(ms); await flush(); }
}

describe("loops and waits of the scripts", () => {
  it("repeats while the condition holds, checked after each turn", async () => {
    const done = run(act.loop([act.addFlag("n"), act.wait(10)], { while: cond.flag("n", { lte: 2 }) }));
    await flush(); await tick(10, 5);
    expect([flags().n, done()]).toEqual([3, "finished"]);
  });
  it("leaves the loop asked for and goes on after it; with again it starts another turn", async () => {
    const done = run(
      act.loop([act.loop([act.addFlag("a"), act.leave("out"), act.setFlag("never")]), act.setFlag("never")], { label: "out" }),
      act.loop([act.addFlag("b"), act.branch(branch(cond.flag("b", { lte: 2 }), act.leave(true, { again: true }))), act.setFlag("last"), act.leave()]),
      act.setFlag("after"),
    );
    await flush(); await tick(16, 6);
    expect([flags().a, flags().b, flags().last, flags().after, flags().never, done()]).toEqual([1, 3, true, true, undefined, "finished"]);
  });
  it("a loop without waits yields and can be cancelled", async () => {
    const script = h.rt.runScript([act.loop([act.addFlag("n")])], { lane: "ambient" });
    await flush(); await tick(16, 4);
    const n = Number(flags().n);
    expect(n).toBeGreaterThan(2);
    expect(n).toBeLessThan(8);
    script.cancel(); await tick(16, 4);
    expect(flags().n).toBe(n);
  });
  it("paused, it ends the current action, and on resuming it goes on where it was", async () => {
    const script = h.rt.runScript([act.addFlag("n"), act.wait(10), act.addFlag("n"), act.wait(10), act.addFlag("n")], { lane: "walker" });
    await flush(); script.pause(); await tick(10, 5);
    expect(flags().n).toBe(1);
    script.resume(); await flush(); await tick(10, 2);
    expect(flags().n).toBe(3);
  });
  it("tells where it is and resumes at the same action, inside branches and loops", async () => {
    const script: Action[] = [act.addFlag("start"), act.loop([
      act.branch(branch(cond.flag("other"), act.addFlag("bad")), { do: [act.addFlag("in"), act.wait(10), act.addFlag("out")] }), act.leave(),
    ]), act.setFlag("end")];
    const first = h.rt.runScript(script, { lane: "a" });
    await flush();
    const from = JSON.parse(JSON.stringify(first.position())) as number[];
    first.cancel(); expect(first.position()).toBeNull();
    h.rt.executeCommand({ type: "state:setFlag", name: "other", value: true });
    const second = h.rt.runScript(script, { lane: "a", from });
    await flush(); await tick(10, 2);
    expect([flags().start, flags().in, flags().out, flags().bad, flags().end]).toEqual([1, 1, 1, undefined, true]);
    expect(second.position()).toBeNull();
  });
  it("the position does not grow even if each turn ends with a jump", async () => {
    const script = h.rt.runScript([act.loop([act.wait(10), { branch: [{ do: [act.leave(true, { again: true })] }] }])], { lane: "a" });
    await flush(); await tick(10, 6);
    expect(script.position()).toEqual([0, 0, 0, 0]);
    script.cancel();
  });
  it("placePlayer places the player without walking", async () => {
    run(act.placePlayer([1, 2, 3])); await flush();
    expect(getSceneState().playerPosition).toEqual([1, 2, 3]);
    expect(getSceneState().placement).toEqual([1, 2, 3]);
  });
  it("waitUntil waits for the condition, and setRandom gives an integer within the maximum", async () => {
    const done = run(act.waitUntil(cond.all(cond.flag("x"), cond.not(cond.flag("y")))), act.setRandom("r", 3));
    const set = (name: string, value: boolean) => h.rt.executeCommand({ type: "state:setFlag", name, value });
    set("y", true); set("x", true);
    await flush(); expect(done()).toBe("");
    set("y", false);
    await flush(); expect(done()).toBe("finished");
    expect([0, 1, 2, 3]).toContain(flags().r);
  });
});

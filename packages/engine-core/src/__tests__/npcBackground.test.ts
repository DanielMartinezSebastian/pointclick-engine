import { afterEach, expect, it } from "vitest";
import { act, branch, otherwise } from "../game/narrative/actions";
import { cond } from "../game/narrative/conditions";
import { createGameRuntime } from "../game/runtime/createGameRuntime";
import type { GameRuntime, GameSceneConfig } from "../game/runtime/types";
import { resetGameState } from "../game/state/saveGame";
import { getInputLockState } from "../game/state/inputLockStore";
import { getWorldState } from "../game/state/worldStateStore";
import { npcMotionKey, useNpcMotionStore } from "../game/state/npcMotionStore";
import { HeadlessClock } from "../ports/headlessClock";

let runtime: GameRuntime;
afterEach(() => { runtime?.dispose(); resetGameState(); });
const flush = async () => { for (let i = 0; i < 80; i++) await Promise.resolve(); };
const room = (id: string): GameSceneConfig => ({ id, label: id, background: "", playerSpawn: [0, 0, 0],
  ground: { minX: -10, maxX: 10, minZ: -10, maxZ: 10, y: -2.5 }, walls: [], interactions: [],
  npcs: [{ id: "worker", name: "worker", characterId: "worker", position: [0, 0, 0] }],
});

it("the queues of the NPCs do not hold the player and keep their own FIFO order", async () => {
  const clock = new HeadlessClock(); runtime = createGameRuntime({ clock });
  const npc = runtime.runScript([act.wait(1000), act.setFlag("npc.first")], { lane: "npc" });
  const later = runtime.runScript([act.setFlag("npc.second")], { lane: "npc" });
  await runtime.runScript([act.setFlag("player.free")]).done;
  expect(getWorldState().flags).toEqual({ "player.free": true });
  clock.advance(1000); await Promise.all([npc.done, later.done]);
  expect(getWorldState().flags["npc.second"]).toBe(true);
});

it("interrupting a queue does not cancel another, and the lock stays until every owner lets go", async () => {
  const clock = new HeadlessClock(); runtime = createGameRuntime({ clock });
  const npc = runtime.runScript([act.lockInput(true), act.wait(1000)], { lane: "npc" });
  await flush();
  const player = runtime.runScript([act.lockInput(true), act.wait(500)]); await flush();
  clock.advance(500); await player.done;
  expect(getInputLockState().inputLocked).toBe(true);
  const replacement = runtime.runScript([act.setFlag("player.replaced")], { interrupt: true });
  await replacement.done;
  clock.advance(500); await npc.done;
  expect(getInputLockState().inputLocked).toBe(false);
});

it("a walk in a given scene goes on off-screen and ends by the clock, without a renderer", async () => {
  const clock = new HeadlessClock(); runtime = createGameRuntime({ scenes: [room("a"), room("b")], clock });
  runtime.executeCommand({ type: "scene:set", sceneId: "a" });
  const run = runtime.runScript([act.npcWalkTo("worker", [4, 0, 0], { sceneId: "a", speed: 2, wait: true }), act.setFlag("arrived")], { lane: "npc" });
  await flush(); clock.advance(1000); await flush();
  expect(useNpcMotionStore.getState().actors[npcMotionKey("a", "worker")]!.position[0]).toBeCloseTo(2);
  runtime.executeCommand({ type: "scene:set", sceneId: "b" });
  clock.advance(1000); await run.done;
  expect(getWorldState().flags.arrived).toBe(true);
  expect(useNpcMotionStore.getState().actors[npcMotionKey("a", "worker")]!.position).toEqual([4, 0, 0]);
});

it("cancelling the script stops its walk, and dispose clears timers and poses", async () => {
  const clock = new HeadlessClock(); runtime = createGameRuntime({ scenes: [room("a")], clock });
  const run = runtime.runScript([act.npcWalkTo("worker", [8, 0, 0], { sceneId: "a", speed: 1, wait: true }), act.setFlag("wrong")], { lane: "npc" });
  await flush(); clock.advance(1000); run.cancel(); await run.done;
  const position = useNpcMotionStore.getState().actors[npcMotionKey("a", "worker")]!.position;
  clock.advance(10000); await flush();
  expect(useNpcMotionStore.getState().actors[npcMotionKey("a", "worker")]!.position).toEqual(position);
  expect(getWorldState().flags.wrong).toBeUndefined();
  runtime.runScript([act.animate("worker", "repair", { sceneId: "a", durationMs: 500, wait: true })], { lane: "npc" });
  await flush(); expect(clock.pending()).toBe(1);
  runtime.dispose(); expect(clock.pending()).toBe(0);
  expect(useNpcMotionStore.getState().actors).toEqual({});
});

it("fractional lengths do not schedule a loop of zero ms timers", async () => {
  const clock = new HeadlessClock(); runtime = createGameRuntime({ scenes: [room("a")], clock });
  const run = runtime.runScript([act.npcWalkTo("worker", [3.71389, 0, -1.23], { sceneId: "a", speed: 4.2, wait: true })], { lane: "npc" });
  await flush(); clock.advance(10000); await run.done;
  expect(clock.pending()).toBe(0);
  expect(useNpcMotionStore.getState().actors[npcMotionKey("a", "worker")]!.position[0]).toBeCloseTo(3.71389);
});

it("releasing an order in a given scene gives control back to the renderer and cancels its clock", async () => {
  const clock = new HeadlessClock(); runtime = createGameRuntime({ scenes: [room("a")], clock });
  const run = runtime.runScript([act.npcWalkTo("worker", [8, 0, 0], { sceneId: "a", speed: 1, wait: true })], { lane: "npc" });
  await flush(); clock.advance(1000);
  await runtime.runScript([act.npcWalkTo("worker", null, { sceneId: "a" })]).done;
  await run.done;
  expect(useNpcMotionStore.getState().actors[npcMotionKey("a", "worker")]).toBeUndefined();
  expect(clock.pending()).toBe(0);
});

it("starting again cancels every queue before cleaning the state of the game", async () => {
  const clock = new HeadlessClock(); runtime = createGameRuntime({ scenes: [room("a")], clock });
  const run = runtime.runScript([act.npcWalkTo("worker", [8, 0, 0], { sceneId: "a", speed: 1, wait: true }), act.setFlag("stale")], { lane: "npc" });
  await flush(); clock.advance(1000);
  runtime.executeCommand({ type: "game:reset" });
  expect(await run.done).toBe("cancelled");
  clock.advance(20000); await flush();
  expect(clock.pending()).toBe(0);
  expect(getWorldState().flags).toEqual({});
  expect(useNpcMotionStore.getState().actors).toEqual({});
});

it("waitForFlag syncs two queues without polling, and cancelling does not resume the script", async () => {
  runtime = createGameRuntime();
  const run = runtime.runScript([act.waitForFlag("ready"), act.setFlag("met")]);
  await flush(); expect(getWorldState().flags.met).toBeUndefined();
  await runtime.runScript([act.setFlag("ready")], { lane: "npc" }).done;
  await run.done; expect(getWorldState().flags.met).toBe(true);
  const cancelled = runtime.runScript([act.waitForFlag("never"), act.setFlag("bad")]);
  await flush(); cancelled.cancel();
  runtime.executeCommand({ type: "state:setFlag", name: "never", value: true });
  await flush(); expect(getWorldState().flags.bad).toBeUndefined();
});

it("the hotspot checks its conditions again on arrival, in case an NPC came back during the walk", async () => {
  const scene = room("a"); scene.hotspots = [{ id: "cupboard", label: "cupboard", position: [8, 0, 0], halfSize: [1, 1, 1], approach: [8, 0, 0], verbs: {
    use: [branch(cond.flag("away"), act.setFlag("stolen")), otherwise(act.setFlag("caught"))],
  } }];
  runtime = createGameRuntime({ scenes: [scene] });
  runtime.executeCommand({ type: "scene:set", sceneId: "a" });
  runtime.executeCommand({ type: "state:setFlag", name: "away", value: true });
  runtime.executeCommand({ type: "hotspot:interact", hotspotId: "cupboard", verb: "use" });
  await flush();
  runtime.executeCommand({ type: "state:setFlag", name: "away", value: false });
  runtime.emit({ type: "player:walkCompleted", position: [8, 0, 0] }); await flush();
  expect(getWorldState().flags.stolen).toBeUndefined();
  expect(getWorldState().flags.caught).toBe(true);
});

it("facing leaves the NPC turned towards its post on arrival, without moving too, and not on cancelling", async () => {
  const clock = new HeadlessClock(); runtime = createGameRuntime({ scenes: [room("a")], clock });
  const worker = () => useNpcMotionStore.getState().actors[npcMotionKey("a", "worker")]!;
  const run = runtime.runScript([act.npcWalkTo("worker", [4, 0, 0], { sceneId: "a", speed: 2, wait: true, facing: "north" })], { lane: "npc" });
  await flush(); clock.advance(1000); await flush();
  expect(worker().facing).toBe("east");
  clock.advance(1000); await run.done;
  expect(worker()).toMatchObject({ position: [4, 0, 0], facing: "north", moving: false });
  await runtime.runScript([act.npcWalkTo("worker", [4, 0, 0], { sceneId: "a", wait: true, facing: "west" })], { lane: "npc" }).done;
  expect(worker().facing).toBe("west");
  const cancelled = runtime.runScript([act.npcWalkTo("worker", [8, 0, 0], { sceneId: "a", speed: 1, wait: true, facing: "south" })], { lane: "npc" });
  await flush(); clock.advance(1000); cancelled.cancel(); await cancelled.done;
  expect(worker().facing).toBe("east");
});

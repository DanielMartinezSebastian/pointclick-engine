import { afterEach, expect, it } from "vitest";
import { act, createGameRuntime, createSaveGuard, resetGameState, type GameRuntime } from "../index";

let runtime: GameRuntime;
afterEach(() => { runtime.dispose(); resetGameState(); });

it("no deja guardar a mitad de un guion ni con la entrada bloqueada; las rutinas de fondo no cuentan", async () => {
  runtime = createGameRuntime({});
  let terminal = false;
  const guard = createSaveGuard(runtime, () => terminal);
  expect(guard.ready()).toBe(true);
  const routine = runtime.runScript([act.wait(60_000)], { lane: "guard" });
  expect(guard.ready()).toBe(true);
  const scene = runtime.runScript([act.lockInput(true), act.wait(60_000)]);
  await Promise.resolve();
  expect(guard.ready()).toBe(false);
  scene.cancel();
  await scene.done;
  expect(guard.ready()).toBe(true);
  terminal = true;
  expect(guard.ready()).toBe(false);
  routine.cancel();
  guard.dispose();
});

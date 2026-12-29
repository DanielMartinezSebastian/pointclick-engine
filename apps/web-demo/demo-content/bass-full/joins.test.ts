// Where one drawing or one room follows another: nothing jumps in place, size or order.
import { act, type Action } from "@pointclick-engine/engine-core";
import { expect, it } from "vitest";
import { S1 } from "../bass-opening/ids";
import { BASS_FULL_CONTENT } from "./index";
import machine from "./machine.json";
import { at, kit } from "./room";
import industry from "./sky/industry.json";
import { toActions } from "./sky/load";

const scene = (id: string) => BASS_FULL_CONTENT.scenes.find((s) => s.id === id)!;
/** Every list of actions of something, those inside it too. */
const lists = (node: unknown): Action[][] => (Array.isArray(node) ? [node as Action[], ...node.flatMap(lists)] : node && typeof node === "object" ? Object.values(node).flatMap(lists) : []);

it("Foster changes neither size nor place in the room being left", () => {
  const cuts = BASS_FULL_CONTENT.scenes.flatMap(({ hotspots }) => lists(hotspots)).filter((list) => list.some((a) => a && typeof a === "object" && "changeScene" in a)), dressed = cuts.filter((list) => list.some((a) => "addFlag" in a && a.addFlag === "foster.set"));
  expect(dressed.length).toBeGreaterThan(10);
  for (const list of dressed) expect(list.findIndex((a) => "addFlag" in a && a.addFlag === "foster.set")).toBeGreaterThan(list.findIndex((a) => "changeScene" in a));
});

it("from the factory to the lift, they arrive at the foot of the door", () => {
  const use = industry.scenes["12"].hotspots.find((h) => h.id === "factory_exit")!.use, script = toActions(use, "bass-s12", industry as never);
  expect(script.some((a) => "placePlayer" in a)).toBe(false);
  expect(script).toContainEqual(act.changeScene("bass-s7", at(248, 112)));
});

it("the guard of the furnace stays where he falls", () => {
  const { reich_shot: { shot2 }, smoulder: { idle } } = machine.sprites;
  expect(idle.map(({ rect }) => rect.slice(0, 2))).toEqual(idle.map(() => shot2.at(-1)!.rect.slice(0, 2)));
});

it("the door of the ledge is opened from outside, without going through it", () => {
  const door = scene(S1).hotspots!.find((h) => h.id === "r1_door")!, [left, right] = [58, 74];
  expect(door.approach![0]).toBeGreaterThan(at((left! + right!) / 2, 120)[0]);
});

it("the man at the panel of room 18 is painted by where he is, not always in front", () => {
  const man = scene("bass-s18").sprites!.filter((s) => s.id.startsWith("monitor:"));
  expect(man.length).toBeGreaterThan(0);
  for (const { baseZ } of man) expect(baseZ).toBeLessThan(kit.floorZ(160 * 6));
});

it("on the front strip of the furnace, the platform does not cover Foster", () => {
  const { sprites, ground } = scene("bass-s3"), near = Math.max(...ground.walkable!.outline.map(([, z]) => z)), strip = Math.min(...ground.walkable!.outline.map(([, z]) => z).filter((z) => near - z < at(0, 188)[2] - at(0, 178)[2]));
  for (const lift of sprites!.filter((s) => s.id.startsWith("low_lift"))) expect(lift.baseZ).toBeLessThan(strip);
});

it("the factory door is reached by the ramp and entered behind the railing, and left the way it was entered", () => {
  const door = scene("bass-s7").hotspots!.find((h) => h.id === "factory_entry")!, steps = lists(door.verbs).flat().filter((a): a is Extract<Action, { walkTo: unknown }> => Boolean(a) && typeof a === "object" && "walkTo" in a && a.straight === true).map((a) => a.walkTo);
  expect(door.approach).toEqual(at(218, 120));
  expect(steps.slice(0, 3)).toEqual([at(216, 112), at(216, 104), at(248, 104)]);
  const back = toActions(industry.scenes["12"].hotspots.find((h) => h.id === "factory_exit")!.use, "bass-s12", industry as never);
  expect(back.filter((a) => "straight" in a && a.straight).map((a) => (a as { walkTo: unknown }).walkTo)).toEqual([at(248, 104), at(216, 104), at(216, 112), at(218, 120)]);
});

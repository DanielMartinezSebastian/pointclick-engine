import { afterEach, describe, expect, it } from "vitest";
import {
  act,
  branch,
  cond,
  createGameRuntime,
  getInventoryState,
  getWorldState,
  otherwise,
  validateContent,
  type GameEvent,
  type GameRuntime,
} from "../index";
import { HeadlessClock } from "../ports/headlessClock";
import { flush, makeItem, makeScene, resetStores } from "./sequencerHarness";

// Using an item from the inventory: the flashlight goes on and off.
const flashlight = {
  ...makeItem("flashlight"),
  use: [
    branch(cond.flag("flashlight.on"), act.setFlag("flashlight.on", false)),
    otherwise(act.setFlag("flashlight.on")),
  ],
};

let rt: GameRuntime;
const events: GameEvent[] = [];
function start() {
  rt = createGameRuntime({ scenes: [makeScene("s")], items: [flashlight, makeItem("rope")], clock: new HeadlessClock(), instantWalk: true });
  rt.executeCommand({ type: "scene:set", sceneId: "s" });
  events.length = 0;
  rt.on("item:used", (e) => events.push(e as GameEvent));
  rt.on("item:useFailed", (e) => events.push(e as GameEvent));
}
const use = async (itemId: string) => {
  rt.executeCommand({ type: "inventory:use", itemId });
  await flush();
};

describe("inventory:use", () => {
  afterEach(() => {
    rt?.dispose();
    resetStores();
  });
  it("with the item in the inventory, runs its first branch that holds", async () => {
    start();
    getInventoryState().addItem({ id: "flashlight", name: "flashlight", spriteUrl: "/f.png" });
    await use("flashlight");
    expect(getWorldState().flags["flashlight.on"]).toBe(true);
    await use("flashlight");
    expect(getWorldState().flags["flashlight.on"]).toBe(false);
    expect(events.map((e) => e.type)).toEqual(["item:used", "item:used"]);
  });
  it("without the item, or without use, it fails", async () => {
    start();
    await use("flashlight");
    getInventoryState().addItem({ id: "rope", name: "rope", spriteUrl: "/r.png" });
    await use("rope");
    expect(events.map((e) => e.type)).toEqual(["item:useFailed", "item:useFailed"]);
    expect(getWorldState().flags["flashlight.on"]).toBeUndefined();
  });
});

describe("validation of use and of the player's light", () => {
  it("checks the branches of use, and from/fill of playerLight", () => {
    const bad = { ...makeItem("x"), use: [otherwise(act.giveItem("nadie"))] };
    const issues = validateContent({
      scenes: [makeScene("s")], items: [bad],
      playerLight: { id: "torch", kind: "spot", color: "#fff", intensity: 1, radius: 5, from: "mano" as never, fill: { color: "rojo", intensity: 1, radius: 0 } },
    });
    const wheres = issues.map((i) => i.where);
    expect(wheres.some((w) => w.startsWith("item:x > use"))).toBe(true);
    expect(wheres).toEqual(expect.arrayContaining(["playerLight > from", "playerLight > fill.color", "playerLight > fill.radius"]));
  });
});

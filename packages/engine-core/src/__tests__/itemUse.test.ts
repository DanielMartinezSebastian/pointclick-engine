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

// Usar un ítem desde el inventario (20.21): la linterna se enciende y se apaga.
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
  it("con el ítem en el inventario, ejecuta su primera rama aplicable", async () => {
    start();
    getInventoryState().addItem({ id: "flashlight", name: "flashlight", spriteUrl: "/f.png" });
    await use("flashlight");
    expect(getWorldState().flags["flashlight.on"]).toBe(true);
    await use("flashlight");
    expect(getWorldState().flags["flashlight.on"]).toBe(false);
    expect(events.map((e) => e.type)).toEqual(["item:used", "item:used"]);
  });
  it("sin el ítem, o sin use, falla", async () => {
    start();
    await use("flashlight");
    getInventoryState().addItem({ id: "rope", name: "rope", spriteUrl: "/r.png" });
    await use("rope");
    expect(events.map((e) => e.type)).toEqual(["item:useFailed", "item:useFailed"]);
    expect(getWorldState().flags["flashlight.on"]).toBeUndefined();
  });
});

describe("validación de use y de la luz del jugador", () => {
  it("revisa las ramas de use y from/fill de playerLight", () => {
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

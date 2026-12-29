import { afterEach, describe, expect, it, vi } from "vitest";
import { validateContent, type GameSnapshot } from "../index";
import { createPlaythrough, type Playthrough } from "../testing";
import { miniAdventure } from "./fixtures/miniAdventure";

let pt: Playthrough | null = null;
let credits: unknown[] = [];

/** A new game of the fixture, with the handler `credits` registered and its bubbles written down. */
function start(snapshot?: GameSnapshot) {
  const said: string[] = [];
  const p = createPlaythrough(miniAdventure, {
    handlers: { credits: (args) => void credits.push(args) },
    onRuntime: (rt) =>
      void rt.on("dialog:triggered", (e) => {
        if (e.dialogKey) said.push(e.dialogKey);
      }),
    ...(snapshot ? { snapshot } : {}),
  });
  pt = p;
  return { p, said };
}

afterEach(() => {
  pt?.dispose();
  pt = null;
  credits = [];
  vi.restoreAllMocks();
});

/** Solves puzzles 1 to 3 (key, chest, map, fisherman, combine). */
async function untilLamp(p: Playthrough) {
  await p.pickUp("key-on-sand");
  await p.useItemOn("rusty-key", "chest");
  await p.look("map");
  await p.talk("fisherman");
  await p.choose(0);
  await p.choose(2);
  await p.combine("lens", "lamp-frame");
}

describe("mini-adventure: content", () => {
  it("validateContent gives no errors or warnings", () => {
    expect(validateContent(miniAdventure)).toEqual([]);
  });

  it("broken content throws on creating the game", () => {
    const broken = { ...miniAdventure, items: miniAdventure.items.slice(1) };
    expect(() => createPlaythrough(broken)).toThrow(/validateContent/);
  });
});

describe("mini-adventure: complete run", () => {
  it("can be solved from beginning to end without a renderer", async () => {
    const t0 = performance.now();
    const { p, said } = start();
    await p.settle();
    expect(p.state().sceneId).toBe("beach");
    expect(said).toEqual(["beach.intro"]);
    expect(p.state().flags["intro.done"]).toBe(true);

    // Puzzle 1: pick up and use.
    await p.pickUp("key-on-sand");
    expect(p.state().inventory).toEqual(["rusty-key"]);
    await p.useItemOn("rusty-key", "chest");
    expect(p.state().inventory).toEqual(["lens"]);
    expect(p.state().flags["chest.open"]).toBe(true);

    // Puzzle 2: a conversation that depends on having looked at the map.
    await p.look("map");
    expect(p.state().flags["map.seen"]).toBe(true);
    await p.talk("fisherman");
    expect(p.state().dialogueActive).toBe(true);
    await p.choose(0);
    expect(p.state().inventory).toEqual(["lens", "lamp-frame"]);
    expect(p.state().dialogueActive).toBe(true);
    await p.choose(2);
    expect(p.state().dialogueActive).toBe(false);

    // Puzzle 3: combinar.
    await p.combine("lens", "lamp-frame");
    expect(p.state().inventory).toEqual(["lamp"]);

    // Change of scene: initial items with `when`, and pickUp in another scene.
    await p.goThrough("to-cove");
    expect(p.state().sceneId).toBe("cove");
    await p.pickUp("fish-on-rocks");
    expect(p.state().inventory).toEqual(["lamp", "fish"]);

    // Puzzle 4: the trade with the keeper and the last exit.
    await p.useItemOn("lamp", "keeper");
    expect(p.state().inventory).toEqual(["fish"]);
    expect(p.state().flags["keeper.lit"]).toBe(true);
    await p.goThrough("to-lighthouse");
    expect(p.state().sceneId).toBe("lighthouse");
    expect(p.state().flags["game.finished"]).toBe(true);
    expect(credits).toEqual([{ ending: "good" }]);
    expect(said).toContain("lighthouse.ending");
    await p.look("beacon");
    expect(said.at(-1)).toBe("beacon.on");

    const elapsed = performance.now() - t0;
    console.log(`[playthrough] complete run: ${elapsed.toFixed(1)} ms`);
    expect(elapsed).toBeLessThan(1000);
  });

  it("the onEnter with a flag only fires the first time", async () => {
    const { p, said } = start();
    await p.settle();
    await p.goThrough("to-cove");
    await p.goThrough("to-beach");
    expect(p.state().sceneId).toBe("beach");
    expect(said.filter((k) => k === "beach.intro")).toHaveLength(1);
  });

  it("the once choice goes away after picking it, and the initial items are not added again", async () => {
    const { p } = start();
    await p.settle();
    await p.talk("fisherman");
    expect(p.state().dialogueActive).toBe(true);
    await p.choose(1); // saludo, once
    await expect(p.choose(1)).rejects.toThrow(/not available/);
    await p.choose(2);
    // The key is on the sand only once, even after entering the scene again.
    await p.goThrough("to-cove");
    await p.goThrough("to-beach");
    await p.pickUp("key-on-sand");
    expect(p.state().inventory).toEqual(["rusty-key"]);
    await p.pickUp("key-on-sand");
    expect(p.state().inventory).toEqual(["rusty-key"]);
  });
});

describe("mini-adventure: wrong order", () => {
  it("using the key without having it does not open the chest", async () => {
    const { p } = start();
    await p.settle();
    await p.useItemOn("rusty-key", "chest");
    expect(p.state().flags["chest.open"]).toBeUndefined();
    expect(p.state().inventory).toEqual([]);
  });

  it("the closed chest only says it is closed; any other item does not open it", async () => {
    const { p, said } = start();
    await p.settle();
    await p.use("chest");
    expect(said.at(-1)).toBe("chest.locked");
    await p.goThrough("to-cove");
    await p.pickUp("fish-on-rocks");
    await p.goThrough("to-beach");
    await p.useItemOn("fish", "chest");
    expect(said.at(-1)).toBe("chest.nothing");
    expect(p.state().flags["chest.open"]).toBeUndefined();
  });

  it("the fisherman does not offer the hint before the map has been looked at", async () => {
    const { p } = start();
    await p.settle();
    await p.talk("fisherman");
    await expect(p.choose(0)).rejects.toThrow(/not available/);
    await p.choose(2);
    expect(p.state().inventory).toEqual([]);
    // After looking at the map, the same choice shows up.
    await p.look("map");
    await p.talk("fisherman");
    await p.choose(0);
    expect(p.state().inventory).toEqual(["lamp-frame"]);
  });

  it("combining without both items, or items without a rule, does nothing", async () => {
    const { p } = start();
    await p.settle();
    await p.combine("lens", "lamp-frame");
    expect(p.state().inventory).toEqual([]);
    await p.pickUp("key-on-sand");
    await p.goThrough("to-cove");
    await p.pickUp("fish-on-rocks");
    await p.combine("rusty-key", "fish");
    expect(p.state().inventory).toEqual(["rusty-key", "fish"]);
  });

  it("the last exit is blocked without the keeper and runs `blocked`", async () => {
    const { p, said } = start();
    await p.settle();
    await p.goThrough("to-cove");
    await p.goThrough("to-lighthouse");
    expect(p.state().sceneId).toBe("cove");
    expect(said.at(-1)).toBe("lighthouse.locked");
    expect(p.state().flags["game.finished"]).toBeUndefined();
    // Giving the keeper anything but the lamp does not open the way.
    await p.pickUp("fish-on-rocks");
    await p.useItemOn("fish", "keeper");
    await p.goThrough("to-lighthouse");
    expect(p.state().sceneId).toBe("cove");
    expect(credits).toEqual([]);
  });

  it("an item of another scene cannot be picked up, nor a missing exit crossed", async () => {
    const { p } = start();
    await p.settle();
    await p.goThrough("to-cove");
    await p.pickUp("key-on-sand");
    expect(p.state().inventory).toEqual([]);
    await expect(p.goThrough("nope")).rejects.toThrow(/has no exit/);
  });
});

describe("mini-adventure: save and go on", () => {
  it("a new game from the snapshot halfway finishes the game", async () => {
    const first = start();
    await first.p.settle();
    await untilLamp(first.p);
    await first.p.goThrough("to-cove");
    const snapshot = first.p.save();
    expect(snapshot.sceneId).toBe("cove");
    first.p.dispose();

    const { p, said } = start(snapshot);
    // Restoring does not run any onEnter again.
    await p.settle();
    expect(said).toEqual([]);
    expect(p.state()).toMatchObject({ sceneId: "cove", inventory: ["lamp"], dialogueActive: false });
    expect(p.state().flags["map.seen"]).toBe(true);

    await p.useItemOn("lamp", "keeper");
    await p.goThrough("to-lighthouse");
    expect(p.state().flags["game.finished"]).toBe(true);
    expect(credits).toEqual([{ ending: "good" }]);
  });

  it("two games in a row in the same process do not mix", async () => {
    const a = start();
    await a.p.settle();
    await a.p.pickUp("key-on-sand");
    a.p.dispose();
    const { p, said } = start();
    await p.settle();
    expect(p.state()).toMatchObject({ sceneId: "beach", inventory: [] });
    expect(said).toEqual(["beach.intro"]);
    await p.pickUp("key-on-sand");
    expect(p.state().inventory).toEqual(["rusty-key"]);
  });
});

describe("settle", () => {
  it("throws a clear error if a script never ends", async () => {
    const p = createPlaythrough(miniAdventure, {
      handlers: { credits: () => new Promise<void>(() => {}) },
    });
    pt = p;
    p.runtime.runScript([{ call: "credits" }]);
    await expect(p.settle()).rejects.toThrow(/does not converge/);
  });
});

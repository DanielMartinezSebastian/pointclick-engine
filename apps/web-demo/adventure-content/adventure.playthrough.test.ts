import { afterEach, describe, expect, it, vi } from "vitest";
import { validateContent, type GameSnapshot } from "@pointclick-engine/engine-core";
import { createPlaythrough, type Playthrough } from "@pointclick-engine/engine-core/testing";

import { ADVENTURE_CONTENT, ADVENTURE_INITIAL_SCENE_ID } from "./index";

let pt: Playthrough | null = null;
let credits: unknown[] = [];

/** A new game of the adventure, with `credits` registered and its bubbles written down. */
function start(snapshot?: GameSnapshot) {
  const said: string[] = [];
  const p = createPlaythrough(ADVENTURE_CONTENT, {
    initialSceneId: ADVENTURE_INITIAL_SCENE_ID,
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

/** What can be observed of a game and a wrong attempt must not change. */
const observable = (p: Playthrough) => {
  const { sceneId, inventory, flags } = p.state();
  return { sceneId, inventory: [...inventory].sort(), flags };
};

// --- stretches of the main path --------------------------------------------------------------

/** Puzzle 1: computer, bed, semicolon; out to the town. */
async function puzzle1(p: Playthrough) {
  await p.pickUp("duck-beak-floor");
  await p.look("computer");
  await p.look("bed");
  await p.useItemOn("semicolon", "computer");
  await p.goThrough("room-to-town");
}

/** Puzzles 2 and 3: beak on the glitch, scroll from the computer, door of the mine; into the backlog. */
async function puzzles2and3(p: Playthrough) {
  await p.pickUp("empty-mug-floor");
  await p.useItemOn("duck-beak", "glitch");
  await p.goThrough("town-to-room");
  await p.look("computer");
  await p.goThrough("room-to-town");
  await p.useItemOn("sticky-note", "mine-door");
  await p.goThrough("town-to-mine");
  await p.goThrough("mine-to-backlog");
}

/** Puzzle 4: picking up, talking to Helix, combining and giving them their pointer back; back to the town. */
async function puzzle4(p: Playthrough) {
  await p.pickUp("coffee-beans-floor");
  await p.pickUp("bucket-floor");
  await p.talk("helix");
  await p.choose(0);
  await p.choose(2);
  await p.combine("null-pointer", "sticky-note");
  await p.useItemOn("valid-pointer", "helix");
  await p.goThrough("backlog-to-mine");
  await p.goThrough("mine-to-town");
}

/** Puzzle 5, and the mug with the sack: frees the glitch; leaves the coffee made. Ends in the town. */
async function puzzle5(p: Playthrough) {
  await p.useItemOn("break", "glitch");
  await p.combine("empty-mug", "coffee-beans");
}

/** Puzzle 6: reaches the engine and wakes the Programmer up with the coffee. */
async function puzzle6(p: Playthrough) {
  await p.useItemOn("coffee", "intercom");
}

/** Puzzle 7: goes to the heap, puts the bucket down and goes back to the engine. */
async function puzzle7(p: Playthrough) {
  await p.goThrough("engine-to-heap");
  await p.useItemOn("bucket", "leak");
  await p.goThrough("heap-to-engine");
}

async function untilTownFixed(p: Playthrough) {
  await p.settle();
  await puzzle1(p);
  await puzzles2and3(p);
  await puzzle4(p);
  await puzzle5(p);
}

describe("aventura: contenido", () => {
  it("validateContent: 0 errores y 0 avisos", () => {
    const issues = validateContent(ADVENTURE_CONTENT);
    expect(issues).toEqual([]);
  });

  it("starts in the room", () => {
    expect(ADVENTURE_CONTENT.scenes[0]?.id).toBe(ADVENTURE_INITIAL_SCENE_ID);
    expect(ADVENTURE_INITIAL_SCENE_ID).toBe("adv-room");
  });
});

describe("aventura: recorrido completo", () => {
  it("can be solved from intro.done to game.finished without real time", async () => {
    const t0 = performance.now();
    const { p, said } = start();
    await p.settle();
    expect(p.state().sceneId).toBe("adv-room");
    expect(said).toEqual(["intro.1", "intro.2"]);
    expect(p.state().flags["intro.done"]).toBe(true);

    // 1. Computer, bed and semicolon: the door leads to the town.
    await p.pickUp("duck-beak-floor");
    expect(p.state().inventory).toEqual(["duck-beak"]);
    await p.look("computer");
    expect(said.at(-1)).toBe("computer.log");
    await p.look("bed");
    expect(p.state().inventory).toEqual(["duck-beak", "semicolon"]);
    await p.useItemOn("semicolon", "computer");
    expect(p.state().flags["door.fixed"]).toBe(true);
    expect(p.state().inventory).toEqual(["duck-beak"]);
    await p.goThrough("room-to-town");
    expect(p.state().sceneId).toBe("adv-town");

    // 2. The glitch is in a loop; the duck's beak lets the hint out.
    await p.talk("glitch");
    await p.choose(0);
    await p.choose(1); // "¿Puedes parar?" -> glitch.nobreak, and back to the greeting
    expect(p.state().dialogueActive).toBe(true);
    await p.choose(2);
    expect(p.state().dialogueActive).toBe(false);
    await p.pickUp("empty-mug-floor");
    await p.useItemOn("duck-beak", "glitch");
    expect(p.state().flags["hint.postit"]).toBe(true);
    expect(said.slice(-2)).toEqual(["glitch.duck.david", "glitch.duck.reveal"]);

    // 3. Back at the computer the scroll shows up; it opens the mine without being spent.
    await p.goThrough("town-to-room");
    await p.look("computer");
    expect(p.state().inventory).toContain("sticky-note");
    await p.look("computer");
    expect(said.at(-1)).toBe("computer.idle");
    expect(p.state().inventory.filter((i) => i === "sticky-note")).toHaveLength(1);
    await p.goThrough("room-to-town");
    await p.use("mine-door");
    expect(said.at(-1)).toBe("mine.locked");
    await p.useItemOn("sticky-note", "mine-door");
    expect(p.state().flags["backlog.open"]).toBe(true);
    expect(p.state().inventory).toContain("sticky-note");
    await p.goThrough("town-to-mine");
    expect(p.state().sceneId).toBe("adv-mine");
    await p.goThrough("mine-to-backlog");
    expect(p.state().sceneId).toBe("adv-backlog");

    // 4. Helix: null pointer -> valid -> break.
    await p.pickUp("coffee-beans-floor");
    await p.pickUp("bucket-floor");
    await p.talk("helix");
    await p.choose(0);
    expect(p.state().inventory).toContain("null-pointer");
    await p.choose(2);
    await p.combine("null-pointer", "sticky-note");
    expect(p.state().inventory).toContain("valid-pointer");
    expect(p.state().inventory).not.toContain("null-pointer");
    expect(p.state().inventory).not.toContain("sticky-note");
    await p.useItemOn("valid-pointer", "helix");
    expect(p.state().flags["helix.home"]).toBe(true);
    expect(p.state().inventory).toContain("break");
    expect(p.state().inventory).not.toContain("valid-pointer");
    await expect(p.talk("helix")).resolves.toBeUndefined(); // hidden: no effect
    expect(p.state().dialogueActive).toBe(false);

    // 5. The break frees the glitch; the way to the engine opens.
    await p.goThrough("backlog-to-mine");
    expect(p.state().sceneId).toBe("adv-mine");
    await p.goThrough("mine-to-town");
    expect(p.state().sceneId).toBe("adv-town");
    await p.useItemOn("break", "glitch");
    expect(p.state().flags["glitch.fixed"]).toBe(true);
    expect(p.state().inventory).not.toContain("break");
    await p.talk("glitch-free");
    await p.combine("empty-mug", "coffee-beans");
    expect(p.state().inventory.sort()).toEqual(["bucket", "coffee", "duck-beak"]);
    await p.goThrough("town-to-engine");
    expect(p.state().sceneId).toBe("adv-engine");

    // 6. First use of the console: two errors. Coffee in the intercom.
    await p.use("console");
    expect(said.at(-1)).toBe("console.fail");
    await puzzle6(p);
    expect(p.state().flags["programmer.awake"]).toBe(true);
    expect(p.state().inventory).not.toContain("coffee");
    await p.use("console");
    expect(said.at(-1)).toBe("console.fail.heap");

    // 7. The bucket under the leak.
    await puzzle7(p);
    expect(p.state().flags["leak.fixed"]).toBe(true);
    expect(p.state().inventory).toEqual(["duck-beak"]);
    expect(said).toContain("leak.bucket.david");

    // 8. Compila.
    expect(credits).toEqual([]);
    await p.use("console");
    expect(p.state().flags["game.finished"]).toBe(true);
    expect(said.slice(-3)).toEqual(["console.compiling", "console.ok", "ending.programmer"]);
    expect(credits).toHaveLength(1);
    await p.use("console");
    expect(said.at(-1)).toBe("console.done");
    expect(credits).toHaveLength(1);

    const elapsed = performance.now() - t0;
    console.log(`[adventure playthrough] recorrido completo: ${elapsed.toFixed(1)} ms`);
    expect(elapsed).toBeLessThan(3000);
  });

  it("6 before 7 and 7 before 6 end the same", async () => {
    for (const order of ["6-7", "7-6"] as const) {
      const { p, said } = start();
      await untilTownFixed(p);
      await p.goThrough("town-to-engine");
      if (order === "6-7") {
        await puzzle6(p);
        await puzzle7(p);
      } else {
        await puzzle7(p);
        // With only the leak solved, the console says that the Programmer is missing.
        await p.use("console");
        expect(said.at(-1)).toBe("console.fail.sleep");
        expect(p.state().flags["game.finished"]).toBeUndefined();
        await puzzle6(p);
      }
      await p.use("console");
      expect(p.state().flags["game.finished"]).toBe(true);
      expect(credits).toHaveLength(1);
      p.dispose();
      credits = [];
    }
  });
});

describe("adventure: attempts out of order", () => {
  it("the door of the room leads nowhere until the computer is repaired", async () => {
    const { p, said } = start();
    await p.settle();
    const before = observable(p);
    await p.goThrough("room-to-town");
    expect(said.at(-1)).toBe("door.blocked");
    // Items that are not held do nothing.
    await p.useItemOn("semicolon", "computer");
    expect(observable(p)).toEqual(before);
    // Looking at the computer without the hint does not give the scroll.
    await p.look("computer");
    await p.look("computer");
    expect(p.state().inventory).toEqual([]);
    expect(said.at(-1)).toBe("computer.idle");
  });

  it("in the town, neither the mine nor the engine open ahead of time", async () => {
    const { p, said } = start();
    await p.settle();
    await puzzle1(p);
    const before = observable(p);

    await p.goThrough("town-to-mine");
    expect(said.at(-1)).toBe("mine.locked");
    await p.goThrough("town-to-engine");
    expect(said.slice(-2)).toEqual(["glitch.welcome", "glitch.blocked.david"]);
    await p.use("mine-door");
    await p.useItemOn("duck-beak", "mine-door");
    expect(said.at(-1)).toBe("mine.nothing");
    await p.useItemOn("sticky-note", "mine-door"); // not held
    await p.useItemOn("break", "glitch"); // not held
    expect(observable(p)).toEqual(before);

    // A wrong item on the glitch has an answer of its own and changes nothing.
    await p.useItemOn("duck-beak", "glitch");
    expect(p.state().flags["hint.postit"]).toBe(true);
    const afterHint = observable(p);
    await p.useItemOn("duck-beak", "glitch");
    expect(said.at(-1)).toBe("glitch.duck.again");
    expect(observable(p)).toEqual(afterHint);
  });

  it("the scroll only shows up after the glitch's hint, and only once", async () => {
    const { p } = start();
    await p.settle();
    await puzzle1(p);
    await p.goThrough("town-to-room");
    await p.look("computer");
    await p.look("computer");
    expect(p.state().inventory).toEqual(["duck-beak"]);
    expect(p.state().flags["note.given"]).toBeUndefined();
  });

  it("Helix: each wrong attempt has an answer and does not change the state", async () => {
    const { p, said } = start();
    await p.settle();
    await puzzle1(p);
    await puzzles2and3(p);
    await p.pickUp("coffee-beans-floor");
    const before = observable(p);
    await p.useItemOn("duck-beak", "helix");
    expect(said.at(-1)).toBe("helix.nothing");
    await p.useItemOn("sticky-note", "helix");
    await p.useItemOn("valid-pointer", "helix"); // not held
    expect(observable(p)).toEqual(before);
    // The null pointer is only given once.
    await p.talk("helix");
    await p.choose(0);
    await expect(p.choose(0)).rejects.toThrow(/not available/);
    await p.choose(2);
    const holding = p.state().inventory.filter((i) => i === "null-pointer");
    expect(holding).toHaveLength(1);
    // Combining the scroll with something else gives nothing.
    await p.combine("sticky-note", "duck-beak");
    expect(p.state().inventory).toContain("sticky-note");
  });

  it("the engine and the heap: console and leak without what they need change nothing", async () => {
    const { p, said } = start();
    await untilTownFixed(p);
    await p.goThrough("town-to-engine");
    const before = observable(p);
    await p.use("console");
    expect(said.at(-1)).toBe("console.fail");
    await p.useItemOn("bucket", "intercom");
    expect(said.at(-1)).toBe("intercom.nothing");
    await p.useItemOn("bucket", "console");
    expect(said.at(-1)).toBe("console.nothing");
    await p.use("intercom");
    expect(said.at(-1)).toBe("intercom.use");
    expect(observable(p)).toEqual(before);

    await p.goThrough("engine-to-heap");
    await p.use("leak");
    expect(said.at(-1)).toBe("leak.use");
    await p.useItemOn("coffee", "leak");
    expect(said.at(-1)).toBe("leak.nothing");
    expect(observable(p)).toEqual({ ...before, sceneId: "adv-heap" });
  });

  it("the coffee and the bucket cannot be spent twice", async () => {
    const { p, said } = start();
    await untilTownFixed(p);
    await p.goThrough("town-to-engine");
    await puzzle6(p);
    await p.useItemOn("coffee", "intercom"); // no longer held
    await puzzle7(p);
    await p.goThrough("engine-to-heap");
    await p.use("leak");
    expect(said.at(-1)).toBe("leak.already");
  });
});

describe("adventure: save and go on", () => {
  it("a new game from the snapshot halfway finishes the game", async () => {
    const first = start();
    await first.p.settle();
    await puzzle1(first.p);
    await puzzles2and3(first.p);
    await puzzle4(first.p);
    const snapshot = first.p.save();
    expect(snapshot.sceneId).toBe("adv-town");
    first.p.dispose();

    const { p, said } = start(snapshot);
    await p.settle();
    expect(said).toEqual([]); // restoring does not repeat any onEnter
    expect(p.state().sceneId).toBe("adv-town");
    expect(p.state().inventory).toContain("break");
    expect(p.state().flags["helix.home"]).toBe(true);

    await puzzle5(p);
    await p.goThrough("town-to-engine");
    await puzzle6(p);
    await puzzle7(p);
    await p.use("console");
    expect(p.state().flags["game.finished"]).toBe(true);
    expect(credits).toHaveLength(1);
  });

  it("two games in a row in the same process do not mix", async () => {
    const a = start();
    await a.p.settle();
    await a.p.pickUp("duck-beak-floor");
    a.p.dispose();
    const { p, said } = start();
    await p.settle();
    expect(p.state()).toMatchObject({ sceneId: "adv-room", inventory: [] });
    expect(said).toEqual(["intro.1", "intro.2"]);
  });
});

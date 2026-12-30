import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import {
  act,
  cond,
  createGameRuntime,
  dialogue,
  getDialogueState,
  getInputLockState,
  getInventoryState,
  getWorldState,
  useSpeechStore,
  useDialogueStore,
  type DialogueDefinition,
  type DialogueNode,
  type GameEvent,
  type GameRuntime,
} from "../index";
import { HeadlessClock } from "../ports/headlessClock";
import { flush, makeItem, makeScene, resetStores } from "./sequencerHarness";

let rt: GameRuntime;
let clock: HeadlessClock;
let events: GameEvent[];

function boot(defs: DialogueDefinition[]) {
  clock = new HeadlessClock();
  rt = createGameRuntime({
    scenes: [makeScene("dt-a")],
    items: [makeItem("dt-key")],
    dialogues: defs,
    clock,
    instantWalk: true,
  });
  rt.executeCommand({ type: "scene:set", sceneId: "dt-a" });
  events = [];
  for (const t of [
    "dialogue:started",
    "dialogue:nodeEntered",
    "dialogue:choiceMade",
    "dialogue:ended",
    "dialog:triggered",
    "dialog:dismissed",
    "input:lockChanged",
    "custom",
  ] as const)
    rt.on(t, (e) => events.push(e as GameEvent));
}

const def = (id: string, start: string, ...nodes: DialogueNode[]) =>
  dialogue.define(id, start, ...nodes);
const n = dialogue.node;
const c = dialogue.choice;

const start = async (id: string) => {
  rt.executeCommand({ type: "dialogue:start", dialogueId: id });
  await flush();
};
const choose = async (index: number) => {
  rt.executeCommand({ type: "dialogue:choose", index });
  await flush();
};
const dismiss = async () => {
  rt.executeCommand({ type: "dialog:dismiss" });
  await flush();
};
const ofType = (t: string) => events.filter((e) => e.type === t);
const ended = () => ofType("dialogue:ended") as Array<{ dialogueId: string; reason: string }>;
const nodesEntered = () =>
  ofType("dialogue:nodeEntered").map((e) => (e as { nodeId: string }).nodeId);
const customNames = () => ofType("custom").map((e) => (e as { name: string }).name);
const store = () => getDialogueState();
const idx = () => store().choices.map((x) => x.index);
const quiet = () => vi.spyOn(console, "warn").mockImplementation(() => {});

beforeEach(() => {
  resetStores();
  useDialogueStore.getState().clear();
});
afterEach(() => {
  rt?.dispose();
  resetStores();
  useDialogueStore.getState().clear();
  vi.restoreAllMocks();
});

describe("linear dialogues", () => {
  const linear = def(
    "lin",
    "a",
    n("a", { line: "l.a", speaker: "npc", next: "b" }),
    n("b", { line: "l.b", next: "c" }),
    n("c", { line: "l.c" }),
  );

  it("goes through 3 nodes with dialog:dismiss and ends with finished", async () => {
    boot([linear]);
    await start("lin");
    expect(store().activeDialogueId).toBe("lin");
    expect(store().nodeId).toBe("a");
    expect(useSpeechStore.getState().key).toBe("l.a");
    await dismiss();
    expect(store().nodeId).toBe("b");
    expect(useSpeechStore.getState().key).toBe("l.b");
    await dismiss();
    expect(store().nodeId).toBe("c");
    await dismiss();
    expect(store().activeDialogueId).toBeNull();
    expect(nodesEntered()).toEqual(["a", "b", "c"]);
    expect(ended()).toEqual([{ type: "dialogue:ended", dialogueId: "lin", reason: "finished" }]);
  });

  it("emits started before nodeEntered, and the speaker reaches the bubble", async () => {
    boot([linear]);
    await start("lin");
    expect(events.map((e) => e.type).slice(0, 2)).toEqual([
      "dialogue:started",
      "input:lockChanged",
    ]);
    expect(nodesEntered()).toEqual(["a"]);
    expect(useSpeechStore.getState().speaker).toBe("npc");
    expect(store().speaker).toBe("npc");
    expect(store().lineKey).toBe("l.a");
    const trig = ofType("dialog:triggered")[0] as { speaker?: string };
    expect(trig.speaker).toBe("npc");
  });

  it("ends without next: the last dismissal ends the dialogue and leaves the store clean", async () => {
    boot([def("one", "x", n("x", { line: "l.x" }))]);
    await start("one");
    expect(store().activeDialogueId).toBe("one");
    await dismiss();
    expect(store()).toMatchObject({ activeDialogueId: null, nodeId: null, choices: [] });
  });

  it("dialogue:advance on a node without choices is the same as closing the bubble", async () => {
    boot([linear]);
    await start("lin");
    rt.executeCommand({ type: "dialogue:advance" });
    await flush();
    expect(store().nodeId).toBe("b");
    expect(ofType("dialog:dismissed")).toHaveLength(1);
  });

  it("a do-only node runs its effects and moves on without waiting for the player", async () => {
    boot([
      def(
        "doonly",
        "a",
        n("a", { do: [act.setFlag("f1")], next: "b" }),
        n("b", { do: [act.emit("done")] }),
      ),
    ]);
    await start("doonly");
    expect(getWorldState().flags.f1).toBe(true);
    expect(customNames()).toEqual(["done"]);
    expect(ended()[0]!.reason).toBe("finished");
    expect(store().activeDialogueId).toBeNull();
  });
});

describe("choices", () => {
  const branched = def(
    "br",
    "q",
    n("q", {
      line: "q.line",
      choices: [c("c.yes", { next: "yes" }), c("c.no", { next: "no" })],
    }),
    n("yes", { line: "yes.line" }),
    n("no", { line: "no.line" }),
  );

  it("branching: picks a choice and follows its next", async () => {
    boot([branched]);
    await start("br");
    expect(store().choices).toEqual([
      { index: 0, textKey: "c.yes" },
      { index: 1, textKey: "c.no" },
    ]);
    await choose(1);
    expect(store().nodeId).toBe("no");
    expect(useSpeechStore.getState().key).toBe("no.line");
    expect(ofType("dialogue:choiceMade")).toEqual([
      { type: "dialogue:choiceMade", dialogueId: "br", nodeId: "q", index: 1 },
    ]);
    await dismiss();
    expect(ended()[0]!.reason).toBe("finished");
  });

  it("with pending choices it does NOT move on by itself", async () => {
    boot([branched]);
    await start("br");
    await flush();
    expect(store().nodeId).toBe("q");
    expect(ended()).toHaveLength(0);
  });

  it("closing the bubble with pending choices does not move on", async () => {
    boot([branched]);
    await start("br");
    await dismiss();
    expect(store().nodeId).toBe("q");
    expect(store().choices).toHaveLength(2);
    expect(ended()).toHaveLength(0);
    await choose(0);
    expect(store().nodeId).toBe("yes");
  });

  it("a choice with when: hidden if it does not hold, visible if it does", async () => {
    const d = def(
      "wh",
      "q",
      n("q", { choices: [c("c.a"), c("c.secret", { when: cond.flag("know") })] }),
    );
    boot([d]);
    await start("wh");
    expect(idx()).toEqual([0]);
    rt.executeCommand({ type: "dialogue:end" });
    await flush();
    getWorldState().setFlag("know", true);
    await start("wh");
    expect(idx()).toEqual([0, 1]);
  });

  it("the index is stable (original position) even if an earlier one is hidden", async () => {
    const d = def(
      "st",
      "q",
      n("q", {
        choices: [c("c.hidden", { when: cond.flag("nope") }), c("c.b", { next: "b" }), c("c.c")],
      }),
      n("b", { do: [act.emit("went-b")] }),
    );
    boot([d]);
    await start("st");
    expect(store().choices).toEqual([
      { index: 1, textKey: "c.b" },
      { index: 2, textKey: "c.c" },
    ]);
    await choose(1);
    expect(customNames()).toEqual(["went-b"]);
  });

  it("choose with a hidden, missing or non-numeric index warns and does nothing", async () => {
    const warn = quiet();
    boot([def("iv", "q", n("q", { choices: [c("c.h", { when: cond.flag("nope") }), c("c.ok")] }))]);
    await start("iv");
    await choose(0);
    await choose(7);
    await choose(-1);
    await choose(Number.NaN);
    expect(warn).toHaveBeenCalledTimes(4);
    expect(store().nodeId).toBe("q");
    expect(ofType("dialogue:choiceMade")).toHaveLength(0);
    await choose(1);
    expect(ended()[0]!.reason).toBe("finished");
  });

  it("choose without an active dialogue warns and does nothing", async () => {
    const warn = quiet();
    boot([]);
    await choose(0);
    expect(warn).toHaveBeenCalled();
    expect(events).toHaveLength(0);
  });

  it("choose on a node without choices (waiting to close) is ignored", async () => {
    const warn = quiet();
    boot([def("nc", "a", n("a", { line: "l.a", next: "b" }), n("b", { line: "l.b" }))]);
    await start("nc");
    await choose(0);
    expect(warn).toHaveBeenCalled();
    expect(store().nodeId).toBe("a");
  });

  it("dialogue:advance on a node with choices does nothing", async () => {
    boot([branched]);
    await start("br");
    rt.executeCommand({ type: "dialogue:advance" });
    await flush();
    expect(store().nodeId).toBe("q");
    expect(ofType("dialog:dismissed")).toHaveLength(0);
    expect(useSpeechStore.getState().visible).toBe(true);
  });

  it("dialogue:advance without an active dialogue does nothing", async () => {
    boot([]);
    rt.executeCommand({ type: "dialogue:advance" });
    await flush();
    expect(events).toHaveLength(0);
  });

  it("dialogue:advance closes a say launched from the do of a choice", async () => {
    boot([
      def(
        "sd",
        "q",
        n("q", {
          line: "l.q",
          choices: [c("c.ask", { do: [act.say("l.answer"), act.emit("answered")], next: "q" })],
        }),
      ),
    ]);
    await start("sd");
    await choose(0);
    // The say of the `do` is on the screen: closing the bubble arrives as dialogue:advance.
    expect(customNames()).toEqual([]);
    rt.executeCommand({ type: "dialogue:advance" });
    await flush();
    expect(customNames()).toEqual(["answered"]);
    // Back at the node, with its choice offered again.
    expect(idx()).toEqual([0]);
  });

  it("a choice without next ends the dialogue", async () => {
    boot([def("nn", "q", n("q", { choices: [c("c.bye")] }))]);
    await start("nn");
    await choose(0);
    expect(ended()[0]!.reason).toBe("finished");
    expect(store().activeDialogueId).toBeNull();
  });

  it("a node whose choices are all hidden is treated as one without choices", async () => {
    boot([
      def(
        "ah",
        "q",
        n("q", { line: "l.q", choices: [c("c.h", { when: cond.flag("nope") })], next: "z" }),
        n("z", { line: "l.z" }),
      ),
    ]);
    await start("ah");
    expect(store().choices).toEqual([]);
    await dismiss();
    expect(store().nodeId).toBe("z");
  });
});

describe("once", () => {
  const onceDef = def(
    "on",
    "q",
    n("q", {
      choices: [c("c.once", { once: true, next: "q" }), c("c.always", { next: "q" }), c("c.out")],
    }),
  );

  it("goes away on coming back to the node, and leaves the reserved flag in the state of the world", async () => {
    boot([onceDef]);
    await start("on");
    expect(idx()).toEqual([0, 1, 2]);
    await choose(0);
    expect(getWorldState().flags["dlg.on.q.0"]).toBe(true);
    expect(store().nodeId).toBe("q");
    expect(idx()).toEqual([1, 2]);
    await choose(1);
    expect(idx()).toEqual([1, 2]);
  });

  it("stays hidden in a later conversation (the flag persists)", async () => {
    boot([onceDef]);
    await start("on");
    await choose(0);
    await choose(2);
    expect(ended()).toHaveLength(1);
    await start("on");
    expect(idx()).toEqual([1, 2]);
  });

  it("a choice without once can be repeated and leaves no flag", async () => {
    boot([onceDef]);
    await start("on");
    await choose(1);
    await choose(1);
    expect(ofType("dialogue:choiceMade")).toHaveLength(2);
    expect(Object.keys(getWorldState().flags)).toEqual([]);
  });
});

describe("effects (do)", () => {
  it("the do of a node and of a choice apply flag and item", async () => {
    boot([
      def(
        "fx",
        "a",
        n("a", {
          do: [act.setFlag("nodo")],
          choices: [
            c("c.take", { do: [act.giveItem("dt-key"), act.setFlag("choice")], next: "z" }),
          ],
        }),
        n("z", { line: "l.z" }),
      ),
    ]);
    await start("fx");
    expect(getWorldState().flags.nodo).toBe(true);
    expect(getWorldState().flags.choice).toBeUndefined();
    await choose(0);
    expect(getWorldState().flags.choice).toBe(true);
    expect(getInventoryState().slots.some((s) => s?.id === "dt-key")).toBe(true);
    expect(store().nodeId).toBe("z");
  });

  it("the do of the node runs before its choices are evaluated", async () => {
    boot([
      def(
        "ord",
        "a",
        n("a", {
          do: [act.setFlag("opens")],
          choices: [c("c.cond", { when: cond.flag("opens") })],
        }),
      ),
    ]);
    await start("ord");
    expect(idx()).toEqual([0]);
  });

  it("the do of a node with wait waits before showing the line", async () => {
    boot([
      def(
        "wn",
        "a",
        n("a", { do: [act.wait(100)], line: "l.a", next: "b" }),
        n("b", { line: "l.b" }),
      ),
    ]);
    await start("wn");
    expect(useSpeechStore.getState().visible).toBe(false);
    expect(store().nodeId).toBe("a");
    clock.advance(100);
    await flush();
    expect(useSpeechStore.getState().key).toBe("l.a");
  });

  it("the do of a choice with wait delays the next node", async () => {
    boot([
      def(
        "wo",
        "q",
        n("q", { choices: [c("c.go", { do: [act.wait(50), act.emit("ready")], next: "z" })] }),
        n("z", { do: [act.emit("at-z")] }),
      ),
    ]);
    await start("wo");
    await choose(0);
    expect(customNames()).toEqual([]);
    expect(store().choices).toEqual([]);
    clock.advance(50);
    await flush();
    expect(customNames()).toEqual(["ready", "at-z"]);
  });

  it("a say inside the do waits to be closed (no deadlock with the script around it)", async () => {
    boot([
      def("sy", "a", n("a", { do: [act.say("narra")], next: "b" }), n("b", { do: [act.emit("end")] })),
    ]);
    await start("sy");
    expect(useSpeechStore.getState().key).toBe("narra");
    expect(customNames()).toEqual([]);
    await dismiss();
    expect(customNames()).toEqual(["end"]);
    expect(ended()[0]!.reason).toBe("finished");
  });
});

describe("forced end and commands", () => {
  it("dialogue:end ends at once with reason ended and hides the bubble", async () => {
    boot([def("fe", "a", n("a", { line: "l.a", next: "b" }), n("b", { line: "l.b" }))]);
    await start("fe");
    expect(useSpeechStore.getState().visible).toBe(true);
    rt.executeCommand({ type: "dialogue:end" });
    await flush();
    expect(ended()).toEqual([{ type: "dialogue:ended", dialogueId: "fe", reason: "ended" }]);
    expect(useSpeechStore.getState().visible).toBe(false);
    expect(store().activeDialogueId).toBeNull();
    expect(nodesEntered()).toEqual(["a"]);
  });

  it("dialogue:end with pending choices ends too", async () => {
    boot([def("fo", "q", n("q", { line: "l", choices: [c("c.a")] }))]);
    await start("fo");
    rt.executeCommand({ type: "dialogue:end" });
    await flush();
    expect(ended()[0]!.reason).toBe("ended");
    expect(store().choices).toEqual([]);
  });

  it("dialogue:end without an active dialogue does nothing", async () => {
    boot([]);
    rt.executeCommand({ type: "dialogue:end" });
    await flush();
    expect(events).toHaveLength(0);
  });

  it("a second dialogue:start with one active warns and does nothing", async () => {
    const warn = quiet();
    boot([def("d1", "a", n("a", { line: "l.1" })), def("d2", "a", n("a", { line: "l.2" }))]);
    await start("d1");
    await start("d2");
    expect(warn).toHaveBeenCalled();
    expect(store().activeDialogueId).toBe("d1");
    expect(ofType("dialogue:started")).toHaveLength(1);
    await dismiss();
    expect(ended().map((e) => e.dialogueId)).toEqual(["d1"]);
  });

  it("another dialogue can start after the first one ends", async () => {
    boot([def("d1", "a", n("a")), def("d2", "a", n("a", { line: "l.2" }))]);
    await start("d1");
    await start("d2");
    expect(store().activeDialogueId).toBe("d2");
  });
});

describe("inside a script", () => {
  it("the action startDialogue waits for the end and the script goes on", async () => {
    boot([
      def("sc", "a", n("a", { line: "l.a", choices: [c("c.ok", { do: [act.emit("choice")] })] })),
    ]);
    const run = rt.runScript([act.emit("before"), act.startDialogue("sc"), act.emit("after")]);
    await flush();
    expect(customNames()).toEqual(["before"]);
    await choose(0);
    expect(customNames()).toEqual(["before", "choice", "after"]);
    expect(await run.done).toBe("finished");
  });

  it("a do with wait works inside a script (no deadlock with the queue)", async () => {
    boot([def("sw", "a", n("a", { do: [act.wait(10), act.emit("do")] }))]);
    const run = rt.runScript([act.startDialogue("sw"), act.emit("end")]);
    await flush();
    clock.advance(10);
    expect(await run.done).toBe("finished");
    expect(customNames()).toEqual(["do", "end"]);
  });

  it("cancelling the script halfway closes the dialogue with reason cancelled and cleans up", async () => {
    boot([def("cx", "q", n("q", { line: "l.q", choices: [c("c.a")] }))]);
    const run = rt.runScript([act.startDialogue("cx"), act.emit("must-not")]);
    await flush();
    expect(store().activeDialogueId).toBe("cx");
    rt.executeCommand({ type: "script:cancelAll" });
    await flush();
    expect(await run.done).toBe("cancelled");
    expect(ended()).toEqual([{ type: "dialogue:ended", dialogueId: "cx", reason: "cancelled" }]);
    expect(store().activeDialogueId).toBeNull();
    expect(useSpeechStore.getState().visible).toBe(false);
    expect(customNames()).toEqual([]);
  });

  it("interrupt with another script cancels the current dialogue", async () => {
    boot([def("ix", "a", n("a", { line: "l.a" }))]);
    rt.runScript([act.startDialogue("ix")]);
    await flush();
    rt.runScript([act.emit("other")], { interrupt: true });
    await flush();
    expect(ended()[0]!.reason).toBe("cancelled");
    expect(customNames()).toEqual(["other"]);
  });

  it("cancelling during the do of a node (wait) stops without going on", async () => {
    boot([
      def(
        "cw",
        "a",
        n("a", { do: [act.wait(100), act.emit("late")], next: "b" }),
        n("b", { do: [act.emit("b")] }),
      ),
    ]);
    rt.runScript([act.startDialogue("cw")]);
    await flush();
    rt.executeCommand({ type: "script:cancelAll" });
    clock.advance(100);
    await flush();
    expect(customNames()).toEqual([]);
    expect(ended()[0]!.reason).toBe("cancelled");
  });
});

describe("robustness", () => {
  it("a dialogue that is not registered: a warning and end finished, without throwing", async () => {
    const warn = quiet();
    boot([]);
    await start("nothing");
    expect(warn).toHaveBeenCalled();
    expect(ended()).toEqual([{ type: "dialogue:ended", dialogueId: "nothing", reason: "finished" }]);
    expect(store().activeDialogueId).toBeNull();
    expect(getInputLockState().inputLocked).toBe(false);
  });

  it("start pointing to a node that does not exist: a warning and the end", async () => {
    const warn = quiet();
    boot([def("bad", "fantasma", n("a"))]);
    await start("bad");
    expect(warn).toHaveBeenCalled();
    expect(ended()[0]!.reason).toBe("finished");
  });

  it("next to a node that does not exist: a warning and the end after the valid node", async () => {
    const warn = quiet();
    boot([def("nx", "a", n("a", { line: "l.a", next: "fantasma" }))]);
    await start("nx");
    await dismiss();
    expect(warn).toHaveBeenCalled();
    expect(ended()[0]!.reason).toBe("finished");
    expect(store().activeDialogueId).toBeNull();
  });

  it("next of a choice to a node that does not exist: a warning and the end", async () => {
    const warn = quiet();
    boot([def("cn", "q", n("q", { choices: [c("c.a", { next: "fantasma" })] }))]);
    await start("cn");
    await choose(0);
    expect(warn).toHaveBeenCalled();
    expect(ended()[0]!.reason).toBe("finished");
  });

  it("an endless loop of nodes without a line: stopped with a warning", async () => {
    const warn = quiet();
    boot([def("loop", "a", n("a", { next: "b" }), n("b", { next: "a" }))]);
    await start("loop");
    await flush(5000); // 500 nodes in a row = many microtasks
    expect(warn).toHaveBeenCalled();
    expect(nodesEntered().length).toBe(500);
    expect(ended()[0]!.reason).toBe("finished");
    expect(store().activeDialogueId).toBeNull();
  });

  it("a long dialogue with input from the player does not set the protection off", async () => {
    const nodes: DialogueNode[] = [];
    for (let i = 0; i < 600; i++) {
      nodes.push(n(`n${i}`, { line: "l", ...(i < 599 ? { next: `n${i + 1}` } : {}) }));
    }
    boot([def("long", "n0", ...nodes)]);
    await start("long");
    for (let i = 0; i < 599; i++) await dismiss();
    expect(store().nodeId).toBe("n599");
  });
});

describe("input lock", () => {
  it("active during the dialogue and released at the end", async () => {
    boot([def("lk", "a", n("a", { line: "l.a" }))]);
    expect(getInputLockState().inputLocked).toBe(false);
    await start("lk");
    expect(getInputLockState().inputLocked).toBe(true);
    await dismiss();
    expect(getInputLockState().inputLocked).toBe(false);
    expect(ofType("input:lockChanged").map((e) => (e as { locked: boolean }).locked)).toEqual([
      true,
      false,
    ]);
  });

  it("released with dialogue:end and on cancelling too", async () => {
    boot([def("lk", "a", n("a", { line: "l.a" }))]);
    await start("lk");
    rt.executeCommand({ type: "dialogue:end" });
    await flush();
    expect(getInputLockState().inputLocked).toBe(false);
    rt.runScript([act.startDialogue("lk")]);
    await flush();
    expect(getInputLockState().inputLocked).toBe(true);
    rt.executeCommand({ type: "script:cancelAll" });
    await flush();
    expect(getInputLockState().inputLocked).toBe(false);
  });

  it("does not release a lock that the script had set before", async () => {
    boot([def("lk", "a", n("a", { line: "l.a" }))]);
    rt.runScript([act.lockInput(true), act.startDialogue("lk"), act.wait(5)]);
    await flush();
    await dismiss();
    expect(getInputLockState().inputLocked).toBe(true);
    clock.advance(5);
    await flush();
    expect(getInputLockState().inputLocked).toBe(false);
  });
});

describe("registry, dispose and constructors", () => {
  it("getDialogues returns those registered by config", () => {
    const a = def("g1", "a", n("a"));
    const b = def("g2", "a", n("a"));
    boot([a, b]);
    expect(rt.getDialogues().g1).toBe(a);
    expect(rt.getDialogues().g2).toBe(b);
  });

  it("dispose with an active dialogue leaves the store clean and the lock released", async () => {
    boot([def("dp", "q", n("q", { line: "l", choices: [c("c.a")] }))]);
    await start("dp");
    expect(store().activeDialogueId).toBe("dp");
    const seen: GameEvent[] = [];
    rt.on("dialogue:ended", (e) => seen.push(e));
    rt.dispose();
    expect(store().activeDialogueId).toBeNull();
    expect(store().choices).toEqual([]);
    expect(seen).toEqual([{ type: "dialogue:ended", dialogueId: "dp", reason: "cancelled" }]);
    await flush();
    expect(getInputLockState().inputLocked).toBe(false);
  });

  it("the constructors make equivalent plain data", () => {
    expect(dialogue.define("x", "a", dialogue.node("a", { line: "l" }))).toEqual({
      id: "x",
      start: "a",
      nodes: [{ id: "a", line: "l" }],
    });
    expect(dialogue.choice("t", { once: true })).toEqual({ text: "t", once: true });
  });

  it("the bubble of a single line still works outside a dialogue", async () => {
    boot([]);
    rt.executeCommand({ type: "dialog:trigger", dialogKey: "suelto" });
    expect(useSpeechStore.getState().visible).toBe(true);
    await dismiss();
    expect(useSpeechStore.getState().visible).toBe(false);
    expect(store().activeDialogueId).toBeNull();
  });
});

import { getWorldState, validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough, explore } from "@pointclick-engine/engine-core/testing";
import { afterEach, describe, expect, it } from "vitest";
import { CLOSE_UPS, CONTENT, FIRST_ROOM, ROOMS, THE_END } from "./content";
import { TEXTS } from "./texts";

let game: ReturnType<typeof createPlaythrough> | null = null;
afterEach(() => { game?.dispose(); game = null; });
const begin = async () => { game = createPlaythrough(CONTENT, { initialSceneId: FIRST_ROOM }); await game.settle(); return game; };

describe("Out of signal", () => {
  it("has no mistakes, and everything has a name", () => {
    expect(validateContent(CONTENT).filter(({ severity }) => severity === "error")).toEqual([]);
    for (const { id, hotspots = [] } of CONTENT.scenes) { expect(ROOMS[id]).toBeDefined(); for (const { label } of hotspots) expect(TEXTS[label], label).toBeTruthy(); }
    expect(Object.keys(CLOSE_UPS)).toEqual(["cabinet", "board"]);
  });

  it("can be finished from anywhere one may get to", async () => {
    const found = await explore(CONTENT, { finished: ({ events }) => events.includes(THE_END), maxStates: 20000 });
    expect(found).toMatchObject({ finishable: true, complete: true, broken: [] }); expect(found.deadEnds).toEqual([]); expect(found.unseen).toEqual({ scenes: [], items: [] });
  }, 120000);

  it("does not give the archive away: one turn of each dial is not the answer", async () => {
    const play = await begin(); for (const id of ["crank", "key-box", "archive-door", "dial-0", "dial-1", "dial-2", "check"]) await play.use(id);
    expect(getWorldState().flags.archiveSolved).toBeFalsy(); for (const id of ["dial-0", "dial-2", "check"]) await play.use(id); expect(getWorldState().flags.archiveSolved).toBe(true);
  });

  it("the order of the last steps does not matter, and being wrong costs nothing", async () => {
    const play = await begin(); for (const id of ["crank", "key-box", "archive-door", "dial-0", "dial-0", "dial-1", "dial-2", "dial-2", "check", "cabinet", "control-door", "routing", "stop"]) await play.use(id);
    expect(getWorldState().flags.signalStopped).toBeFalsy(); await play.use("spindle"); await play.use("routing"); await play.use("stop"); expect(getWorldState().flags.signalStopped).toBeFalsy(); await play.use("routing"); await play.use("stop"); expect(getWorldState().flags.signalStopped).toBe(true);
  });
});

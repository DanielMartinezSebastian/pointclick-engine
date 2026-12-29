import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, getSceneState, registerScene, type Action } from "../index";
import { getCurtainState } from "../advanced";
import { flush, resetStores, setup, type Harness } from "./sequencerHarness";

const ROOM = "new-room";
let h: Harness;
beforeEach(() => {
  resetStores();
  h = setup();
  registerScene({ id: ROOM, label: ROOM, background: "", playerSpawn: [0, 0, 0], ground: { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0 }, walls: [], interactions: [] } as never);
});
afterEach(() => { getCurtainState().attach(false); getCurtainState().open(); h.rt.dispose(); resetStores(); });
const run = (script: Action[], lane?: string) => h.rt.runScript(script, lane ? { lane } : undefined);
/** The renderer has finished moving it. */
const painted = async () => { getCurtainState().settle(); await flush(); };

describe("curtain between scenes", () => {
  it("without a renderer it waits for nobody", async () => {
    expect(await run([act.changeScene(ROOM, undefined, { transition: "fade" })]).done).toBe("finished");
    expect([getSceneState().sceneId, getCurtainState().phase]).toEqual([ROOM, "open"]);
  });

  it("changes room with the curtain closed, and the script goes on once it has opened", async () => {
    getCurtainState().attach(true);
    const before = getSceneState().sceneId, script = run([act.changeScene(ROOM, undefined, { transition: "cut" })]);
    let over = false;
    void script.done.then(() => { over = true; });
    await flush();
    expect([getCurtainState().phase, getCurtainState().kind, getSceneState().sceneId]).toEqual(["closing", "cut", before]);
    await painted();
    expect([getCurtainState().phase, getSceneState().sceneId, over]).toEqual(["opening", ROOM, false]);
    await painted();
    expect([getCurtainState().phase, over]).toEqual(["open", true]);
  });

  it("covering and uncovering apart lets the scene be dressed behind", async () => {
    getCurtainState().attach(true);
    const script = run([act.cover("fade", 200), act.changeScene(ROOM), act.setFlag("dressed"), act.uncover()]);
    await flush();
    expect([getCurtainState().phase, getCurtainState().ms]).toEqual(["closing", 200]);
    await painted();
    expect([getCurtainState().phase, getSceneState().sceneId]).toEqual(["opening", ROOM]);
    await painted();
    expect(await script.done).toBe("finished");
  });

  it("if the script that closed it is cancelled, it opens by itself; if another one is, it does not", async () => {
    getCurtainState().attach(true);
    const owner = run([act.cover("fade"), act.wait(5000), act.uncover()]), other = run([act.wait(5000)], "other");
    await flush();
    await painted();
    other.cancel();
    await flush();
    expect(getCurtainState().phase).toBe("closed");
    owner.cancel();
    await flush();
    expect(getCurtainState().phase).toBe("opening");
  });
});

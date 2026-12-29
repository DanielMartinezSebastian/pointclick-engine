import { afterEach, describe, expect, it } from "vitest";
import { validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough, type Playthrough } from "@pointclick-engine/engine-core/testing";
import { OBSERVATORY_CONTENT } from "./index";

let pt: Playthrough | null = null;
afterEach(() => {
  pt?.dispose();
  pt = null;
});

describe("the observatory in the dark", () => {
  it("the content validates without errors", () => {
    expect(validateContent(OBSERVATORY_CONTENT).filter((i) => i.severity === "error")).toEqual([]);
  });

  it("can be solved from beginning to end", async () => {
    pt = createPlaythrough(OBSERVATORY_CONTENT);
    const p = pt;
    await p.settle();
    await p.look("board");
    await p.use("sack");
    await p.use("stall");
    await p.combine("coffee-beans", "empty-mug");
    expect(p.state().inventory).toEqual(["coffee"]);
    await p.useItemOn("coffee", "guard");
    expect(p.state().flags["guard.awake"]).toBe(true);
    expect(p.state().inventory).toEqual(["sticky-note"]);
  });
});

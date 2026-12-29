import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { evaluateCondition, validateContent, type ConditionContext } from "@pointclick-engine/engine-core";
import { ADVENTURE_CONTENT } from "./index";

function visible(sceneId: string, flags: Record<string, boolean>) {
  const scene = ADVENTURE_CONTENT.scenes.find((s) => s.id === sceneId)!;
  const ctx: ConditionContext = { sceneId, flags, inventory: [], placedItems: [], visitedSceneIds: [] };
  return (scene.overlays ?? []).filter((o) => evaluateCondition(o.when, ctx)).map((o) => o.id);
}
/** Visible planes (the states of the leak in the heap are planes cut by the opening). */
function visiblePlanes(sceneId: string, flags: Record<string, boolean>) {
  const scene = ADVENTURE_CONTENT.scenes.find((s) => s.id === sceneId)!;
  const ctx: ConditionContext = { sceneId, flags, inventory: [], placedItems: [], visitedSceneIds: [] };
  return (scene.planes ?? []).filter((p) => evaluateCondition(p.when, ctx)).map((p) => p.id);
}
describe("state layers of the adventure", () => {
  it("an empty bed and a repaired door can go together", () => {
    expect(visible("adv-room", {})).not.toContain("bed-empty");
    expect(visible("adv-room", { "door.fixed": true, "semicolon.found": true })).toEqual(["bed-empty"]);
  });
  it("the repaired door opens the corridor: planes only with door.fixed", () => {
    // The window of the desk always; the corridor and its window, with the door repaired.
    const deskWindow = ["room-window-sky", "room-window-mountains", "room-window-skyline", "room-window-frame"];
    expect(visiblePlanes("adv-room", {})).toEqual(deskWindow);
    expect(visiblePlanes("adv-room", { "door.fixed": true })).toEqual([
      ...deskWindow, "hallway-window-sky", "hallway-window-mountains", "hallway-window-skyline",
      "room-hallway", "room-wall", "room-door-frame",
    ]);
  });
  it("mine and gate unlock independently", () => {
    const doors = (flags: Record<string, boolean>) => visiblePlanes("adv-town", flags).filter((id) => ["mine-open", "gate-open"].includes(id));
    expect(doors({})).toEqual([]);
    expect(doors({ "backlog.open": true })).toEqual(["mine-open"]);
    expect(doors({ "glitch.fixed": true })).toEqual(["gate-open"]);
    expect(doors({ "glitch.fixed": true, "backlog.open": true })).toEqual(["mine-open", "gate-open"]);
  });
  it("the bucket replaces the animated drip on solving the leak", () => {
    expect(visible("adv-heap", {})).toEqual(["leak-flow"]);
    expect(visible("adv-heap", { "leak.fixed": true })).toEqual([]);
    expect(visiblePlanes("adv-heap", {})).toEqual(["heap-vista", "heap-cave", "leak-dry", "heap-rocks-left-floor", "heap-rocks-right-floor", "heap-rocks-left", "heap-rocks-right"]);
    expect(visiblePlanes("adv-heap", { "leak.fixed": true })).toEqual(["heap-vista", "heap-cave", "heap-bucket", "heap-rocks-left-floor", "heap-rocks-right-floor", "heap-rocks-left", "heap-rocks-right"]);
  });
  it("every asset, frames included, exists and the content validates", () => {
    for (const scene of ADVENTURE_CONTENT.scenes) {
      for (const o of scene.overlays ?? []) {
        for (const image of [o.image, ...(o.animation?.frames ?? [])]) {
          expect(existsSync(path.join(process.cwd(), "public", image)), image).toBe(true);
        }
      }
      const lighting = scene.lighting;
      const planeImages = (scene.planes ?? []).flatMap((p) => [p.image, p.dark, p.emissive]);
      for (const image of [...planeImages, lighting?.dark, lighting?.emissive]) {
        if (image) expect(existsSync(path.join(process.cwd(), "public", image)), image).toBe(true);
      }
    }
    expect(validateContent(ADVENTURE_CONTENT).filter((i) => i.severity === "error")).toEqual([]);
  });
});

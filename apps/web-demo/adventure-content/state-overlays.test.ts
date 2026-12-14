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
describe("capas de estado de aventura", () => {
  it("cama vacia y puerta reparada pueden coexistir", () => {
    expect(visible("adv-room", {})).not.toContain("bed-empty");
    expect(visible("adv-room", { "door.fixed": true, "semicolon.found": true })).toEqual(["room-door", "bed-empty"]);
  });
  it("mina y porton se desbloquean independientemente", () => {
    expect(visible("adv-town", { "backlog.open": true })).toEqual(["mine-open"]);
    expect(visible("adv-town", { "glitch.fixed": true })).toEqual(["gate-open"]);
    expect(visible("adv-town", { "glitch.fixed": true, "backlog.open": true })).toEqual(["mine-open", "gate-open"]);
  });
  it("el cubo sustituye al goteo animado al resolver la fuga", () => {
    expect(visible("adv-heap", {})).toEqual(["leak-dry", "leak-flow"]);
    expect(visible("adv-heap", { "leak.fixed": true })).toEqual(["heap-bucket"]);
  });
  it("todos los assets incluidos los frames existen y el contenido valida", () => {
    for (const scene of ADVENTURE_CONTENT.scenes) for (const o of scene.overlays ?? []) {
      for (const image of [o.image, ...(o.animation?.frames ?? [])]) {
        expect(existsSync(path.join(process.cwd(), "public", image)), image).toBe(true);
      }
    }
    expect(validateContent(ADVENTURE_CONTENT).filter((i) => i.severity === "error")).toEqual([]);
  });
});

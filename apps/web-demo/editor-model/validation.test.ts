import { describe, expect, it } from "vitest";
import { issueTarget, sceneIssues } from "./validation";

const issue = (where: string, severity: "error" | "warning" = "warning") => ({ where, severity, code: "x", message: "m" });

describe("consola de validación (21.14)", () => {
  it("lleva cada aviso a su entidad", () => {
    expect(issueTarget(issue("scene:adv-room > hotspot:computer > verbs.use[0]"), "adv-room")).toEqual({ kind: "hotspot", id: "computer" });
    expect(issueTarget(issue("scene:adv-room > lighting > light:desk-lamp > halo"), "adv-room")).toEqual({ kind: "light", id: "desk-lamp" });
    expect(issueTarget(issue("scene:adv-room > lighting > ambient.intensity"), "adv-room")).toEqual({ kind: "lighting", id: "lighting" });
    expect(issueTarget(issue("scene:adv-room > ground.walkable"), "adv-room")).toEqual({ kind: "ground", id: "ground" });
    expect(issueTarget(issue("scene:adv-town > hotspot:mine-door"), "adv-room")).toBeNull();
    expect(issueTarget(issue("scene:adv-room"), "adv-room")).toBeNull();
  });

  it("solo los de la escena, primero los errores", () => {
    const list = sceneIssues([issue("scene:adv-room > npc:a"), issue("scene:adv-town > npc:b", "error"), issue("scene:adv-room > npc:c", "error")], "adv-room");
    expect(list.map((i) => i.where)).toEqual(["scene:adv-room > npc:c", "scene:adv-room > npc:a"]);
  });
});

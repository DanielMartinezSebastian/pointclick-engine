import { describe, expect, it } from "vitest";
import { CONTENT } from "../../../demo-content/out-of-signal/content";
import { VESTIBULE } from "../../../lab-content/signal/scene";
import { COUNTER_HEIGHT, SERVICE_DOOR_HEIGHT, VERA_HEIGHT } from "./dimensions";

describe("the human scale of the signal rooms", () => {
  it("keeps the player, physics and all three rooms at the same physical height", () => {
    for (const scene of [VESTIBULE, ...CONTENT.scenes]) {
      expect(scene.depthScale?.far.height, scene.id).toBe(VERA_HEIGHT);
      expect(scene.depthScale?.near.height, scene.id).toBe(VERA_HEIGHT);
    }
    expect(VERA_HEIGHT / SERVICE_DOOR_HEIGHT).toBeGreaterThan(0.65);
    expect(VERA_HEIGHT / SERVICE_DOOR_HEIGHT).toBeLessThan(0.85);
  });

  it("keeps reception at waist height and puzzle controls within reach", () => {
    expect(COUNTER_HEIGHT / VERA_HEIGHT).toBeGreaterThan(0.45);
    expect(COUNTER_HEIGHT / VERA_HEIGHT).toBeLessThan(0.65);
    const lobby = CONTENT.scenes.find(({ id }) => id === "lobby")!;
    const desk = lobby.models!.find(({ id }) => id === "counter")!;
    const top = lobby.models!.find(({ id }) => id === "counter-top")!;
    expect(desk.size![1]).toBe(top.position[1]);
    expect(lobby.hotspots!.find(({ id }) => id === "intercom")!.position[1]).toBeGreaterThan(top.position[1]);
    const archive = CONTENT.scenes.find(({ id }) => id === "archive")!;
    for (const id of ["dial-0", "dial-1", "dial-2", "check"]) {
      expect(archive.hotspots!.find((spot) => spot.id === id)!.position[1], id).toBeLessThan(VERA_HEIGHT * 1.05);
    }
  });

  it("does not put the validation touch target under the cabinet or a dial", () => {
    const spots = CONTENT.scenes.find(({ id }) => id === "archive")!.hotspots!;
    const cabinet = spots.find(({ id }) => id === "cabinet")!;
    const check = spots.find(({ id }) => id === "check")!;
    const dial = spots.find(({ id }) => id === "dial-1")!;
    expect(check.position[1] - check.halfSize[1]).toBeGreaterThan(cabinet.position[1] + cabinet.halfSize[1]);
    expect(dial.position[1] - dial.halfSize[1]).toBeGreaterThan(check.position[1] + check.halfSize[1]);
  });
});

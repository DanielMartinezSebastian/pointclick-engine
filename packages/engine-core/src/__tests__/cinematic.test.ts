import { describe, expect, it } from "vitest";
import {
  evaluateCinematic,
  routeLength,
  sampleRoute,
  shotAt,
  toShotSpace,
  viewIndex8,
  type CinematicSequence,
} from "../game/logic/cinematic";

// The route of the city cinematic: straight towards +x, a left turn of radius 5 and straight towards −z.
const route = {
  speed: 3,
  segments: [
    { kind: "line" as const, from: [-30, -1.6] as [number, number], to: [17, -1.6] as [number, number] },
    { kind: "arc" as const, center: [17, -6.6] as [number, number], radius: 5, fromAngle: Math.PI / 2, toAngle: 0 },
    { kind: "line" as const, from: [22, -6.6] as [number, number], to: [22, -24] as [number, number] },
  ],
};
const identity = { scale: 1, yaw: 0, origin: [0, 0, 0] as [number, number, number], anchor: [0, 0, 0] as [number, number, number] };
const sequence: CinematicSequence = {
  id: "test",
  duration: 26,
  route,
  shots: [
    { id: "a", sceneId: "s-a", start: 0, end: 10, space: identity },
    { id: "b", sceneId: "s-b", start: 10, end: 26, space: { scale: 2, yaw: Math.PI / 2, origin: [20, 0, 0], anchor: [0, -2.5, -7] } },
  ],
  lights: [{ id: "head", kind: "spot", offset: [2, 0.7, 0.5], aim: [1, -0.1, 0], color: "#ffffff", intensity: 2, radius: 10, halo: { strength: 0.2, radius: 0.3 } }],
};

describe("cinematic routes", () => {
  it("measures and follows a straight, an arc and a straight, joined", () => {
    expect(routeLength(route)).toBeCloseTo(47 + (Math.PI / 2) * 5 + 17.4, 9);
    const end1 = sampleRoute(route, 47);
    expect(end1.point[0]).toBeCloseTo(17, 9);
    expect(end1.tangent[0]).toBeCloseTo(1, 9);
    const arcMid = sampleRoute(route, 47 + (Math.PI / 4) * 5);
    expect(arcMid.tangent[0]).toBeCloseTo(Math.SQRT1_2, 9);
    expect(arcMid.tangent[1]).toBeCloseTo(-Math.SQRT1_2, 9);
    const end = sampleRoute(route, 1e9);
    expect(end.point).toEqual([22, -24]);
    expect(end.tangent).toEqual([0, -1]);
  });

  it("is continuous at the joints (no jumps from one stretch to the next)", () => {
    for (const d of [47, 47 + (Math.PI / 2) * 5]) {
      const a = sampleRoute(route, d - 1e-6).point, b = sampleRoute(route, d + 1e-6).point;
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(1e-4);
    }
  });
});

describe("absolute evaluation (evaluateCinematic)", () => {
  it("the same time gives the same result, wherever it comes from (seeking = playing)", () => {
    const direct = evaluateCinematic(sequence, 14);
    let stepped = evaluateCinematic(sequence, 0);
    for (let i = 0; i <= 98; i++) stepped = evaluateCinematic(sequence, i / 7);
    expect(stepped).toEqual(direct);
  });

  it("changes shot, and takes the actor and its lights to the scene of each", () => {
    const a = evaluateCinematic(sequence, 5);
    expect(a.shot.id).toBe("a");
    expect(a.actor.position[0]).toBeCloseTo(-15, 9);
    expect(a.actor.view).toBe(2); // towards +x: in profile, to the right
    expect(a.lights[0]!.position[0]).toBeCloseTo(-13, 9);
    expect(a.lights[0]!.position[2]).toBeCloseTo(-1.6 + 0.5, 9); // the right of +x is +z
    const b = evaluateCinematic(sequence, 12);
    expect(b.shot.id).toBe("b");
    expect(b.actor.view).toBe(0); // +x of the world is −z of the scene with yaw π/2: from behind
    expect(b.lights[0]!.radius).toBe(20);
    expect(b.lights[0]!.halo!.radius).toBeCloseTo(0.6, 9);
    expect(b.lights[0]!.direction![2]).toBeCloseTo(-1, 9);
  });

  it("limits the time and stands still at the end", () => {
    expect(evaluateCinematic(sequence, -3).time).toBe(0);
    const end = evaluateCinematic(sequence, 99);
    expect(end.time).toBe(26);
    expect(end.actor.moving).toBe(false);
    expect(evaluateCinematic(sequence, 3).actor.moving).toBe(true);
  });
});

describe("shots and views", () => {
  it("shotAt picks the shot that contains the instant", () => {
    expect(shotAt(sequence.shots, 9.99).id).toBe("a");
    expect(shotAt(sequence.shots, 10).id).toBe("b");
    expect(shotAt(sequence.shots, 30).id).toBe("b");
  });

  it("viewIndex8: 0 from behind, 2 right, 4 from the front, 6 left", () => {
    expect(viewIndex8([0, -1])).toBe(0);
    expect(viewIndex8([1, -1])).toBe(1);
    expect(viewIndex8([1, 0])).toBe(2);
    expect(viewIndex8([0, 1])).toBe(4);
    expect(viewIndex8([-1, 0])).toBe(6);
    expect(viewIndex8([-1, -1])).toBe(7);
  });

  it("toShotSpace: origin to anchor, scale and turn as in Three", () => {
    const space = { scale: 2, yaw: Math.PI / 2, origin: [20, 0, 0] as [number, number, number], anchor: [0, -2.5, -7] as [number, number, number] };
    expect(toShotSpace(space, [20, 0, 0])).toEqual([0, -2.5, -7]);
    const p = toShotSpace(space, [21, 1, 0]);
    expect(p[0]).toBeCloseTo(0, 9);
    expect(p[1]).toBeCloseTo(-0.5, 9);
    expect(p[2]).toBeCloseTo(-9, 9);
  });
});

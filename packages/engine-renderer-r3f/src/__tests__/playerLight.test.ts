import { describe, it, expect, afterEach } from "vitest";
import { type PlayerLight, type SceneLighting } from "@pointclick-engine/engine-core";
import { HeadlessClock, applyLightProfile, flickerFactor } from "@pointclick-engine/engine-core/advanced";
import {
  collectLights,
  directionAngle,
  facingFromAction,
  getActivePlayerLight,
  INITIAL_PLAYER_LIGHT_ANGLE,
  playerLightToSceneLight,
  playerFillToSceneLight,
  setActivePlayerLight,
  TURN_DURATION_MS,
  turnToward,
} from "../lighting/playerLight";
import { spriteTintAt } from "../lighting/spriteTint";

const torch: PlayerLight = { id: "torch", kind: "spot", color: "#ffffff", intensity: 1, radius: 6, angle: 1, offset: [0, 0.5, 0] };
const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };

afterEach(() => setActivePlayerLight(null));

describe("held fill light", () => {
  const pose = { hand: [2, 3, 4] as [number, number, number], tip: [2, 3, 4.02] as [number, number, number] };
  it("keeps legacy fill on the hand without offset", () => {
    expect(playerFillToSceneLight(torch, [0, 0, 0], pose, 0)).toBeNull();
    expect(playerFillToSceneLight({ ...torch, fill: { color: "#ffffff", intensity: 0.3, radius: 4 } }, [0, 0, 0], pose, 0)?.position).toEqual(pose.hand);
  });
  it("rotates right/up/forward offsets with the beam; north stays behind the sprite", () => {
    const config: PlayerLight = { ...torch, fill: { color: "#ffffff", intensity: 0.3, radius: 4, offset: [0.25, 0.5, 0.75] } };
    expect(playerFillToSceneLight(config, [0, 0, 0], pose, 0)?.position).toEqual([2.25, 3.5, 4.75]);
    const north = playerFillToSceneLight(config, [0, 0, 0], pose, Math.PI)!;
    expect(north.position[0]).toBeCloseTo(1.75); expect(north.position[2]).toBeCloseTo(3.25);
    const east = playerFillToSceneLight(config, [0, 0, 0], pose, Math.PI / 2)!;
    expect(east.position[0]).toBeCloseTo(2.75); expect(east.position[2]).toBeCloseTo(3.75);
  });
  it("uses body fallback and switches off with a zero-intensity source", () => {
    const config: PlayerLight = { ...torch, intensity: 0, fill: { color: "#ffffff", intensity: 0.3, radius: 4, offset: [0, 1, 0.5] } };
    expect(playerFillToSceneLight(config, [1, 2, 3], null, 0)).toMatchObject({ position: [1, 3, 3.5], intensity: 0 });
  });
});

describe("direction by clip", () => {
  it("the walking clip sets the direction; at rest the last one is kept", () => {
    expect(facingFromAction("east", "south")).toBe("east");
    expect(facingFromAction("idle", "west")).toBe("west");
  });
  it("angles: south 0, east π/2, north π, west -π/2; it starts facing south", () => {
    expect(directionAngle([0, 0, 1])).toBeCloseTo(0);
    expect(directionAngle([1, 0, 0])).toBeCloseTo(Math.PI / 2);
    expect(Math.abs(directionAngle([0, 0, -1]))).toBeCloseTo(Math.PI);
    expect(directionAngle([-1, 0, 0])).toBeCloseTo(-Math.PI / 2);
    expect(INITIAL_PLAYER_LIGHT_ANGLE).toBeCloseTo(0);
  });
});

describe("turnToward (smoothing of the turn)", () => {
  it("in TURN_DURATION_MS it does 95% of the turn, not all at once", () => {
    const half = turnToward(0, Math.PI / 2, TURN_DURATION_MS / 3);
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(Math.PI / 2 * 0.7);
    expect(turnToward(0, Math.PI / 2, TURN_DURATION_MS)).toBeCloseTo((Math.PI / 2) * 0.95, 2);
  });
  it("turns the short way (from 170 to -170 degrees it goes through 180)", () => {
    const from = (170 * Math.PI) / 180;
    const next = turnToward(from, (-170 * Math.PI) / 180, 1000);
    expect(next).toBeGreaterThan(from);
  });
  it("with dt 0 it does not move", () => {
    expect(turnToward(0.3, 2, 0)).toBe(0.3);
  });
});

describe("playerLightToSceneLight", () => {
  it("at the body plus the offset, pointing by the angle, without offset or flicker", () => {
    const light = playerLightToSceneLight(torch, [2, -1, 10], Math.PI / 2, 0);
    expect(light.position).toEqual([2, -0.5, 10]);
    expect(light.direction![0]).toBeCloseTo(1);
    expect(light.direction![2]).toBeCloseTo(0);
    expect(light.intensity).toBe(1);
    expect("offset" in light || "flicker" in light).toBe(false);
  });
  it("flicker with a fake clock: deterministic and within [1 - flicker, 1]", () => {
    const clock = new HeadlessClock();
    const flicky = { ...torch, flicker: 0.3 };
    const seen: number[] = [];
    for (let i = 0; i < 20; i++) {
      clock.advance(37);
      const now = clock.now();
      const a = playerLightToSceneLight(flicky, [0, 0, 0], 0, now).intensity;
      expect(a).toBe(flickerFactor(0.3, now));
      expect(a).toBeGreaterThanOrEqual(0.7);
      expect(a).toBeLessThanOrEqual(1);
      seen.push(a);
    }
    expect(new Set(seen.map((n) => n.toFixed(3))).size).toBeGreaterThan(3);
  });
});

describe("collectLights and the tint with the player's light", () => {
  const lighting: SceneLighting = {
    ambient: { color: "#000000", intensity: 0 },
    lights: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ id: `l${i}`, kind: "point" as const, position: [100, 0, 0] as [number, number, number], color: "#fff", intensity: 1, radius: 1 })),
  };
  it("the player's goes first and counts towards the quality level", () => {
    const player = playerLightToSceneLight(torch, [0, 0, 0], 0, 0);
    const lights = collectLights(lighting, ctx, "low", player);
    // Low quality: 8 places. The flashlight takes one and leaves 7 for the scene.
    expect(lights.map((l) => l.id)).toEqual(["torch", "l1", "l2", "l3", "l4", "l5", "l6", "l7"]);
    expect(collectLights(lighting, ctx, "low", null).map((l) => l.id)).toEqual(["l1", "l2", "l3", "l4", "l5", "l6", "l7", "l8"]);
  });
  it("applies the profile of each light at timeMs; without a profile it returns the same light", () => {
    const withFlame: SceneLighting = {
      ...lighting,
      lights: [{ ...lighting.lights![0]!, profile: "flame" }, lighting.lights![1]!],
    };
    const [flame, plain] = collectLights(withFlame, ctx, "low", null, 777);
    expect(flame).toEqual(applyLightProfile(withFlame.lights![0]!, 777));
    expect(plain).toBe(withFlame.lights![1]);
  });
  it("tints what is in front (an NPC to the south) and not what is behind", () => {
    const player = playerLightToSceneLight({ ...torch, offset: [0, 0, 0] }, [0, 0, 0], 0, 0); // facing south (+z)
    setActivePlayerLight(player);
    expect(getActivePlayerLight()).toBe(player);
    const ahead = spriteTintAt(lighting, [0, 0, 3], ctx, "medium", player)!;
    const behind = spriteTintAt(lighting, [0, 0, -3], ctx, "medium", player)!;
    expect(ahead[0]).toBeGreaterThan(0);
    expect(behind[0]).toBe(0);
  });
});

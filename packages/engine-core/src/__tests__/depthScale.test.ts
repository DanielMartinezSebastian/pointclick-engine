import { describe, expect, it } from "vitest";
import {
  characterHeightAt,
  DEFAULT_MAX_CHARACTER_HEIGHT,
  MIN_CHARACTER_HEIGHT,
} from "../game/logic/depthScale";
import { toRuntimeScene } from "../game/runtime/registry";
import type { GameSceneConfig } from "../game/runtime/types";

const scale = { far: { z: 0, height: 4 }, near: { z: 10, height: 8 } };

describe("characterHeightAt", () => {
  it("da la altura de far y de near en sus z", () => {
    expect(characterHeightAt(scale, 0)).toBeCloseTo(4);
    expect(characterHeightAt(scale, 10)).toBeCloseTo(8);
  });

  it("interpola linealmente entre far y near", () => {
    expect(characterHeightAt(scale, 5)).toBeCloseTo(6);
    expect(characterHeightAt(scale, 2.5)).toBeCloseTo(5);
  });

  it("extrapola fuera de [far.z, near.z]", () => {
    expect(characterHeightAt(scale, 12)).toBeCloseTo(8.8);
    expect(characterHeightAt(scale, -5)).toBeCloseTo(2);
  });

  it("limita por abajo a MIN_CHARACTER_HEIGHT", () => {
    expect(characterHeightAt(scale, -100)).toBe(MIN_CHARACTER_HEIGHT);
  });

  it("limita por arriba a maxHeight, o al tope por defecto", () => {
    expect(characterHeightAt({ ...scale, maxHeight: 9 }, 100)).toBe(9);
    expect(characterHeightAt(scale, 100)).toBeCloseTo(DEFAULT_MAX_CHARACTER_HEIGHT);
    expect(DEFAULT_MAX_CHARACTER_HEIGHT).toBeCloseTo(0.62 * 19.28);
  });
});

describe("toRuntimeScene", () => {
  it("conserva depthScale", () => {
    const config = {
      id: "a",
      label: "a",
      background: "",
      playerSpawn: [0, 0, 0],
      ground: {},
      walls: [],
      interactions: [],
      depthScale: scale,
    } as unknown as GameSceneConfig;
    expect(toRuntimeScene(config).depthScale).toBe(scale);
  });
});

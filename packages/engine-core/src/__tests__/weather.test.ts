import { describe, expect, it } from "vitest";
import {
  activeWeather,
  blendWeather,
  CLEAR_WEATHER,
  hasWeather,
  lightningFlash,
  PRECIPITATION_COLORS,
  weatherState,
} from "../game/logic/weather";
import { validateContent } from "../game/narrative/validateContent";
import type { GameSceneConfig } from "../game/runtime/types";
import type { SceneWeather } from "../game/types";

const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };
const stormy = { ...ctx, flags: { storm: true } };
const whenStorm = { flag: "storm" };

describe("weather: active entry and state", () => {
  it("the first entry whose when holds; without any, clear", () => {
    const entries: SceneWeather[] = [
      { when: whenStorm, wind: 1 },
      { wind: -1 },
    ];
    expect(activeWeather(entries, stormy)?.wind).toBe(1);
    expect(activeWeather(entries, ctx)?.wind).toBe(-1);
    expect(activeWeather(undefined, ctx)).toBeUndefined();
    expect(weatherState(undefined)).toBe(CLEAR_WEATHER);
    expect(hasWeather(CLEAR_WEATHER)).toBe(false);
  });

  it("keeps the values within range and spreads the intensity by kind", () => {
    const state = weatherState({
      mist: { color: "#ccd", density: 3, scale: -1, height: 0.3 },
      precipitation: { kind: "snow", intensity: 0.6 },
      wind: 5,
    });
    expect(state.mist).toBe(1);
    expect(state.mistScale).toBeGreaterThan(0);
    expect(state.mistHeight).toBeCloseTo(0.3);
    expect([state.rain, state.snow, state.ash]).toEqual([0, 0.6, 0]);
    expect(state.precipColor).toEqual(PRECIPITATION_COLORS.snow);
    expect(state.wind).toBe(1);
    expect(hasWeather(state)).toBe(true);
  });
});

describe("blendWeather", () => {
  const rain = weatherState({ precipitation: { kind: "rain", intensity: 1, color: "#8090a0" } });
  it("ends and middle point", () => {
    expect(blendWeather(CLEAR_WEATHER, rain, 0).rain).toBe(0);
    expect(blendWeather(CLEAR_WEATHER, rain, 1).rain).toBe(1);
    expect(blendWeather(CLEAR_WEATHER, rain, 0.5).rain).toBeCloseTo(0.5);
  });
  it("the colour of what arrives does not go through that of what was not there", () => {
    expect(blendWeather(CLEAR_WEATHER, rain, 0.3).precipColor).toEqual(rain.precipColor);
  });
  it("between two rains, the colour is mixed", () => {
    const other = weatherState({ precipitation: { kind: "rain", intensity: 1, color: "#ffffff" } });
    const mid = blendWeather(rain, other, 0.5).precipColor;
    expect(mid[0]).toBeGreaterThan(rain.precipColor[0]);
    expect(mid[0]).toBeLessThan(1);
  });
});

describe("lightningFlash", () => {
  it("is deterministic and within [0, 1]", () => {
    for (let ms = 0; ms < 30_000; ms += 37) {
      const f = lightningFlash(ms, 6, 3);
      expect(f).toBe(lightningFlash(ms, 6, 3));
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(1);
    }
  });
  it("there is a strong flash per stretch and it is almost always off", () => {
    let peak = 0, lit = 0, total = 0;
    for (let ms = 0; ms < 6000; ms += 10) {
      const f = lightningFlash(ms, 6, 1);
      peak = Math.max(peak, f);
      if (f > 0.05) lit++;
      total++;
    }
    expect(peak).toBeGreaterThan(0.9);
    expect(lit / total).toBeLessThan(0.2);
  });
  it("the flash ends within its stretch: the limit between stretches is always dark", () => {
    for (let seed = 0; seed < 60; seed++) {
      expect(lightningFlash(6000, 6, seed)).toBe(0);
      expect(lightningFlash(5999, 6, seed)).toBeLessThan(0.01);
    }
  });
  it("semillas distintas, tormentas distintas", () => {
    const at = (seed: number) => Array.from({ length: 100 }, (_, i) => lightningFlash(i * 60, 6, seed).toFixed(3)).join();
    expect(at(1)).not.toBe(at(2));
  });
});

describe("validateContent: weather", () => {
  const base: GameSceneConfig = {
    id: "s", label: "S", background: "bg.png", playerSpawn: [0, 0, 0],
    ground: { size: [10, 10], position: [0, 0, 0] },
  } as unknown as GameSceneConfig;
  const issues = (weather: unknown) =>
    validateContent({ scenes: [{ ...base, weather: weather as SceneWeather[] }], items: [] })
      .filter((i) => i.code === "invalid-weather" || i.code === "unreachable-weather");

  it("correct weather gives no warnings", () => {
    expect(issues([{ mist: { color: "#aab", density: 0.4 }, precipitation: { kind: "rain", intensity: 0.7 }, wind: 0.3,
      shafts: { color: "#fe9", strength: 0.3, angle: 20 }, lightning: { strength: 0.8, intervalSec: 7 } }])).toEqual([]);
  });
  it("rejects invalid ranges, colours and kinds", () => {
    expect(issues([{ mist: { color: "azul", density: 0.4 } }])).toHaveLength(1);
    expect(issues([{ mist: { color: "#aab", density: 2 } }])).toHaveLength(1);
    expect(issues([{ precipitation: { kind: "hail", intensity: 0.5 } }])).toHaveLength(1);
    expect(issues([{ wind: 2 }])).toHaveLength(1);
    expect(issues([{ shafts: { color: "#fff", strength: 0.5, angle: 90 } }])).toHaveLength(1);
    expect(issues([{ lightning: { strength: 0.5, intervalSec: 0 } }])).toHaveLength(1);
    expect(issues("lluvia")).toHaveLength(1);
  });
  it("warns about an entry without when that hides the following ones", () => {
    const found = issues([{ wind: 0.1 }, { wind: 0.2 }]);
    expect(found).toHaveLength(1);
    expect(found[0].severity).toBe("warning");
  });
});

describe("rain among the planes", () => {
  const issues = (precipitation: object) => validateContent({ items: [], scenes: [{ id: "s", background: "/b.png", ground: { minX: 0, maxX: 1, minZ: 0, maxZ: 1, y: 0 }, playerSpawn: [0, 0, 0], walls: [], interactions: [], weather: [{ precipitation: { kind: "rain", intensity: 0.5, ...precipitation } }] } as unknown as GameSceneConfig] }).filter(({ code }) => code === "invalid-weather").map((issue) => String(Object.values(issue).find((v) => String(v).includes("weather["))).split(" > ").at(-1));
  it("curtains and areas that are well formed", () => {
    expect(issues({ layers: [{ depth: -0.8 }, { depth: 0.2, amount: 0 }, { depth: 0, baseZ: 3 }], splashes: [{ area: [[0, 0], [1, 0], [1, 1]] }, { kind: "ripple", area: [[0, 0], [1, 0], [1, 1]], depth: -0.3, strength: 0.4, color: "#abc" }] })).toEqual([]);
  });
  it("and what is wrong with the rest", () => {
    expect(issues({ layers: [{}, { depth: -1 }, { depth: 0, amount: -1 }] })).toEqual(["precipitation.layers[0].depth", "precipitation.layers[1].depth", "precipitation.layers[2].amount"]);
    expect(issues({ splashes: [{ area: [[0, 0], [1, 1]] }, { area: [[0, 0], [1, 0], [1, 1]], kind: "bang", strength: 2 }] })).toEqual(["precipitation.splashes[0].area", "precipitation.splashes[1].kind", "precipitation.splashes[1].strength"]);
  });
});

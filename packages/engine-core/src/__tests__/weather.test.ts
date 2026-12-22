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

describe("clima: entrada activa y estado", () => {
  it("vale la primera entrada cuyo when se cumple; sin ninguna, despejado", () => {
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

  it("acota los valores y reparte la intensidad por tipo", () => {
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
  it("extremos y punto medio", () => {
    expect(blendWeather(CLEAR_WEATHER, rain, 0).rain).toBe(0);
    expect(blendWeather(CLEAR_WEATHER, rain, 1).rain).toBe(1);
    expect(blendWeather(CLEAR_WEATHER, rain, 0.5).rain).toBeCloseTo(0.5);
  });
  it("el color de lo que llega no pasa por el de lo que no habia", () => {
    expect(blendWeather(CLEAR_WEATHER, rain, 0.3).precipColor).toEqual(rain.precipColor);
  });
  it("entre dos lluvias, el color se mezcla", () => {
    const other = weatherState({ precipitation: { kind: "rain", intensity: 1, color: "#ffffff" } });
    const mid = blendWeather(rain, other, 0.5).precipColor;
    expect(mid[0]).toBeGreaterThan(rain.precipColor[0]);
    expect(mid[0]).toBeLessThan(1);
  });
});

describe("lightningFlash", () => {
  it("es determinista y esta en [0, 1]", () => {
    for (let ms = 0; ms < 30_000; ms += 37) {
      const f = lightningFlash(ms, 6, 3);
      expect(f).toBe(lightningFlash(ms, 6, 3));
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(1);
    }
  });
  it("hay un destello fuerte por tramo y casi siempre esta apagado", () => {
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
  it("el destello termina dentro de su tramo: el limite entre tramos siempre es oscuro", () => {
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

  it("un clima correcto no da avisos", () => {
    expect(issues([{ mist: { color: "#aab", density: 0.4 }, precipitation: { kind: "rain", intensity: 0.7 }, wind: 0.3,
      shafts: { color: "#fe9", strength: 0.3, angle: 20 }, lightning: { strength: 0.8, intervalSec: 7 } }])).toEqual([]);
  });
  it("rechaza rangos, colores y tipos invalidos", () => {
    expect(issues([{ mist: { color: "azul", density: 0.4 } }])).toHaveLength(1);
    expect(issues([{ mist: { color: "#aab", density: 2 } }])).toHaveLength(1);
    expect(issues([{ precipitation: { kind: "hail", intensity: 0.5 } }])).toHaveLength(1);
    expect(issues([{ wind: 2 }])).toHaveLength(1);
    expect(issues([{ shafts: { color: "#fff", strength: 0.5, angle: 90 } }])).toHaveLength(1);
    expect(issues([{ lightning: { strength: 0.5, intervalSec: 0 } }])).toHaveLength(1);
    expect(issues("lluvia")).toHaveLength(1);
  });
  it("avisa de una entrada sin when que tapa a las siguientes", () => {
    const found = issues([{ wind: 0.1 }, { wind: 0.2 }]);
    expect(found).toHaveLength(1);
    expect(found[0].severity).toBe("warning");
  });
});

import { describe, expect, it } from "vitest";
import { lightningFlash, lightningGlow } from "../game/logic/weather";
import { lightProfileAt } from "../game/logic/lightProfiles";
import type { SceneLight } from "../game/types";

const EVERY = 8, times = Array.from({ length: 6000 }, (_, i) => i * 10);
describe("lightning that lights", () => {
  it("strikes when the sky does, and is never darker than it", () => { for (const t of times) expect(lightningGlow(t, EVERY)).toBeGreaterThanOrEqual(lightningFlash(t, EVERY)); });
  it("leaves a glow that dies out, also into the next stretch", () => {
    const peak = times.reduce((best, t) => (lightningFlash(t, EVERY) > lightningFlash(best, EVERY) ? t : best), 0), after = (s: number) => lightningGlow(peak + s * 1000, EVERY, 1, 0.3, 0.9);
    expect(lightningFlash(peak + 1000, EVERY)).toBe(0); expect(after(1)).toBeGreaterThan(0.08); expect(after(1)).toBeGreaterThan(after(2)); expect(after(4)).toBeLessThan(0.01);
    for (let t = 1; t < times.length; t++) { const was = lightningGlow(times[t - 1]!, EVERY), now = lightningGlow(times[t]!, EVERY); if (lightningFlash(times[t]!, EVERY) === 0 && lightningFlash(times[t - 1]!, EVERY) === 0 && now < was) expect(was - now).toBeLessThan(0.01); }
  });
  it("is a profile of a light: out until then, and the same storm as the weather", () => {
    const light: SceneLight = { id: "bolt", kind: "point", position: [0, 0, 0], color: "#fff", intensity: 1, radius: 5, profile: "storm", profileParams: { intervalSec: EVERY, strength: 0, seed: 3 } };
    for (const t of times) expect(lightProfileAt(light, t).intensity).toBeCloseTo(lightningFlash(t, EVERY, 3), 6); expect(lightProfileAt(light, 0).intensity).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import { advanceDust, DUST_EMITTERS, dustAt, dustCount, dustIllumination, dustSeeds, dustTorchAxis } from "./dust";
import type { SceneLight } from "@pointclick-engine/engine-core";
describe("polvo iluminado", () => {
  it("mantiene semillas reproducibles y reparte un presupuesto global por calidad", () => {
    expect(dustSeeds(5, 23)).toEqual(dustSeeds(5, 23));
    expect(dustSeeds(5, 23)).not.toEqual(dustSeeds(5, 24));
    expect(dustCount("low", 1)).toBe(96); expect(dustCount("medium", 1)).toBe(240);
    expect(dustCount("high", 2)).toBe(420); expect(dustCount("high", 1, 3)).toBe(140);
    expect(dustCount("medium", -1)).toBe(0);
  });
  it("flota dentro del volumen y entra/sale con opacidad gradual", () => {
    const emitter = DUST_EMITTERS[0];
    for (const seed of dustSeeds(40, emitter.seed)) for (const t of [0, 30, 200, 1e6]) {
      const sample = dustAt(seed, t, emitter);
      sample.position.forEach((v, i) => expect(Math.abs(v - emitter.center[i])).toBeLessThanOrEqual(emitter.halfSize[i]));
      expect(sample.life).toBeGreaterThanOrEqual(0); expect(sample.life).toBeLessThanOrEqual(1);
    }
    expect(dustAt({ position: [.5, 0, .5], phase: 0, size: .5 }, 0, emitter).life).toBe(0);
  });
  it("no avanza desactivado, pausado o con movimiento reducido; no depende del fps", () => {
    expect(advanceDust(4, 1, 1, false, false)).toBe(4);
    expect(advanceDust(4, 1, 1, true, true)).toBe(4);
    expect(advanceDust(4, 1, 0, true, false)).toBe(4);
    expect(advanceDust(advanceDust(4, .5, .3, true, false), .5, .3, true, false)).toBeCloseTo(advanceDust(4, 1, .3, true, false));
  });
  it("la linterna ilumina las motas dentro del cono y las deja oscuras fuera", () => {
    const torch: SceneLight = { id: "torch", kind: "spot", position: [0, 0, 0], direction: [0, 0, -1], radius: 10, angle: .9, color: "#fff", intensity: 1 };
    expect(dustIllumination([0, 0, -3], null, torch)).toBeGreaterThan(.5);
    expect(dustIllumination([3, 0, 0], null, torch)).toBe(0);
    expect(dustIllumination([0, 0, 3], null, torch)).toBe(0);
    expect(dustIllumination([0, 0, -3], null, null)).toBe(0);
    expect(dustIllumination([0, 0, -3], { ...torch, kind: "point" }, null)).toBeGreaterThan(.5);
  });
  it("recupera las cuatro direcciones reales desde el spot proyectado", () => {
    expect(dustTorchAxis(0, 1)).toEqual([0, 0, -1]);
    expect(dustTorchAxis(0, -1)).toEqual([0, 0, 1]);
    expect(dustTorchAxis(1, 0)[0]).toBe(1); expect(dustTorchAxis(-1, 0)[0]).toBe(-1);
  });
});

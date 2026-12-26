import { describe, it, expect } from "vitest";
import {
  PLAYER_BOUND_MARGIN,
  computePlayableBounds,
  maxVisibleGroundZ,
  resolvePlayerResetPosition,
  resolvePlayerResetReason,
} from "../hooks/playerPlacement";

describe("resolvePlayerResetReason", () => {
  it("primer reset: montaje inicial", () => {
    expect(resolvePlayerResetReason(null, "a", 0)).toBe("initial-mount");
  });
  it("otra escena: cambio de escena; otro respawnSignal en la misma: respawn", () => {
    expect(resolvePlayerResetReason({ sceneId: "a", respawnSignal: 0 }, "b", 0)).toBe("scene-change");
    expect(resolvePlayerResetReason({ sceneId: "a", respawnSignal: 0 }, "a", 1)).toBe("respawn");
  });
  it("el efecto vuelve a correr sin cambios (Suspense oculta y reaparece el runtime): no recoloca", () => {
    // 18.14: el primer bocadillo suspende (drei <Text> carga la fuente) y, al reaparecer el
    // arbol, el efecto corria otra vez y devolvia a David al spawn.
    expect(resolvePlayerResetReason({ sceneId: "a", respawnSignal: 0 }, "a", 0)).toBeNull();
  });
});

describe("resolvePlayerResetPosition", () => {
  const spawn: [number, number, number] = [0, -1.1, 13.44];

  it("al cambiar de escena usa donde la dejo setScene (spawnPosition de la transicion)", () => {
    expect(resolvePlayerResetPosition("scene-change", spawn, [-9, -1.1, 18])).toEqual([-9, -1.1, 18]);
  });
  it("al cambiar de escena sin posicion de entrada usa el playerSpawn", () => {
    expect(resolvePlayerResetPosition("scene-change", spawn, null)).toEqual(spawn);
  });
  it("respawn y montaje inicial usan el playerSpawn", () => {
    expect(resolvePlayerResetPosition("respawn", spawn, [-9, -1.1, 18])).toEqual(spawn);
    expect(resolvePlayerResetPosition("initial-mount", spawn, [-9, -1.1, 18])).toEqual([-9, -1.1, 18]);
    expect(resolvePlayerResetPosition("initial-mount", spawn, null)).toEqual(spawn);
  });
});

describe("computePlayableBounds", () => {
  it("deja pasar de z = 23.8 cuando el suelo y la vista lo permiten", () => {
    const bounds = computePlayableBounds({ minX: -12, maxX: 17, minZ: -3.5, maxZ: 26, y: -3.25 });
    expect(bounds.maxZ).toBeCloseTo(26 - PLAYER_BOUND_MARGIN);
    expect(bounds.maxZ).toBeGreaterThan(23.8);
  });
  it("con un suelo que sale de la vista se para en el borde inferior", () => {
    const bounds = computePlayableBounds({ minX: -17, maxX: 16.8, minZ: -7.6, maxZ: 69.7, y: -2.05 });
    expect(bounds.maxZ).toBeCloseTo(maxVisibleGroundZ(-2.05));
    expect(bounds.maxZ).toBeGreaterThan(30);
    expect(bounds.maxZ).toBeLessThan(69.7 - PLAYER_BOUND_MARGIN);
  });
  it("aplica el margen en x y en el fondo", () => {
    const bounds = computePlayableBounds({ minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0 });
    expect(bounds).toEqual({ minX: -3.45, maxX: 3.45, minZ: -3.45, maxZ: 3.45 });
  });
});

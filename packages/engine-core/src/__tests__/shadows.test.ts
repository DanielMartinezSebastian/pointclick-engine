import { describe, expect, it } from "vitest";
import { evaluateLight } from "../game/logic/lighting";
import {
  averageTransmission,
  castShadowOptions,
  frameToPlaneUv,
  frameToReceiver,
  lightTransmission,
  MAX_SHADOW_OCCLUDERS,
  occluderCrossing,
  shadowCasters,
  worldToFrame,
  type ShadowOccluder,
  type ShadowView,
} from "../game/logic/shadows";
import { validateContent } from "../game/narrative/validateContent";
import type { GameSceneConfig } from "../game/runtime/types";
import type { GameVec3, SceneLight } from "../game/types";

// La cámara de la aventura: ortográfica en (0, 5.4, 25), inclinada -0.24, 19.28 de alto.
const view: ShadowView = { cameraY: 5.4, cameraZ: 25, tilt: -0.24, width: 34.28, height: 19.28, centerX: 0, floorY: -2.3, farZ: 2, nearZ: 40 };
const light = (position: GameVec3, id = "l"): SceneLight => ({ id, kind: "point", position, color: "#fff", intensity: 1, radius: 30 });

// Un poste opaco con una ventana transparente en medio (u 0.4-0.6, v 0.4-0.6), en z 10.
const POST_Z = 10;
const postRect = (): [number, number, number, number] => {
  const top = worldToFrame([-1, 4, POST_Z], view);
  const bottom = worldToFrame([1, -2.3, POST_Z], view);
  return [top[0], top[1], bottom[0] - top[0], bottom[1] - top[1]];
};
const post = (extra: Partial<ShadowOccluder> = {}): ShadowOccluder => ({
  id: "post", z: POST_Z, rect: postRect(), strength: 1, softness: 0,
  alphaAt: ([u, v]) => (u > 0.4 && u < 0.6 && v > 0.4 && v < 0.6 ? 0 : 1), ...extra,
});

describe("geometría de la sombra (ADR-0017)", () => {
  it("frameToReceiver y worldToFrame son inversas en el suelo", () => {
    const p: GameVec3 = [3, -2.3, 12];
    const back = frameToReceiver(worldToFrame(p, view), view);
    back.forEach((v, i) => expect(v).toBeCloseTo(p[i]!, 4));
  });
  it("por encima del suelo del fondo, el receptor es la pared del fondo", () => {
    expect(frameToReceiver([0.5, 0.05], view)[2]).toBe(view.farZ);
  });
  it("el rayo cruza el plano solo entre la luz y el receptor", () => {
    expect(occluderCrossing([0, 2, 20], [0, -2.3, 5], 10)).not.toBeNull();
    expect(occluderCrossing([0, 2, 20], [0, -2.3, 15], 10)).toBeNull();
    frameToPlaneUv([0.5, 0.5], [0.4, 0.4, 0.2, 0.2])!.forEach((v) => expect(v).toBeCloseTo(0.5));
    expect(frameToPlaneUv([0.1, 0.5], [0.4, 0.4, 0.2, 0.2])).toBeNull();
  });
});

describe("lightTransmission", () => {
  const lamp = light([0, 1, 20]);
  it("detrás del poste no llega la luz; delante, sí", () => {
    expect(lightTransmission(lamp, [0, -2.3, 4], [post()], view)).toBe(0);
    expect(lightTransmission(lamp, [0, -2.3, 14], [post()], view)).toBe(1);
    expect(lightTransmission(lamp, [9, -2.3, 4], [post()], view)).toBe(1); // fuera de la pieza
  });
  it("la luz pasa por el hueco de la pieza", () => {
    // El rayo de la lámpara al receptor alineado con el centro de la ventana del poste.
    const center = frameToReceiver([postRect()[0] + postRect()[2] / 2, postRect()[1] + postRect()[3] / 2], { ...view, farZ: POST_Z, nearZ: POST_Z });
    const behind: GameVec3 = [lamp.position[0] + (center[0] - lamp.position[0]) * 2, lamp.position[1] + (center[1] - lamp.position[1]) * 2, lamp.position[2] + (center[2] - lamp.position[2]) * 2];
    expect(lightTransmission(lamp, behind, [post()], view)).toBe(1);
  });
  it("strength, lights y softness", () => {
    expect(lightTransmission(lamp, [0, -2.3, 4], [post({ strength: 0.6 })], view)).toBeCloseTo(0.4);
    expect(lightTransmission(lamp, [0, -2.3, 4], [post({ lights: ["otra"] })], view)).toBe(1);
    const soft = post({ softness: 0.2, alphaAt: ([u]) => (u < 0.5 ? 1 : 0) });
    const edge = lightTransmission(light([0, 1, 20]), frameToReceiver(worldToFrame([0, -2.3, 4], view), view), [soft], view);
    expect(edge).toBeGreaterThanOrEqual(0);
    expect(edge).toBeLessThanOrEqual(1);
  });
  it("sombra parcial de un sprite y evaluateLight con transmisión", () => {
    const body: GameVec3[] = [[0, -2.3, 4], [9, -2.3, 4]];
    expect(averageTransmission(lamp, body, [post()], view)).toBeCloseTo(0.5);
    const ambient = { color: "#000", intensity: 0 };
    expect(evaluateLight([lamp], [0, -2, 14], ambient, () => 0).intensity).toBe(0);
    expect(evaluateLight([lamp], [0, -2, 14], ambient).intensity).toBeGreaterThan(0);
  });
});

describe("castShadow en los datos", () => {
  it("opciones por defecto, solo con baseZ, y como mucho MAX_SHADOW_OCCLUDERS", () => {
    expect(castShadowOptions({ castShadow: true, baseZ: 3 })).toEqual({ strength: 0.85, softness: 0.01 });
    expect(castShadowOptions({ castShadow: true })).toBeNull();
    expect(castShadowOptions({ castShadow: { strength: 2, lights: ["a"] }, baseZ: 3 })).toEqual({ strength: 1, softness: 0.01, lights: ["a"] });
    const many = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, depth: 0, baseZ: 3, castShadow: true as const, mask: [[0, 0], [1, 0], [1, 1]] as [number, number][] }));
    expect(shadowCasters(many)).toHaveLength(MAX_SHADOW_OCCLUDERS);
  });
  it("validación", () => {
    const scene = (planes: unknown[]): GameSceneConfig => ({
      id: "a", label: "a", background: "", playerSpawn: [0, 0, 0], ground: { minX: -1, maxX: 1, minZ: -1, maxZ: 1, y: 0 },
      walls: [], interactions: [], planes: planes as never,
    });
    const codes = (planes: unknown[]) => validateContent({ scenes: [scene(planes)], items: [] }).map((i) => `${i.code}:${i.where.split(" > ").slice(-1)[0]}`);
    expect(codes([{ id: "ok", image: "/p.png", baseZ: 3, depth: 0, castShadow: { strength: 0.7 } }])).toEqual([]);
    expect(codes([{ id: "a", image: "/p.png", depth: 0, castShadow: true }])).toContain("invalid-plane:castShadow");
    expect(codes([{ id: "b", image: "/p.png", baseZ: 3, depth: 0, castShadow: { strength: 3 } }])).toContain("invalid-plane:castShadow.strength");
    const many = Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, image: "/p.png", baseZ: 3, depth: 0, castShadow: true }));
    expect(codes(many)).toContain("too-many-shadow-casters:planes");
  });
});

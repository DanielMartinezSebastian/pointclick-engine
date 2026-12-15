import { describe, expect, it } from "vitest";
import { Euler, Vector3 } from "three";
import type { ScenePlane } from "@pointclick-engine/engine-core";

import { CAMERA_POSITION, CAMERA_ROTATION } from "../scene/cameraConstants";
import {
  actorRenderOrder,
  CAMERA_UP,
  planeRenderOrder,
  planeWorldOffset,
  viewToWorld,
  worldToView,
} from "../scene/cameraFollow";

const planes: ScenePlane[] = [
  { id: "hall", depth: -0.5 },
  { id: "frame", depth: 0.2, baseZ: 3 },
  { id: "fg", depth: 0.4 },
];

describe("vista y mundo", () => {
  it("CAMERA_UP es el arriba de la camara fija", () => {
    const up = new Vector3(0, 1, 0).applyEuler(new Euler(...CAMERA_ROTATION));
    expect(CAMERA_UP[1]).toBeCloseTo(up.y);
    expect(CAMERA_UP[2]).toBeCloseTo(up.z);
  });
  it("viewToWorld y worldToView son inversas en el plano de la vista", () => {
    const world = viewToWorld([1.5, -0.8]);
    const p: [number, number, number] = [CAMERA_POSITION[0] + world[0], CAMERA_POSITION[1] + world[1], CAMERA_POSITION[2] + world[2]];
    const [x, y] = worldToView(p, 0);
    expect(x).toBeCloseTo(1.5);
    expect(y).toBeCloseTo(-0.8);
  });
});

describe("planeWorldOffset (lo que va en un plano sigue a su imagen)", () => {
  it("sin plano o con un plano que no existe, no se mueve", () => {
    expect(planeWorldOffset(planes, undefined, [2, 1])).toEqual([0, 0, 0]);
    expect(planeWorldOffset(planes, "ghost", [2, 1])).toEqual([0, 0, 0]);
  });
  it("es el desplazamiento del plano llevado a mundo", () => {
    const [x, y, z] = planeWorldOffset(planes, "hall", [2, 1]);
    // depth -0.5: se desplaza +0.5 * camara respecto al fondo.
    expect(x).toBeCloseTo(1);
    expect(y).toBeCloseTo(0.5 * CAMERA_UP[1]);
    expect(z).toBeCloseTo(0.5 * CAMERA_UP[2]);
    expect(planeWorldOffset(planes, "fg", [2, 0])[0]).toBeCloseTo(-0.8);
  });
});

describe("orden de pintado por los pies", () => {
  const scene = { planes };
  it("sin planos con baseZ, los actores conservan su orden de siempre (0)", () => {
    expect(actorRenderOrder({ planes: [{ id: "bg", depth: -0.5 }] }, 5)).toBe(0);
    expect(actorRenderOrder({}, 5)).toBe(0);
  });
  it("el marco (baseZ 3) se pinta despues de un actor detras y antes de uno delante", () => {
    const frame = planeRenderOrder(planes[1]!, 1);
    expect(actorRenderOrder(scene, 2)).toBeLessThan(frame);
    expect(actorRenderOrder(scene, 3)).toBeGreaterThan(frame);
    expect(actorRenderOrder(scene, 10)).toBeGreaterThan(frame);
  });
  it("detras sin baseZ va justo encima del fondo y bajo las capas; delante, sobre todos los actores", () => {
    const hall = planeRenderOrder(planes[0]!, 0);
    expect(hall).toBeGreaterThan(-100);
    expect(hall).toBeLessThan(-99);
    expect(hall).toBeLessThan(actorRenderOrder(scene, -40));
    expect(planeRenderOrder(planes[2]!, 2)).toBeGreaterThan(actorRenderOrder(scene, 1000));
  });
});

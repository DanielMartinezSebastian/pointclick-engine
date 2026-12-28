import { describe, expect, it } from "vitest";
import { planarOverlap } from "../game/logic";
import { stepPlanarBody } from "../advanced";
import { type PlanarBody, type PlanarSolid } from "../index";

const body = (x: number, z: number, vx = 0, vz = 0): PlanarBody => ({ position: { x, y: 1.15, z }, velocity: { x: vx, y: 0, z: vz }, halfX: 0.55, halfY: 1, halfZ: 0.18, offsetY: 0.05 });
const wall = (x: number, z: number, halfX: number, halfZ: number, rotationY = 0): PlanarSolid => ({ x, y: 2, z, halfX, halfY: 2, halfZ, rotationY });
const walk = (b: PlanarBody, solids: PlanarSolid[], steps = 60) => {
  const { x: vx, z: vz } = b.velocity;
  for (let i = 0; i < steps; i++) { b.velocity.x = vx; b.velocity.z = vz; stepPlanarBody(b, solids, { dt: 1 / 60, restY: () => 1.15 }); }
  return b;
};

describe("cuerpo plano", () => {
  it("anda libre a su velocidad", () => {
    expect(walk(body(0, 0, 3, 0), []).position.x).toBeCloseTo(3);
  });

  it("se para contra un muro y resbala por él", () => {
    const b = walk(body(0, 0, 7, 2), [wall(3, 0, 0.25, 20)]);
    expect(b.position.x).toBeCloseTo(3 - 0.25 - 0.55, 2);
    expect(b.position.z).toBeCloseTo(2, 1);
  });

  it("no atraviesa un muro fino aunque vaya deprisa", () => {
    expect(walk(body(0, 0, 0, 60), [wall(0, 3, 10, 0.02)], 30).position.z).toBeLessThan(3);
  });

  it("resbala por un muro girado hacia donde este lleva", () => {
    // Giro de 45°: su eje x va hacia +x, -z.
    const b = walk(body(0, 0, 4, 0), [wall(3, 0, 10, 0.1, Math.PI / 4)]);
    expect(b.position.z).toBeLessThan(-0.5);
    expect(planarOverlap(b, wall(3, 0, 10, 0.1, Math.PI / 4))?.depth ?? 0).toBeLessThan(0.01);
  });

  it("no lo mete en una esquina", () => {
    const corner = [wall(3, 0, 0.25, 20), wall(0, 3, 20, 0.25)], b = walk(body(0, 0, 7, 7), corner, 120);
    for (const solid of corner) expect(planarOverlap(b, solid)?.depth ?? 0).toBeLessThan(0.01);
  });

  it("dentro de una caja: quieto no se le empuja, puede salir y no puede entrar más", () => {
    const door = [wall(0, 0, 5, 0.5)];
    expect(walk(body(0, 0.4), door).position).toEqual({ x: 0, y: 1.15, z: 0.4 });
    expect(walk(body(0, 0.4, 0, 2), door).position.z).toBeCloseTo(2.4);
    expect(walk(body(0, 0.4, 0, -2), door).position.z).toBeCloseTo(0.4);
  });

  it("pasa por debajo de un dintel y por encima de un escalón mínimo", () => {
    const lintel: PlanarSolid = { ...wall(3, 0, 0.25, 5), y: 5, halfY: 1 }, mat: PlanarSolid = { ...wall(3, 0, 0.25, 5), y: 0.1, halfY: 0.1 };
    expect(walk(body(0, 0, 6, 0), [lintel, mat]).position.x).toBeCloseTo(6);
  });

  it("cae hasta el suelo y se queda, y sigue una cuesta", () => {
    const b = body(0, 0);
    b.position.y = 4;
    for (let i = 0; i < 120; i++) stepPlanarBody(b, [], { dt: 1 / 60, restY: () => 1.15, gravity: 24, damping: 7 });
    expect(b.position.y).toBe(1.15);
    b.velocity.x = 3;
    stepPlanarBody(b, [], { dt: 1, restY: (x) => 1.15 + x / 3 });
    expect(b.position).toMatchObject({ x: expect.closeTo(3), y: expect.closeTo(2.15) });
    b.velocity.x = -3;
    stepPlanarBody(b, [], { dt: 1 / 2, restY: (x) => 1.15 + x / 3 });
    expect(b.position.y).toBeCloseTo(1.65);
    // Un redondeo no lo despega.
    b.position.y += 0.005;
    stepPlanarBody(b, [], { dt: 1 / 60, restY: (x) => 1.15 + x / 3, gravity: 24 });
    expect(b.position.y).toBeCloseTo(1.15 + b.position.x / 3);
  });
});

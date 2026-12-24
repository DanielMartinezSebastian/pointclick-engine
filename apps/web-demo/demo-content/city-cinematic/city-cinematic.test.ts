import { describe, expect, it } from "vitest";
import { DEFAULT_SCENE_CAMERA, evaluateCinematic, validateContent } from "@pointclick-engine/engine-core";
import { CITY_SCENES, CITY_SEQUENCE, carFrame, carLensGlows } from "./index";
import { ENGINE_CAMERA, FLOOR_Y } from "../../assets-src/generated/city-cinematic-shots.mjs";

describe("cinemática urbana (fase 23)", () => {
  it("el generador de láminas usa la cámara del motor", () => {
    expect(ENGINE_CAMERA).toEqual(DEFAULT_SCENE_CAMERA);
    for (const scene of CITY_SCENES) expect(scene.ground.y).toBe(FLOOR_Y);
  });

  it("los planos van seguidos, sin huecos, y cada uno tiene su escena", () => {
    const shots = CITY_SEQUENCE.shots;
    expect(shots[0]!.start).toBe(0);
    expect(shots[shots.length - 1]!.end).toBe(CITY_SEQUENCE.duration);
    for (let i = 1; i < shots.length; i++) expect(shots[i]!.start).toBe(shots[i - 1]!.end);
    for (const shot of shots) expect(CITY_SCENES.some((s) => s.id === shot.sceneId)).toBe(true);
  });

  it("el giro de la esquina recorre los siete pasos en orden, de perfil a trasera", () => {
    const frames: number[] = [];
    for (let t = 12.5; t <= 22; t += 0.05) {
      const f = evaluateCinematic(CITY_SEQUENCE, t);
      const cell = carFrame(f.actor.heading);
      expect(cell.row).toBe(1);
      if (frames[frames.length - 1] !== cell.column) frames.push(cell.column);
    }
    expect(frames).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("fuera del cuarto del giro usa las dieciséis direcciones", () => {
    expect(carFrame([0, 1])).toEqual({ column: 8, row: 0 }); // de frente
    expect(carFrame([-1, 0])).toEqual({ column: 12, row: 0 }); // perfil izquierdo
    expect(carFrame([1, 1])).toEqual({ column: 6, row: 0 }); // hacia la cámara y a la derecha (SE)
    expect(carFrame([-0.38, -0.92])).toEqual({ column: 15, row: 0 }); // de espaldas, algo a la izquierda (NNW)
    expect(carFrame([1, 0])).toEqual({ column: 0, row: 1 }); // perfil derecho: primer paso del giro
  });

  it("las escenas no tienen errores para el core", () => {
    const errors = validateContent({ scenes: CITY_SCENES, items: [] }).filter((i) => i.severity === "error");
    expect(errors.map((e) => `${e.where}: ${e.message}`)).toEqual([]);
  });

  it("el brillo de las lentes va sobre lo que enseña el dibujo", () => {
    const back = carLensGlows({ column: 0, row: 0 }, [0, 0, 0], [4, 3]); // de espaldas: dos pilotos
    expect(back.map((g) => g.color)).toEqual(["#ff2a1a", "#ff2a1a"]);
    const front = carLensGlows({ column: 8, row: 0 }, [0, 0, 0], [4, 3]); // de frente: dos faros
    expect(front.every((g) => g.color === "#fff4dc")).toBe(true);
    const side = carLensGlows({ column: 4, row: 0 }, [0, 0, 0], [4, 3]); // perfil derecho: faro delante (x > 0)
    const head = side.find((g) => g.color === "#fff4dc")!, tail = side.find((g) => g.color === "#ff2a1a")!;
    expect(head.position[0]).toBeGreaterThan(0);
    expect(tail.position[0]).toBeLessThan(0);
    expect(head.position[2]).toBeGreaterThan(0); // por delante del sprite: la carrocería no lo tapa
  });
});

import { afterEach, describe, expect, it } from "vitest";
import type { SceneLighting, ScenePlane } from "@pointclick-engine/engine-core";

import { projectLight } from "../lighting/backgroundLights";
import { collectLights } from "../lighting/playerLight";
import { spriteTintAt } from "../lighting/spriteTint";
import { CAMERA_POSITION, WORLD_VIEW_HEIGHT } from "../scene/cameraConstants";
import { CAMERA_UP, planePointToWorld, sceneEmittedLights } from "../scene/cameraFollow";
import { advanceLivingTime, getLivingTime, MAX_LIVING_STEP_MS, resetLivingTime } from "../scene/livingClock";
import { createFlowMap } from "../scene/PlaneGlyphs";

const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };
const ground = { minX: -17, maxX: 17, minZ: -2, maxZ: 40, y: -2.5 };
const river: ScenePlane = {
  id: "river", depth: -0.5, baseZ: 1,
  living: {
    glyphs: { path: { points: [[0.4, 0.3], [0.6, 0.6]] }, speed: 0.05, spacing: 0.02 },
    emit: { count: 3, color: "#ff9040", intensity: 0.6, radius: 6 },
  },
};

describe("reloj de las capas vivas", () => {
  afterEach(() => resetLivingTime());
  it("avanza con el reloj, se para sin actividad y no salta más de 100 ms", () => {
    advanceLivingTime(1000, true);
    advanceLivingTime(1016, true);
    expect(getLivingTime()).toBe(16);
    advanceLivingTime(1500, false); // pestaña oculta o movimiento reducido
    expect(getLivingTime()).toBe(16);
    advanceLivingTime(5000, true); // vuelta tras una pausa larga
    expect(getLivingTime()).toBe(16 + MAX_LIVING_STEP_MS);
  });
});

describe("planePointToWorld", () => {
  const front = { cameraPosition: CAMERA_POSITION, cameraUp: CAMERA_UP, planeCenterX: 0 };
  it("un punto del plano, llevado a mundo, se proyecta de vuelta a ese punto del fondo", () => {
    const p = planePointToWorld(river, [0.25, 0.3], ground, [0, 0]);
    const light = projectLight({ id: "l", kind: "point", position: p, color: "#fff", intensity: 1, radius: 1 }, front);
    const width = WORLD_VIEW_HEIGHT * 16 / 9;
    expect(light.x).toBeCloseTo((0.25 - 0.5) * width);
    expect(light.y).toBeCloseTo((0.5 - 0.3) * WORLD_VIEW_HEIGHT);
  });
  it("con rect, el punto va en coordenadas de la imagen colocada en el encuadre", () => {
    const placed: ScenePlane = { ...river, rect: [0, -0.15, 1, 1] };
    const a = planePointToWorld(placed, [0.25, 0.45], ground, [0, 0]);
    const b = planePointToWorld(river, [0.25, 0.3], ground, [0, 0]);
    expect(a[0]).toBeCloseTo(b[0]);
    expect(a[1]).toBeCloseTo(b[1]);
    expect(a[2]).toBeCloseTo(b[2]);
  });
  it("cae a la profundidad del plano (baseZ, o el fondo del suelo) y sigue su parallax", () => {
    expect(planePointToWorld(river, [0.5, 0.5], ground, [0, 0])[2]).toBeCloseTo(1);
    expect(planePointToWorld({ id: "p", depth: 0 }, [0.5, 0.5], ground, [0, 0])[2]).toBeCloseTo(-2);
    const still = planePointToWorld(river, [0.5, 0.5], ground, [0, 0]);
    const moved = planePointToWorld(river, [0.5, 0.5], ground, [2, 0]);
    expect(moved[0] - still[0]).toBeCloseTo(1); // depth -0.5: la mitad de lo que se mueve la cámara
  });
});

describe("luces emitidas en collectLights", () => {
  const lighting: SceneLighting = {
    ambient: { color: "#000000", intensity: 0 },
    lights: [1, 2, 3].map((i) => ({ id: `l${i}`, kind: "point" as const, position: [0, 0, 0] as [number, number, number], color: "#fff", intensity: 1, radius: 1 })),
  };
  const player = { id: "torch", kind: "point" as const, position: [0, 0, 0] as [number, number, number], color: "#fff", intensity: 1, radius: 1 };

  it("sin planos vivos, collectLights es el de siempre", () => {
    expect(sceneEmittedLights({ planes: [{ id: "p", depth: 0 }], ground }, ctx, 0, [0, 0])).toEqual([]);
    expect(collectLights(lighting, ctx, "high", null, 0, []).map((l) => l.id)).toEqual(["l1", "l2", "l3"]);
  });
  it("van después de la del jugador y antes de las de la escena, y cuentan para el tope", () => {
    const emitted = sceneEmittedLights({ planes: [river], ground }, ctx, 0, [0, 0]);
    expect(emitted.map((l) => l.id)).toEqual(["river:emit-0", "river:emit-1", "river:emit-2"]);
    expect(collectLights(lighting, ctx, "high", player, 0, emitted).map((l) => l.id)).toEqual([
      "torch", "river:emit-0", "river:emit-1", "river:emit-2", "l1", "l2", "l3",
    ]);
    // Con más luces de escena que plazas, las emitidas conservan su sitio y las de escena se recortan.
    const crowded: SceneLighting = { ...lighting, lights: Array.from({ length: 8 }, (_, i) => ({ ...lighting.lights![0]!, id: `c${i}` })) };
    expect(collectLights(crowded, ctx, "low", player, 0, emitted).map((l) => l.id)).toEqual([
      "torch", "river:emit-0", "river:emit-1", "river:emit-2", "c0", "c1", "c2", "c3",
    ]);
  });
  it("un plano vivo oculto por su when no emite", () => {
    const hidden = { ...river, when: { flag: "lava" } };
    expect(sceneEmittedLights({ planes: [hidden], ground }, ctx, 0, [0, 0])).toEqual([]);
    expect(sceneEmittedLights({ planes: [hidden], ground }, { ...ctx, flags: { lava: true } }, 0, [0, 0])).toHaveLength(3);
  });
  it("tiñen un sprite cercano como cualquier otra luz", () => {
    const scene = { ambient: { color: "#000000", intensity: 0 }, lights: [] };
    const emitted = sceneEmittedLights({ planes: [river], ground }, ctx, 0, [0, 0]);
    const near = emitted[0]!.position;
    const lit = spriteTintAt(scene, near, ctx, "high", null, 0, emitted)!;
    const dark = spriteTintAt(scene, near, ctx, "high", null, 0, [])!;
    expect(lit[0]).toBeGreaterThan(dark[0]);
  });
});

describe("createFlowMap", () => {
  it("sin ruta: un texel con la dirección (v hacia arriba) y fuerza 1", () => {
    const tex = createFlowMap({ speed: 1, direction: [0, 1] }); // hacia abajo en el plano
    const data = tex.image.data as Uint8Array;
    expect(data[0]).toBe(127.5 | 0);
    expect(data[1]).toBe(0);
    expect(data[2]).toBe(255);
  });
  it("con ruta: fuerza máxima en el cauce y nula lejos de él", () => {
    const tex = createFlowMap({ speed: 1, path: { points: [[0, 0.5], [1, 0.5]], widths: [0.1, 0.1] } });
    const data = tex.image.data as Uint8Array;
    const size = tex.image.width;
    const at = (x: number, yTop: number) => data[((Math.floor((1 - yTop) * size)) * size + Math.floor(x * size)) * 4 + 2]!;
    expect(at(0.5, 0.5)).toBeGreaterThan(200);
    expect(at(0.5, 0.1)).toBe(0);
  });
});

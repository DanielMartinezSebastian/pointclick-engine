import { describe, it, expect } from "vitest";
import { evaluateLight, type SceneLight } from "@pointclick-engine/engine-core";
import { shadowCount } from "../lighting/planeShadows";
import {
  createLightUniformData,
  LIGHT_KIND_AREA,
  MAX_SHADER_LIGHTS,
  packLightUniforms,
  projectLight,
  QUALITY_LIGHT_COUNT,
  radiusDepthFactor,
  selectLightsForQuality,
  type BackgroundView,
} from "../lighting/backgroundLights";
import { spriteTintAt } from "../lighting/spriteTint";

const light = (id: string, extra: Partial<SceneLight> = {}): SceneLight => ({
  id,
  kind: "point",
  position: [0, 0, 8],
  color: "#ffffff",
  intensity: 1,
  radius: 4,
  ...extra,
});
// Camara mirando de frente (arriba = +y), en (0, 5, 25); el plano del fondo centrado en x = 2.
const front: BackgroundView = { cameraPosition: [0, 5, 25], cameraUp: [0, 1, 0], planeCenterX: 2 };
const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };

describe("selectLightsForQuality", () => {
  const eight = Array.from({ length: 10 }, (_, i) => light(`l${i}`));
  it("low 2, medium 4, high 8 (las primeras, en orden)", () => {
    expect(selectLightsForQuality(eight, "low").map((l) => l.id)).toEqual(["l0", "l1"]);
    expect(selectLightsForQuality(eight, "medium")).toHaveLength(4);
    expect(selectLightsForQuality(eight, "high")).toHaveLength(MAX_SHADER_LIGHTS);
    expect(QUALITY_LIGHT_COUNT).toEqual({ low: 2, medium: 4, high: 8 });
  });
});

describe("projectLight", () => {
  it("x desde el centro del plano; y como altura respecto a la camara", () => {
    const p = projectLight(light("a", { position: [5, 1, 8] }), front);
    expect(p.x).toBe(3);
    expect(p.y).toBe(-4);
    expect(p.direction).toBeNull();
  });
  it("el radio se escala con la profundidad como los sprites", () => {
    expect(radiusDepthFactor(8)).toBeCloseTo(1);
    expect(radiusDepthFactor(-16)).toBeCloseTo(1.4 / 2.94);
    expect(projectLight(light("a", { position: [0, 0, -16] }), front).radius).toBeCloseTo(4 * (1.4 / 2.94));
  });
  it("con depthScale el radio sigue la altura del personaje respecto a near (y se extrapola)", () => {
    const depthScale = { far: { z: 0, height: 4 }, near: { z: 10, height: 8 } };
    expect(radiusDepthFactor(10, depthScale)).toBeCloseTo(1);
    expect(radiusDepthFactor(0, depthScale)).toBeCloseTo(0.5);
    expect(radiusDepthFactor(15, depthScale)).toBeCloseTo(1.25);
    const view = { ...front, depthScale };
    expect(projectLight(light("a", { position: [0, 0, 5] }), view).radius).toBeCloseTo(4 * 0.75);
  });
  it("un spot proyecta su direccion al plano; de frente a la camara se pinta como puntual", () => {
    const right = projectLight(light("s", { kind: "spot", direction: [2, 0, 0] }), front);
    expect(right.direction).toEqual([1, 0]);
    const tilted: BackgroundView = { ...front, cameraUp: [0, Math.cos(0.24), -Math.sin(0.24)] };
    const back = projectLight(light("s", { kind: "spot", direction: [0, 0, -1] }), tilted);
    expect(back.direction).toEqual([0, 1]); // hacia el fondo de la escena = hacia arriba en pantalla
    expect(projectLight(light("s", { kind: "spot", direction: [0, 0, 1] }), front).direction).toBeNull();
  });
});

describe("packLightUniforms", () => {
  it("escribe posicion, color, parametros y direccion; cuenta solo las validas", () => {
    const data = createLightUniformData();
    const projected = [
      projectLight(light("a", { position: [5, 1, 8], color: "#ff0000", intensity: 0.5 }), front),
      projectLight(light("off", { intensity: 0 }), front),
      projectLight(light("s", { kind: "spot", direction: [1, 0, 0], angle: 1, softness: 0.4 }), front),
    ];
    packLightUniforms(projected, data);
    expect(data.count).toBe(2);
    expect([...data.positions.slice(0, 2)]).toEqual([3, -4]);
    expect([...data.colors.slice(0, 3)]).toEqual([1, 0, 0]);
    expect([...data.params.slice(0, 4)]).toEqual([0.5, 4, Math.fround(Math.PI / 6), 0.25].map(Math.fround));
    expect([...data.directions.slice(0, 3)]).toEqual([0, 0, 0]);
    expect([...data.params.slice(4, 8)].map((n) => Number(n.toFixed(4)))).toEqual([1, 4, 0.5, 0.4]);
    expect([...data.directions.slice(3, 6)]).toEqual([1, 0, 1]);
  });
  it("una luz de area pasa su semi-tamano en el plano y el tipo 2; su suavidad por defecto es 1", () => {
    const tilted: BackgroundView = { ...front, cameraUp: [0, Math.cos(0.24), Math.sin(0.24)] };
    const p = projectLight(light("panel", { kind: "area", size: [4, 2] }), tilted);
    expect(p.halfSize![0]).toBeCloseTo(2);
    expect(p.halfSize![1]).toBeCloseTo(Math.cos(0.24));
    expect(p.direction).toBeNull();
    const data = packLightUniforms([p], createLightUniformData());
    expect(data.directions[2]).toBe(LIGHT_KIND_AREA);
    expect(data.directions[0]).toBeCloseTo(2);
    expect(data.params[3]).toBe(1);
    expect(projectLight(light("a"), front).halfSize).toBeNull();
  });
  it("cada luz lleva la máscara de los grupos a los que llega (ADR-0016); por defecto, el interior", () => {
    expect(Array.from(createLightUniformData().groups).every((v) => v === 1)).toBe(true);
    const groups = ["exterior", "lejos"];
    const data = packLightUniforms(
      [projectLight(light("dentro"), front), projectLight(light("farola", { groups: ["exterior"] }), front),
        projectLight(light("ambas", { groups: ["background", "lejos"] }), front)],
      createLightUniformData(),
      groups,
    );
    expect(Array.from(data.groups.slice(0, 3))).toEqual([1, 2, 5]);
  });
  it("guarda la posición en el mundo y el id de cada luz empaquetada (sombras, ADR-0017)", () => {
    const data = packLightUniforms([projectLight(light("a"), front), projectLight(light("b"), front)], createLightUniformData());
    expect(data.ids).toEqual(["a", "b"]);
    expect(Array.from(data.world.slice(0, 3))).toEqual([...light("a").position]);
  });
  it("sin sombras en calidad low; con ellas, los planos con castShadow y baseZ", () => {
    const planes = [
      { id: "p", depth: 0, baseZ: 3, castShadow: true as const, image: "/p.png" },
      { id: "q", depth: 0, castShadow: true as const, image: "/q.png" },
      { id: "r", depth: 0, baseZ: 3, image: "/r.png" },
    ];
    expect(shadowCount(planes, "low")).toBe(0);
    expect(shadowCount(planes, "medium")).toBe(1);
    expect(shadowCount(undefined, "high")).toBe(0);
  });
  it("no pasa de MAX_SHADER_LIGHTS y reutiliza los arrays", () => {
    const data = createLightUniformData();
    const before = data.positions;
    packLightUniforms(Array.from({ length: 12 }, (_, i) => projectLight(light(`l${i}`), front)), data);
    expect(data.count).toBe(MAX_SHADER_LIGHTS);
    expect(data.positions).toBe(before);
  });
});

describe("spriteTintAt", () => {
  const lighting = { ambient: { color: "#ffffff", intensity: 0.2 }, lights: [light("lamp", { when: { flag: "lamp" } })] };
  it("sin lighting no tiñe", () => {
    expect(spriteTintAt(undefined, [0, 0, 8], ctx, "medium")).toBeNull();
  });
  it("es evaluateLight en los pies: color por intensidad, con las luces encendidas", () => {
    expect(spriteTintAt(lighting, [0, 0, 8], ctx, "medium")).toEqual([0.2, 0.2, 0.2]);
    const on = spriteTintAt(lighting, [1, 0, 8], { ...ctx, flags: { lamp: true } }, "medium")!;
    const ref = evaluateLight(lighting.lights, [1, 0, 8], lighting.ambient);
    expect(on[0]).toBeCloseTo(ref.color[0] * ref.intensity);
    expect(on[0]).toBeGreaterThan(0.2);
  });
  it("aplica el perfil en el instante dado: una llama tiñe distinto en dos instantes", () => {
    const flame = { ambient: { color: "#000000", intensity: 0 }, lights: [light("candle", { profile: "flame", position: [0, 0, 8] })] };
    const tints = [0, 500, 1000, 1500, 2000].map((t) => spriteTintAt(flame, [1.5, 0, 8], ctx, "medium", null, t)![0]);
    expect(new Set(tints.map((v) => v.toFixed(4))).size).toBeGreaterThan(1);
    // Sin perfil, el instante no importa.
    expect(spriteTintAt(lighting, [1, 0, 8], { ...ctx, flags: { lamp: true } }, "medium", null, 123))
      .toEqual(spriteTintAt(lighting, [1, 0, 8], { ...ctx, flags: { lamp: true } }, "medium", null, 9999));
  });
});

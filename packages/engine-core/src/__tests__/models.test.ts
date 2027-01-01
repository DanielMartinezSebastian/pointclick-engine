import { describe, expect, it } from "vitest";
import { createGameRuntime, getSceneState, resetGameState, validateContent, type GameSceneConfig, type SceneModel } from "..";
import { activeWalkable, getConditionContext, groundRiseAt, groundWithModels, hullOf, modelCorners, modelOutline, modelPoint, planNpcPath, toRuntimeScene } from "../advanced";

const ground = { minX: -10, maxX: 10, minZ: -6, maxZ: 6, y: -0.2 };
const room = (models: SceneModel[], more: Partial<GameSceneConfig> = {}): GameSceneConfig => ({ id: "yard", label: "yard", background: "", playerSpawn: [-5, 0.95, 0], ground, walls: [], models, ...more });
const crate: SceneModel = { id: "crate", position: [0, 0, 0], size: [2, 1, 4], solid: true };
const near = (a: readonly number[], b: readonly number[]) => a.forEach((n, i) => expect(n).toBeCloseTo(b[i]!, 5));

describe("models of a scene", () => {
  it("are turned and scaled as three does it", () => {
    near(modelPoint({ position: [1, 2, 3], rotation: [0, 90, 0], scale: 2 }, [1, 1, 0]), [1, 4, 1]);
    near(modelPoint({ position: [0, 0, 0], rotation: [0, 0, 90] }, [1, 0, 0]), [0, 1, 0]);
    near(modelPoint({ position: [0, 0, 0], rotation: [90, 0, 0] }, [0, 1, 0]), [0, 0, 1]);
    expect(modelCorners(crate)).toHaveLength(8);
  });
  it("have an outline on the floor", () => {
    expect(hullOf([[0, 0], [2, 0], [1, 1], [2, 2], [0, 2], [0, 0]])).toHaveLength(4);
    const turned = modelOutline({ ...crate, rotation: [0, 90, 0] })!; expect(Math.max(...turned.map(([x]) => x))).toBeCloseTo(2); expect(Math.max(...turned.map(([, z]) => z))).toBeCloseTo(1);
    expect(modelOutline({ ...crate, solid: false })).toBeNull();
    near(modelOutline({ ...crate, solid: [[0, 0], [1, 0], [0, 1]], scale: 3, position: [5, 0, 0] })!.flat(), [5, 0, 8, 0, 5, 3]);
  });
  it("close the way when they are solid, and only then", () => {
    const scene = toRuntimeScene(room([crate])); expect(activeWalkable(scene.ground)!.holes).toHaveLength(1);
    const path = planNpcPath(scene, getConditionContext(), [-5, 0.95, 0], [5, 0.95, 0], 0); expect(path.length).toBeGreaterThan(1); expect(path.some(([, , z]) => Math.abs(z) > 2)).toBe(true);
    const plain = room([{ ...crate, solid: false }]); expect(groundWithModels(plain)).toBe(plain.ground);
  });
  it("are another height of the floor when they are climbed", () => {
    const at = groundWithModels(room([{ id: "deck", position: [4, 0, 0], size: [2, 1.5, 2], climb: true }, { id: "way", shape: "ramp", position: [-4, 0, 0], size: [2, 1, 4], climb: true }])).areas!;
    expect(groundRiseAt(at, 4, 0)).toBeCloseTo(1.5); expect(groundRiseAt(at, -4, 2)).toBeCloseTo(0); expect(groundRiseAt(at, -4, 0)).toBeCloseTo(0.5); expect(groundRiseAt(at, -4, -1.999)).toBeCloseTo(1, 2);
  });
  it("give the same floor for the same list: no route is worked out twice", () => { const config = room([crate]); expect(toRuntimeScene(config).ground).toBe(toRuntimeScene(config).ground); });
  it("are only there while their condition holds", () => {
    resetGameState(); const runtime = createGameRuntime({ scenes: [room([{ ...crate, when: { flag: "shut" } }])], initialSceneId: "yard" }); const holes = () => activeWalkable(getSceneState().scene.ground)?.holes?.length ?? 0;
    runtime.executeCommand({ type: "scene:set", sceneId: "yard" }); expect(holes()).toBe(0); runtime.runScript([{ setFlag: "shut" }]); expect(holes()).toBe(1); runtime.dispose();
  });
  it("are checked, and so is the camera", () => {
    const codes = (scene: GameSceneConfig) => validateContent({ scenes: [scene], items: [], dialogues: [] }).filter(({ severity }) => severity === "error").map(({ code }) => code);
    expect(codes(room([crate], { camera: { view: { position: [0, 5, 10], target: [0, 1, 0] } } }))).toEqual([]);
    expect(codes(room([{ ...crate, scale: 0 }, { id: "x", position: [0, 0, 0], shape: "blob" as never }]))).toEqual(["invalid-model", "invalid-model"]);
    expect(codes(room([crate, crate]))).toHaveLength(1); expect(codes(room([], { camera: { view: { position: [0, 1, 0], target: [0, 1, 0], fov: 200 } } }))).toEqual(["invalid-camera-view", "invalid-camera-view"]);
    const touch = { id: "lid", label: "lid", position: crate.position, halfSize: crate.position, model: "crate" }, lost = (models: SceneModel[]) => validateContent({ scenes: [room(models, { hotspots: [touch] })], items: [], dialogues: [] }).filter(({ code }) => code === "unknown-model").map(({ severity }) => severity); expect(lost([crate])).toEqual([]); expect(lost([])).toEqual(["warning"]);
  });
});

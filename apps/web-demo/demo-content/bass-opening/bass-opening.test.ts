import { afterEach, describe, expect, it } from "vitest";
import { getInputLockState, validateContent, validateCutscene, type CutsceneSequence } from "@pointclick-engine/engine-core";
import { characterHeightAt, cutsceneAssets, DEFAULT_SCENE_CAMERA, isInsideWalkable, sceneProjection } from "@pointclick-engine/engine-core/advanced";
import { createPlaythrough, type Playthrough } from "@pointclick-engine/engine-core/testing";
import { BAR, JOEY_BOARD, OPENING_CONTENT, OPENING_DEATH, OPENING_END, OPENING_RULES, S0_HIGH, S0_LOW, S1, S2 } from "./index";
import intro from "./intro.json";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CLIMBING_PLAYER_CHARACTERS, MINI_FOSTER, OPENING_CHARACTERS, OPENING_FOSTER } from "./visuals";

let pt: Playthrough | undefined;
afterEach(() => { pt?.dispose(); pt = undefined; });

describe("comienzo de BASS", () => {
  it("el arranque reproduce las catorce líneas del vigilante y Jobsworth antes del monólogo", async () => {
    const lines: { key?: string; speaker?: string }[] = [];
    pt = createPlaythrough(OPENING_CONTENT, { onRuntime: (runtime) => {
      runtime.on("dialog:triggered", (e) => lines.push({ key: e.dialogKey, speaker: e.speaker }));
    } });
    await pt.settle();
    expect(lines.slice(0, 14).map((l) => l.key)).toEqual(Array.from({ length: 14 }, (_, i) => `t.${4296 + i}`));
    expect(lines.slice(0, 14).map((l) => l.speaker)).toEqual(["jobsworth", "guard", "guard", "jobsworth", "guard", "guard", "guard", "jobsworth", "guard", "guard", "jobsworth", "guard", "guard", "jobsworth"]);
    expect(pt.state().flags["opening.guardWatching"]).toBe(true);
    expect(pt.state().sceneId).toBe(S0_HIGH);
  });
  it("bajar sin distraer al vigilante termina en derrota, no en la planta baja", async () => {
    const events: string[] = [];
    pt = createPlaythrough(OPENING_CONTENT, { onRuntime: (runtime) => {
      runtime.on("custom", (e) => events.push(e.name));
    } });
    await pt.settle();
    await pt.use("upstairs");
    expect(events).toEqual([OPENING_DEATH]);
    expect(pt.state().flags["opening.failed"]).toBe(true);
    expect(pt.state().sceneId).toBe(S0_HIGH);
    expect(pt.state().inventory).toContain(JOEY_BOARD);
  });
  it("la planta inferior usa los dibujos de 16×28 y las otras salas conservan 32×56", () => {
    const projection = sceneProjection({ ...DEFAULT_SCENE_CAMERA, frame: [1600, 1152] });
    for (const scene of OPENING_CONTENT.scenes) {
      const height = characterHeightAt(scene.depthScale!, scene.playerSpawn[2]) * projection.cos / projection.unit / 6;
      expect(height).toBeCloseTo(scene.id === S0_LOW ? 28 : 56, 1);
    }
    expect(MINI_FOSTER.clips.east.frames[0]).toContain("/mini/");
    expect(MINI_FOSTER.speakingByDirection!.north!.frames).toEqual(MINI_FOSTER.stand!.north!.frames);
    expect(OPENING_FOSTER.clips.east.frames[0]).toContain("/foster/");
    const projectionHeight = (height: number) => height * projection.cos / projection.unit / 6;
    const guards = OPENING_CONTENT.scenes.find((s) => s.id === S0_HIGH)!.npcs!;
    expect(projectionHeight(guards.find((n) => n.id === "guard")!.height!)).toBeCloseTo(28, 1);
    expect(projectionHeight(guards.find((n) => n.id === "pursuer")!.height!)).toBeCloseTo(56, 1);
  });
  it("importa los objetos separados del fondo y sus animaciones", () => {
    const ids = (scene: string) => OPENING_CONTENT.scenes.find((s) => s.id === scene)!.sprites!.map((s) => s.id);
    expect(ids(S0_HIGH)).toEqual(expect.arrayContaining(["fan1", "fan7", "press", "bar", "door", "stairs-animation"]));
    expect(ids(S0_LOW)).toEqual(expect.arrayContaining(["press", "small_door", "load_point"]));
    expect(ids(S1)).toEqual(expect.arrayContaining(["lfan1", "smoke1", "fire1", "car_up", "r1_door"]));
    expect(ids(S2)).toEqual(expect.arrayContaining(["dead_loader", "robot_shell", "top_lift", "panel"]));
    const wake = OPENING_CONTENT.scenes.find((s) => s.id === S2)!.sprites!.find((s) => s.id === "robot_shell")!.animations.wake!;
    expect(wake.frames.length).toBeGreaterThan(20);
  });
  it("el contenido y todos sus textos existen", () => {
    expect(validateContent(OPENING_CONTENT).filter((i) => i.severity === "error")).toEqual([]);
    const keys = new Set(OPENING_RULES.map((r) => r.key));
    const used = JSON.stringify(OPENING_CONTENT).match(/"t\.\d+"/g) ?? [];
    expect(used.map((k) => k.slice(1, -1)).filter((k) => !keys.has(k))).toEqual([]);
  });
  it("usa el encuadre ampliado y todos los hotspots quedan dentro de la vista", () => {
    for (const scene of OPENING_CONTENT.scenes) {
      expect(scene.pixelArt).toEqual({ frame: [1600, 1152], scale: [5, 6] });
      expect(scene.playerSpawn[0]).toBeGreaterThanOrEqual(scene.ground.minX);
      expect(scene.playerSpawn[0]).toBeLessThanOrEqual(scene.ground.maxX);
      expect(isInsideWalkable([scene.playerSpawn[0], scene.playerSpawn[2]], scene.ground.walkable!)).toBe(true);
      for (const h of scene.hotspots ?? []) {
        expect(Math.abs(h.position[0])).toBeLessThan(20);
      }
    }
  });
  it("pasarela, cornisa y regreso: la barra abre la puerta", async () => {
    pt = createPlaythrough(OPENING_CONTENT);
    await pt.settle();
    expect(pt.state().inventory).toEqual([JOEY_BOARD]);
    expect(getInputLockState().inputLocked).toBe(false);
    await pt.use("door");
    expect(pt.state().sceneId).toBe(S0_HIGH);
    await pt.use("bar");
    await pt.use("bar");
    expect(pt.state().inventory.filter((id) => id === BAR)).toHaveLength(1);
    await pt.useItemOn(BAR, "door");
    expect(pt.state().sceneId).toBe(S1);
    expect(pt.state().flags["door.open"]).toBe(false); // El vigilante vuelve a cerrarla al salir.
    expect(pt.state().flags["opening.guardGone"]).toBe(true);
    expect(pt.state().flags["opening.escaped"]).toBe(true);
    expect(pt.state().flags["opening.chase"]).toBe(false);
    expect(pt.state().flags["opening.staged"]).toBe(false);
    await pt.use("r1_door"); await pt.use("r1_door");
    expect(pt.state().sceneId).toBe(S0_HIGH);
  });
  it("planta baja, nave, placa y final: solo el armazón correcto revive a Joey", async () => {
    const ended: string[] = [];
    pt = createPlaythrough(OPENING_CONTENT, { onRuntime: (runtime) => {
      runtime.on("custom", (e) => { if (e.name === OPENING_END) ended.push(e.name); });
    } });
    await pt.settle();
    await pt.use("bar");
    await pt.useItemOn(BAR, "door");
    await pt.use("r1_door"); await pt.use("r1_door");
    await pt.use("upstairs");
    expect(pt.state().sceneId).toBe(S0_LOW);
    expect(pt.state().flags["opening.stairs"]).toBe(false);
    expect(getInputLockState().inputLocked).toBe(false);
    await pt.useItemOn(JOEY_BOARD, "press");
    expect(pt.state().inventory).toContain(JOEY_BOARD);
    await pt.use("right_exit0");
    expect(pt.state().sceneId).toBe(S2);
    await pt.useItemOn(JOEY_BOARD, "dead_loader");
    expect(ended).toEqual([]);
    await pt.useItemOn(JOEY_BOARD, "robot_shell");
    expect(pt.state().inventory).not.toContain(JOEY_BOARD);
    expect(pt.state().flags["joey.back"]).toBe(true);
    expect(ended).toEqual([OPENING_END]);
  });
  it("la introducción valida y todos los recursos normalizados tienen URL", () => {
    const sequence = intro as unknown as CutsceneSequence;
    expect(validateCutscene(sequence)).toEqual([]);
    const assets = cutsceneAssets(sequence);
    expect(assets.images.length).toBeGreaterThan(30);
    expect(assets.audio.length).toBeGreaterThan(80);
    const urls = new Set([
      ...assets.images, ...assets.audio,
      ...(JSON.stringify([OPENING_CONTENT, MINI_FOSTER, OPENING_FOSTER, OPENING_CHARACTERS, CLIMBING_PLAYER_CHARACTERS]).match(/\/assets\/[^"\s]+/g) ?? []),
    ]);
    const missing = [...urls].filter((url) => !existsSync(fileURLToPath(new URL(`../../public${url}`, import.meta.url))));
    expect(missing).toEqual([]);
  });
});

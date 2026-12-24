import { afterEach, describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getDialogueState, getInputLockState, validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough, type Playthrough } from "@pointclick-engine/engine-core/testing";
import { BAR, JOEY_BOARD, OPENING_CONTENT, OPENING_END, S0_LOW, S2 } from "../bass-opening";
import { JOEY } from "../../app/demos/bass-ref/characters";
import { BASS_FULL_CONTENT, BASS_FULL_RULES } from "./index";

let pt: Playthrough | undefined;
afterEach(() => { pt?.dispose(); pt = undefined; });
const lines: { key?: string; speaker?: string }[] = [];
const events: string[] = [];
async function escapeAndWake() {
  lines.length = 0; events.length = 0;
  pt = createPlaythrough(BASS_FULL_CONTENT, { onRuntime: (runtime) => {
    runtime.on("dialog:triggered", (e) => lines.push({ key: e.dialogKey, speaker: e.speaker }));
    runtime.on("custom", (e) => events.push(e.name));
  } });
  await pt.settle();
  await pt.use("bar"); await pt.useItemOn(BAR, "door"); await pt.use("r1_door"); await pt.use("upstairs");
  await pt.use("right_exit0"); await pt.useItemOn(JOEY_BOARD, "robot_shell");
  return pt;
}
async function choose(id: number) {
  const choice = getDialogueState().choices.find((c) => c.textKey === `t.${id}`);
  expect(choice, `Opción original ${id} disponible`).toBeDefined();
  await pt!.choose(choice!.index);
}

describe("BASS ampliado: Joey activo", () => {
  it("el recorrido inicial continúa sin alterar el cierre de la demo anterior", async () => {
    const original = JSON.stringify(OPENING_CONTENT);
    const game = await escapeAndWake();
    expect(game.state().sceneId).toBe(S2);
    expect(game.state().flags["joey.back"]).toBe(true);
    expect(game.state().inventory).toEqual([BAR]);
    expect(events).not.toContain(OPENING_END);
    expect(getInputLockState().inputLocked).toBe(false);
    expect(JSON.stringify(OPENING_CONTENT)).toBe(original);
    const oldWake = OPENING_CONTENT.scenes.find((s) => s.id === S2)!.hotspots!.find((h) => h.id === "robot_shell")!.useItem![JOEY_BOARD]!;
    expect(JSON.stringify(oldWake)).toContain(OPENING_END);
  });
  it("la bienvenida tiene doce líneas, ocurre una vez y el humor cambia hasta aceptar otro cuerpo", async () => {
    const game = await escapeAndWake();
    lines.length = 0;
    await game.use("joey");
    expect(lines.map((l) => Number(l.key?.slice(2)))).toEqual([4345, 4346, 4344, 4438, 4347, 4165, 4166, 4167, 4335, 4336, 4338, 4350]);
    expect(lines.filter((l) => l.speaker === "joey")).toHaveLength(4);
    expect(game.state().flags["joey.mood"]).toBe(3);
    lines.length = 0;
    await game.talk("joey");
    expect(lines).toEqual([]);
    for (const [id, mood] of [[4557, 2], [4368, 1], [4370, 0]]) {
      await choose(id!);
      expect(game.state().flags["joey.mood"]).toBe(mood);
      expect(game.state().dialogueActive).toBe(true);
    }
    await choose(4357); await choose(4363); await choose(4354); await choose(4348);
    expect(getDialogueState().choices.some((c) => c.textKey === "t.4348")).toBe(false);
    await choose(4464); await choose(4462); await choose(4555);
    expect(game.state().dialogueActive).toBe(false);
    expect(getInputLockState().inputLocked).toBe(false);
    expect(game.state().flags["joey.homeAsked"]).toBe(true);
    expect(lines.map((l) => l.key)).toContain("t.4461");
    expect(lines.map((l) => l.key)).not.toContain("t.4553");
    await game.look("joey"); await choose(4555);
    expect(lines.map((l) => l.key)).not.toContain("t.4345");
  });
  it("enfadado contesta de forma distinta y analiza la barra sin consumirla", async () => {
    const game = await escapeAndWake();
    await game.use("joey"); await game.use("joey");
    lines.length = 0;
    await choose(4357); await choose(4363); await choose(4555);
    expect(lines.map((l) => l.key)).toEqual(["t.4357", "t.4553", "t.4363", "t.4554", "t.4555"]);
    lines.length = 0;
    await game.useItemOn(BAR, "joey");
    expect(lines.map((l) => l.key)).toEqual(["t.219", "t.197", "t.123", "t.218", "t.206"]);
    expect(game.state().inventory).toContain(BAR);
    await game.use("left_exit_rm2");
    expect(game.state().sceneId).toBe(S0_LOW);
    expect(BASS_FULL_CONTENT.scenes.find((s) => s.id === S0_LOW)!.npcs!.some((n) => n.id === "joey")).toBe(false);
    await game.use("right_exit0");
    await game.talk("joey"); await choose(4555);
    expect(game.state().flags["joey.greeted"]).toBe(true);
  });
  it("conserva el progreso de conversación al guardar y restaurar con el motor existente", async () => {
    const game = await escapeAndWake();
    await game.use("joey"); await game.talk("joey"); await choose(4557); await choose(4555);
    const snapshot = game.save();
    game.dispose();
    pt = createPlaythrough(BASS_FULL_CONTENT, { snapshot });
    await pt.talk("joey");
    expect(getDialogueState().choices.map((c) => c.textKey)).toContain("t.4368");
    expect(getDialogueState().choices.map((c) => c.textKey)).not.toContain("t.4557");
    await choose(4555);
  });
  it("valida textos y recursos reutilizados sin duplicar imágenes de Joey", () => {
    expect(validateContent(BASS_FULL_CONTENT).filter((i) => i.severity === "error")).toEqual([]);
    const keys = new Set(BASS_FULL_RULES.map((rule) => rule.key));
    expect(keys.size).toBe(BASS_FULL_RULES.length);
    const used = JSON.stringify(BASS_FULL_CONTENT).match(/"t\.\d+"/g) ?? [];
    expect(used.map((key) => key.slice(1, -1)).filter((key) => !keys.has(key))).toEqual([]);
    const urls = new Set(JSON.stringify([BASS_FULL_CONTENT, JOEY]).match(/\/assets\/[^"\s]+/g) ?? []);
    expect([...urls].filter((url) => !existsSync(fileURLToPath(new URL(`../../public${url}`, import.meta.url))))).toEqual([]);
  });
});

import { afterEach, describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getDialogueState, getInputLockState, validateContent, type GameRuntime } from "@pointclick-engine/engine-core";
import { isInsideWalkable, npcMotionKey, parkAllowed, useNpcMotionStore } from "@pointclick-engine/engine-core/advanced";
import { createPlaythrough, type Playthrough } from "@pointclick-engine/engine-core/testing";
import { BAR, JOEY_BOARD, OPENING_CONTENT, OPENING_END, S0_LOW, S2 } from "../bass-opening";
import { JOEY } from "../../app/demos/bass-ref/characters";
import { BASS_FULL_CONTENT, BASS_FULL_RULES } from "./index";
import { ALARM_ACTIVE, ALARM_PHASE, CUPBOARD_OPEN, JOBS_AWAY, LASER_ON, LATHE_ON, S4, SANDWICH, SPANNER } from "./ids";
import { WORKSHOP_JOBSWORTH, WORKSHOP_PLAYER_CHARACTERS } from "./visuals";
import { workshopAt } from "./workshop";
import { installBassAlarm } from "./alarm";
import { installBassWorkshop } from "./cycle";
import { JOEY_PARK_ZONES } from "./joey";
const xz = (p: readonly number[]): [number, number] => [p[0]!, p[2]!];

let pt: Playthrough | undefined;
afterEach(() => { pt?.dispose(); pt = undefined; });
const lines: { key?: string; speaker?: string }[] = [];
const events: string[] = [];
async function escapeAndWake(wake = true, install?: (runtime: GameRuntime) => void) {
  lines.length = 0; events.length = 0;
  pt = createPlaythrough(BASS_FULL_CONTENT, { onRuntime: (runtime) => {
    installBassAlarm(runtime); install?.(runtime);
    runtime.on("dialog:triggered", (e) => lines.push({ key: e.dialogKey, speaker: e.speaker }));
    runtime.on("custom", (e) => events.push(e.name));
  } });
  await pt.settle();
  await pt.use("bar"); await pt.useItemOn(BAR, "door"); await pt.use("r1_door"); await pt.use("r1_door"); await pt.use("upstairs");
  await pt.use("right_exit0");
  if (wake) await pt.useItemOn(JOEY_BOARD, "robot_shell");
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
    const urls = new Set(JSON.stringify([BASS_FULL_CONTENT, JOEY, WORKSHOP_JOBSWORTH, WORKSHOP_PLAYER_CHARACTERS]).match(/\/assets\/[^"\s]+/g) ?? []);
    expect([...urls].filter((url) => !existsSync(fileURLToPath(new URL(`../../public${url}`, import.meta.url))))).toEqual([]);
  });
});

describe("BASS ampliado: taller de Hobbins", () => {
  it("la alarma permite entrar al taller vacío y recoger los objetos mediante un recorrido real", async () => {
    const game = await escapeAndWake();
    await game.use("right_exit_rm2"); await game.use("sc4_left_exit");
    await game.use("top_lift");
    expect(game.state().flags[ALARM_ACTIVE]).toBe(true);
    expect(game.state().flags[JOBS_AWAY]).toBe(true);
    expect(getInputLockState().inputLocked).toBe(false);
    await game.use("right_exit_rm2");
    expect(game.state().sceneId).toBe(S4);
    await game.use("cupboard_s4"); await game.use("spanner_s4"); await game.use("sarnie_s4");
    expect(game.state().inventory).toEqual(expect.arrayContaining([SPANNER, SANDWICH]));
    // Los NPC siguen ejecutándose aunque la escena visible sea el taller.
    for (let i = 0; i < 80 && game.state().flags[ALARM_PHASE] !== 0; i++) { game.clock.advance(1000); await game.settle(); }
    expect(game.state().flags[ALARM_PHASE]).toBe(0);
    expect(game.state().flags[JOBS_AWAY]).toBe(false);
    expect(game.state().flags[CUPBOARD_OPEN]).toBe(false);
    expect(game.state().inventory.filter((id) => id === SPANNER)).toHaveLength(1);
  });
  it("perder la ventana devuelve la vigilancia y se puede provocar otra alarma", async () => {
    const game = await escapeAndWake();
    await game.use("top_lift");
    await game.use("right_exit_rm2");
    for (let i = 0; i < 80 && game.state().flags[ALARM_PHASE] !== 0; i++) { game.clock.advance(1000); await game.settle(); }
    await game.use("cupboard_s4"); await game.use("spanner_s4");
    expect(game.state().inventory).not.toContain(SPANNER);
    expect(game.state().flags[CUPBOARD_OPEN]).not.toBe(true);
    await game.use("sc4_left_exit"); await game.use("top_lift");
    expect(game.state().flags[JOBS_AWAY]).toBe(true);
    expect(game.state().flags[ALARM_ACTIVE]).toBe(true);
    expect(getInputLockState().inputLocked).toBe(false);
  });
  it("restaurar durante la reparación reanuda su fase y no deja a Hobbins ausente para siempre", async () => {
    const game = await escapeAndWake(); await game.use("top_lift");
    const snapshot = game.save(); game.dispose();
    pt = createPlaythrough(BASS_FULL_CONTENT, { snapshot, onRuntime: installBassAlarm });
    for (let i = 0; i < 80 && pt.state().flags[ALARM_PHASE] !== 0; i++) { pt.clock.advance(1000); await pt.settle(); }
    expect(pt.state().flags[ALARM_PHASE]).toBe(0);
    expect(pt.state().flags[JOBS_AWAY]).toBe(false);
    expect(pt.state().flags[ALARM_ACTIVE]).toBe(false);
  });
  it("restaurar antes de la charla de la alarma no deja una espera de Foster sin consumidor", async () => {
    const game = await escapeAndWake();
    game.runtime.executeCommand({ type: "hotspot:interact", hotspotId: "top_lift", verb: "use" });
    for (let i = 0; i < 80; i++) await Promise.resolve();
    expect(game.state().flags[ALARM_PHASE]).toBe(1);
    const snapshot = game.save(); game.dispose();
    pt = createPlaythrough(BASS_FULL_CONTENT, { snapshot, onRuntime: installBassAlarm });
    for (let i = 0; i < 80 && pt.state().flags[ALARM_PHASE] !== 0; i++) { pt.clock.advance(1000); await pt.settle(); }
    expect(pt.state().flags[ALARM_PHASE]).toBe(0);
    expect(pt.state().flags[JOBS_AWAY]).toBe(false);
  });
  it("se puede entrar antes de reactivar a Joey y la bienvenida no se repite al regresar", async () => {
    const game = await escapeAndWake(false);
    lines.length = 0;
    await game.use("right_exit_rm2");
    expect(game.state().sceneId).toBe(S4);
    expect(game.state().inventory).toContain(JOEY_BOARD);
    expect(lines.map((l) => l.key)).toEqual(["t.4097", "t.4098", "t.4099", "t.4267", "t.4268", "t.4442"]);
    expect(getInputLockState().inputLocked).toBe(false);
    await game.use("sc4_left_exit");
    expect(game.state().sceneId).toBe(S2);
    await game.useItemOn(JOEY_BOARD, "robot_shell");
    await game.talk("joey");
    lines.length = 0;
    await game.use("right_exit_rm2");
    expect(lines).toEqual([]);
    await game.talk("jobsworth");
    await choose(4164); // La pregunta sobre reciclaje hace reaccionar a Joey enfadado.
    expect(lines.map((l) => l.key)).toContain("t.4275");
    expect(game.state().flags["joey.mood"]).toBe(0);
    await choose(4312);
    expect(lines.map((l) => l.key)).toContain("t.4469");
    expect(game.state().flags["jobs.robotRemarked"]).toBe(true);
    lines.length = 0;
    await game.use("jobsworth"); await choose(4312);
    expect(lines.map((l) => l.key)).not.toContain("t.4469");
  });
  it("el diálogo encadena Consejo, salida, guardias y taller, y el diagnóstico requiere ver el transportador", async () => {
    const game = await escapeAndWake();
    await game.use("right_exit_rm2");
    await game.talk("jobsworth");
    for (const id of [4314, 4232, 102, 4316, 4164, 4270, 4324, 4334]) await choose(id);
    expect(game.state().flags["jobs.named"]).toBe(true);
    expect(getDialogueState().choices.map((c) => c.textKey)).not.toContain("t.4572");
    await choose(4251); await choose(4254); await choose(4103); await choose(4105); await choose(4128); await choose(4312);
    expect(game.state().flags["jobs.workshop"]).toBe(3);
    expect(game.state().dialogueActive).toBe(false);
    await game.use("sc4_left_exit"); await game.look("dead_loader"); await game.use("right_exit_rm2");
    await game.talk("jobsworth"); await choose(4572); await choose(4312);
    expect(game.state().flags["loader.diagnosed"]).toBe(true);
    expect(lines.map((l) => l.key)).toContain("t.4574");
  });
  it("no abre el armario ni recoge objetos mientras Hobbins está presente; la palanca conserva el estado", async () => {
    const game = await escapeAndWake();
    await game.use("right_exit_rm2");
    lines.length = 0;
    await game.use("cupboard_s4");
    expect(lines.map((l) => l.key)).toEqual(["t.4322", "t.4323"]);
    expect(game.state().flags[CUPBOARD_OPEN]).not.toBe(true);
    await game.use("spanner_s4"); await game.use("sarnie_s4");
    expect(game.state().inventory).not.toContain(SPANNER);
    expect(game.state().inventory).not.toContain(SANDWICH);
    expect(getInputLockState().inputLocked).toBe(false);
    await game.use("knob_s4");
    expect(game.state().flags[LATHE_ON]).toBe(true);
    await game.use("buttons_s4");
    expect(lines.at(-1)?.key).toBe("t.4536");
    await game.use("sc4_left_exit"); await game.use("right_exit_rm2");
    expect(game.state().flags[LATHE_ON]).toBe(true);
    await game.use("knob_s4");
    expect(game.state().flags[LATHE_ON]).toBe(false);
  });
  it("con la ausencia futura de Hobbins permite recoger una sola unidad y conserva armario e inventario al restaurar", async () => {
    const game = await escapeAndWake();
    const snapshot = game.save();
    game.dispose();
    // Fixture del estado que producirá la alarma del bloque 2; no es una salida jugable añadida.
    pt = createPlaythrough(BASS_FULL_CONTENT, { snapshot: { ...snapshot, sceneId: S4,
      playerPosition: workshopAt(112, 120), flags: { ...snapshot.flags, [JOBS_AWAY]: true },
    } });
    await pt.use("cupboard_s4");
    expect(pt.state().flags[CUPBOARD_OPEN]).toBe(true);
    for (const id of ["spanner_s4", "sarnie_s4", "spanner_s4", "sarnie_s4"]) await pt.use(id);
    expect(pt.state().inventory.filter((id) => id === SPANNER)).toHaveLength(1);
    expect(pt.state().inventory.filter((id) => id === SANDWICH)).toHaveLength(1);
    await pt.use("cupboard_s4");
    expect(pt.state().flags[CUPBOARD_OPEN]).toBe(false);
    const saved = pt.save(); pt.dispose();
    pt = createPlaythrough(BASS_FULL_CONTENT, { snapshot: saved, onRuntime: (runtime) => {
      runtime.on("dialog:triggered", (e) => lines.push({ key: e.dialogKey, speaker: e.speaker }));
    } });
    expect(pt.state().flags[CUPBOARD_OPEN]).toBe(false);
    expect(pt.state().inventory).toContain(SPANNER);
    await pt.useItemOn(SPANNER, "joey");
    expect(lines.at(-1)?.key).toBe("t.480");
    pt.runtime.executeCommand({ type: "state:setFlag", name: JOBS_AWAY, value: false });
    await pt.useItemOn(SPANNER, "jobsworth"); await choose(29);
    await pt.useItemOn(SANDWICH, "jobsworth"); await choose(4456);
    expect(pt.state().flags["jobs.spannerAcknowledged"]).toBe(true);
    expect(pt.state().flags["jobs.sandwichAcknowledged"]).toBe(true);
    expect(pt.state().inventory).toContain(SPANNER);
    expect(pt.state().inventory).toContain(SANDWICH);
  });
  it("usa ambos planos de oclusión, puntos transitables y protege la palanca durante el ciclo de láser futuro", async () => {
    const scene = BASS_FULL_CONTENT.scenes.find((s) => s.id === S4)!;
    expect(scene.planes).toHaveLength(2);
    expect(isInsideWalkable([scene.playerSpawn[0], scene.playerSpawn[2]], scene.ground.walkable!)).toBe(true);
    for (const hotspot of scene.hotspots!) if (hotspot.approach) {
      expect(isInsideWalkable([hotspot.approach[0], hotspot.approach[2]], scene.ground.walkable!), hotspot.id).toBe(true);
    }
    pt = createPlaythrough(BASS_FULL_CONTENT, { initialSceneId: S4 });
    await pt.settle();
    pt.runtime.executeCommand({ type: "state:setFlag", name: LATHE_ON, value: true });
    pt.runtime.executeCommand({ type: "state:setFlag", name: LASER_ON, value: true });
    await pt.use("knob_s4");
    expect(pt.state().flags[LATHE_ON]).toBe(true);
    expect(getInputLockState().inputLocked).toBe(false);
  });
});

describe("BASS ampliado: ronda de Hobbins (JOBS_S4)", () => {
  // fnRandom es una máscara de bits: cada valor de la cola es el resultado ya enmascarado; al agotarse, 3 (no hace nada).
  const scripted = (values: number[]) => () => (values.shift() ?? 3) / 65536;
  const timeline: string[] = [];
  const sounds: string[] = [];
  const workshop = (values: number[]) => (runtime: GameRuntime) => {
    timeline.length = 0; sounds.length = 0;
    installBassWorkshop(runtime, { random: scripted(values) });
    runtime.on("state:flagChanged", (e) => { if (e.name === LATHE_ON || e.name === LASER_ON) timeline.push(`${e.name}=${e.value}`); });
    runtime.on("audio:sfxRequested", (e) => sounds.push(e.soundUrl.split("/").at(-1)!));
  };
  const run = async (game: Playthrough, ms: number) => { for (let t = 0; t < ms; t += 250) { game.clock.advance(250); await game.settle(); } };
  const hobbins = () => useNpcMotionStore.getState().actors[npcMotionKey(S4, "jobsworth")];

  it("enciende el torno, arranca y detiene el láser y solo apaga el torno con el láser parado", async () => {
    const game = await escapeAndWake(true, workshop([
      0, 3, 3, 0, 1, // una vuelta sin tareas; palanca (pull) y botones: torno y láser en marcha
      0, 2, 0, 2, 0, 1, // monitores, torno, rascarse con pausa; botones con el láser en marcha: lo para
      0, 3, 3, 0, // torno en marcha y láser parado: empuja la palanca
    ]));
    await game.use("right_exit_rm2");
    await run(game, 60_000);
    expect(timeline).toEqual([`${LATHE_ON}=true`, `${LASER_ON}=true`, `${LASER_ON}=false`, `${LATHE_ON}=false`]);
    expect(sounds).toContain("section-1-7.wav");
    expect(sounds).toContain("section-1-7-loop.wav");
    expect(getInputLockState().inputLocked).toBe(false);
  });
  it("con el láser en marcha no toca la palanca", async () => {
    const game = await escapeAndWake(true, workshop([0, 3, 3, 0, 1, ...Array(40).fill([0, 3, 3, 0]).flat()]));
    await game.use("right_exit_rm2");
    await run(game, 60_000);
    expect(timeline).toEqual([`${LATHE_ON}=true`, `${LASER_ON}=true`]);
  });
  it("al llegar a cada puesto queda orientado hacia él (fnTurnTo del getTo original)", async () => {
    const game = await escapeAndWake(true, workshop([0, 3, 3, 0, 1])); // palanca y luego botones: llega a ellos caminando hacia el oeste
    await game.use("right_exit_rm2");
    const facings = new Set<string>();
    for (let t = 0; t < 20_000; t += 250) {
      game.clock.advance(250); await game.settle();
      const h = hobbins();
      if (h?.animation?.name === "jobs_buttons") facings.add(h.facing);
    }
    expect([...facings]).toEqual(["north"]);
    expect(hobbins()?.position[0]).toBeCloseTo(workshopAt(136, 104)[0]);
  });
  it("hablar con él lo detiene y la ronda sigue al terminar la conversación", async () => {
    const game = await escapeAndWake(true, workshop(Array(400).fill(2)));
    await game.use("right_exit_rm2");
    await run(game, 1_000);
    game.runtime.executeCommand({ type: "hotspot:interact", hotspotId: "jobsworth", verb: "talk" });
    await game.settle();
    expect(game.state().dialogueActive).toBe(true);
    const still = hobbins()?.position;
    for (let i = 0; i < 40; i++) { game.clock.advance(250); await Promise.resolve(); }
    expect(hobbins()?.position).toEqual(still);
    expect(hobbins()?.moving).toBeFalsy();
    await choose(4312);
    expect(game.state().dialogueActive).toBe(false);
    const seen = new Set<string>();
    for (let t = 0; t < 20_000; t += 250) {
      game.clock.advance(250); await game.settle();
      const animation = hobbins()?.animation?.name; if (animation) seen.add(animation);
    }
    expect(seen).toContain("jobs_look_scrn");
  });
  it("la alarma interrumpe la ronda y al volver Hobbins la retoma", async () => {
    const game = await escapeAndWake(true, workshop(Array(400).fill(2)));
    await game.use("top_lift");
    expect(game.state().flags[JOBS_AWAY]).toBe(true);
    await game.use("right_exit_rm2");
    for (let i = 0; i < 80 && game.state().flags[ALARM_PHASE] !== 0; i++) { game.clock.advance(1000); await game.settle(); }
    expect(game.state().flags[JOBS_AWAY]).toBe(false);
    const seen = new Set<string>();
    for (let t = 0; t < 20_000; t += 250) {
      game.clock.advance(250); await game.settle();
      const animation = hobbins()?.animation?.name; if (animation) seen.add(animation);
    }
    expect(seen).toContain("jobs_look_scrn");
  });
});

describe("BASS ampliado: Joey se coloca cerca de Foster (lógica 44)", () => {
  it("usa joey_list_s2/s4: la última caja gana y hay sitios permitidos sobre el suelo", () => {
    expect(parkAllowed(JOEY_PARK_ZONES.s4, ...xz(workshopAt(120, 112)))).toBe(true);
    expect(parkAllowed(JOEY_PARK_ZONES.s4, ...xz(workshopAt(120, 136)))).toBe(false);
    expect(parkAllowed(JOEY_PARK_ZONES.s4, ...xz(workshopAt(184, 136)))).toBe(true);
    expect(parkAllowed(JOEY_PARK_ZONES.s2, ...xz(workshopAt(136, 132)))).toBe(false);
    expect(parkAllowed(JOEY_PARK_ZONES.s2, ...xz(workshopAt(48, 132)))).toBe(true);
    for (const [id, zones] of [[S4, JOEY_PARK_ZONES.s4], [S2, JOEY_PARK_ZONES.s2]] as const) {
      const scene = BASS_FULL_CONTENT.scenes.find((s) => s.id === id)!;
      const joey = scene.npcs!.find((npc) => npc.id === "joey")!;
      expect(joey.follow?.park?.zones).toBe(zones);
      const ground = joey.navigationGround ?? scene.ground;
      let free = 0;
      for (let x = 0; x < 320; x += 4) for (let y = 96; y < 176; y += 4) {
        const [wx, , wz] = workshopAt(x, y);
        if (parkAllowed(zones, wx, wz) && isInsideWalkable([wx, wz], ground.walkable!)) free++;
      }
      expect(free, id).toBeGreaterThan(20);
    }
  });
});

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { activeMusicTrack, getConditionContext, getDialogueState, getInputLockState, isInsideWalkable, npcMotionKey, useNpcMotionStore, validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough, type Playthrough } from "@pointclick-engine/engine-core/testing";
import { BAR, JOEY_BOARD, S0_LOW, S2 } from "../bass-opening";
import { installBassAlarm } from "./alarm";
import { installBassFurnace } from "./furnace";
import { ALARM_ACTIVE, BODY, CARD, CLIMBING, FURNACE_DOOR, FURNACE_SCENE, JOBS_AWAY, JOEY_FURNACE, JOEY_CLIMB, JOEY_STAGE, JOEY_UP, LIFT_MOVING, LOADER_ALIVE, LOADER_PHASE, S3, S4, S6, S7, S8, SHADES, STAIRS } from "./ids";
import { BASS_FULL_CONTENT, BASS_FULL_RULES } from "./index";
import { installBassMachine, loaderRoutine } from "./machine";
import { FURNACE_PLAYER_CHARACTERS, MACHINE_CHARACTERS } from "./machineVisuals";
import { at, kit } from "./room";
import { BASS_PENDING, installBassWalkway } from "./walkway";
import { WALKWAY_CHARACTERS, WALKWAY_PLAYER_CHARACTERS } from "./walkwayVisuals";

type Snapshot = ReturnType<Playthrough["save"]>;
let pt: Playthrough;
let said: string[] = [], events: string[] = [];
afterEach(() => pt.dispose());
function play(snapshot?: Snapshot) {
  said = []; events = [];
  pt = createPlaythrough(BASS_FULL_CONTENT, { ...(snapshot ? { snapshot } : {}), onRuntime: (runtime) => {
    installBassAlarm(runtime); installBassMachine(runtime); installBassFurnace(runtime, { random: () => 0 }); installBassWalkway(runtime);
    runtime.on("dialog:triggered", (e) => said.push(e.dialogKey!.slice(2)));
    runtime.on("custom", (e) => events.push(e.name));
  } });
}
const flag = (name: string) => pt.state().flags[name];
/** Pista que suena ahora en la sala: "1-2", o "1-4 una vez". */
const music = () => {
  const { trackUrl, loop } = activeMusicTrack(BASS_FULL_CONTENT.scenes.find((s) => s.id === pt.state().sceneId)!.music!, getConditionContext());
  if (!trackUrl) return "silencio";
  return trackUrl.match(/section-(\d)-music-(\d)/)!.slice(1).join("-") + (loop ? "" : " una vez");
};
const options = () => getDialogueState().choices.map((c) => c.textKey.slice(2));
async function choose(...ids: number[]) {
  for (const id of ids) {
    const choice = getDialogueState().choices.find((c) => c.textKey === `t.${id}`);
    expect(choice, `opción ${id} entre ${options().join(", ")}`).toBeDefined();
    await pt.choose(choice!.index);
  }
}
/** Deja correr el reloj hasta que se cumpla la condición. */
async function until(done: () => boolean, seconds: number) {
  for (let t = 0; t < seconds * 4 && !done(); t++) { pt.clock.advance(250); await pt.settle(); }
  expect(done()).toBe(true);
}
async function wakeJoey() {
  play(); await pt.settle();
  await pt.use("bar"); await pt.useItemOn(BAR, "door"); await pt.use("r1_door"); await pt.use("upstairs"); await pt.use("right_exit0");
  await pt.useItemOn(JOEY_BOARD, "robot_shell"); await pt.talk("joey");
}
/** Hobbins da el diagnóstico (jobs_loc2 = 5) y Foster vuelve a la nave. */
async function diagnosis() {
  await pt.use("right_exit_rm2"); await pt.talk("jobsworth"); await choose(4164, 4270, 4324, 4334, 4572, 4312); await pt.use("sc4_left_exit");
}
async function repairLoader() {
  await wakeJoey();
  await pt.talk("joey"); await choose(4557, 4368, 4370, 4555);
  await pt.look("dead_loader"); await diagnosis();
  await pt.talk("joey"); await choose(4375);
}
async function descend() {
  await repairLoader();
  await until(() => flag(LIFT_MOVING) === true, 90);
  await pt.use("hole");
}

describe("BASS bloque 2: transportador", () => {
  it("Joey solo acepta repararlo sin enfado y con el diagnóstico de Hobbins", async () => {
    await wakeJoey(); await pt.talk("joey");
    expect(options()).not.toContain("4375"); // Foster aún no ha visto el transportador
    await choose(4555); await pt.look("dead_loader");
    await pt.talk("joey"); await choose(4375);
    expect(said.slice(-2)).toEqual(["4413", "4414"]);
    await pt.talk("joey"); await choose(4375);
    expect(said.at(-1)).toBe("4378");
    await pt.talk("joey"); await choose(4557, 4368, 4370, 4375);
    expect(said.slice(-3)).toEqual(["4376", "4579", "4580"]);
    expect(flag(LOADER_ALIVE)).toBeUndefined();
    await diagnosis(); await pt.talk("joey"); await choose(4375);
    expect(said.slice(-10)).toEqual(["4376", "4579", "4577", "4578", "4429", "4430", "4431", "4432", "4433", "4434"]);
    expect(flag(LOADER_ALIVE)).toBe(true);
    expect(getInputLockState().inputLocked).toBe(false);
    await pt.talk("joey");
    expect(options()).not.toContain("4375");
  });
  it("trae el barril de la planta 0 y el foso solo se abre con el ascensor abajo", async () => {
    await repairLoader();
    await pt.use("hole");
    expect(pt.state().sceneId).toBe(S2);
    const phases: number[] = [];
    pt.runtime.on("state:flagChanged", (e) => { if (e.name === LOADER_PHASE) phases.push(Number(e.value)); });
    await until(() => flag(LOADER_PHASE) === 3, 60);
    const loader = useNpcMotionStore.getState().actors[npcMotionKey(S0_LOW, "loader")]!;
    expect(loader.facing).toBe("west");
    loader.position.forEach((value, axis) => expect(value).toBeCloseTo(at(80, 160)[axis]!));
    await until(() => flag(LIFT_MOVING) === true, 60);
    expect(phases.slice(-8)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
    await until(() => flag(LIFT_MOVING) === false, 10);
    await pt.use("hole");
    expect(pt.state().sceneId).toBe(S2);
    await until(() => flag(LIFT_MOVING) === true, 90); // el ciclo se repite
    await pt.look("hole");
    expect(said.at(-1)).toBe("4428");
  });
  it("sigue los tramos del autoroute original", () => {
    const stops = (n: number) => loaderRoutine(n).flatMap((action) => ("npcWalkTo" in action && action.position ? [action.position] : []));
    expect(stops(1)).toEqual([at(0, 112)]);
    expect(stops(10)).toEqual([at(96, 112), at(0, 112)]); // sube antes de ir a la izquierda
    expect(stops(2)).toEqual([at(256, 144), at(256, 160), at(80, 160)]); // baja a mitad de camino
    expect(stops(4)).toEqual([at(288, 160)]);
  });
  it("la música sigue a Hobbins como en los guiones originales", async () => {
    await wakeJoey();
    expect(music()).toBe("1-2");
    await pt.use("right_exit_rm2");
    expect(music()).toBe("1-3");
    await pt.use("sc4_left_exit");
    expect(music()).toBe("1-2");
    pt.runtime.executeCommand({ type: "state:setFlag", name: JOBS_AWAY, value: true }); // sale por la alarma
    expect(music()).toBe("1-3");
  });
  it("espera a que acabe la alarma antes de ocupar el ascensor", async () => {
    await repairLoader();
    await until(() => flag(LOADER_PHASE) === 4, 60);
    pt.runtime.executeCommand({ type: "state:setFlag", name: ALARM_ACTIVE, value: true });
    for (let t = 0; t < 160; t++) { pt.clock.advance(250); await pt.settle(); }
    expect(flag(LOADER_PHASE)).toBe(5);
    const waiting = useNpcMotionStore.getState().actors[npcMotionKey(S2, "loader_full")]!; // LIFT_WAIT
    waiting.position.forEach((value, axis) => expect(value).toBeCloseTo(at(88, 112)[axis]!));
    pt.runtime.executeCommand({ type: "state:setFlag", name: ALARM_ACTIVE, value: false });
    await until(() => flag(LIFT_MOVING) === true, 10);
  });
  it("restaurar a mitad del ciclo lo continúa", async () => {
    await repairLoader(); await until(() => flag(LOADER_PHASE) === 4, 60);
    const snapshot = pt.save(); pt.dispose();
    play(snapshot);
    await until(() => flag(LIFT_MOVING) === true, 60);
  });
});

describe("BASS bloque 2: horno", () => {
  it("bajar, forzar la ranura con Joey, registrar a Reich y salir", async () => {
    await descend();
    expect(pt.state().sceneId).toBe(S3);
    expect(getInputLockState().inputLocked).toBe(false);
    expect(flag("opening.staged")).toBe(false);
    await pt.use("furnace_door"); await pt.look("furnace_door");
    expect(said.at(-1)).toBe("4173");
    expect(pt.state().sceneId).toBe(S3);
    await pt.use("furnace"); await pt.look("eye_ball");
    expect(said.at(-1)).toBe("4224");
    await until(() => flag(JOEY_FURNACE) === "here", 60);
    await pt.talk("joey");
    expect(options()).not.toContain("4381"); // no ha visto la cerradura
    await choose(4383, 4387, 4488, 4491, 4555);
    await pt.use("slot");
    expect(said.slice(-2)).toEqual(["4237", "4238"]);
    expect(music()).toBe("1-2");
    await pt.talk("joey"); await choose(4381);
    expect(said.slice(-9)).toEqual(["4382", "4420", "4421", "4422", "4477", "4478", "4403", "4404", "4405"]);
    expect(music()).toBe("1-4 una vez");
    expect([flag(FURNACE_DOOR), flag(BODY), flag(JOEY_STAGE), flag(FURNACE_SCENE)]).toEqual(["open", true, 5, false]);
    expect(getInputLockState().inputLocked).toBe(false);
    await pt.use("slot");
    expect(said.at(-1)).toBe("4522");
    await pt.use("smoulder"); await pt.use("smoulder");
    expect(said.at(-1)).toBe("4281");
    expect(pt.state().inventory.filter((id) => id === CARD || id === SHADES)).toEqual([CARD, SHADES]);
    await pt.useItemOn(CARD, "joey"); // el susto de Joey: primero se disculpa
    expect(said.slice(-3)).toEqual(["219", "4212", "214"]);
    expect(flag(JOEY_STAGE)).toBe(6);
    await pt.talk("joey"); await choose(4389, 4329, 4504, 4501);
    expect(said.at(-1)).toBe("4530");
    for (const reply of ["4531", "4532", "4533", "4534", "4534"]) {
      await pt.talk("joey"); await choose(4501);
      expect(said.at(-1)).toBe(reply);
    }
    await pt.use("furnace_door");
    expect(pt.state().sceneId).toBe(S6);
  });
  it("hablarle tras el susto lo despierta", async () => {
    await descend(); await until(() => flag(JOEY_FURNACE) === "here", 60);
    await pt.look("slot"); await pt.talk("joey"); await choose(4381);
    await pt.talk("joey");
    expect(said.slice(-7)).toEqual(["4419", "4494", "4495", "4496", "4497", "4498", "4499"]);
    expect(flag(JOEY_STAGE)).toBe(6);
  });
  it("restaurar durante la escena de Reich permite repetirla", async () => {
    await descend(); await until(() => flag(JOEY_FURNACE) === "here", 60);
    const snapshot = pt.save(); pt.dispose();
    play({ ...snapshot, flags: { ...snapshot.flags, [FURNACE_SCENE]: true, [FURNACE_DOOR]: "open", "furnace.reich": true } });
    await pt.settle();
    expect([flag(FURNACE_DOOR), flag("furnace.reich"), flag(FURNACE_SCENE)]).toEqual([false, false, false]);
    await pt.look("slot"); await pt.talk("joey"); await choose(4381);
    expect(flag(BODY)).toBe(true);
  });
  it("los personajes y objetos siguen el orden de las listas de ratón originales", () => {
    play();
    const order = (id: string) => { const scene = BASS_FULL_CONTENT.scenes.find((s) => s.id === id)!; return [...scene.npcs!, ...scene.hotspots!].map((h) => h.id); };
    expect(order(S4)).toEqual(["jobsworth", "joey", "postcard", "notice4", "lazer_s4", "chuck_s4", "monitors_s4", "tv_screens_s4", "sc4_left_exit",
      "sarnie_s4", "spanner_s4", "cupboard_s4", "knob_s4", "buttons_s4"]); // sc4_mouse_open
    expect(order(S2).slice(0, 4)).toEqual(["jobsworth", "loader", "loader_full", "joey"]);
    expect(order(S3)).toEqual(["joey", "reich", "furnace_door", "slot", "smoulder", "eye_ball", "furnace"]);
    expect(order(S6)).toEqual(["joey", "stairs6", "left_exit_s6", "right_exit_s6", "security_exit_s6"]);
    expect(order(S7)).toEqual(["joey", "left_exit_s7", "right_exit_s7", "factory_entry", "s7_card_slot", "lift_notice", "lift_s7", "linc_s7", "cable_7"]);
  });
  it("contenido válido: textos, imágenes y puntos de parada transitables", () => {
    play();
    const texts = new Set(BASS_FULL_RULES.map((r) => r.key));
    const json = JSON.stringify([BASS_FULL_CONTENT, MACHINE_CHARACTERS, FURNACE_PLAYER_CHARACTERS, WALKWAY_CHARACTERS, WALKWAY_PLAYER_CHARACTERS]);
    expect([...new Set(json.match(/"t\.\d+"/g))].filter((key) => !texts.has(key.slice(1, -1)))).toEqual([]);
    expect([...new Set(json.match(/\/assets\/[^"\s]+/g))].filter((url) => !existsSync(fileURLToPath(new URL(`../../public${url}`, import.meta.url))))).toEqual([]);
    expect(validateContent(BASS_FULL_CONTENT).filter((issue) => issue.severity === "error")).toEqual([]);
    for (const scene of BASS_FULL_CONTENT.scenes.filter((s) => [S3, S6, S7, S8].includes(s.id))) for (const { id, approach } of scene.hotspots!) if (approach) {
      expect(isInsideWalkable([approach[0], approach[2]], scene.ground.walkable!), id).toBe(true);
    }
  });
});

/** Con la puerta del horno abierta, Reich registrado y Joey recuperado. */
async function climb() {
  await descend(); await until(() => flag(JOEY_FURNACE) === "here", 60);
  await pt.look("slot"); await pt.talk("joey"); await choose(4381); await pt.use("smoulder");
  await pt.use("furnace_door");
}
describe("BASS bloque 3: pasarela", () => {
  it("Foster sube, Joey llega volando y se puede bajar y volver a subir", async () => {
    await climb();
    expect(pt.state().sceneId).toBe(S6);
    expect(said.slice(-2)).toEqual(["511", "512"]);
    expect([flag(JOEY_UP), flag(JOEY_CLIMB), flag(STAIRS), flag(CLIMBING), flag("opening.staged")]).toEqual([true, false, false, false, false]);
    expect(getInputLockState().inputLocked).toBe(false);
    expect(music()).toBe("2-3");
    await pt.look("stairs6");
    expect(said.at(-1)).toBe("8757");
    await pt.use("stairs6");
    expect(said.slice(-2)).toEqual(["8841", "8857"]);
    expect([pt.state().sceneId, music()]).toEqual([S3, "silencio"]); // fnEnterSection(0) la detiene y no arranca otra
    const count = said.length;
    await pt.use("furnace_door"); await pt.use("stairs6");
    expect([pt.state().sceneId, said.length]).toEqual([S3, count]); // las dos escenas habladas solo ocurren una vez
  });
  it("el ascensor no funciona, y Joey y el vigilante lo comentan", async () => {
    await climb();
    await pt.talk("joey");
    expect(options()).toEqual(["8531", "9115"]);
    await choose(8531);
    expect(said.slice(-4)).toEqual(["8531", "8532", "9116", "8533"]);
    await pt.use("right_exit_s6");
    expect(pt.state().sceneId).toBe(S7);
    await pt.use("s7_card_slot");
    expect(said.at(-1)).toBe("28716");
    await pt.useItemOn(CARD, "s7_card_slot");
    expect(said.slice(-2)).toEqual(["8387", "8388"]);
    await pt.talk("joey");
    expect(options()).toEqual(["8770", "9115"]);
    await choose(8770);
    expect(said.slice(-2)).toEqual(["8771", "8772"]);
    await pt.useItemOn(CARD, "joey");
    expect(said.slice(-3)).toEqual(["219", "214", "443"]);
    await pt.use("right_exit_s7");
    expect(pt.state().sceneId).toBe(S8);
    await pt.talk("wreck_guard");
    expect(options()).toEqual(["8827", "9118", "9117"]);
    await choose(8827, 8928);
    expect(said.slice(-4)).toEqual(["9491", "9492", "8262", "9493"]);
    await choose(8831, 9118);
    expect(options()).toEqual(["9117"]);
    await choose(9117); await pt.look("copter");
    expect(said.slice(-2)).toEqual(["8228", "8229"]);
    await pt.use("down_exit_s8");
    expect(pt.state().sceneId).toBe(S7);
  });
  it("las zonas sin montar avisan y no cortan la partida", async () => {
    await climb();
    const pending = () => events.filter((name) => name === BASS_PENDING).length;
    await pt.use("left_exit_s6"); await pt.use("security_exit_s6");
    expect([pending(), pt.state().sceneId]).toEqual([2, S6]);
    await pt.use("right_exit_s6"); await pt.use("factory_entry"); await pt.useItemOn(CARD, "linc_s7");
    expect([pending(), pt.state().sceneId, getInputLockState().inputLocked]).toEqual([4, S7, false]);
  });
  it("las salidas originales más altas que la pantalla se recortan a ella", () => {
    const scene = BASS_FULL_CONTENT.scenes.find((s) => s.id === S6)!;
    const exit = scene.hotspots!.find((h) => h.id === "left_exit_s6")!, reference = kit.boxOver(0, 0, 9 * 5, 191 * 6, 191 * 6);
    expect(exit).toMatchObject(reference); // mide 300 px de alto en el juego
  });
  it("restaurar durante la subida deja a Foster y a Joey en la pasarela", async () => {
    await climb(); const snapshot = pt.save(); pt.dispose();
    play({ ...snapshot, flags: { ...snapshot.flags, [JOEY_UP]: false, [JOEY_CLIMB]: "fly2", [CLIMBING]: true, [STAIRS]: "up2", "opening.staged": true } });
    await pt.settle();
    expect([flag(JOEY_UP), flag(JOEY_CLIMB), flag(STAIRS), flag(CLIMBING), flag("opening.staged")]).toEqual([true, false, false, false, false]);
  });
});

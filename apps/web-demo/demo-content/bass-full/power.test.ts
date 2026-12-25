import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { getDialogueState, getInputLockState, isInsideWalkable, validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough, type Playthrough } from "@pointclick-engine/engine-core/testing";
import { BULB, BULB_OUT, CARD, CARD_PASSED, GORDON_AWAKE, GORDON_BACK, GORDON_GONE, GORDON_TRIP, JOEY_MISSION, JOEY_PUSH, JOEY_UP, LEFT_NUT, LIFT_POWER, MOTOR_OFF, POWER_DOOR, POWER_OFF, PUTTY, PUTTY_IN, RIGHT_NUT, S18, S5, S6, S7, S9, SHADES, SPANNER, STEAM } from "./ids";
import { BASS_FULL_CONTENT, BASS_FULL_RULES } from "./index";
import { BASS_CHECKPOINT, installBassPower } from "./power";
import { POWER_CHARACTERS, POWER_PLAYER_CHARACTERS } from "./powerVisuals";
import { BASS_PENDING, installBassWalkway } from "./walkway";

type Snapshot = ReturnType<Playthrough["save"]>;
let pt: Playthrough;
let said: string[] = [], events: string[] = [];
afterEach(() => pt?.dispose());
function play(snapshot?: Snapshot) {
  said = []; events = [];
  pt = createPlaythrough(BASS_FULL_CONTENT, { ...(snapshot ? { snapshot } : {}), onRuntime: (runtime) => {
    installBassWalkway(runtime); installBassPower(runtime);
    runtime.on("dialog:triggered", (e) => said.push(e.dialogKey!.slice(2)));
    runtime.on("custom", (e) => events.push(e.name === "bass.pending" || e.name === BASS_CHECKPOINT ? e.name : `${e.name}:${(e.payload as { reason?: string })?.reason}`));
  } });
}
/** Partida ya en la pasarela, con Joey arriba y los objetos del primer sector. */
async function arrive(sceneId: string, flags: Record<string, string | number | boolean> = {}, items = [SPANNER, CARD, SHADES]) {
  play(); const base = pt.save(); pt.dispose();
  const slots = base.inventory.map((slot, i) => items[i] ? { id: items[i]!, quantity: 1 } as unknown as typeof slot : null);
  play({ ...base, sceneId, playerPosition: undefined, inventory: slots, flags: { ...base.flags, "opening.started": true, "joey.back": true, "joey.greeted": true, [JOEY_UP]: true, ...flags } });
  await pt.settle();
}
const flag = (name: string) => pt.state().flags[name];
const scene = () => pt.state().sceneId;
const options = () => getDialogueState().choices.map((c) => c.textKey.slice(2));
const locked = () => getInputLockState().inputLocked;
const has = (id: string) => pt.save().inventory.some((slot) => slot?.id === id);
async function choose(...ids: number[]) {
  for (const id of ids) {
    const choice = getDialogueState().choices.find((c) => c.textKey === `t.${id}`);
    expect(choice, `opción ${id} entre ${options().join(", ")}`).toBeDefined();
    await pt.choose(choice!.index);
  }
}
async function until(done: () => boolean, seconds = 60) {
  for (let t = 0; t < seconds * 4 && !done(); t++) { pt.clock.advance(250); await pt.settle(); }
  expect(done()).toBe(true);
}
/** Las dos tuercas flojas, Joey en su botón y Foster en el otro. */
async function burst() {
  await arrive(S18);
  await pt.useItemOn(SPANNER, "left_skull"); await pt.useItemOn(SPANNER, "right_skull");
  pt.runtime.executeCommand({ type: "state:setFlag", name: STEAM, value: "low" });
  await pt.use("left_skull");
}

describe("BASS bloque 3b: Skorl y la planta motriz", () => {
  it("el contenido es válido, con todos sus dibujos y textos", () => {
    expect(validateContent({ ...BASS_FULL_CONTENT, rules: BASS_FULL_RULES } as never).filter((issue) => issue.severity === "error")).toEqual([]);
    const clips = [POWER_CHARACTERS, POWER_PLAYER_CHARACTERS].flatMap((group) => Object.values(group)).flatMap((c) => [
      ...Object.values(c.clips), ...Object.values(c.actions ?? {}), ...Object.values(c.speakingByDirection ?? {}), ...(c.idleVariants ?? []).map((v) => v.clip)]);
    const scenes = BASS_FULL_CONTENT.scenes.filter((s) => [S5, S18, S9].includes(s.id));
    const images = [...clips.flatMap((c) => c.frames), ...scenes.flatMap((s) => [s.background!, ...(s.sprites ?? []).flatMap((p) => Object.values(p.animations).flatMap((a) => a.frames.map((f) => f.image)))]),
      ...[BULB, PUTTY].flatMap((id) => ["", "-lit", "-held", "-held-open"].map((end) => `/assets/demos/bass-ref/menu/${id}${end}.png`)),
      ...["10", "11-steam", "12-scanner"].map((id) => `/assets/demos/bass-full/sfx/section-2-${id}.wav`)];
    expect(images.filter((url) => !existsSync(fileURLToPath(new URL(`../../public${url}`, import.meta.url))))).toEqual([]);
    const keys = new Set(BASS_FULL_RULES.map((rule) => rule.key));
    const used = [...JSON.stringify(BASS_FULL_CONTENT).matchAll(/"(t\.\d+)"/g)].map((m) => m[1]!);
    expect(used.filter((key) => !keys.has(key))).toEqual([]);
    for (const s of scenes) for (const { id, approach } of [...s.hotspots!, ...s.npcs!]) if (approach)
      expect(isInsideWalkable([approach[0], approach[2]], s.ground.walkable!), `${s.id}/${id}`).toBe(true);
  });
  it("las salas se recorren en los dos sentidos", async () => {
    await arrive(S6);
    await pt.use("left_exit_s6"); expect(scene()).toBe(S5);
    await pt.use("left_exit_s5"); expect(scene()).toBe(S18);
    await pt.use("right_exit_s18"); expect(scene()).toBe(S5);
    await pt.use("security_exit"); expect([scene(), events]).toEqual([S5, [BASS_PENDING]]);
    await pt.use("right_exit_s5"); expect(scene()).toBe(S6);
    await pt.use("security_exit_s6"); expect(scene()).toBe(S9);
    await pt.use("left_exit_s9"); expect(scene()).toBe(S6);
  });
  it("Skorl pasa por sus tres conversaciones", async () => {
    await arrive(S5);
    await pt.talk("skorl"); expect(options()).toEqual(["8506", "8507"]);
    await choose(8507); expect(said.at(-1)).toBe("8520");
    await pt.talk("skorl"); expect(options()).toEqual(["8447", "8448", "8815"]);
    await choose(8447, 8448, 8815); expect(said.at(-1)).toBe("8816");
    await pt.talk("skorl"); expect(options()).toEqual(["8817", "8527", "8457", "8883"]);
    await choose(8527); expect(said.slice(-2)).toEqual(["8597", "8599"]);
    await choose(8457, 8522, 8883); expect(said.slice(-2)).toEqual(["8884", "8529"]);
    await pt.useItemOn(SHADES, "skorl"); expect(said.at(-1)).toBe("8926");
    await pt.useItemOn(CARD, "skorl"); expect(said.at(-1)).toBe("8804");
  });
  it("Gordon se despierta para hablar, defiende el panel y vuelve a dormirse", async () => {
    await arrive(S18);
    await pt.use("socket"); expect(said.slice(-2)).toEqual(["8904", "8905"]);
    await pt.use("power_switch"); await pt.useItemOn(CARD, "socket"); await pt.use("socket");
    expect(said.slice(-4)).toEqual(["8939", "8940", "8941", "8942"]);
    expect([flag(BULB_OUT), flag(POWER_OFF), flag(GORDON_AWAKE), locked()]).toEqual([undefined, undefined, false, false]);
    await pt.talk("gordon-asleep"); expect(options()).toEqual(["8545", "8551"]);
    expect(flag(GORDON_AWAKE)).toBe(true);
    await choose(8545); expect(options()).toEqual(["8567", "8874", "8678", "8976"]);
    await choose(8567, 8571); expect([flag("knows.hobart"), flag(GORDON_AWAKE)]).toEqual([true, false]);
    await pt.useItemOn(SPANNER, "gordon-asleep"); expect(said.at(-1)).toBe("98");
  });
  it("un botón solo no basta: hacen falta las dos tuercas flojas y los dos a la vez", async () => {
    await arrive(S18);
    await pt.use("left_skull"); expect(said.at(-1)).toBe("8907");
    await pt.talk("joey"); expect(options()).toEqual(["8920", "8921", "9115"]);
    await choose(8920); await until(() => !flag(JOEY_MISSION));
    expect([said.at(-1), flag(STEAM), flag(JOEY_PUSH)]).toEqual(["8956", undefined, false]);
    await pt.useItemOn(SPANNER, "left_skull"); await pt.useItemOn(SPANNER, "left_skull"); expect(said.slice(-2)).toEqual(["8378", "8215"]);
    await pt.use("left_skull"); expect([flag(LEFT_NUT), flag(STEAM), flag(GORDON_GONE)]).toEqual([true, false, undefined]);
    await pt.useItemOn(SPANNER, "right_skull"); await pt.use("right_skull"); expect([flag(RIGHT_NUT), flag(STEAM)]).toEqual([true, false]);
    await pt.talk("joey"); expect(options()).toContain("8927");
    await choose(8927); await until(() => !flag(JOEY_MISSION)); expect(flag(STEAM)).toBe(false);
  });
  it("con Joey en el otro botón revienta el vapor y Gordon se va al vestíbulo", async () => {
    await burst();
    await until(() => flag(GORDON_GONE) === true);
    expect(said.slice(-3)).toEqual(["8902", "8903", "8948"]);
    await until(() => flag(GORDON_TRIP) === "lobby");
    expect([flag(STEAM), locked()]).toEqual(["burst", false]);
    // Espera allí hasta que Foster entra; entonces pregunta por Hobbins y vuelve.
    await pt.use("right_exit_s18"); await pt.use("right_exit_s5"); await pt.use("security_exit_s6");
    await until(() => flag(GORDON_BACK) === true);
    expect(said.slice(-7)).toEqual(["9367", "9368", "9369", "9370", "9371", "9372", "9373"]);
    expect([flag(GORDON_TRIP), locked()]).toEqual(["home", false]);
  });
  it("sin Gordon se puede sacar la bombilla y volar el armario con la masilla", async () => {
    await arrive(S18, { [GORDON_GONE]: true, [GORDON_TRIP]: "lobby", [STEAM]: "burst" }, [PUTTY]);
    await pt.use("socket"); expect([flag(BULB_OUT), has(BULB)]).toEqual([true, true]);
    await pt.useItemOn(BULB, "socket"); expect([flag(BULB_OUT), has(BULB)]).toEqual([false, false]);
    await pt.use("socket"); await pt.use("power_switch"); expect(flag(POWER_OFF)).toBe(true);
    await pt.useItemOn(PUTTY, "socket"); expect([flag(PUTTY_IN), has(PUTTY), flag(POWER_DOOR)]).toEqual([true, false, undefined]);
    await pt.look("socket"); expect(said.at(-1)).toBe("8912");
    await pt.use("power_switch"); expect([flag(POWER_OFF), flag(POWER_DOOR)]).toEqual([false, "open"]);
    await pt.use("left_lever"); await pt.use("right_lever"); expect([flag(MOTOR_OFF), flag(LIFT_POWER)]).toEqual([true, true]);
  });
  it("la masilla con corriente mata a Foster, y antes se guarda el punto de vuelta", async () => {
    await arrive(S18, { [GORDON_GONE]: true, [GORDON_TRIP]: "lobby", [STEAM]: "burst", [BULB_OUT]: true }, [PUTTY]);
    await pt.useItemOn(PUTTY, "socket");
    expect(events[0]).toBe(BASS_CHECKPOINT);
    expect(events[1]).toMatch(/:blowoff$/);
  });
  it("restaurar con el vapor recién reventado no deja a nadie esperando", async () => {
    await arrive(S18, { [STEAM]: "burst", [GORDON_TRIP]: "fright", [JOEY_PUSH]: "push", [JOEY_MISSION]: "button", [GORDON_AWAKE]: true });
    await until(() => flag(GORDON_TRIP) === "lobby");
    expect([flag(GORDON_GONE), flag(JOEY_PUSH), flag(JOEY_MISSION), flag(GORDON_AWAKE), locked()]).toEqual([true, false, false, false, false]);
  });
});

describe("BASS bloque 3b: vestíbulo", () => {
  it("Norville y Sam se presentan sin querer y responden a su manera", async () => {
    await arrive(S9);
    await pt.talk("dad"); expect(said.at(-1)).toBe("9012");
    await pt.talk("dad"); expect(said.at(-1)).toBe("8467");
    await pt.talk("dad"); expect(options()).toEqual(["9026", "9055"]); await choose(9026);
    await pt.talk("son"); expect(said.at(-1)).toBe("8774");
    await pt.talk("son"); expect(options()).toEqual(["9062", "9069", "9104"]); await choose(9069);
    expect([said.at(-1), flag("lobby.named")]).toEqual(["8233", true]);
  });
  it("la excusa de los cereales retrasa la revisión de la tarjeta; la siguiente vez el escáner mata", async () => {
    await arrive(S9);
    await pt.useItemOn(CARD, "lobby_slot"); expect(options()).toEqual(["9039", "9041"]);
    await choose(9041); expect([flag("lobby.dirtyCard"), flag(CARD_PASSED)]).toEqual([true, undefined]);
    await pt.useItemOn(CARD, "lobby_slot"); expect([said.at(-1), flag(CARD_PASSED)]).toEqual(["9051", true]);
    await pt.useItemOn(CARD, "lobby_slot");
    expect([said.at(-1), events[0]]).toEqual(["8777", BASS_CHECKPOINT]);
    expect(events[1]).toMatch(/:scandie$/);
  });
  it("con corriente, el ascensor de la pasarela acepta la tarjeta", async () => {
    await arrive(S7, { [LIFT_POWER]: true });
    await pt.useItemOn(CARD, "s7_card_slot"); expect(events).toEqual([BASS_PENDING]);
  });
});

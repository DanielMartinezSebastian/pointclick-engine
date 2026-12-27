import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { getDialogueState, getInputLockState, validateContent } from "@pointclick-engine/engine-core";
import { createPlaythrough, type Playthrough } from "@pointclick-engine/engine-core/testing";
import { BASS_FULL_CONTENT, BASS_FULL_RULES } from "../index";
import { installSkies, SKIES, SKY_CHARACTERS, SKY_PLAYER_SETS } from "./index";

type Snapshot = ReturnType<Playthrough["save"]>;
let pt: Playthrough | undefined;
let said: string[] = [], events: string[] = [];
afterEach(() => pt?.dispose());
function play(snapshot?: Snapshot) {
  said = []; events = [];
  pt = createPlaythrough(BASS_FULL_CONTENT, { speechMs: 1200, stepMs: 80, ...(snapshot ? { snapshot } : {}), onRuntime: (runtime) => {
    installSkies(runtime);
    runtime.on("dialog:triggered", (e) => said.push(e.dialogKey!.slice(2)));
    runtime.on("custom", (e) => events.push(e.name));
  } });
  return pt;
}
/** Partida ya en el nivel industrial, con Joey y los objetos del primer sector. */
async function arrive(screen: number, flags: Record<string, string | number | boolean> = {}, items = ["spanner", "card", "shades"]) {
  const first = play(), base = first.save(); first.dispose();
  const inventory = base.inventory.map((slot, i) => (items[i] ? { id: items[i]!, name: items[i]!, spriteUrl: "/x.png", quantity: 1 } as unknown as typeof slot : null));
  const p = play({ ...base, sceneId: `bass-s${screen}`, playerPosition: undefined, inventory, flags: { ...base.flags, "opening.started": true, "joey.back": true, "joey.greeted": true, "walkway.joey": true, "v.joey_section": 2, "v.joey_text": 7, "v.lamb_section": 2, ...flags } });
  await p.settle();
  return p;
}
const flag = (name: string) => pt!.state().flags[name];
const scene = () => pt!.state().sceneId;
const options = () => getDialogueState().choices.map((c) => c.textKey.slice(2));
const has = (id: string) => pt!.save().inventory.some((slot) => slot?.id === id);
async function choose(...ids: number[]) {
  for (const id of ids) {
    const choice = getDialogueState().choices.find((c) => c.textKey === `t.${id}`);
    expect(choice, `opción ${id} entre ${options().join(", ")}`).toBeDefined();
    await pt!.choose(choice!.index);
  }
}
async function until(what: string, done: () => boolean, seconds = 90) {
  for (let t = 0; t < seconds * 5 && !done(); t++) { pt!.clock.advance(200); await pt!.settle(); }
  expect(done(), what).toBe(true);
}

describe("BASS: contenido generado", () => {
  it("es válido, con todos sus dibujos, sonidos, músicas y textos", () => {
    expect(validateContent({ ...BASS_FULL_CONTENT, rules: BASS_FULL_RULES } as never).filter((issue) => issue.severity === "error")).toEqual([]);
    const urls = new Set(JSON.stringify([SKIES.map((s) => s.scenes), SKY_CHARACTERS, SKY_PLAYER_SETS]).match(/\/assets\/[^"\s]+/g));
    for (const s of SKIES) for (const { file } of Object.values(s.block.sfx)) urls.add(`/assets/demos/bass-full/${file}`);
    expect([...urls].filter((url) => !existsSync(fileURLToPath(new URL(`../../../public${url}`, import.meta.url))))).toEqual([]);
    const keys = new Set(BASS_FULL_RULES.map((rule) => rule.key));
    expect(keys.size).toBe(BASS_FULL_RULES.length);
    expect([...new Set([...JSON.stringify(BASS_FULL_CONTENT).matchAll(/"(t\.\d+)"/g)].map((m) => m[1]!))].filter((key) => !keys.has(key))).toEqual([]);
  }, 30_000); // busca miles de archivos en el disco
});

describe("BASS: nivel industrial", () => {
  it("las salas se recorren en los dos sentidos", async () => {
    await arrive(6);
    for (const [exit, to] of [["left_exit_s6", 5], ["left_exit_s5", 18], ["right_exit_s18", 5], ["right_exit_s5", 6], ["security_exit_s6", 9], ["left_exit_s9", 6], ["right_exit_s6", 7], ["right_exit_s7", 8], ["down_exit_s8", 7], ["factory_entry", 12], ["factory_exit", 7]] as const) {
      await pt!.use(exit); expect(scene(), exit).toBe(`bass-s${to}`); expect(getInputLockState().inputLocked, exit).toBe(false);
    }
  });
  it("Gordon defiende el panel hasta que el vapor lo echa; después se puede coger la bombilla", async () => {
    await arrive(18);
    await pt!.use("socket"); expect(said.slice(-2)).toEqual(["8904", "8905"]);
    await pt!.useItemOn("spanner", "left_skull"); await pt!.useItemOn("spanner", "right_skull");
    expect(said.filter((id) => id === "8378")).toHaveLength(2);
    await pt!.talk("joey"); expect(options()).toContain("8920"); await choose(8920);
    await until("Joey pulsa", () => flag("v.steam_flag") === 1, 20);
    await pt!.use("left_skull");
    await until("Gordon se va", () => flag("l.monitor") !== 18);
    expect(said.slice(-3)).toEqual(["8902", "8903", "8948"]);
    expect(flag("v.steam_flag")).toBe(3);
    await pt!.use("socket"); expect(has("bulb")).toBe(true);
    await until("Gordon llega al vestíbulo", () => flag("l.monitor") === 9);
    await pt!.use("right_exit_s18"); await pt!.use("right_exit_s5"); await pt!.use("security_exit_s6");
    await until("Gordon pregunta por Hobbins", () => said.includes("9373"));
  }, 20_000);
  it("el escáner del vestíbulo mata a Foster a la tercera", async () => {
    await arrive(9);
    await pt!.useItemOn("card", "lobby_slot"); await choose(9041);
    await pt!.useItemOn("card", "lobby_slot"); expect(said).toContain("9051");
    await pt!.useItemOn("card", "lobby_slot");
    await until("muere", () => events.some((e) => /death/.test(e)), 20);
  });
});

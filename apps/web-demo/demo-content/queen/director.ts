// Pone en escena la lógica del juego: cada paso de `logic/` se convierte en acciones del motor. No sabe de React ni del navegador.
import { act, getSceneState, getWorldState, registerRule, type GameRuntime, type NpcFacing, type Script } from "@pointclick-engine/engine-core";
import { at, boxOf, footAt, roomOf, sceneOf, watchedBy } from "./index";
import { createGame, type Stage, type Subject } from "./logic/game";
import type { Option } from "./logic/talk";
import { bits, createWorld, objectKey, TABLES, VERB, type QueenVerb } from "./logic/world";
import start from "./start.json";
import { actOf, createTroupe } from "./troupe";

export const LINE = "queen.line";
/** Una frase en pantalla: lo que se lee, su grabación, sobre qué cabeza y de qué color. */
export interface Line { text: string; voice: string; at: [number, number]; ink: string }
export interface DirectorUi { line(line: Line): void; choose(options: Option[]): Promise<number>; changed(): void; preload(urls: string[]): Promise<void> }
/** Joe ha empezado otra cosa antes de llegar. */
class Interrupted extends Error {}

const OPPOSITE: Record<NpcFacing, NpcFacing> = { north: "south", south: "north", east: "west", west: "east" }, FACES: Record<string, NpcFacing> = { FL: "west", FR: "east", FF: "south", FB: "north" };
/** El texto trae gestos y pausas (`*03`, `*FL`, `*XY00(237,112)`): cada uno acompaña a lo que va delante, que tiene su grabación. */
const CUE = /\*(XY\d\d\(\d+,\d+\)|[A-Z]{2}|\d\d)/;
export function beatsOf(text: string, recording: string): { text: string; cue: string; voice: string }[] {
  const parts = text.split(CUE), beats = [];
  for (let i = 0; i < parts.length; i += 2) beats.push({ text: parts[i]!.replaceAll("^_", "").trim(), cue: parts[i + 1] ?? "", voice: recording + (i / 2 + 1).toString(16).toUpperCase() });
  return beats.filter((beat) => beat.text || beat.cue);
}
const NEAR = 3, PAUSE_TICKS = 10, JOE = 0, ROOM_FADE = -1, JOE_INK = "#ffff30", PERSON_JOE = -1;

export type Director = ReturnType<typeof createDirector>;
export function createDirector(runtime: GameRuntime, ui: DirectorUi) {
  const flags = () => getWorldState().flags;
  const store = { get: (key: string) => flags()[key] as number | undefined, set: (key: string, value: number) => void runtime.executeCommand({ type: "state:setFlag", name: key, value }) };
  const world = createWorld(store), playable = (room: number) => roomOf(room)?.backstage === undefined && roomOf(room) !== undefined;
  let walking: { cancel(): void } | null = null, current: Promise<void> | null = null;
  /** Ya ha pasado una escena en lo que se está haciendo: hay que llegar hasta el final. */
  let staged = false;
  /** Hacia dónde mira Joe, y a quién le habla. */
  let facing: NpcFacing = "south", partner = 0;
  const show = async (...script: Script) => { await runtime.runScript(script).done; };
  /** Un paseo que el jugador puede cortar pidiendo otra cosa. */
  const stroll = async (...script: Script) => {
    const run = runtime.runScript(script);
    walking = run;
    const result = await run.done;
    walking = null;
    if (result === "cancelled") throw new Interrupted();
  };
  const joeAt = () => footAt(getSceneState().playerPosition);
  const troupe = createTroupe(runtime, ui, {
    at: joeAt, facing: () => facing,
    async place(x, y) { const now = joeAt(); await show(...(Math.abs(now.x - x) > 1 || Math.abs(now.y - y) > 1 ? [act.placePlayer(at(x, y))] : []), act.face(facing)); },
  });
  const turnTo = (from: { x: number; y: number }, to: { x: number; y: number }) => { const dx = to.x - from.x, dy = to.y - from.y; if (dx || dy) facing = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "west" : "east") : dy < 0 ? "north" : "south"; };

  /** Alguien dice algo con sus gestos. `voice` es una voz sin cuerpo, en un sitio de la pantalla. */
  const speak = async (n: number, text: string, recording: string, voice?: { at: [number, number]; ink: string }) => {
    const ink = voice?.ink ?? (n === JOE ? JOE_INK : roomOf(getRoom())?.sprites.find((s) => s.person && s.object === n)?.ink ?? "#ffffff");
    for (const beat of beatsOf(text, recording)) {
      const state = /^\d/.test(beat.cue) ? Number(beat.cue) : 0, say = async () => {
        const [x0, y0, x1] = n > 0 ? boxOf(n) : [0, 40, 320];
        ui.line({ text: beat.text, voice: beat.voice, at: voice?.at ?? (troupe.speaker(n) ? troupe.headOf(n) : [(x0 + x1) / 2, y0]), ink });
        registerRule({ key: LINE, phrases: [beat.text] });
        await show(act.say(LINE, n === JOE && !voice ? undefined : "someone"));
      };
      if (voice) { if (beat.text) await troupe.during(say()); continue; }
      if (beat.text || /^\d/.test(beat.cue)) await troupe.gesture(n, state, beat.text ? say : null, beat.text !== "");
      if (FACES[beat.cue]) { if (n === JOE) facing = FACES[beat.cue]!; troupe.turn(n, FACES[beat.cue]!); }
      else if (beat.cue === "WT") await troupe.wait(PAUSE_TICKS);
      else if (beat.cue === "GD" || beat.cue === "GM") await troupe.grab(beat.cue === "GD" ? "down" : "mid");
      else if (beat.cue.startsWith("XY")) { const to = beat.cue.slice(5, -1).split(",").map(Number); if (n === JOE) await joeWalks(to); else await troupe.walkPerson(n, to); }
    }
  };
  /** Joe anda dentro de una escena: no se puede cortar. */
  const joeWalks = async ([x, y]: number[]) => {
    await troupe.releaseJoe();
    turnTo(joeAt(), { x: x!, y: y! });
    await troupe.during(show(act.walkTo(at(x!, y!), { through: true })));
  };

  /** Lo que miran los dibujos de la sala, y a quién le toca cada papel. */
  const dress = (id: number) => {
    const { objects, slots } = watchedBy(roomOf(id)!);
    for (const n of objects) for (const field of ["name", "image"] as const) store.set(objectKey(n, field), world.get(n, field));
    for (const slot of slots) store.set(`q.g${slot}`, world.state(slot));
    troupe.enter(id, (all) => all.find((s) => world.state(s.state![0]!) === s.state![1]) ?? all[0]);
  };
  /** El reparto de un paso que abre sala: solo están los que la escena nombra. */
  const cast = (id: number, people: number[], joe: number[] | undefined, all: boolean) => {
    troupe.stand(JOE, people.includes(PERSON_JOE) ? joe ?? [world.joe().x, world.joe().y] : null);
    if (all) return;
    for (const s of roomOf(id)!.sprites) if (s.person && s.object) troupe.stand(s.object, people.includes(s.object) ? s.at! : null);
  };

  const stage: Stage = {
    say: (who, text, voice) => speak(who === "joe" ? JOE : partner, text, voice),
    comment: (text, id, own) => speak(JOE, text, `JOE${String(own ? id : id + 40).padStart(4, "0")}`),
    choose: (options) => ui.choose(options),
    async walk(via, face) {
      const to = via.at(-1);
      await troupe.releaseJoe();
      if (to) turnTo(via.at(-2) ?? joeAt(), to);
      await stroll(...(to ? [act.walkTo(at(to.x, to.y), { through: true })] : []), ...(face ? [act.face(face)] : []));
      facing = face ?? facing;
    },
    grab: (how) => troupe.grab(how),
    async scene(name, scene) { staged = true; if (scene.talkTo) partner = scene.talkTo; await troupe.preload(name, scene.steps); },
    async beforeStep(name, scene, i) {
      const id = scene.steps[i]!.room, now = actOf(name)?.steps[i];
      if (!id || id === getRoom() || !roomOf(id)) return;
      dress(id);
      await show(act.changeScene(sceneOf(id), at(...((now?.at ?? [160, 140]) as [number, number]))));
      dress(id);
      cast(id, now?.people ?? [], now?.at, id === scene.final);
    },
    async step(name, scene, i) {
      const { n: number, text, from } = scene.steps[i]!, n = number === ROOM_FADE ? JOE : number, now = actOf(name)?.steps[i], recording = `${name.replace(".CUT", "").padEnd(5, "_")}${String(i + 1).padStart(2, "0")}`;
      if (now?.frames) return troupe.step(name, i);
      if (from) return troupe.drop(n);
      if (n < JOE) { if (text) await speak(n, text, recording, { at: (now?.at ?? [160, 60]) as [number, number], ink: now?.ink ?? "#ffffff" }); return; }
      if (n > JOE && !troupe.speaker(n)) { if (text) await speak(n, text, recording); return; }
      if (n > JOE && now?.at) troupe.stand(n, now.at);
      if (now?.to) await (n === JOE ? joeWalks(now.to) : troupe.walkPerson(n, now.to));
      if (text) await speak(n, text, recording);
    },
    sceneOver: () => troupe.joeAt() ?? joeAt(),
    async room(id, door) {
      if (!roomOf(id)) return; // de paso por una sala que la demo no trae
      const out = door ? world.walkOff(door) : null, joe = world.joe(), from = out ?? joe;
      await troupe.releaseJoe();
      dress(id);
      facing = door ? OPPOSITE[bits.facing(world.get(door, "state"))] : "south";
      await show(act.changeScene(sceneOf(id), at(from.x, from.y)), act.face(facing));
      ui.changed();
      if (out) { turnTo(from, joe); await (staged ? show : stroll)(act.walkTo(at(joe.x, joe.y), { through: true })); }
    },
    song: () => {}, end: () => {}, random: (max) => Math.floor(Math.random() * (max + 1)),
  };
  const getRoom = () => Number(getSceneState().sceneId.replace("queen-", ""));
  const game = createGame(world, stage);
  const snapshot = () => Object.entries(flags()).filter(([key]) => key.startsWith("q."));

  /** Hace algo entero. Si acaba en una sala que la demo no trae, vuelve a como estaba. */
  const run = async (what: () => Promise<void>) => {
    staged = false;
    const { x, y } = joeAt(), before = snapshot(), room = getRoom();
    world.placeJoe(x, y);
    try { await what(); } catch (error) { if (!(error instanceof Interrupted)) throw error; troupe.dismiss(); return; }
    await troupe.releaseJoe(); troupe.dismiss();
    if (!playable(world.room())) { for (const [key] of snapshot()) store.set(key, (before.find(([k]) => k === key)?.[1] as number | undefined) ?? initial(key)); if (getRoom() !== room) await stage.room(room); }
    if (getRoom() !== world.room()) await stage.room(world.room());
    // Una escena puede dejar a Joe en otro sitio.
    const joe = world.joe(), now = joeAt();
    if (Math.abs(joe.x - now.x) > NEAR || Math.abs(joe.y - now.y) > NEAR) await show(act.placePlayer(at(joe.x, joe.y)));
  };
  /** Andando se puede cambiar de idea; hablando o en una escena, no. */
  const perform = async (what: () => Promise<void>) => {
    if (current) { if (!walking) return; walking.cancel(); await current; }
    if (current) return; // otro se ha adelantado
    current = run(what).finally(() => { current = null; ui.changed(); });
    ui.changed();
    await current;
  };
  /** El valor de fábrica de una marca que antes no estaba escrita. */
  const initial = (key: string) => { const m = /^q\.o(\d+)\.(\w+)$/.exec(key); return m ? TABLES.objects[Number(m[1]) - 1]![["name", "x", "y", "description", "entry", "room", "state", "image"].indexOf(m[2]!)]! : 0; };

  return {
    world,
    /** Dónde tiene Joe los pies, en píxeles del juego. */
    joeAt,
    /** Joe está hablando, andando o en una escena. */
    busy: () => current !== null,
    /** Una salida a una sala que la demo aún no trae. */
    leavesDemo: (n: Subject) => { const entry = n > 0 ? Math.abs(world.get(n, "entry")) : 0; return entry > 0 && !playable(world.get(entry, "room")); },
    do: (verb: QueenVerb, a: Subject, b: Subject = 0) => perform(async () => { partner = b > 0 ? b : a; await game.do(verb, a, b); }),
    walkTo: (x: number, y: number) => perform(() => game.walkTo({ x, y })),
    /** Lo que hay bajo un punto de la sala, o 0. Unos suelos cuentan como el objeto que tienen debajo. */
    under(x: number, y: number): number {
      const found = world.objectsOf(world.room()).find((n) => { const [x0, y0, x1, y1] = boxOf(n); return world.get(n, "name") !== 0 && x >= x0 && x <= x1 && y >= y0 && y <= y1; });
      const object = found ?? TABLES.areas[world.room() - 1]!.find(([, x0, y0, x1, y1]) => x >= x0! && x <= x1! && y >= y0! && y <= y1!)?.[5] ?? 0;
      return object && world.visible(object) ? object : 0;
    },
    /** Lo que se hace con algo si no se elige otra cosa. */
    defaultVerb: (n: Subject): QueenVerb => bits.verb(n > 0 ? world.get(n, "state") : world.item(-n, "state")) || (n > 0 && world.get(n, "entry") ? VERB.WALK : VERB.LOOK),
    /** Entra en una sala sin andar hasta ella (para las pruebas). */
    visit: (room: number) => perform(() => game.enter(room, world.objectsOf(room).find((n) => world.get(n, "entry")))),
    /** Representa una escena suelta (para las pruebas). */
    play: (scene: string) => perform(() => game.play(scene)),
    /** Empieza la demo: Joe llega a la selva con lo que un jugador trae tras el hotel y el avión. */
    async begin() { for (const [key, value] of start as [string, number][]) store.set(key, value); await stage.room(world.room(), world.recall("door")); },
  };
}

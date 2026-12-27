// Pone en escena la lógica del juego: cada paso de `logic/` se convierte en acciones del motor. No sabe de React ni del navegador.
import { act, getSceneState, getWorldState, registerRule, type GameRuntime, type NpcFacing, type Script } from "@pointclick-engine/engine-core";
import { at, boxOf, projection, roomOf, SCALE, sceneOf, watchedBy } from "./index";
import { createGame, type Stage, type Subject } from "./logic/game";
import type { Option } from "./logic/talk";
import { bits, createWorld, objectKey, TABLES, VERB, type QueenVerb } from "./logic/world";
import start from "./start.json";

export const LINE = "queen.line";
/** Una frase en pantalla: sus páginas, cada una con su grabación, y quién la dice (`null`, Joe). */
export interface Line { pages: { text: string; voice: string }[]; who: { head: number[]; ink: string } | null }
export interface DirectorUi { line(line: Line): void; choose(options: Option[]): Promise<number>; changed(): void }
/** Joe ha empezado otra cosa antes de llegar. */
class Interrupted extends Error {}

const OPPOSITE: Record<NpcFacing, NpcFacing> = { north: "south", south: "north", east: "west", west: "east" };
/** El texto trae gestos y pausas (`*03`, `*FL`, `*XY00(237,112)`) que parten la frase; cada trozo tiene su grabación. */
const CUES = /\*(?:XY\d\d\(\d+,\d+\)|[A-Z]{2}|\d\d)/;
export const pagesOf = (text: string, recording: string) => text.split(CUES).map((part, i) => ({ text: part.replaceAll("^_", "").trim(), voice: recording + (i + 1).toString(16).toUpperCase() })).filter((page) => page.text);
/** Un gesto de coger algo, mientras no tenga su dibujo. */
const GRAB_MS = 300, NEAR = 3;

export type Director = ReturnType<typeof createDirector>;
export function createDirector(runtime: GameRuntime, ui: DirectorUi) {
  const flags = () => getWorldState().flags;
  const store = { get: (key: string) => flags()[key] as number | undefined, set: (key: string, value: number) => void runtime.executeCommand({ type: "state:setFlag", name: key, value }) };
  const world = createWorld(store);
  let walking: { cancel(): void } | null = null, current: Promise<void> | null = null;
  /** Ya ha pasado una escena en lo que se está haciendo: hay que llegar hasta el final. */
  let staged = false;
  const show = async (...script: Script) => { await runtime.runScript(script).done; };
  /** Un paseo que el jugador puede cortar pidiendo otra cosa. */
  const stroll = async (...script: Script) => {
    const run = runtime.runScript(script);
    walking = run;
    const result = await run.done;
    walking = null;
    if (result === "cancelled") throw new Interrupted();
  };
  const joeAt = () => { const [x, y] = projection.worldToPixel(getSceneState().playerPosition); return { x: Math.round(x / SCALE[0]), y: Math.round(y / SCALE[1]) }; };
  const speak = async (text: string, recording: string, who: Line["who"]) => {
    const pages = pagesOf(text, recording);
    if (!pages.length) return;
    ui.line({ pages, who });
    registerRule({ key: LINE, phrases: [pages.map((page) => page.text).join(" ")] });
    await show(act.say(LINE, who ? "person" : undefined));
  };
  /** Quien habla en la sala: un objeto o, en una conversación, la persona a la que se le habla. */
  let partner = 0;
  const person = (object: number): Line["who"] => {
    const found = roomOf(world.room())?.sprites.find((s) => s.person && s.object === object && world.state(s.state![0]!) === s.state![1]);
    if (found) return { head: found.head!, ink: found.ink! };
    const [x0, y0, x1] = object > 0 ? boxOf(object) : [0, 40, 320];
    return { head: [(x0 + x1) / 2, y0], ink: "#ffffff" };
  };

  const stage: Stage = {
    say: (who, text, voice) => speak(text, voice, who === "joe" ? null : person(partner)),
    comment: (text, id, own) => speak(text, `JOE${String(own ? id : id + 40).padStart(4, "0")}`, null),
    choose: (options) => ui.choose(options),
    async walk(via, facing) {
      const to = via.at(-1);
      await stroll(...(to ? [act.walkTo(at(to.x, to.y), { through: true })] : []), ...(facing ? [act.face(facing)] : []));
    },
    grab: () => show(act.wait(GRAB_MS)),
    async scene(name, scene) {
      staged = true;
      for (const { n, to, text, line } of scene.steps) {
        if (n === 0 && to && world.room() === getRoom()) await show(act.walkTo(at(to[0]!, to[1]!), { through: true }));
        if (scene.talkTo) partner = scene.talkTo;
        if (text) await speak(text, `${name.replace(".CUT", "").padEnd(5, "_")}${String(line).padStart(2, "0")}`, n === 0 ? null : person(n));
      }
    },
    async room(id, door) {
      const room = roomOf(id);
      if (!room) return; // de paso por una sala que la demo no trae
      const { objects, slots } = watchedBy(room), out = door ? world.walkOff(door) : null, joe = world.joe();
      for (const n of objects) for (const field of ["name", "image"] as const) store.set(objectKey(n, field), world.get(n, field));
      for (const slot of slots) store.set(`q.g${slot}`, world.state(slot));
      const from = out ?? joe, facing = door ? OPPOSITE[bits.facing(world.get(door, "state"))] : "south";
      await show(act.changeScene(sceneOf(id), at(from.x, from.y)), act.face(facing));
      ui.changed();
      if (out) await (staged ? show : stroll)(act.walkTo(at(joe.x, joe.y), { through: true }));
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
    try { await what(); } catch (error) { if (!(error instanceof Interrupted)) throw error; return; }
    if (!roomOf(world.room())) { for (const [key] of snapshot()) store.set(key, (before.find(([k]) => k === key)?.[1] as number | undefined) ?? initial(key)); if (getRoom() !== room) await stage.room(room); }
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
    /** Joe está hablando, andando o en una escena. */
    busy: () => current !== null,
    /** Una salida a una sala que la demo aún no trae. */
    leavesDemo: (n: Subject) => { const entry = n > 0 ? Math.abs(world.get(n, "entry")) : 0; return entry > 0 && !roomOf(world.get(entry, "room")); },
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
    /** Empieza la demo: Joe llega a la selva con lo que un jugador trae tras el hotel y el avión. */
    async begin() { for (const [key, value] of start as [string, number][]) store.set(key, value); await stage.room(world.room(), world.recall("door")); },
  };
}

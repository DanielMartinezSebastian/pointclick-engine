// Pone en escena la lógica del juego: cada paso de `logic/` se convierte en acciones del motor. No sabe de React ni del navegador.
import { act, cond, getSceneState, getWorldState, registerRule, type GameRuntime, type NpcFacing, type SaveFormat, type Script } from "@pointclick-engine/engine-core";
import { boxOf, placeOf, PUSH, roomOf, sceneOf, VIEW, watchedBy } from "./index";
import { createGame, type Stage, type Subject } from "./logic/game";
import type { Option } from "./logic/talk";
import { bits, createWorld, objectKey, TABLES, VERB, type QueenVerb } from "./logic/world";
import { placeName } from "./places";
import { actOf, createTroupe } from "./troupe";

export const LINE = "queen.line";
/** Una frase en pantalla: lo que se lee, su grabación, sobre qué cabeza y de qué color. */
/** `pinned`: un letrero, que empieza en `at` ("left") o va centrado en la pantalla desde esa fila ("middle"). Lo que dice alguien va encima de `at`. */
export interface Line { text: string; voice: string; at: [number, number]; ink: string; pinned?: "left" | "middle" }
export interface DirectorUi {
  line(line: Line): void; choose(options: Option[]): Promise<number>; changed(): void; preload(urls: string[]): Promise<void>;
  /** Una melodía o un efecto del juego. */
  song?(id: number): void;
  /** Un efecto suelto, por su número. */
  noise?(id: number): void;
  /** Los créditos que corren sobre una escena. */
  credits?(name: string | null): void;
  /** Se cumple cuando han pasado enteros. */
  creditsOver?(): Promise<void>;
  /** La sala se queda a oscuras (o vuelve la luz), da un fogonazo o tiembla. */
  effect?(what: "dark" | "light" | "flash" | "shake"): void;
  /** Joe abre su diario: al terminar lo que está haciendo. */
  journal?(): void;
  /** Se acabó el juego. */
  end?(): void;
}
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
const NEAR = 3, PAUSE_TICKS = 10, JOE = 0, ROOM_FADE = -1, JOE_INK = "#ffff30", PERSON_JOE = -1, GAME_OVER = 14, /** Un rótulo de una escena, centrado y sin voz. */ CAPTION = -4;
/** Lo que dura el fundido del juego, en cada sentido: dieciséis pasos de su paleta. */
const SCENE_FADE_MS = 340;
/** Las salas de la presentación, entre las que el juego no funde: corta de un plano a otro. */
const CUTS: [number, number][] = [[90, 94], [115, 125]], sharp = (room: number) => CUTS.some(([from, to]) => room >= from && room <= to);
export type Saved = [string, number][];
/** La partida: la lista de lo que ha cambiado en el juego. Antes de usar las ranuras del motor, su ficha iba suelta al lado. */
export const SAVE_FORMAT: SaveFormat<Saved> = {
  parse: (value) => (value === "incompatible" ? value : Array.isArray(value) && value.some((entry) => Array.isArray(entry) && entry[0] === "q.room") ? value as Saved : null),
  sceneId: (saved) => placeName(new Map(saved).get("q.room")!),
  upgrade: ({ version, saved, ...info }) => ({ info, snapshot: version === 1 ? saved : "incompatible" }),
};

export type Director = ReturnType<typeof createDirector>;
export function createDirector(runtime: GameRuntime, ui: DirectorUi) {
  const flags = () => getWorldState().flags;
  const store = { get: (key: string) => flags()[key] as number | undefined, set: (key: string, value: number) => { if (flags()[key] !== value) runtime.executeCommand({ type: "state:setFlag", name: key, value }); } };
  const world = createWorld(store);
  let walking: { cancel(): void } | null = null, current: Promise<void> | null = null;
  /** Ya ha pasado una escena en lo que se está haciendo: hay que llegar hasta el final. */
  let staged = false;
  /** Ha pedido abrir el diario. */
  let reading = false;
  /** Se está saltando la escena: nada espera. */
  let hurry = false;
  /** Hacia dónde mira Joe, y a quién le habla. */
  let facing: NpcFacing = "south", partner = 0;
  /** Lo que se está enseñando, que en una escena puede no ser donde está Joe. */
  const shown = () => Number(getSceneState().sceneId.replace("queen-", "")), place = () => placeOf(shown());
  const show = async (...script: Script) => { await runtime.runScript(script).done; };
  /** Un paseo que el jugador puede cortar pidiendo otra cosa. */
  const stroll = async (...script: Script) => {
    const run = runtime.runScript(script);
    walking = run;
    const result = await run.done;
    walking = null;
    if (result === "cancelled") throw new Interrupted();
  };
  /** Un mapa, o una sala que solo sale en escenas: ahí no hay Joe que mover. */
  const joeless = (id: number) => Boolean(roomOf(id)?.map ?? roomOf(id)?.backstage);
  const joeAt = () => place().footAt(getSceneState().playerPosition);
  const troupe = createTroupe(runtime, { preload: ui.preload, hurry: () => hurry, song: (id) => ui.song?.(id), noise: (id) => ui.noise?.(id), shake: () => ui.effect?.("shake") }, {
    at: joeAt, facing: () => facing, coat: () => world.state(19),
    async place(x, y) { const now = joeAt(); await show(...(Math.abs(now.x - x) > 1 || Math.abs(now.y - y) > 1 ? [act.placePlayer(place().at(x, y))] : []), act.face(facing)); },
  }, (n) => (n > 0 ? world.get(n, "image") : 0));
  const turnTo = (from: { x: number; y: number }, to: { x: number; y: number }) => { const dx = to.x - from.x, dy = to.y - from.y; if (dx || dy) facing = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "west" : "east") : dy < 0 ? "north" : "south"; };

  /** Alguien dice algo con sus gestos. `voice` es una voz sin cuerpo, en un sitio de la pantalla. */
  const speak = async (n: number, text: string, recording: string, voice?: Pick<Line, "at" | "ink" | "pinned">) => {
    const ink = voice?.ink ?? (n === JOE ? JOE_INK : roomOf(shown())?.sprites.find((s) => s.person && s.object === n)?.ink ?? "#ffffff");
    for (const beat of beatsOf(text, recording)) {
      const state = /^\d/.test(beat.cue) ? Number(beat.cue) : 0, say = async () => {
        if (hurry) return;
        const [x0, y0, x1] = n > 0 ? boxOf(n) : [0, 40, VIEW[0]];
        ui.line({ text: beat.text, voice: beat.voice, at: voice?.at ?? (troupe.speaker(n) ? troupe.headOf(n) : [(x0 + x1) / 2, y0]), ink, ...(voice?.pinned ? { pinned: voice.pinned } : {}) });
        registerRule({ key: LINE, phrases: [beat.text] });
        await show(act.say(LINE, n === JOE && !voice ? undefined : "someone", { voice: beat.voice }));
      };
      if (voice) { if (beat.text) await troupe.during(say()); continue; }
      if (beat.text || /^\d/.test(beat.cue)) await troupe.gesture(n, state, beat.text ? say : null, beat.text !== "");
      if (FACES[beat.cue]) { if (n === JOE) facing = FACES[beat.cue]!; troupe.turn(n, FACES[beat.cue]!); }
      else if (beat.cue === "WT") await troupe.wait(PAUSE_TICKS);
      else if (beat.cue === "GD" || beat.cue === "GM") await troupe.grab(beat.cue === "GD" ? "down" : "mid");
      else if (beat.cue.startsWith("XY")) { const to = beat.cue.slice(5, -1).split(",").map(Number); if (n === JOE) await joeWalks(to); else await troupe.walkPerson(n, to); }
    }
  };
  /** Joe anda dentro de una escena: no se puede cortar, pero sí saltar. */
  const joeWalks = async ([x, y]: number[]) => {
    await troupe.releaseJoe();
    turnTo(joeAt(), { x: x!, y: y! });
    const to = place().at(x!, y!);
    if (hurry) return show(act.placePlayer(to));
    const run = runtime.runScript([act.walkTo(to, { through: true })]);
    rush = () => run.cancel();
    await troupe.during(run.done);
    rush = null;
    if (hurry) await show(act.placePlayer(to));
  };
  /** Corta lo que esté sonando o andando al saltar una escena. */
  let rush: (() => void) | null = null;

  /** Lo que miran los dibujos de la sala, y a quién le toca cada papel. */
  const dress = (id: number) => {
    const { objects, slots } = watchedBy(roomOf(id)!);
    for (const n of objects) for (const field of ["name", "image"] as const) store.set(objectKey(n, field), world.get(n, field));
    for (const slot of slots) store.set(`q.g${slot}`, world.state(slot));
    troupe.enter(id, (all) => all.find((s) => world.state(s.state![0]!) === s.state![1]) ?? all[0]);
    if (world.recall("bam")) troupe.setBam(true);
  };
  /** El reparto de un paso que abre sala: solo están los que la escena nombra. */
  const cast = (id: number, people: number[], joe: number[] | undefined, all: boolean) => {
    troupe.stand(JOE, people.includes(PERSON_JOE) && joe ? joe : null);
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
      // Una escena puede dejarlo fuera del suelo, y desde ahí el motor no encuentra camino.
      const from = joeAt(), start = world.onFloor(from);
      if (to && (start.x !== from.x || start.y !== from.y)) await show(act.placePlayer(place().at(start.x, start.y)));
      await stroll(...(to ? [act.walkTo(place().at(to.x, to.y), { through: true })] : []), ...(face ? [act.face(face)] : []));
      facing = face ?? facing;
    },
    grab: (how) => troupe.grab(how),
    async scene(name, scene) { if (!staged) { staged = true; ui.changed(); } if (scene.talkTo) partner = scene.talkTo; await troupe.preload(name, scene.steps); },
    async beforeStep(name, scene, i) {
      const { room: id, song } = scene.steps[i]!, now = actOf(name)?.steps[i];
      if (song && !hurry) ui.song?.(song);
      if (!id || id === shown() || !roomOf(id) || hurry) return;
      await troupe.during(show(act.cover(sharp(shown()) && sharp(id) ? "cut" : "fade", SCENE_FADE_MS)));
      dress(id);
      await show(act.changeScene(sceneOf(id), placeOf(id).at(...((now?.at ?? [160, 140]) as [number, number]))));
      dress(id);
      cast(id, now?.people ?? [], now?.at, id === scene.final);
      ui.changed();
      await troupe.during(show(act.uncover()));
    },
    async special(n) {
      if (n === GAME_OVER && !hurry) { rush = () => ui.credits?.(null); await troupe.during(ui.creditsOver?.() ?? Promise.resolve()); rush = null; }
      else if (n === 21 || n === 22) ui.effect?.(n === 21 ? "dark" : "light");
      else if (hurry || n === GAME_OVER) { if (n >= 7 && n <= 10) troupe.setBam(n === 7 || n === 9); }
      else if (n === 32) ui.effect?.("shake");
      else if (n === 37) ui.effect?.("flash");
      else await troupe.special(n);
    },
    async step(name, scene, i) {
      const { n: number, text, from } = scene.steps[i]!, n = number === ROOM_FADE ? JOE : number, now = actOf(name)?.steps[i], recording = `${name.replace(".CUT", "").padEnd(5, "_")}${String(i + 1).padStart(2, "0")}`;
      if (hurry) { if (n === JOE && now?.to) await joeWalks(now.to); return; }
      if (now?.frames) return troupe.step(name, i, (id) => ui.song?.(id));
      if (from) return troupe.drop(n);
      if (n < JOE) { if (text) await speak(n, text, recording, { at: (now?.at ?? [160, 60]) as [number, number], ink: now?.ink ?? "#ffffff", pinned: n === CAPTION ? "middle" : "left" }); return; }
      if (text?.startsWith("#")) { ui.credits?.(text.slice(1).replace(/\..*/, "").toUpperCase()); return; }
      if (n > JOE && !troupe.speaker(n)) { if (text) await speak(n, text, recording); return; }
      if (n > JOE && now?.at) troupe.stand(n, now.at);
      if (now?.to) await (n === JOE ? joeWalks(now.to) : troupe.walkPerson(n, now.to));
      if (text) await speak(n, text, recording);
    },
    journal: () => { reading = true; },
    sceneOver: () => (shown() === world.room() ? troupe.joeAt() ?? joeAt() : null),
    async room(id, door) {
      const out = door ? world.walkOff(door) : null, joe = world.joe(), from = out ?? joe;
      await troupe.releaseJoe();
      dress(id);
      // Si la escena ya lo ha traído aquí, la sala no se vuelve a montar: sigue mirando a donde miraba.
      const here = !door && id === shown();
      if (!here) facing = door ? OPPOSITE[bits.facing(world.get(door, "state"))] : "south";
      await show(here ? act.placePlayer(placeOf(id).at(from.x, from.y)) : act.changeScene(sceneOf(id), placeOf(id).at(from.x, from.y)), act.face(facing));
      if (joeless(id)) troupe.stand(JOE, null);
      ui.changed();
      if (out && !hurry) { turnTo(from, joe); await (staged ? show : stroll)(act.walkTo(placeOf(id).at(joe.x, joe.y), { through: true })); }
    },
    song: (id) => ui.song?.(id), end: () => ui.end?.(), random: (max) => Math.floor(Math.random() * (max + 1)),
  };
  const game = createGame(world, stage);

  /** Hace algo entero y lo deja todo en su sitio. */
  const run = async (what: () => Promise<void>) => {
    staged = false; hurry = false;
    if (shown() === world.room() && !joeless(world.room())) { const { x, y } = joeAt(); world.placeJoe(x, y); }
    try { await what(); } catch (error) { if (!(error instanceof Interrupted)) throw error; troupe.dismiss(); return; }
    await troupe.releaseJoe(); troupe.dismiss();
    if (shown() !== world.room()) await stage.room(world.room());
    ui.credits?.(null);
    if (joeless(world.room())) { troupe.stand(JOE, null); return; }
    // Una escena puede dejar a Joe en otro sitio.
    const joe = world.joe(), now = joeAt();
    if (Math.abs(joe.x - now.x) > NEAR || Math.abs(joe.y - now.y) > NEAR) await show(act.placePlayer(place().at(joe.x, joe.y)));
  };
  /** Andando se puede cambiar de idea; hablando o en una escena, no. */
  const perform = async (what: () => Promise<void>) => {
    if (current) { if (!walking) return; walking.cancel(); await current; }
    if (current) return; // otro se ha adelantado
    current = run(what).finally(() => { current = null; hurry = false; ui.changed(); if (reading) { reading = false; ui.journal?.(); } });
    ui.changed();
    await current;
  };

  /** Al empujar hacia una salida o un suelo vigilado con el teclado. La tecla sigue pulsada: hasta acabar, no mueve a Joe. */
  const push = async ({ object, at }: { object?: number; at?: [number, number] }) => {
    if (current || (object && !world.get(object, "entry"))) return;
    const lock = runtime.runScript([act.lockInput(true), act.waitUntil(cond.any())], { lane: PUSH });
    try { await perform(() => (object ? game.do(VERB.WALK, object) : game.walkTo({ x: at![0], y: at![1] })).then(() => undefined)); } finally { lock.cancel(); }
  };
  runtime.registerHandler(PUSH, (args) => void push(args as Parameters<typeof push>[0]));

  return {
    world, joeAt,
    /** Joe está hablando, andando o en una escena. */
    busy: () => current !== null,
    /** Atiende al jugador: no hace nada o solo anda, que se puede cortar. Hablando o en una escena, no. */
    free: () => current === null || walking !== null,
    /** Hay una escena que se puede saltar. */
    inScene: () => current !== null && staged,
    /** Salta la escena hasta el final o la próxima pregunta. */
    skip() { if (!current || !staged) return; hurry = true; rush?.(); runtime.executeCommand({ type: "dialog:dismiss" }); },
    /** Lo que se ve: su sala y la columna que la cámara debe tener en el centro. */
    view: () => ({ room: roomOf(shown()), x: troupe.camera(), framing: troupe.framing() }),
    do: (verb: QueenVerb, a: Subject, b: Subject = 0) => perform(async () => { partner = b > 0 ? b : a; await game.do(verb, a, b); }),
    walkTo: (x: number, y: number) => perform(() => game.walkTo({ x, y })),
    /** Lo que hay bajo un punto de la sala, o 0. Unos suelos cuentan como el objeto que tienen debajo. */
    under(x: number, y: number): number {
      const found = world.objectsOf(world.room()).find((n) => { const [x0, y0, x1, y1] = boxOf(n); return world.get(n, "name") !== 0 && x >= x0 && x <= x1 && y >= y0 && y <= y1; });
      const object = found ?? TABLES.areas[world.room() - 1]?.find(([, x0, y0, x1, y1]) => x >= x0! && x <= x1! && y >= y0! && y <= y1!)?.[5] ?? 0;
      return object && world.visible(object) ? object : 0;
    },
    /** Lo que se puede tocar ahora en la sala y dónde (izquierda, arriba, derecha, abajo), en el orden en que lo busca `under`. */
    touchable: () => [
      ...world.objectsOf(world.room()).filter((n) => world.get(n, "name") !== 0).map((n) => [n, ...boxOf(n)] as const),
      ...(TABLES.areas[world.room() - 1] ?? []).map(([, x0, y0, x1, y1, n]) => [n!, x0!, y0!, x1!, y1!] as const),
    ].filter(([n]) => n > 0 && world.visible(n)),
    /** Las salas a las que se puede ir desde esta, también por puertas aún cerradas: para tenerlas listas. */
    nearby: () => [...new Set(world.objectsOf(world.room()).map((n) => Math.abs(world.get(n, "entry"))).filter((door) => door > 0).map((door) => world.get(door, "room")))].filter((room) => room !== world.room() && roomOf(room)),
    /** Lo que hace el derecho (y dice el rótulo) si no se elige otra cosa: el verbo propio de la cosa; sin él, ir si es de la sala y mirar si es de la mochila (State::findDefaultVerb y Command::grabSelectedNoun, ScummVM). */
    defaultVerb: (n: Subject): QueenVerb => bits.verb(n > 0 ? world.get(n, "state") : world.item(-n, "state")) || (n > 0 ? VERB.WALK : VERB.LOOK),
    /** Entra en una sala sin andar hasta ella (para las pruebas). */
    visit: (room: number) => perform(() => game.enter(room, world.objectsOf(room).find((n) => world.get(n, "entry")))),
    /** Representa una escena suelta (para las pruebas). */
    play: (scene: string) => perform(() => game.play(scene)),
    /** Partida nueva: Joe en la recepción del hotel. Con `intro`, antes la presentación. */
    async begin(intro = false) { if (intro) await perform(() => game.intro()); await perform(() => game.start()); },
    /** La partida, para guardarla: solo lo que ya no está como al principio. */
    save: (): Saved => Object.entries(flags()).filter((entry): entry is [string, number] => entry[0].startsWith("q.") && typeof entry[1] === "number"),
    /** Sigue una partida guardada. */
    async load(saved: Saved) {
      await perform(async () => {
        for (const [key] of Object.entries(flags())) if (key.startsWith("q.")) runtime.executeCommand({ type: "state:clearFlag", name: key });
        for (const [key, value] of saved) store.set(key, value);
        const { x, y } = joeless(world.room()) ? world.joe() : world.onFloor(world.joe());
        world.placeJoe(x, y);
        await stage.room(world.room());
        await show(act.placePlayer(place().at(x, y)));
      });
    },
  };
}
